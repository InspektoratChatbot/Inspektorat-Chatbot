import { NextResponse } from "next/server";
import { loadKnowledgeBaseIndex } from "@/lib/kb/loader";
import {
  canViewProcessingDetails,
  filterDocumentsForRole,
} from "@/lib/security/access-control";
import { getRoleFromSession, getServerSession } from "@/lib/security/auth";

export const runtime = "nodejs";

export async function GET() {
  const session = await getServerSession();
  const role = getRoleFromSession(session);

  if (!canViewProcessingDetails(role)) {
    return NextResponse.json(
      {
        error:
          "Autentikasi ASN atau Admin diperlukan untuk mengakses Dashboard Knowledge Base.",
      },
      { status: 401 }
    );
  }

  try {
    const index = loadKnowledgeBaseIndex();
    const visibleDocs = filterDocumentsForRole(index.report.documents, role);

    return NextResponse.json({
      role,
      builtAt: index.report.builtAt,
      embeddingModel: index.report.embeddingModel,
      embeddingDimensions: index.report.embeddingDimensions,
      embeddingMode: index.report.embeddingMode,
      documents: visibleDocs,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Indeks KB tidak tersedia.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
