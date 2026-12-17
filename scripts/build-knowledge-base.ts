import fs from "node:fs/promises";
import path from "node:path";
import { buildKnowledgeIndex } from "@/lib/kb/pipeline";
import { loadLocalEnvFiles } from "./load-env";

async function main(): Promise<void> {
  const workspaceRoot = process.cwd();
  loadLocalEnvFiles(workspaceRoot);

  const skipEmbeddings = process.argv.includes("--skip-embeddings");
  const scopeArg = process.argv.find((a) => a.startsWith("--scope="));
  const scope = scopeArg?.split("=")[1] === "public" ? "public" : undefined;

  console.log(
    `[KB:BUILD] Membangun indeks Knowledge Base (skipEmbeddings=${skipEmbeddings})...`
  );

  const index = await buildKnowledgeIndex(workspaceRoot, {
    scope,
    skipEmbeddings,
  });

  const outDir = path.join(workspaceRoot, "src", "generated");
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, "kb-index.json");

  await fs.writeFile(outPath, JSON.stringify(index, null, 2), "utf8");

  const { report } = index;
  console.log("[KB:BUILD] Ringkasan Hasil Pemrosesan:");
  console.log(`  - Model Embedding   : ${report.embeddingModel} (${report.embeddingDimensions} dimensi)`);
  console.log(`  - Mode Embedding    : ${report.embeddingMode}`);
  console.log(`  - Total Manifest    : ${report.totalManifestDocuments}`);
  console.log(`  - Terindeks (Aktif) : ${report.indexedDocuments}`);
  console.log(`  - Dilewati (Status) : ${report.skippedUnpublished}`);
  console.log(`  - Dilewati (Scope)  : ${report.skippedByScope}`);
  console.log(`  - Gagal             : ${report.failedDocuments}`);
  console.log(`  - Total Chunks      : ${report.totalChunks}`);
  console.log(`[KB:BUILD] Indeks ditulis ke ${path.relative(workspaceRoot, outPath)}`);

  if (report.failedDocuments > 0) {
    console.error("[KB:BUILD] Terdapat dokumen yang gagal diproses:");
    for (const doc of report.documents.filter((d) => d.processingState === "failed")) {
      console.error(`  - ${doc.documentId}: ${doc.errorMessage}`);
    }
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(
    "[KB:BUILD] Fatal:",
    err instanceof Error ? err.message : String(err)
  );
  process.exit(1);
});
