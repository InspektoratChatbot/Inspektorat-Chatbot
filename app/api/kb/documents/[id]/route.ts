import { NextRequest, NextResponse } from "next/server";
import { loadKnowledgeBaseIndex } from "@/lib/kb/loader";
import {
  canViewDocumentMetadata,
  canViewProcessingDetails,
} from "@/lib/security/access-control";
import { getRoleFromSession, getServerSession } from "@/lib/security/auth";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  const role = getRoleFromSession(session);

  if (!canViewProcessingDetails(role)) {
    return NextResponse.json(
      { error: "Autentikasi ASN atau Admin diperlukan." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const cleanId = decodeURIComponent(id).trim();

  try {
    const index = loadKnowledgeBaseIndex();
    const doc = index.report.documents.find((d) => d.documentId === cleanId);

    if (!doc) {
      return NextResponse.json(
        { error: "Dokumen tidak ditemukan." },
        { status: 404 }
      );
    }

    if (!canViewDocumentMetadata(doc.accessMode, role)) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin mengakses dokumen ini." },
        { status: 403 }
      );
    }

    const docChunks = index.chunks
      .filter((c) => c.documentId === doc.documentId)
      .map((c) => ({
        chunkId: c.chunkId,
        chunkIndex: c.chunkIndex,
        section: c.section,
        pageNumber: c.pageNumber,
        tokenCount: c.tokenCount,
        hasEmbedding: c.embedding.length > 0,
        contentPreview:
          c.content.length > 420
            ? `${c.content.slice(0, 417).trim()}...`
            : c.content,
      }));

    return NextResponse.json({
      document: doc,
      chunks: docChunks,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Indeks KB tidak tersedia.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
