import { NextResponse } from "next/server";
import { getServerConfig } from "@/lib/config";
import { loadKnowledgeBaseIndex } from "@/lib/kb/loader";

export const runtime = "nodejs";

export async function GET() {
  const config = getServerConfig();

  try {
    const index = loadKnowledgeBaseIndex();
    return NextResponse.json({
      status: "ok",
      app: "Inspektorat Smart Assistant",
      accessScope: config.appAccessScope,
      geminiConfigured: Boolean(config.geminiApiKey),
      kbReady: index.report.embeddingMode === "gemini" && index.chunks.length > 0,
      embeddingMode: index.report.embeddingMode,
      builtAt: index.report.builtAt,
      publishedPublicDocuments: index.report.documents.filter(
        (d) => d.accessMode === "public" && d.processingState === "indexed"
      ).length,
    });
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        app: "Inspektorat Smart Assistant",
        accessScope: config.appAccessScope,
        geminiConfigured: Boolean(config.geminiApiKey),
        kbReady: false,
      },
      { status: 503 }
    );
  }
}
