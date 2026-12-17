export type AccessMode = "public" | "internal";

export type DocumentStatus = "Published" | "Draft" | "Archived";

export type DocumentFormat = "md" | "txt" | "pdf" | "docx" | "xlsx";

export type DocumentCategory =
  | "sop"
  | "regulasi"
  | "administrasi"
  | "template"
  | "pelayanan"
  | "faq";

export interface DocumentMetadata {
  documentId: string;
  title: string;
  category: DocumentCategory;
  accessMode: AccessMode;
  documentNumber: string;
  version: string;
  effectiveDate: string;
  status: DocumentStatus;
  unitKerja: string;
  sourcePath: string;
  format: DocumentFormat;
  requiresOcr?: boolean;
  ocrTextPath?: string;
  updatedAt: string;
  description?: string;
}

export interface KnowledgeManifest {
  manifestVersion: string;
  updatedAt: string;
  documents: DocumentMetadata[];
}

export interface KnowledgeChunk {
  chunkId: string;
  documentId: string;
  title: string;
  category: DocumentCategory;
  accessMode: AccessMode;
  documentNumber: string;
  version: string;
  effectiveDate: string;
  status: DocumentStatus;
  unitKerja: string;
  pageNumber: number | null;
  section: string;
  chunkIndex: number;
  tokenCount: number;
  content: string;
  embedding: number[];
}

export interface DocumentProcessingResult {
  documentId: string;
  title: string;
  accessMode: AccessMode;
  status: DocumentStatus;
  version: string;
  category: DocumentCategory;
  documentNumber: string;
  effectiveDate: string;
  unitKerja: string;
  format: DocumentFormat;
  sourcePath: string;
  updatedAt: string;
  processingState: "indexed" | "skipped_unpublished" | "skipped_scope" | "failed";
  chunkCount: number;
  usedOcr: boolean;
  errorMessage?: string;
  warnings: string[];
}

export interface KnowledgeBuildReport {
  builtAt: string;
  buildScope: "all" | "public";
  embeddingModel: string;
  embeddingDimensions: number;
  embeddingMode: "gemini" | "unindexed";
  chunkTargetTokens: number;
  chunkOverlapTokens: number;
  totalManifestDocuments: number;
  indexedDocuments: number;
  skippedUnpublished: number;
  skippedByScope: number;
  failedDocuments: number;
  totalChunks: number;
  documents: DocumentProcessingResult[];
}

export interface KnowledgeBaseIndex {
  schemaVersion: string;
  report: KnowledgeBuildReport;
  chunks: KnowledgeChunk[];
}

export interface RetrievedChunk {
  chunk: KnowledgeChunk;
  score: number;
}
