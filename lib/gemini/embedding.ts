import { getServerConfig } from "@/lib/config";
import {
  createGeminiClient,
  GeminiServiceError,
  mapGeminiError,
} from "@/lib/gemini/client";
import { logger } from "@/lib/logger";

export interface EmbeddingClientLike {
  models: {
    embedContent: (params: {
      model: string;
      contents: string | string[];
      config?: { outputDimensionality?: number; taskType?: string };
    }) => Promise<{
      embeddings?: Array<{ values?: number[] }>;
    }>;
  };
}

export async function generateTextEmbedding(
  text: string,
  options?: {
    taskType?: "RETRIEVAL_QUERY" | "RETRIEVAL_DOCUMENT";
    client?: EmbeddingClientLike;
  }
): Promise<number[]> {
  const config = getServerConfig();
  const client = options?.client ?? createGeminiClient();

  try {
    const response = await client.models.embedContent({
      model: config.geminiEmbeddingModel,
      contents: text,
      config: {
        outputDimensionality: config.geminiEmbeddingDimensions,
        ...(options?.taskType ? { taskType: options.taskType } : {}),
      },
    });

    const values = response.embeddings?.[0]?.values;
    if (!values || values.length === 0) {
      throw new GeminiServiceError(
        "Gemini tidak mengembalikan vektor embedding.",
        502,
        "EMPTY_EMBEDDING"
      );
    }

    return values;
  } catch (error) {
    const mapped = mapGeminiError(error);
    logger.error("gemini_embedding_failed", {
      code: mapped.code,
      statusCode: mapped.statusCode,
      model: config.geminiEmbeddingModel,
    });
    throw mapped;
  }
}

export async function generateBatchDocumentEmbeddings(
  texts: string[],
  options?: {
    batchSize?: number;
    client?: EmbeddingClientLike;
  }
): Promise<number[][]> {
  if (texts.length === 0) return [];
  const config = getServerConfig();
  const client = options?.client ?? createGeminiClient();
  const batchSize = options?.batchSize ?? 20;
  const results: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const slice = texts.slice(i, i + batchSize);
    try {
      const response = await client.models.embedContent({
        model: config.geminiEmbeddingModel,
        contents: slice,
        config: {
          outputDimensionality: config.geminiEmbeddingDimensions,
          taskType: "RETRIEVAL_DOCUMENT",
        },
      });

      const embeddings = response.embeddings ?? [];
      if (embeddings.length !== slice.length) {
        throw new GeminiServiceError(
          `Jumlah embedding (${embeddings.length}) tidak sesuai jumlah chunk (${slice.length}).`,
          502,
          "EMBEDDING_COUNT_MISMATCH"
        );
      }

      for (const emb of embeddings) {
        if (!emb.values || emb.values.length === 0) {
          throw new GeminiServiceError(
            "Vektor embedding kosong ditemukan pada respons batch.",
            502,
            "EMPTY_EMBEDDING"
          );
        }
        results.push(emb.values);
      }
    } catch (error) {
      const mapped = mapGeminiError(error);
      logger.error("gemini_batch_embedding_failed", {
        code: mapped.code,
        batchStart: i,
        batchCount: slice.length,
      });
      throw mapped;
    }
  }

  return results;
}
