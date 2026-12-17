import { NextResponse } from "next/server";
import { loadKnowledgeBaseIndex } from "@/lib/kb/loader";
import {
  canViewProcessingDetails,
  filterDocumentsForRole,
  isAdminRole,
} from "@/lib/security/access-control";
import { getRoleFromSession, getServerSession } from "@/lib/security/auth";

export const runtime = "nodejs";

export async function GET() {
  const session = await getServerSession();
  const role = getRoleFromSession(session);

  if (!canViewProcessingDetails(role)) {
    return NextResponse.json(
      { error: "Autentikasi ASN atau Admin diperlukan." },
      { status: 401 }
    );
  }

  try {
    const index = loadKnowledgeBaseIndex();
    const visibleDocs = filterDocumentsForRole(index.report.documents, role);

    return NextResponse.json({
      role,
      isAdmin: isAdminRole(role),
      report: {
        ...index.report,
        documents: visibleDocs,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Laporan pemrosesan tidak tersedia.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
