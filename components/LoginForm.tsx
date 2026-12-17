"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, KeyRound, Lock, ShieldCheck } from "lucide-react";

interface LoginFormProps {
  authConfigured: boolean;
  redirectTo?: string;
}

export function LoginForm({
  authConfigured,
  redirectTo = "/dashboard",
}: LoginFormProps) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal melakukan autentikasi.");
        return;
      }

      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server autentikasi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-navy-900">
            Autentikasi ASN &amp; Admin
          </h1>
          <p className="text-xs text-slate-600">
            Akses Mode Internal &amp; Dashboard Knowledge Base
          </p>
        </div>
      </div>

      {!authConfigured && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Konfigurasi Login Belum Aktif</p>
            <p className="mt-0.5 text-amber-800">
              Atur <code className="font-mono">SESSION_SECRET</code>,{" "}
              <code className="font-mono">ADMIN_USERNAME</code>/
              <code className="font-mono">ADMIN_PASSWORD</code>, atau{" "}
              <code className="font-mono">ASN_USERNAME</code>/
              <code className="font-mono">ASN_PASSWORD</code> di environment
              server (<code className="font-mono">.env.local</code> atau Vercel
              Environment Variables).
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="username"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Username
          </label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              id="username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: admin.inspektorat"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password akun"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Memverifikasi..." : "Masuk ke Sistem"}
        </button>
      </form>

      <div className="mt-5 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
        <p className="font-semibold text-slate-800">Kontrol Akses Berbasis Peran:</p>
        <ul className="mt-1.5 list-disc space-y-1 pl-4">
          <li>
            <strong>Public (Tanpa Login)</strong>: Hanya Chatbot Mode Pelayanan
            Publik.
          </li>
          <li>
            <strong>ASN</strong>: Chatbot Mode Internal + Publik &amp; Inventaris
            Dokumen.
          </li>
          <li>
            <strong>Admin</strong>: Akses penuh termasuk status pemrosesan dan
            audit metadata.
          </li>
        </ul>
      </div>
    </div>
  );
}
