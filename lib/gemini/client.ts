import { GoogleGenAI } from "@google/genai";
import { getServerConfig } from "@/lib/config";

export class GeminiServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 502, code = "GEMINI_API_ERROR") {
    super(message);
    this.name = "GeminiServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function createGeminiClient(apiKeyOverride?: string): GoogleGenAI {
  const apiKey = apiKeyOverride?.trim() || getServerConfig().geminiApiKey;
  if (!apiKey) {
    throw new GeminiServiceError(
      "GEMINI_API_KEY belum dikonfigurasi pada server.",
      503,
      "GEMINI_NOT_CONFIGURED"
    );
  }
  return new GoogleGenAI({ apiKey });
}

export function mapGeminiError(error: unknown): GeminiServiceError {
  if (error instanceof GeminiServiceError) {
    return error;
  }

  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();

  if (lower.includes("429") || lower.includes("quota") || lower.includes("rate")) {
    return new GeminiServiceError(
      "Layanan AI sedang menerima batas permintaan tinggi (rate limit). Silakan coba beberapa saat lagi.",
      429,
      "GEMINI_RATE_LIMITED"
    );
  }

  if (
    lower.includes("api_key") ||
    lower.includes("api key") ||
    lower.includes("unauthorized") ||
    lower.includes("401") ||
    lower.includes("403")
  ) {
    return new GeminiServiceError(
      "Kredensial Gemini API pada server tidak valid atau tidak memiliki izin.",
      503,
      "GEMINI_AUTH_FAILED"
    );
  }

  if (lower.includes("timeout") || lower.includes("network") || lower.includes("fetch")) {
    return new GeminiServiceError(
      "Koneksi ke layanan Gemini API gagal atau melebihi batas waktu.",
      504,
      "GEMINI_NETWORK_ERROR"
    );
  }

  return new GeminiServiceError(
    "Terjadi kesalahan saat memproses permintaan melalui layanan Gemini AI.",
    502,
    "GEMINI_UPSTREAM_ERROR"
  );
}
