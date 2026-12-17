import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Layers,
} from "lucide-react";
import type { DocumentProcessingResult } from "@/types/knowledge";

interface ChunkPreviewItem {
  chunkId: string;
  chunkIndex: number;
  section: string;
  pageNumber: number | null;
  tokenCount: number;
  hasEmbedding: boolean;
  content: string;
}

interface DocumentDetailViewProps {
  document: DocumentProcessingResult;
  chunks: ChunkPreviewItem[];
}

export function DocumentDetailView({
  document,
  chunks,
}: DocumentDetailViewProps) {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:text-navy-900 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Kembali ke Dashboard Knowledge Base</span>
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-navy-900 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                {document.documentId}
              </span>
              <span
                className={`rounded px-2 py-0.5 text-xs font-semibold uppercase ${
                  document.accessMode === "internal"
                    ? "bg-navy-100 text-navy-900"
                    : "bg-sky-100 text-sky-900"
                }`}
              >
                {document.accessMode}
              </span>
              <span
                className={`rounded px-2 py-0.5 text-xs font-semibold ${
                  document.status === "Published"
                    ? "bg-emerald-100 text-emerald-800"
                    : document.status === "Draft"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-200 text-slate-700"
                }`}
              >
                {document.status}
              </span>
            </div>
            <h1 className="mt-3 text-xl font-bold text-navy-900 sm:text-2xl">
              {document.title}
            </h1>
            <p className="mt-1 text-sm text-slate-600">{document.unitKerja}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-right">
            <p className="text-xs font-semibold text-slate-500">JUMLAH CHUNKS</p>
            <p className="text-2xl font-bold text-navy-900">
              {document.chunkCount}
            </p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold text-slate-500">
              Nomor Dokumen
            </dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {document.documentNumber}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500">Versi</dt>
            <dd className="mt-0.5 font-mono font-medium text-slate-900">
              v{document.version}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500">
              Tanggal Berlaku
            </dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {document.effectiveDate}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500">
              Kategori &amp; Format
            </dt>
            <dd className="mt-0.5 font-medium capitalize text-slate-900">
              {document.category} ({document.format.toUpperCase()})
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500">
              Status Pemrosesan
            </dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {document.processingState} {document.usedOcr ? "(OCR)" : ""}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500">
              Path Sumber
            </dt>
            <dd className="mt-0.5 truncate font-mono text-xs text-slate-700">
              {document.sourcePath}
            </dd>
          </div>
        </dl>

        {document.errorMessage && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{document.errorMessage}</span>
          </div>
        )}

        {document.warnings.length > 0 && (
          <div className="mt-4 space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            {document.warnings.map((w, i) => (
              <p key={i}>• {w}</p>
            ))}
          </div>
        )}
      </div>

      {/* Chunk List */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-base font-bold text-navy-900">
          <Layers className="h-5 w-5" />
          <span>Daftar Chunk Terindeks ({chunks.length})</span>
        </div>

        {chunks.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Tidak ada chunk aktif untuk dokumen ini (kemungkinan berstatus{" "}
            <strong>{document.status}</strong> atau gagal diproses).
          </div>
        ) : (
          chunks.map((chunk) => (
            <div
              key={chunk.chunkId}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 text-xs">
                <div className="flex items-center gap-2 font-semibold text-navy-900">
                  <FileText className="h-4 w-4 text-navy-700" />
                  <span>{chunk.section}</span>
                  {chunk.pageNumber !== null && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                      Halaman {chunk.pageNumber}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <span className="font-mono">{chunk.chunkId}</span>
                  <span>•</span>
                  <span>~{chunk.tokenCount} token</span>
                  <span>•</span>
                  {chunk.hasEmbedding ? (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Embedded
                    </span>
                  ) : (
                    <span className="font-medium text-amber-700">
                      Belum Di-embed
                    </span>
                  )}
                </div>
              </div>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700 sm:text-sm">
                {chunk.content}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
