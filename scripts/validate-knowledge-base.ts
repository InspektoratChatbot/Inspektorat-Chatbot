import fs from "node:fs/promises";
import path from "node:path";
import { extractAllDocuments, readAndValidateManifest } from "@/lib/kb/pipeline";
import type { KnowledgeBaseIndex } from "@/types/knowledge";
import { loadLocalEnvFiles } from "./load-env";

async function main(): Promise<void> {
  const workspaceRoot = process.cwd();
  loadLocalEnvFiles(workspaceRoot);

  console.log("[KB:VALIDATE] Memvalidasi manifest Knowledge Base...");
  const { manifest, validationErrors } =
    await readAndValidateManifest(workspaceRoot);

  if (validationErrors.length > 0) {
    console.error("[KB:VALIDATE] Kesalahan validasi manifest:");
    for (const err of validationErrors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `[KB:VALIDATE] Manifest valid (${manifest.documents.length} dokumen terdaftar).`
  );

  // Validasi ekstraksi & chunking seluruh dokumen Published
  const extraction = await extractAllDocuments(workspaceRoot);
  const failed = extraction.results.filter(
    (r) => r.processingState === "failed"
  );

  if (failed.length > 0) {
    console.error("[KB:VALIDATE] Gagal mengekstrak dokumen:");
    for (const f of failed) {
      console.error(`  - ${f.documentId} (${f.sourcePath}): ${f.errorMessage}`);
    }
    process.exit(1);
  }

  const totalExtractedChunks = extraction.bundles.reduce(
    (sum, b) => sum + b.chunks.length,
    0
  );
  console.log(
    `[KB:VALIDATE] Ekstraksi & chunking berhasil (${extraction.bundles.length} dokumen Published, ${totalExtractedChunks} chunks).`
  );

  // Validasi kb-index.json jika sudah dibuat
  const indexPath = path.join(workspaceRoot, "src", "generated", "kb-index.json");
  try {
    const raw = await fs.readFile(indexPath, "utf8");
    const index = JSON.parse(raw) as KnowledgeBaseIndex;

    const nonPublishedChunks = index.chunks.filter(
      (c) => c.status !== "Published"
    );
    if (nonPublishedChunks.length > 0) {
      throw new Error(
        `Ditemukan ${nonPublishedChunks.length} chunk non-Published di kb-index.json!`
      );
    }

    if (index.report.embeddingMode === "gemini") {
      const invalidDim = index.chunks.filter(
        (c) => c.embedding.length !== index.report.embeddingDimensions
      );
      if (invalidDim.length > 0) {
        throw new Error(
          `Ditemukan ${invalidDim.length} chunk dengan dimensi embedding tidak sesuai (${index.report.embeddingDimensions}).`
        );
      }
    }

    console.log(
      `[KB:VALIDATE] Indeks src/generated/kb-index.json valid (mode=${index.report.embeddingMode}, chunks=${index.chunks.length}).`
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      console.warn(
        "[KB:VALIDATE] Catatan: src/generated/kb-index.json belum ada. Jalankan `npm run kb:build` untuk membuatnya."
      );
    } else {
      throw error;
    }
  }
}

main().catch((err) => {
  console.error(
    "[KB:VALIDATE] Fatal:",
    err instanceof Error ? err.message : String(err)
  );
  process.exit(1);
});
