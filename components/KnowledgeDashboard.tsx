"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Database,
  FileText,
  Filter,
  Layers,
  Search,
  XCircle,
} from "lucide-react";
import type { UserRole } from "@/types/auth";
import type {
  DocumentProcessingResult,
  KnowledgeBuildReport,
} from "@/types/knowledge";

interface KnowledgeDashboardProps {
  role: UserRole;
  report: KnowledgeBuildReport;
  documents: DocumentProcessingResult[];
}

function StatusBadge({ status }: { status: DocumentProcessingResult["status"] }) {
  if (status === "Published") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <CheckCircle2 className="h-3 w-3" />
        Published
      </span>
    );
  }
  if (status === "Draft") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
        <Clock className="h-3 w-3" />
        Draft
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
      <XCircle className="h-3 w-3" />
      Archived
    </span>
  );
}

export function KnowledgeDashboard({
  role,
  report,
  documents,
}: KnowledgeDashboardProps) {
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState<"all" | "public" | "internal">(
    "all"
  );
  const [statusFilter, setStatusFilter] = useState<
    "all" | "Published" | "Draft" | "Archived"
  >("all");

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (modeFilter !== "all" && doc.accessMode !== modeFilter) return false;
      if (statusFilter !== "all" && doc.status !== statusFilter) return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.documentId.toLowerCase().includes(q) ||
        doc.documentNumber.toLowerCase().includes(q) ||
        doc.unitKerja.toLowerCase().includes(q) ||
        doc.category.toLowerCase().includes(q)
      );
    });
  }, [documents, modeFilter, statusFilter, search]);

  const publishedCount = documents.filter((d) => d.status === "Published").length;
  const inactiveCount = documents.filter((d) => d.status !== "Published").length;
  const totalChunksVisible = documents.reduce((sum, d) => sum + d.chunkCount, 0);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">
            Dashboard Knowledge Base
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Inventaris dokumen sumber, versi, status publikasi, dan cakupan
            indeks vektor Inspektorat (Peran aktif:{" "}
            <span className="font-semibold uppercase text-navy-800">{role}</span>
            ).
          </p>
        </div>

        <Link
          href="/dashboard/processing"
          className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-navy-800 sm:text-sm"
        >
          <Layers className="h-4 w-4" />
          <span>Lihat Status Pemrosesan</span>
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>TOTAL DOKUMEN</span>
            <Database className="h-4 w-4 text-navy-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-navy-900">
            {documents.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {publishedCount} Published • {inactiveCount} Non-Aktif
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>TOTAL CHUNKS AKTIF</span>
            <FileText className="h-4 w-4 text-navy-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-navy-900">
            {totalChunksVisible}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Target ~{report.chunkTargetTokens} token (overlap{" "}
            {report.chunkOverlapTokens})
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>MODEL EMBEDDING</span>
            <Layers className="h-4 w-4 text-navy-700" />
          </div>
          <p className="mt-2 text-lg font-bold text-navy-900">
            {report.embeddingModel}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {report.embeddingDimensions} dimensi • Mode:{" "}
            <span className="font-semibold">{report.embeddingMode}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>PEMBARUAN INDEKS</span>
            <Clock className="h-4 w-4 text-navy-700" />
          </div>
          <p className="mt-2 text-sm font-bold text-navy-900">
            {new Date(report.builtAt).toLocaleString("id-ID", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Scope build: <span className="font-semibold">{report.buildScope}</span>
          </p>
        </div>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul, nomor dokumen, ID, atau unit kerja..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-500" />
          <select
            value={modeFilter}
            onChange={(e) =>
              setModeFilter(e.target.value as "all" | "public" | "internal")
            }
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-navy-700 sm:text-sm"
          >
            <option value="all">Semua Mode Akses</option>
            <option value="public">Public</option>
            <option value="internal">Internal</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as "all" | "Published" | "Draft" | "Archived"
              )
            }
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-navy-700 sm:text-sm"
          >
            <option value="all">Semua Status</option>
            <option value="Published">Published</option>
            <option value="Draft">Draft</option>
            <option value="Archived">Archived</option>
          </select>
        </div>
      </div>

      {/* Document Inventory Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-navy-900 text-xs font-semibold uppercase tracking-wider text-white">
                <th className="px-4 py-3.5">Dokumen</th>
                <th className="px-4 py-3.5">Nomor &amp; Unit Kerja</th>
                <th className="px-4 py-3.5">Mode</th>
                <th className="px-4 py-3.5">Versi</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Chunks</th>
                <th className="px-4 py-3.5">Pembaruan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredDocs.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    Tidak ada dokumen yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => (
                  <tr
                    key={doc.documentId}
                    className="transition hover:bg-navy-50/50"
                  >
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/dashboard/documents/${encodeURIComponent(doc.documentId)}`}
                        className="font-semibold text-navy-900 hover:text-navy-700 hover:underline"
                      >
                        {doc.title}
                      </Link>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono">{doc.documentId}</span>
                        <span>•</span>
                        <span className="uppercase">{doc.format}</span>
                        <span>•</span>
                        <span className="capitalize">{doc.category}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      <div className="font-medium text-slate-900">
                        {doc.documentNumber}
                      </div>
                      <div className="mt-0.5 text-slate-500">{doc.unitKerja}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-xs font-semibold uppercase ${
                          doc.accessMode === "internal"
                            ? "bg-navy-900 text-white"
                            : "bg-sky-100 text-sky-900"
                        }`}
                      >
                        {doc.accessMode}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-700">
                      v{doc.version}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={doc.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-navy-900">
                      {doc.chunkCount}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {new Date(doc.updatedAt).toLocaleDateString("id-ID", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
