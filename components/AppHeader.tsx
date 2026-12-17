"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Database,
  LogIn,
  LogOut,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import type { UserRole } from "@/types/auth";

interface AppHeaderProps {
  role: UserRole;
  username: string | null;
}

export function AppHeader({ role, username }: AppHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const isAuthenticated = role === "asn" || role === "admin";

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.refresh();
      window.location.href = "/";
    } finally {
      setLoggingOut(false);
    }
  }

  const navItems = [
    {
      href: "/",
      label: "Chatbot",
      icon: MessageSquareText,
      active: pathname === "/",
    },
    {
      href: "/dashboard",
      label: "Knowledge Base",
      icon: Database,
      active:
        pathname === "/dashboard" ||
        pathname.startsWith("/dashboard/documents"),
    },
    {
      href: "/dashboard/processing",
      label: "Status Pemrosesan",
      icon: Activity,
      active: pathname === "/dashboard/processing",
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-navy-800/40 bg-navy-900 text-white shadow-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/20 transition group-hover:bg-white/15">
            <ShieldCheck className="h-5 w-5 text-sky-200" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-white">
                Inspektorat
              </span>
              <span className="rounded bg-sky-400/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-100 ring-1 ring-sky-300/30">
                Smart Assistant
              </span>
            </div>
            <p className="text-xs text-slate-300">
              Dukungan Kerja ASN &amp; Informasi Pelayanan Publik
            </p>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition sm:text-sm ${
                  item.active
                    ? "bg-white text-navy-900 shadow-sm"
                    : "text-slate-200 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          {isAuthenticated ? (
            <>
              <div className="hidden items-center gap-2 rounded-lg bg-navy-800 px-3 py-1.5 text-xs ring-1 ring-white/15 sm:flex">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span className="font-medium text-white">{username}</span>
                <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-sky-200">
                  {role}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs font-medium text-white transition hover:bg-white/20 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-sky-400"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Masuk ASN / Admin</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
