import { AppHeader } from "@/components/AppHeader";
import { KnowledgeDashboard } from "@/components/KnowledgeDashboard";
import { ProtectedNotice } from "@/components/ProtectedNotice";
import { loadKnowledgeBaseIndex } from "@/lib/kb/loader";
import {
  canViewProcessingDetails,
  filterDocumentsForRole,
} from "@/lib/security/access-control";
import { getRoleFromSession, getServerSession } from "@/lib/security/auth";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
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

  let indexError: string | null = null;
  let report = null;
  let visibleDocs: ReturnType<typeof filterDocumentsForRole> = [];

  try {
    const index = loadKnowledgeBaseIndex();
    report = index.report;
    visibleDocs = filterDocumentsForRole(index.report.documents, role);
  } catch (err) {
    indexError =
      err instanceof Error ? err.message : "Indeks KB belum tersedia.";
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader role={role} username={session?.username ?? null} />
      <main className="flex-1">
        {indexError || !report ? (
          <div className="mx-auto my-10 max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
            <h1 className="font-bold">Indeks Knowledge Base Belum Tersedia</h1>
            <p className="mt-1">{indexError}</p>
          </div>
        ) : (
          <KnowledgeDashboard
            role={role}
            report={report}
            documents={visibleDocs}
          />
        )}
      </main>
    </div>
  );
}
