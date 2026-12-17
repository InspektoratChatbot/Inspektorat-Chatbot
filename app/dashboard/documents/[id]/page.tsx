import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { DocumentDetailView } from "@/components/DocumentDetailView";
import { ProtectedNotice } from "@/components/ProtectedNotice";
import { loadKnowledgeBaseIndex } from "@/lib/kb/loader";
import {
  canViewDocumentMetadata,
  canViewProcessingDetails,
} from "@/lib/security/access-control";
import { getRoleFromSession, getServerSession } from "@/lib/security/auth";

export const dynamic = "force-dynamic";

export default async function DocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession();
  const role = getRoleFromSession(session);

  if (!canViewProcessingDetails(role)) {
    return (
      <div className="flex min-h-screen flex-col">
        <AppHeader role={role} username={null} />
        <ProtectedNotice />
      </div>
    );
  }

  const { id } = await params;
  const cleanId = decodeURIComponent(id).trim();
  const index = loadKnowledgeBaseIndex();
  const doc = index.report.documents.find((d) => d.documentId === cleanId);

  if (!doc) {
    notFound();
  }

  if (!canViewDocumentMetadata(doc.accessMode, role)) {
    return (
      <div className="flex min-h-screen flex-col">
        <AppHeader role={role} username={session?.username ?? null} />
        <ProtectedNotice
          title="Akses Dokumen Ditolak"
          description="Anda tidak memiliki hak akses untuk melihat detail dokumen ini."
        />
      </div>
    );
  }

  const chunks = index.chunks
    .filter((c) => c.documentId === doc.documentId)
    .map((c) => ({
      chunkId: c.chunkId,
      chunkIndex: c.chunkIndex,
      section: c.section,
      pageNumber: c.pageNumber,
      tokenCount: c.tokenCount,
      hasEmbedding: c.embedding.length > 0,
      content: c.content,
    }));

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader role={role} username={session?.username ?? null} />
      <main className="flex-1">
        <DocumentDetailView document={doc} chunks={chunks} />
      </main>
    </div>
  );
}
