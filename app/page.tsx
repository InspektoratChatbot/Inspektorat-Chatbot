import { AppHeader } from "@/components/AppHeader";
import { ChatInterface } from "@/components/ChatInterface";
import { getServerConfig } from "@/lib/config";
import { loadKnowledgeBaseIndex } from "@/lib/kb/loader";
import { getRoleFromSession, getServerSession } from "@/lib/security/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getServerSession();
  const role = getRoleFromSession(session);
  const config = getServerConfig();

  let kbReady = false;
  try {
    const index = loadKnowledgeBaseIndex();
    kbReady = index.report.embeddingMode === "gemini" && index.chunks.length > 0;
  } catch {
    kbReady = false;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader role={role} username={session?.username ?? null} />
      <main className="flex flex-1 flex-col">
        <ChatInterface
          role={role}
          accessScope={config.appAccessScope}
          kbReady={kbReady}
          geminiConfigured={Boolean(config.geminiApiKey)}
        />
      </main>
    </div>
  );
}
