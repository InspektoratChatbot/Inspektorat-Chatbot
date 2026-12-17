"use client";

import Link from "next/link";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import {
  AlertTriangle,
  BookOpen,
  Building2,
  FileText,
  Globe,
  Loader2,
  Lock,
  PlusCircle,
  Send,
  Sparkles,
} from "lucide-react";
import type { UserRole } from "@/types/auth";
import type {
  ChatHistoryTurn,
  ChatMode,
  ChatResponseBody,
  SourceReference,
} from "@/types/chat";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode: ChatMode;
  references?: SourceReference[];
  foundSources?: boolean;
  model?: string;
  timestamp: string;
}

interface ChatInterfaceProps {
  role: UserRole;
  accessScope: "all" | "public-only";
  kbReady: boolean;
  geminiConfigured: boolean;
}

const PUBLIC_PROMPTS = [
  "Bagaimana persyaratan dan alur pengaduan masyarakat?",
  "Berapa biaya layanan pengaduan dan berapa lama waktu verifikasinya?",
  "Bagaimana cara mengajukan Surat Keterangan Bebas Temuan?",
  "Kapan jam operasional layanan tatap muka Inspektorat?",
];

const INTERNAL_PROMPTS = [
  "Berapa batas waktu tanggapan objek pemeriksaan setelah exit meeting audit kinerja?",
  "Bagaimana ketentuan pengajuan cuti tahunan ASN bagi auditor yang sedang bertugas?",
  "Apa saja 5 unsur temuan yang wajib ada pada template LHP?",
  "Kapan auditor wajib melaporkan potensi benturan kepentingan?",
];

function FormattedAnswer({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-800">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" />;
        }

        // Render **bold** inline segments safely without dangerouslySetInnerHTML
        const parts = trimmed.split(/(\*\*[^*]+\*\*)/g);
        const rendered = parts.map((part, pIdx) => {
          if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
            return (
              <strong key={pIdx} className="font-semibold text-navy-900">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <span key={pIdx}>{part}</span>;
        });

        const isBullet = /^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed);
        return (
          <p key={idx} className={isBullet ? "pl-3" : undefined}>
            {rendered}
          </p>
        );
      })}
    </div>
  );
}

