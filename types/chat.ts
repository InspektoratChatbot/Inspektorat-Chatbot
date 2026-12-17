import type { AccessMode } from "./knowledge";

export type ChatMode = AccessMode;

export interface ChatHistoryTurn {
  role: "user" | "assistant";
  content: string;
}

export interface SourceReference {
  chunkId: string;
  documentId: string;
  title: string;
  documentNumber: string;
  version: string;
  effectiveDate: string;
  category: string;
  accessMode: AccessMode;
  unitKerja: string;
  pageNumber: number | null;
  section: string;
  similarityScore: number;
  excerpt: string;
}

export interface ChatRequestBody {
  question: string;
  mode: ChatMode;
  history?: ChatHistoryTurn[];
}

export interface ChatResponseBody {
  answer: string;
  mode: ChatMode;
  references: SourceReference[];
  foundSources: boolean;
  model: string;
  retrievedCount: number;
}
