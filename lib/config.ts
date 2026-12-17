export interface ServerConfig {
  geminiApiKey: string | null;
  geminiChatModel: string;
  geminiEmbeddingModel: string;
  geminiEmbeddingDimensions: number;
  sessionSecret: string | null;
  adminUsername: string | null;
  adminPassword: string | null;
  asnUsername: string | null;
  asnPassword: string | null;
  kbBuildScope: "all" | "public";
  appAccessScope: "all" | "public-only";
  isProduction: boolean;
}

export const CHUNK_TARGET_TOKENS = 700;
export const CHUNK_OVERLAP_TOKENS = 100;
export const MAX_RETRIEVED_CHUNKS = 5;
export const MIN_SIMILARITY_THRESHOLD = 0.25;
export const MAX_CHAT_HISTORY_TURNS = 8;
export const MAX_QUESTION_LENGTH = 1500;
export const SESSION_DURATION_SECONDS = 60 * 60 * 8; // 8 hours

export function getServerConfig(): ServerConfig {
  const embeddingDimRaw = Number(process.env.GEMINI_EMBEDDING_DIMENSIONS ?? "768");
  const embeddingDim =
    Number.isFinite(embeddingDimRaw) && embeddingDimRaw > 0 ? embeddingDimRaw : 768;

  return {
    geminiApiKey: process.env.GEMINI_API_KEY?.trim() || null,
    geminiChatModel: process.env.GEMINI_CHAT_MODEL?.trim() || "gemini-2.5-flash",
    geminiEmbeddingModel:
      process.env.GEMINI_EMBEDDING_MODEL?.trim() || "gemini-embedding-001",
    geminiEmbeddingDimensions: embeddingDim,
    sessionSecret: process.env.SESSION_SECRET?.trim() || null,
    adminUsername: process.env.ADMIN_USERNAME?.trim() || null,
    adminPassword: process.env.ADMIN_PASSWORD?.trim() || null,
    asnUsername: process.env.ASN_USERNAME?.trim() || null,
    asnPassword: process.env.ASN_PASSWORD?.trim() || null,
    kbBuildScope: process.env.KB_BUILD_SCOPE === "public" ? "public" : "all",
    appAccessScope:
      process.env.APP_ACCESS_SCOPE === "public-only" ? "public-only" : "all",
    isProduction: process.env.NODE_ENV === "production",
  };
}
