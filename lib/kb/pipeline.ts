import fs from "node:fs/promises";
import path from "node:path";
import {
  CHUNK_OVERLAP_TOKENS,
  CHUNK_TARGET_TOKENS,
  getServerConfig,
} from "@/lib/config";
import { generateBatchDocumentEmbeddings } from "@/lib/gemini/embedding";
import { chunkStructuredDocument } from "@/lib/kb/chunker";
import { parseDocumentFromFile } from "@/lib/kb/parsers";
import { knowledgeManifestSchema } from "@/lib/security/validation";
import type {
  DocumentMetadata,
  DocumentProcessingResult,
  KnowledgeBaseIndex,
  KnowledgeBuildReport,
  KnowledgeChunk,
  KnowledgeManifest,
} from "@/types/knowledge";

export interface ExtractedDocumentBundle {
  document: DocumentMetadata;
  chunks: Array<Omit<KnowledgeChunk, "embedding">>;
  usedOcr: boolean;
  warnings: string[];
}

export interface ExtractionOutput {
  extractedAt: string;
  buildScope: "all" | "public";
  manifest: KnowledgeManifest;
  results: DocumentProcessingResult[];
  bundles: ExtractedDocumentBundle[];
}

export async function readAndValidateManifest(
  workspaceRoot: string
): Promise<{
  manifest: KnowledgeManifest;
  validationErrors: string[];
}> {
  const manifestPath = path.join(workspaceRoot, "knowledge-base", "manifest.json");
  const raw = await fs.readFile(manifestPath, "utf8");
  const json = JSON.parse(raw) as unknown;

  const parsed = knowledgeManifestSchema.safeParse(json);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`
    );
    throw new Error(`Manifest tidak valid:\n- ${issues.join("\n- ")}`);
  }

  const validationErrors: string[] = [];
  const seenIds = new Set<string>();

  for (const doc of parsed.data.documents) {
    if (seenIds.has(doc.documentId)) {
      validationErrors.push(`Duplicate documentId ditemukan: ${doc.documentId}`);
    }
    seenIds.add(doc.documentId);

    const normalizedSource = doc.sourcePath.replace(/\\/g, "/");
    if (
      doc.accessMode === "internal" &&
      !normalizedSource.startsWith("knowledge-base/internal/")
    ) {
      validationErrors.push(
        `${doc.documentId}: Dokumen mode internal harus berada di folder knowledge-base/internal/.`
      );
    }
    if (
      doc.accessMode === "public" &&
      !normalizedSource.startsWith("knowledge-base/public/")
    ) {
      validationErrors.push(
        `${doc.documentId}: Dokumen mode public harus berada di folder knowledge-base/public/.`
      );
    }

    const fullPath = path.resolve(workspaceRoot, doc.sourcePath);
    try {
      await fs.access(fullPath);
    } catch {
      validationErrors.push(
        `${doc.documentId}: File sumber tidak ditemukan di ${doc.sourcePath}.`
      );
    }
  }

  return {
    manifest: parsed.data,
    validationErrors,
  };
}

export async function extractAllDocuments(
  workspaceRoot: string,
  options?: {
    scope?: "all" | "public";
    targetTokens?: number;
    overlapTokens?: number;
  }
): Promise<ExtractionOutput> {
  const config = getServerConfig();
  const buildScope = options?.scope ?? config.kbBuildScope;
  const targetTokens = options?.targetTokens ?? CHUNK_TARGET_TOKENS;
  const overlapTokens = options?.overlapTokens ?? CHUNK_OVERLAP_TOKENS;

  const { manifest, validationErrors } =
    await readAndValidateManifest(workspaceRoot);

  if (validationErrors.length > 0) {
    throw new Error(
      `Validasi manifest gagal:\n- ${validationErrors.join("\n- ")}`
    );
  }

  const results: DocumentProcessingResult[] = [];
  const bundles: ExtractedDocumentBundle[] = [];

  for (const doc of manifest.documents) {
    if (buildScope === "public" && doc.accessMode === "internal") {
      results.push({
        documentId: doc.documentId,
        title: doc.title,
        accessMode: doc.accessMode,
        status: doc.status,
        version: doc.version,
        category: doc.category,
        documentNumber: doc.documentNumber,
        effectiveDate: doc.effectiveDate,
        unitKerja: doc.unitKerja,
        format: doc.format,
        sourcePath: doc.sourcePath,
        updatedAt: doc.updatedAt,
        processingState: "skipped_scope",
        chunkCount: 0,
        usedOcr: false,
        warnings: [
          "Dilewati karena KB_BUILD_SCOPE=public (dokumen internal tidak disertakan ke deployment publik).",
        ],
      });
      continue;
    }

    if (doc.status !== "Published") {
      results.push({
        documentId: doc.documentId,
        title: doc.title,
        accessMode: doc.accessMode,
        status: doc.status,
        version: doc.version,
        category: doc.category,
        documentNumber: doc.documentNumber,
        effectiveDate: doc.effectiveDate,
        unitKerja: doc.unitKerja,
        format: doc.format,
        sourcePath: doc.sourcePath,
        updatedAt: doc.updatedAt,
        processingState: "skipped_unpublished",
        chunkCount: 0,
        usedOcr: false,
        warnings: [
          `Dokumen berstatus ${doc.status} tidak diindeks ke RAG aktif (hanya Published yang digunakan).`,
        ],
      });
      continue;
    }

    try {
      const parsed = await parseDocumentFromFile(doc, workspaceRoot);
      const rawChunks = chunkStructuredDocument(parsed.text, {
        targetTokens,
        overlapTokens,
      });

      if (rawChunks.length === 0) {
        throw new Error("Hasil ekstraksi teks kosong setelah pembersihan.");
      }

      const chunksWithoutEmbedding: Array<Omit<KnowledgeChunk, "embedding">> =
        rawChunks.map((rc) => ({
          chunkId: `${doc.documentId}-v${doc.version}-c${rc.chunkIndex}`,
          documentId: doc.documentId,
          title: doc.title,
          category: doc.category,
          accessMode: doc.accessMode,
          documentNumber: doc.documentNumber,
          version: doc.version,
          effectiveDate: doc.effectiveDate,
          status: doc.status,
          unitKerja: doc.unitKerja,
          pageNumber: rc.pageNumber,
          section: rc.section,
          chunkIndex: rc.chunkIndex,
          tokenCount: rc.tokenCount,
          content: rc.content,
        }));

      bundles.push({
        document: doc,
        chunks: chunksWithoutEmbedding,
        usedOcr: parsed.usedOcr,
        warnings: parsed.warnings,
      });

      results.push({
        documentId: doc.documentId,
        title: doc.title,
        accessMode: doc.accessMode,
        status: doc.status,
        version: doc.version,
        category: doc.category,
        documentNumber: doc.documentNumber,
        effectiveDate: doc.effectiveDate,
        unitKerja: doc.unitKerja,
        format: doc.format,
        sourcePath: doc.sourcePath,
        updatedAt: doc.updatedAt,
        processingState: "indexed",
        chunkCount: chunksWithoutEmbedding.length,
        usedOcr: parsed.usedOcr,
        warnings: parsed.warnings,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Kesalahan pemrosesan dokumen.";
      results.push({
        documentId: doc.documentId,
        title: doc.title,
        accessMode: doc.accessMode,
        status: doc.status,
        version: doc.version,
        category: doc.category,
        documentNumber: doc.documentNumber,
        effectiveDate: doc.effectiveDate,
        unitKerja: doc.unitKerja,
        format: doc.format,
        sourcePath: doc.sourcePath,
        updatedAt: doc.updatedAt,
        processingState: "failed",
        chunkCount: 0,
        usedOcr: false,
        errorMessage: message,
        warnings: [],
      });
    }
  }

  return {
    extractedAt: new Date().toISOString(),
    buildScope,
    manifest,
    results,
    bundles,
  };
}

export async function buildKnowledgeIndex(
  workspaceRoot: string,
  options?: {
    scope?: "all" | "public";
    skipEmbeddings?: boolean;
  }
): Promise<KnowledgeBaseIndex> {
  const config = getServerConfig();
  const extraction = await extractAllDocuments(workspaceRoot, {
    scope: options?.scope,
  });

  const allUnembeddedChunks = extraction.bundles.flatMap((b) => b.chunks);
  let chunks: KnowledgeChunk[] = [];
  let embeddingMode: "gemini" | "unindexed" = "gemini";

  if (options?.skipEmbeddings) {
    embeddingMode = "unindexed";
    chunks = allUnembeddedChunks.map((c) => ({ ...c, embedding: [] }));
  } else {
    if (!config.geminiApiKey) {
      throw new Error(
        "GEMINI_API_KEY wajib diatur untuk membuat embedding dengan gemini-embedding-001. Atur GEMINI_API_KEY di .env.local atau gunakan flag --skip-embeddings untuk pratinjau struktur indeks tanpa vektor."
      );
    }

    const textsToEmbed = allUnembeddedChunks.map(
      (c) => `[${c.title} | ${c.documentNumber} | ${c.section}]\n${c.content}`
    );
    const vectors = await generateBatchDocumentEmbeddings(textsToEmbed);

    chunks = allUnembeddedChunks.map((c, idx) => ({
      ...c,
      embedding: vectors[idx],
    }));
  }

  const report: KnowledgeBuildReport = {
    builtAt: new Date().toISOString(),
    buildScope: extraction.buildScope,
    embeddingModel: config.geminiEmbeddingModel,
    embeddingDimensions: config.geminiEmbeddingDimensions,
    embeddingMode,
    chunkTargetTokens: CHUNK_TARGET_TOKENS,
    chunkOverlapTokens: CHUNK_OVERLAP_TOKENS,
    totalManifestDocuments: extraction.results.length,
    indexedDocuments: extraction.results.filter(
      (r) => r.processingState === "indexed"
    ).length,
    skippedUnpublished: extraction.results.filter(
      (r) => r.processingState === "skipped_unpublished"
    ).length,
    skippedByScope: extraction.results.filter(
      (r) => r.processingState === "skipped_scope"
    ).length,
    failedDocuments: extraction.results.filter(
      (r) => r.processingState === "failed"
    ).length,
    totalChunks: chunks.length,
    documents: extraction.results,
  };

  return {
    schemaVersion: "1.0.0",
    report,
    chunks,
  };
}
