import { getServerConfig } from "@/lib/config";
import { generateGroundedAnswer, type GenerationClientLike } from "@/lib/gemini/chat";
import { GeminiServiceError } from "@/lib/gemini/client";
import {
  generateTextEmbedding,
  type EmbeddingClientLike,
} from "@/lib/gemini/embedding";
import { loadKnowledgeBaseIndex } from "@/lib/kb/loader";
import {
  retrieveRelevantChunks,
  toSourceReferences,
} from "@/lib/kb/retrieval";
import { logger } from "@/lib/logger";
import { authorizeChatMode } from "@/lib/security/access-control";
import { sanitizeUserText } from "@/lib/security/validation";
import type { UserRole } from "@/types/auth";
import type { ChatHistoryTurn, ChatMode, ChatResponseBody } from "@/types/chat";
import type { KnowledgeBaseIndex } from "@/types/knowledge";

export interface ChatEngineDependencies {
  index?: KnowledgeBaseIndex;
  embeddingClient?: EmbeddingClientLike;
  generationClient?: GenerationClientLike;
}

export async function processChatRequest(
  params: {
    question: string;
    mode: ChatMode;
    history?: ChatHistoryTurn[];
    role: UserRole;
  },
  deps?: ChatEngineDependencies
): Promise<ChatResponseBody> {
  const cleanQuestion = sanitizeUserText(params.question);

  // 1. Otorisasi mode chatbot di sisi server
  const accessDecision = authorizeChatMode(params.mode, params.role);
  if (!accessDecision.allowed) {
    throw new GeminiServiceError(
      accessDecision.reason ?? "Akses mode chatbot ditolak.",
      403,
      "FORBIDDEN_CHAT_MODE"
    );
  }

  // 2. Muat knowledge index JSON dari server
  const index = deps?.index ?? loadKnowledgeBaseIndex();

  if (
    index.report.embeddingMode !== "gemini" ||
    index.chunks.every((c) => c.embedding.length === 0)
  ) {
    throw new GeminiServiceError(
      "Knowledge Base belum memiliki vektor embedding Gemini. Jalankan `npm run kb:build` dengan GEMINI_API_KEY aktif terlebih dahulu.",
      503,
      "KB_NOT_EMBEDDED"
    );
  }

  // 3. Hasilkan embedding pertanyaan pengguna
  const queryEmbedding = await generateTextEmbedding(cleanQuestion, {
    taskType: "RETRIEVAL_QUERY",
    client: deps?.embeddingClient,
  });

  // 4. Retrieval dengan filter akses (hanya Published, tidak ada dokumen internal pada mode public)
  const retrieved = retrieveRelevantChunks(
    index,
    queryEmbedding,
    params.mode,
    params.role
  );

  const config = getServerConfig();

  // 5. Jika tidak ada sumber relevan yang ditemukan, kembalikan jawaban jujur tanpa mengarang
  if (retrieved.length === 0) {
    logger.info("chat_no_relevant_sources", {
      mode: params.mode,
      role: params.role,
    });

    return {
      answer:
        params.mode === "internal"
          ? "**Fakta Dokumen**: Tidak ditemukan dokumen internal berstatus *Published* yang relevan dengan pertanyaan Anda pada basis pengetahuan saat ini.\n\n**Ringkasan / Interpretasi Asisten**: Informasi belum ditemukan dalam dokumen resmi yang terindeks. Silakan periksa kembali kata kunci pertanyaan atau hubungi Sekretariat/Unit Kerja terkait untuk memastikan ketersediaan regulasi atau SOP terbaru."
          : "**Fakta Dokumen**: Tidak ditemukan informasi pelayanan publik berstatus *Published* yang sesuai dengan pertanyaan Anda pada basis pengetahuan saat ini.\n\n**Ringkasan / Interpretasi Asisten**: Informasi belum ditemukan. Silakan hubungi Unit Layanan Pengaduan & Informasi Publik Inspektorat pada jam kerja (Senin–Jumat) atau melalui email `layanan.pengaduan@inspektorat.go.id`.",
      mode: params.mode,
      references: [],
      foundSources: false,
      model: config.geminiChatModel,
      retrievedCount: 0,
    };
  }

  // 6. Kirim konteks maksimal 5 chunk ke Gemini dengan system prompt anti-halusinasi & anti-prompt-injection
  const generated = await generateGroundedAnswer({
    question: cleanQuestion,
    mode: params.mode,
    retrievedChunks: retrieved,
    history: params.history,
    client: deps?.generationClient,
  });

  logger.info("chat_answered", {
    mode: params.mode,
    role: params.role,
    retrievedCount: retrieved.length,
  });

  return {
    answer: generated.answer,
    mode: params.mode,
    references: toSourceReferences(retrieved),
    foundSources: true,
    model: generated.model,
    retrievedCount: retrieved.length,
  };
}
