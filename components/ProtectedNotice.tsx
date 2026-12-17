import Link from "next/link";
import { ArrowLeft, Lock, ShieldAlert } from "lucide-react";

export function ProtectedNotice({
  title = "Akses Terbatas ASN & Admin",
  description = "Halaman manajemen Knowledge Base hanya tersedia bagi pengguna ASN atau Admin Inspektorat yang telah terautentikasi.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="mx-auto my-12 w-full max-w-lg px-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-navy-900 text-white">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-navy-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">{description}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-800"
          >
            <ShieldAlert className="h-4 w-4" />
            <span>Masuk Sekarang</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Chatbot Publik</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