export function ChatInterface({
  role,
  accessScope,
  kbReady,
  geminiConfigured,
}: ChatInterfaceProps) {
  const canUseInternal =
    accessScope === "all" && (role === "asn" || role === "admin");

  const [mode, setMode] = useState<ChatMode>("public");
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const starterPrompts =
    mode === "internal" ? INTERNAL_PROMPTS : PUBLIC_PROMPTS;

  function handleNewConversation() {
    setMessages([]);
    setError(null);
    setQuestion("");
  }

  function handleModeChange(nextMode: ChatMode) {
    if (nextMode === "internal" && !canUseInternal) {
      return;
    }
    setMode(nextMode);
    setMessages([]);
    setError(null);
  }

  async function submitQuestion(textToSend?: string) {
    const clean = (textToSend ?? question).trim();
    if (!clean || loading) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: clean,
      mode,
      timestamp: new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const historyPayload: ChatHistoryTurn[] = messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) {
      setQuestion("");
    }
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: clean,
          mode,
          history: historyPayload,
        }),
      });

      const data = (await response.json()) as Partial<ChatResponseBody> & {
        error?: string;
      };

      if (!response.ok || !data.answer) {
        setError(
          data.error ??
            "Gagal memperoleh jawaban dari server. Periksa koneksi atau konfigurasi layanan."
        );
        return;
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: data.answer,
        mode: data.mode ?? mode,
        references: data.references ?? [],
        foundSources: data.foundSources,
        model: data.model,
        timestamp: new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setError(
        "Koneksi ke server terputus. Silakan coba mengirim pertanyaan kembali."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitQuestion();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submitQuestion();
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
      {/* Status Banner bila API key atau embedding belum siap */}
      {(!geminiConfigured || !kbReady) && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="space-y-0.5">
            <p className="font-semibold">
              Konfigurasi Knowledge Base / Gemini Belum Lengkap
            </p>
            <p className="text-amber-800">
              {!geminiConfigured &&
                "GEMINI_API_KEY belum diatur di environment server. "}
              {!kbReady &&
                "Indeks vector src/generated/kb-index.json belum memiliki embedding Gemini (jalankan `npm run kb:build` dengan GEMINI_API_KEY aktif)."}
            </p>
          </div>
        </div>
      )}

      {/* Mode Switcher & Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleModeChange("public")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              mode === "public"
                ? "bg-navy-900 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Globe className="h-4 w-4" />
            <span>Mode Pelayanan Publik</span>
          </button>

          {canUseInternal ? (
            <button
              type="button"
              onClick={() => handleModeChange("internal")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                mode === "internal"
                  ? "bg-navy-900 text-white shadow-sm"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Building2 className="h-4 w-4" />
              <span>Mode Internal ASN</span>
            </button>
          ) : (
            <Link
              href="/login"
              title="Masuk sebagai ASN atau Admin untuk mengaktifkan Mode Internal"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-600 transition hover:border-navy-700/40 hover:text-navy-900 sm:text-sm"
            >
              <Lock className="h-3.5 w-3.5 text-slate-500" />
              <span>Mode Internal ASN (Login Diperlukan)</span>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden rounded-lg bg-navy-50 px-2.5 py-1 text-[11px] font-medium text-navy-800 md:inline-block">
            {mode === "internal"
              ? "Akses: Dokumen Internal + Publik (Published)"
              : "Akses: Dokumen Pelayanan Publik (Published)"}
          </span>
          <button
            type="button"
            onClick={handleNewConversation}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Percakapan Baru</span>
          </button>
        </div>
      </div>

      {/* Main Conversation Area */}
      <div className="flex min-h-[460px] flex-1 flex-col justify-between rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {messages.length === 0 ? (
            <div className="mx-auto flex max-w-2xl flex-col items-center justify-center py-8 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-900 text-white shadow-sm">
                <Sparkles className="h-7 w-7 text-sky-200" />
              </div>
              <h1 className="text-xl font-bold text-navy-900 sm:text-2xl">
                Asisten Cerdas Inspektorat
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                {mode === "internal"
                  ? "Tanyakan mengenai SOP audit, regulasi internal APIP, administrasi kepegawaian ASN, atau template penyusunan LHP berdasarkan dokumen resmi."
                  : "Tanyakan informasi layanan publik Inspektorat, persyaratan & alur pengaduan masyarakat, biaya, waktu penyelesaian, serta FAQ resmi."}
              </p>

              <div className="mt-6 grid w-full grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void submitQuestion(prompt)}
                    disabled={loading}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs font-medium text-slate-700 transition hover:border-navy-700/40 hover:bg-navy-50 hover:text-navy-900 disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-3xl rounded-2xl px-4 py-3.5 ${
                    msg.role === "user"
                      ? "bg-navy-900 text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-900"
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-4 text-[11px] opacity-75">
                    <span className="font-semibold uppercase tracking-wide">
                      {msg.role === "user" ? "Anda" : "Asisten Inspektorat"}
                    </span>
                    <span>{msg.timestamp}</span>
                  </div>

                  {msg.role === "user" ? (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">
                      {msg.content}
                    </p>
                  ) : (
                    <FormattedAnswer text={msg.content} />
                  )}

                  {msg.role === "assistant" &&
                    msg.references &&
                    msg.references.length > 0 && (
                      <div className="mt-4 border-t border-slate-200 pt-3">
                        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>
                            Referensi Sumber Resmi ({msg.references.length})
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {msg.references.map((ref) => (
                            <div
                              key={ref.chunkId}
                              className="rounded-xl border border-slate-200 bg-white p-2.5 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-1.5 font-semibold text-navy-900">
                                  <FileText className="h-3.5 w-3.5 shrink-0 text-navy-700" />
                                  <span className="line-clamp-1">
                                    {ref.title}
                                  </span>
                                </div>
                                <span className="shrink-0 rounded bg-navy-50 px-1.5 py-0.5 text-[10px] font-semibold text-navy-800">
                                  {(ref.similarityScore * 100).toFixed(0)}%
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] text-slate-600">
                                {ref.documentNumber} • v{ref.version} •{" "}
                                {ref.section}
                                {ref.pageNumber !== null
                                  ? ` • Hal. ${ref.pageNumber}`
                                  : ""}
                              </p>
                              <p className="mt-1 line-clamp-2 text-[11px] italic text-slate-500">
                                &ldquo;{ref.excerpt}&rdquo;
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-start">
              <div className="inline-flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-navy-900">
                <Loader2 className="h-4 w-4 animate-spin text-navy-700" />
                <span>
                  Menelusuri basis pengetahuan resmi &amp; menyusun jawaban...
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Error & Composer Footer */}
        <div className="border-t border-slate-200 bg-slate-50/60 p-3.5 sm:p-4">
          {error && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="font-semibold text-rose-700 hover:underline"
              >
                Tutup
              </button>
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="flex items-end gap-2.5">
            <div className="flex-1">
              <label htmlFor="chat-question" className="sr-only">
                Pertanyaan Anda
              </label>
              <textarea
                id="chat-question"
                rows={2}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                maxLength={1500}
                placeholder={
                  mode === "internal"
                    ? "Tulis pertanyaan SOP, regulasi internal, administrasi ASN, atau template LHP..."
                    : "Tulis pertanyaan seputar pelayanan publik, syarat, alur, atau pengaduan..."
                }
                className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading || question.trim().length < 2}
              className="inline-flex h-[46px] shrink-0 items-center gap-2 rounded-xl bg-navy-900 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">Kirim</span>
            </button>
          </form>

          <p className="mt-2 text-[11px] text-slate-500">
            Riwayat percakapan bersifat sementara di sesi peramban ini dan tidak
            disimpan ke basis data eksternal. Jawaban hanya bersumber dari
            dokumen berstatus <strong>Published</strong>.
          </p>
        </div>
      </div>
    </div>
  );
}
