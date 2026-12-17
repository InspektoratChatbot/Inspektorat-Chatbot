import fs from "node:fs";
import path from "node:path";
import type { KnowledgeBaseIndex } from "@/types/knowledge";

const DEFAULT_INDEX_PATH = path.join(
  process.cwd(),
  "src",
  "generated",
  "kb-index.json"
);

let cachedIndex: KnowledgeBaseIndex | null = null;
let cachedMtimeMs: number | null = null;

export function loadKnowledgeBaseIndex(
  indexPath: string = DEFAULT_INDEX_PATH
): KnowledgeBaseIndex {
  try {
    const stats = fs.statSync(indexPath);
    if (cachedIndex && cachedMtimeMs === stats.mtimeMs) {
      return cachedIndex;
    }

    const raw = fs.readFileSync(indexPath, "utf8");
    const parsed = JSON.parse(raw) as KnowledgeBaseIndex;

    if (!parsed || !parsed.report || !Array.isArray(parsed.chunks)) {
      throw new Error("Struktur kb-index.json tidak valid.");
    }

    cachedIndex = parsed;
    cachedMtimeMs = stats.mtimeMs;
    return parsed;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal membaca kb-index.json";
    throw new Error(`Knowledge Base index belum tersedia atau rusak: ${message}`);
  }
}

export function clearKnowledgeBaseCache(): void {
  cachedIndex = null;
  cachedMtimeMs = null;
}
