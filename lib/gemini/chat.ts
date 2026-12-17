import { getServerConfig, MAX_CHAT_HISTORY_TURNS } from "@/lib/config";
import {
  createGeminiClient,
  GeminiServiceError,
  mapGeminiError,
} from "@/lib/gemini/client";
import {
  buildSystemPrompt,
  formatContextForPrompt,
} from "@/lib/gemini/system-prompt";
import { logger } from "@/lib/logger";
import type { ChatHistoryTurn, ChatMode } from "@/types/chat";
import type { RetrievedChunk } from "@/types/knowledge";

export interface GenerationClientLike {
  models: {
    generateContent: (params: {
      model: string;
      contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>;
      config?: {
        systemInstruction?: string;
        temperature?: number;
      };
    }) => Promise<{ text?: string }>;
  };
}

export async function generateGroundedAnswer(params: {
  question: string;
  mode: ChatMode;
  retrievedChunks: RetrievedChunk[];
  history?: ChatHistoryTurn[];
  client?: GenerationClientLike;
}): Promise<{ answer: string; model: string }> {
  const config = getServerConfig();
  const client = params.client ?? createGeminiClient();

  const systemInstruction = buildSystemPrompt(params.mode);
  const contextBlock = formatContextForPrompt(params.retrievedChunks);

  const boundedHistory = (params.history ?? []).slice(
    -(MAX_CHAT_HISTORY_TURNS * 2)
  );

  const contents: Array<{
    role: "user" | "model";
    parts: Array<{ text: string }>;
  }> = boundedHistory.map((turn) => ({
    role: turn.role === "assistant" ? "model" : "user",
    parts: [{ text: turn.content }],
  }));

  contents.push({
    role: "user",
    parts: [
      {
        text: `${contextBlock}\n\nPERTANYAAN PENGGUNA:\n${params.question}`,
      },
    ],
  });

  try {
    const response = await client.models.generateContent({
      model: config.geminiChatModel,
      contents,
      config: {
        systemInstruction,
        temperature: 0.2,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new GeminiServiceError(
        "Model Gemini tidak menghasilkan jawaban teks.",
        502,
        "EMPTY_GENERATION"
      );
    }

    return {
      answer: text,
      model: config.geminiChatModel,
    };
  } catch (error) {
    const mapped = mapGeminiError(error);
    logger.error("gemini_generate_failed", {
      code: mapped.code,
      statusCode: mapped.statusCode,
      model: config.geminiChatModel,
    });
    throw mapped;
  }
}
