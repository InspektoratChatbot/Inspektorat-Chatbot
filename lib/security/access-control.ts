import { getServerConfig } from "@/lib/config";
import type { UserRole } from "@/types/auth";
import type { ChatMode } from "@/types/chat";
import type {
  AccessMode,
  DocumentProcessingResult,
  KnowledgeChunk,
} from "@/types/knowledge";

export interface AccessDecision {
  allowed: boolean;
  reason?: string;
}

/**
 * Memastikan mode chatbot yang diminta pengguna diizinkan oleh hak akses server.
 * Mode INTERNAL hanya dapat diakses oleh ASN atau Admin dan tidak boleh aktif
 * pada deployment public-only.
 */
export function authorizeChatMode(
  requestedMode: ChatMode,
  role: UserRole
): AccessDecision {
  const config = getServerConfig();

  if (requestedMode === "public") {
    return { allowed: true };
  }

  if (config.appAccessScope === "public-only") {
    return {
      allowed: false,
      reason:
        "Mode internal dinonaktifkan pada deployment publik (APP_ACCESS_SCOPE=public-only).",
    };
  }

  if (role !== "asn" && role !== "admin") {
    return {
      allowed: false,
      reason:
        "Mode internal memerlukan autentikasi ASN atau Admin yang sah.",
    };
  }

  return { allowed: true };
}

/**
 * Filter ketat di sisi server untuk chunk yang boleh digunakan oleh RAG engine.
 * - Dokumen harus berstatus Published.
 * - Mode PUBLIC tidak boleh menerima dokumen INTERNAL dalam kondisi apa pun.
 * - Mode INTERNAL juga hanya menerima dokumen sesuai cakupan (internal + public resmi,
 *   atau tetap memverifikasi role bukan public).
 */
export function isChunkAccessible(
  chunk: Pick<KnowledgeChunk, "accessMode" | "status">,
  chatMode: ChatMode,
  role: UserRole
): boolean {
  // Aturan wajib: hanya dokumen Published yang dapat digunakan
  if (chunk.status !== "Published") {
    return false;
  }

  // Aturan wajib: jangan pernah mengirim dokumen INTERNAL ke mode PUBLIC
  if (chatMode === "public") {
    return chunk.accessMode === "public";
  }

  // Untuk mode INTERNAL, pastikan peran memang terautentikasi ASN/Admin
  if (role !== "asn" && role !== "admin") {
    return false;
  }

  return chunk.accessMode === "internal" || chunk.accessMode === "public";
}

export function filterAccessibleChunks(
  chunks: KnowledgeChunk[],
  chatMode: ChatMode,
  role: UserRole
): KnowledgeChunk[] {
  return chunks.filter((chunk) => isChunkAccessible(chunk, chatMode, role));
}

/**
 * Filter metadata dokumen untuk endpoint Dashboard / Knowledge Management.
 * Endpoint publik tidak pernah mengembalikan dokumen internal.
 */
export function canViewDocumentMetadata(
  accessMode: AccessMode,
  role: UserRole
): boolean {
  if (accessMode === "public") {
    return true;
  }
  return role === "asn" || role === "admin";
}

export function filterDocumentsForRole(
  documents: DocumentProcessingResult[],
  role: UserRole
): DocumentProcessingResult[] {
  return documents.filter((doc) => canViewDocumentMetadata(doc.accessMode, role));
}

export function canViewProcessingDetails(role: UserRole): boolean {
  return role === "admin" || role === "asn";
}

export function isAdminRole(role: UserRole): boolean {
  return role === "admin";
}
