import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  GitBranch,
  Terminal,
  XCircle,
} from "lucide-react";
import type { KnowledgeBuildReport } from "@/types/knowledge";

interface ProcessingStatusViewProps {
  report: KnowledgeBuildReport;
}

export function ProcessingStatusView({ report }: ProcessingStatusViewProps) {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/dashboard"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-navy-800 hover:underline sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Dashboard Knowledge Base</span>
          </Link>
          <h1 className="text-2xl font-bold text-navy-900">
            Status Pemrosesan Knowledge Base
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Laporan hasil eksekusi pipeline ekstraksi, chunking, dan Gemini
            embedding sebelum deployment.
          </p>
        </div>
      </div>

      {/* Build Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">TERINDEKS AKTIF</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {report.indexedDocuments}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Dari {report.totalManifestDocuments} dokumen di manifest
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">
            DILEWATI (NON-PUBLISHED)
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-700">
            {report.skippedUnpublished}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Draft / Archived tidak digunakan di RAG
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">DOKUMEN GAGAL</p>
          <p
            className={`mt-1 text-2xl font-bold ${
              report.failedDocuments > 0 ? "text-rose-700" : "text-navy-900"
            }`}
          >
            {report.failedDocuments}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Scope skip: {report.skippedByScope}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">STATUS EMBEDDING</p>
          <p className="mt-1 text-lg font-bold text-navy-900">
            {report.embeddingMode === "gemini"
              ? "Aktif (Gemini Vector)"
              : "Belum Di-embed"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {report.embeddingModel} • {report.embeddingDimensions}d
          </p>
        </div>
      </div>

      {/* Git-based KB Update Info */}
      <div className="rounded-2xl border border-navy-200 bg-navy-50/70 p-5">
        <div className="flex items-start gap-3">
          <GitBranch className="mt-0.5 h-5 w-5 shrink-0 text-navy-800" />
          <div className="space-y-2 text-xs text-navy-900 sm:text-sm">
            <h2 className="font-bold">
              Alur Pembaruan Knowledge Base (Kompatibel Vercel)
            </h2>
            <p className="text-slate-700">
              Aplikasi ini tidak menulis berkas ke filesystem runtime Vercel
              atau basis data eksternal. Untuk menambah atau memperbarui dokumen:
            </p>
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-navy-900 px-3.5 py-2.5 font-mono text-xs text-sky-100">
              <Terminal className="h-4 w-4 shrink-0 text-sky-300" />
              <span>
                npm run kb:validate &amp;&amp; npm run kb:build &amp;&amp; git
                commit &amp;&amp; git push
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Processing Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
          <Activity className="h-4 w-4 text-navy-800" />
          <h2 className="text-sm font-bold text-navy-900">
            Rincian Pemrosesan Per Dokumen
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <th className="px-4 py-3">Document ID &amp; Judul</th>
                <th className="px-4 py-3">Status Dokumen</th>
                <th className="px-4 py-3">Hasil Pipeline</th>
                <th className="px-4 py-3 text-right">Chunks</th>
                <th className="px-4 py-3">Catatan / Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {report.documents.map((doc) => (
                <tr key={doc.documentId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <Link
                      href={`/dashboard/documents/${encodeURIComponent(doc.documentId)}`}
                      className="font-semibold text-navy-900 hover:underline"
                    >
                      {doc.title}
                    </Link>
                    <div className="font-mono text-[11px] text-slate-500">
                      {doc.documentId} • {doc.sourcePath}
                    </div>
                  </td>
                  <td className="px-4 py-3">{doc.status}</td>
                  <td className="px-4 py-3">
                    {doc.processingState === "indexed" && (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        Terindeks {doc.usedOcr ? "(OCR)" : ""}
                      </span>
                    )}
                    {(doc.processingState === "skipped_unpublished" ||
                      doc.processingState === "skipped_scope") && (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                        <AlertTriangle className="h-4 w-4" />
                        {doc.processingState}
                      </span>
                    )}
                    {doc.processingState === "failed" && (
                      <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                        <XCircle className="h-4 w-4" />
                        Gagal
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-navy-900">
                    {doc.chunkCount}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {doc.errorMessage ? (
                      <span className="font-medium text-rose-700">
                        {doc.errorMessage}
                      </span>
                    ) : doc.warnings.length > 0 ? (
                      <span>{doc.warnings.join(" ")}</span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
