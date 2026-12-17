import { AppHeader } from "@/components/AppHeader";
import { ProcessingStatusView } from "@/components/ProcessingStatusView";
import { ProtectedNotice } from "@/components/ProtectedNotice";
import { loadKnowledgeBaseIndex } from "@/lib/kb/loader";
import {
  canViewProcessingDetails,
  filterDocumentsForRole,
} from "@/lib/security/access-control";
import { getRoleFromSession, getServerSession } from "@/lib/security/auth";

export const dynamic = "force-dynamic";

export default async function ProcessingStatusPage() {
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

  const index = loadKnowledgeBaseIndex();
  const scopedReport = {
    ...index.report,
    documents: filterDocumentsForRole(index.report.documents, role),
  };

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader role={role} username={session?.username ?? null} />
      <main className="flex-1">
        <ProcessingStatusView report={scopedReport} />
      </main>
    </div>
  );
}
