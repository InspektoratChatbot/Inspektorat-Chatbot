import { z } from "zod";
import { MAX_CHAT_HISTORY_TURNS, MAX_QUESTION_LENGTH } from "@/lib/config";

export const chatHistoryTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z
    .string()
    .trim()
    .min(1)
    .max(MAX_QUESTION_LENGTH * 2),
});

export const chatRequestSchema = z.object({
  question: z
    .string({ required_error: "Pertanyaan wajib diisi." })
    .trim()
    .min(2, "Pertanyaan minimal 2 karakter.")
    .max(
      MAX_QUESTION_LENGTH,
      `Pertanyaan maksimal ${MAX_QUESTION_LENGTH} karakter.`
    ),
  mode: z.enum(["public", "internal"], {
    required_error: "Mode chatbot wajib dipilih.",
  }),
  history: z
    .array(chatHistoryTurnSchema)
    .max(MAX_CHAT_HISTORY_TURNS * 2)
    .optional()
    .default([]),
});

export const loginRequestSchema = z.object({
  username: z.string().trim().min(2, "Username wajib diisi.").max(80),
  password: z.string().min(4, "Password wajib diisi.").max(128),
});

export const manifestDocumentSchema = z.object({
  documentId: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Document ID hanya boleh alfanumerik, - dan _"),
  title: z.string().trim().min(3).max(200),
  category: z.enum([
    "sop",
    "regulasi",
    "administrasi",
    "template",
    "pelayanan",
    "faq",
  ]),
  accessMode: z.enum(["public", "internal"]),
  documentNumber: z.string().trim().min(1).max(120),
  version: z.string().trim().min(1).max(32),
  effectiveDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal berlaku harus format YYYY-MM-DD"),
  status: z.enum(["Published", "Draft", "Archived"]),
  unitKerja: z.string().trim().min(2).max(120),
  sourcePath: z.string().trim().min(3).max(260),
  format: z.enum(["md", "txt", "pdf", "docx", "xlsx"]),
  requiresOcr: z.boolean().optional(),
  ocrTextPath: z.string().trim().optional(),
  updatedAt: z.string().trim().min(4).max(40),
  description: z.string().trim().max(500).optional(),
});

export const knowledgeManifestSchema = z.object({
  manifestVersion: z.string().trim().min(1),
  updatedAt: z.string().trim().min(4),
  documents: z.array(manifestDocumentSchema).min(1),
});

export function sanitizeUserText(input: string): string {
  // Remove control characters except newlines and tabs
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}
