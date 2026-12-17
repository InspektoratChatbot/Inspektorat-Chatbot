import fs from "node:fs/promises";
import path from "node:path";
import { extractAllDocuments } from "@/lib/kb/pipeline";
import { loadLocalEnvFiles } from "./load-env";

async function main(): Promise<void> {
  const workspaceRoot = process.cwd();
  loadLocalEnvFiles(workspaceRoot);

  const scopeArg = process.argv.find((a) => a.startsWith("--scope="));
  const scope = scopeArg?.split("=")[1] === "public" ? "public" : undefined;

  console.log("[KB:EXTRACT] Memulai ekstraksi dan chunking dokumen...");
  const extraction = await extractAllDocuments(workspaceRoot, { scope });

  const outDir = path.join(workspaceRoot, "src", "generated");
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, "kb-extracted.json");

  await fs.writeFile(outPath, JSON.stringify(extraction, null, 2), "utf8");

  const indexed = extraction.results.filter(
    (r) => r.processingState === "indexed"
  ).length;
  const skipped = extraction.results.filter(
    (r) =>
      r.processingState === "skipped_unpublished" ||
      r.processingState === "skipped_scope"
  ).length;
  const failed = extraction.results.filter(
    (r) => r.processingState === "failed"
  );

  console.log(
    `[KB:EXTRACT] Selesai. Terproses: ${indexed}, Dilewati: ${skipped}, Gagal: ${failed.length}`
  );
  console.log(`[KB:EXTRACT] Output: ${path.relative(workspaceRoot, outPath)}`);

  if (failed.length > 0) {
    console.error("[KB:EXTRACT] Dokumen gagal diproses:");
    for (const f of failed) {
      console.error(`  - ${f.documentId} (${f.sourcePath}): ${f.errorMessage}`);
    }
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(
    "[KB:EXTRACT] Fatal:",
    err instanceof Error ? err.message : String(err)
  );
  process.exit(1);
});
