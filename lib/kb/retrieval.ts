import { MAX_RETRIEVED_CHUNKS, MIN_SIMILARITY_THRESHOLD } from "@/lib/config";
import { filterAccessibleChunks } from "@/lib/security/access-control";
import { cosineSimilarity } from "@/lib/kb/vector";
import type { UserRole } from "@/types/auth";
import type { ChatMode, SourceReference } from "@/types/chat";
import type { KnowledgeBaseIndex, RetrievedChunk } from "@/types/knowledge";

export interface RetrievalOptions {
  topK?: number;
  minScore?: number;
}

export function retrieveRelevantChunks(
  index: KnowledgeBaseIndex,
  queryEmbedding: number[],
  chatMode: ChatMode,
  role: UserRole,
  options?: RetrievalOptions
): RetrievedChunk[] {
  const topK = Math.min(
    options?.topK ?? MAX_RETRIEVED_CHUNKS,
    MAX_RETRIEVED_CHUNKS
  );
  const minScore = options?.minScore ?? MIN_SIMILARITY_THRESHOLD;

  // 1. Terapkan filter hak akses & status Published di server sebelum scoring
  const accessibleChunks = filterAccessibleChunks(index.chunks, chatMode, role);

  // 2. Hitung cosine similarity hanya pada chunk yang memiliki vektor valid
  const scored: RetrievedChunk[] = [];
  for (const chunk of accessibleChunks) {
    if (!Array.isArray(chunk.embedding) || chunk.embedding.length === 0) {
      continue;
    }
    const score = cosineSimilarity(queryEmbedding, chunk.embedding);
    if (score >= minScore) {
      scored.push({ chunk, score });
    }
  }

  // 3. Urutkan skor tertinggi dan ambil maksimal 5 chunk terbaik
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

export function toSourceReferences(
  retrieved: RetrievedChunk[]
): SourceReference[] {
  return retrieved.map(({ chunk, score }) => ({
    chunkId: chunk.chunkId,
    documentId: chunk.documentId,
    title: chunk.title,
    documentNumber: chunk.documentNumber,
    version: chunk.version,
    effectiveDate: chunk.effectiveDate,
    category: chunk.category,
    accessMode: chunk.accessMode,
    unitKerja: chunk.unitKerja,
    pageNumber: chunk.pageNumber,
    section: chunk.section,
    similarityScore: Number(score.toFixed(4)),
    excerpt:
      chunk.content.length > 260
        ? `${chunk.content.slice(0, 257).trim()}...`
        : chunk.content,
  }));
}
