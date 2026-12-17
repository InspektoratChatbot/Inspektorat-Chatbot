import fs from "node:fs/promises";
import path from "node:path";
import type { DocumentFormat, DocumentMetadata } from "@/types/knowledge";

export interface ParsedDocumentResult {
  text: string;
  usedOcr: boolean;
  warnings: string[];
}

function stripYamlFrontmatter(markdown: string): string {
  const normalized = markdown.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return normalized;
  }
  const endIdx = normalized.indexOf("\n---\n", 4);
  if (endIdx === -1) {
    return normalized;
  }
  return normalized.slice(endIdx + 5).trimStart();
}

export async function parseMarkdownBuffer(buffer: Buffer): Promise<string> {
  return stripYamlFrontmatter(buffer.toString("utf8"));
}

export async function parseTxtBuffer(buffer: Buffer): Promise<string> {
  return buffer.toString("utf8");
}

export async function parseDocxBuffer(buffer: Buffer): Promise<string> {
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ buffer });
  return result.value ?? "";
}

export async function parseXlsxBuffer(buffer: Buffer): Promise<string> {
  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

  const sections: string[] = [];
  workbook.eachSheet((worksheet) => {
    const lines: string[] = [`[SHEET: ${worksheet.name}]`];
    worksheet.eachRow({ includeEmpty: false }, (row) => {
      const values = Array.isArray(row.values) ? row.values.slice(1) : [];
      const cells = values
        .map((val) => {
          if (val === null || val === undefined) return "";
          if (typeof val === "object" && "text" in val) {
            return String((val as { text: unknown }).text ?? "");
          }
          if (typeof val === "object" && "result" in val) {
            return String((val as { result: unknown }).result ?? "");
          }
          return String(val);
        })
        .map((s) => s.trim());

      if (cells.some((c) => c.length > 0)) {
        lines.push(cells.join(" | "));
      }
    });
    if (lines.length > 1) {
      sections.push(lines.join("\n"));
    }
  });

  return sections.join("\n\n");
}

export async function parsePdfBuffer(buffer: Buffer): Promise<{
  text: string;
  numPages: number;
}> {
  const pdfParseModule = await import("pdf-parse");
  const pdfParse = (
    "default" in pdfParseModule ? pdfParseModule.default : pdfParseModule
  ) as (
    dataBuffer: Buffer,
    options?: {
      pagerender?: (pageData: {
        pageIndex: number;
        getTextContent: () => Promise<{ items: Array<{ str?: string }> }>;
      }) => Promise<string>;
    }
  ) => Promise<{ text: string; numpages: number }>;

  // Konversi ke Uint8Array murni (bukan Node Buffer) agar pdf.js v1 membaca byte offset secara akurat
  const pdfBytes = Uint8Array.from(buffer) as unknown as Buffer;

  const data = await pdfParse(pdfBytes, {
    pagerender: async (pageData) => {
      const content = await pageData.getTextContent();
      const strings = content.items
        .map((item) => item.str ?? "")
        .filter(Boolean);
      const pageNum = pageData.pageIndex + 1;
      return `[HALAMAN ${pageNum}]\n${strings.join(" ")}\n`;
    },
  });

  return {
    text: data.text ?? "",
    numPages: data.numpages ?? 0,
  };
}

/**
 * Menjalankan OCR offline pada berkas gambar halaman hasil scan (PNG/JPG/TIFF)
 * menggunakan tesseract.js. Untuk PDF hasil scan, pengguna dapat menyediakan
 * folder gambar halaman atau berkas sidecar teks OCR (.ocr.txt) hasil proses offline.
 */
export async function runOfflineImageOcr(
  imagePaths: string[],
  lang = "ind+eng"
): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(lang);
  try {
    const pages: string[] = [];
    for (let i = 0; i < imagePaths.length; i++) {
      const imgPath = imagePaths[i];
      const {
        data: { text },
      } = await worker.recognize(imgPath);
      pages.push(`[HALAMAN ${i + 1}]\n${text.trim()}`);
    }
    return pages.join("\n\n");
  } finally {
    await worker.terminate();
  }
}

export async function parseDocumentFromFile(
  doc: DocumentMetadata,
  workspaceRoot: string
): Promise<ParsedDocumentResult> {
  const absolutePath = path.resolve(workspaceRoot, doc.sourcePath);
  const warnings: string[] = [];
  const buffer = await fs.readFile(absolutePath);

  const ext = doc.format.toLowerCase() as DocumentFormat;

  if (ext === "md") {
    return {
      text: await parseMarkdownBuffer(buffer),
      usedOcr: false,
      warnings,
    };
  }

  if (ext === "txt") {
    return {
      text: await parseTxtBuffer(buffer),
      usedOcr: false,
      warnings,
    };
  }

  if (ext === "docx") {
    const text = await parseDocxBuffer(buffer);
    return { text, usedOcr: false, warnings };
  }

  if (ext === "xlsx") {
    const text = await parseXlsxBuffer(buffer);
    return { text, usedOcr: false, warnings };
  }

  if (ext === "pdf") {
    const defaultSidecar = `${absolutePath}.ocr.txt`;
    const candidateSidecar = doc.ocrTextPath
      ? path.resolve(workspaceRoot, doc.ocrTextPath)
      : defaultSidecar;

    if (doc.requiresOcr) {
      try {
        const ocrText = await fs.readFile(candidateSidecar, "utf8");
        if (ocrText.trim().length > 0) {
          warnings.push(
            `Menggunakan hasil OCR offline dari ${path.relative(workspaceRoot, candidateSidecar)}.`
          );
          return {
            text: ocrText,
            usedOcr: true,
            warnings,
          };
        }
      } catch {
        // Lanjut ke ekstraksi PDF / folder gambar halaman
      }
    }

    const pdfResult = await parsePdfBuffer(buffer);
    const cleanedLen = pdfResult.text.replace(/\[HALAMAN \d+\]/g, "").trim().length;

    if (cleanedLen >= 40 && !doc.requiresOcr) {
      return {
        text: pdfResult.text,
        usedOcr: false,
        warnings,
      };
    }

    // PDF terindikasi hasil scan atau requiresOcr=true: cek sidecar OCR atau folder gambar
    try {
      const ocrText = await fs.readFile(candidateSidecar, "utf8");
      if (ocrText.trim().length > 0) {
        warnings.push(
          `Menggunakan hasil OCR offline dari ${path.relative(workspaceRoot, candidateSidecar)}.`
        );
        return {
          text: ocrText,
          usedOcr: true,
          warnings,
        };
      }
    } catch {
      // Sidecar tidak ditemukan, cek folder gambar halaman <pdf>.pages/
    }

    const pagesDir = `${absolutePath}.pages`;
    try {
      const entries = await fs.readdir(pagesDir);
      const imageFiles = entries
        .filter((name) => /\.(png|jpe?g|tiff?)$/i.test(name))
        .sort()
        .map((name) => path.join(pagesDir, name));

      if (imageFiles.length > 0) {
        const ocrText = await runOfflineImageOcr(imageFiles);
        await fs.writeFile(candidateSidecar, ocrText, "utf8");
        warnings.push(
          `Menjalankan OCR offline pada ${imageFiles.length} halaman gambar PDF.`
        );
        return {
          text: ocrText,
          usedOcr: true,
          warnings,
        };
      }
    } catch {
      // Folder gambar halaman tidak ditemukan
    }

    if (cleanedLen > 0) {
      warnings.push(
        "Teks PDF sangat singkat dan sidecar OCR tidak tersedia; menggunakan teks PDF yang ada."
      );
      return {
        text: pdfResult.text,
        usedOcr: false,
        warnings,
      };
    }

    throw new Error(
      `PDF hasil scan (${doc.sourcePath}) tidak memiliki layer teks. Jalankan proses OCR offline untuk menghasilkan ${path.basename(defaultSidecar)} atau siapkan gambar halaman di ${path.basename(pagesDir)}/.`
    );
  }

  throw new Error(`Format dokumen tidak didukung: ${doc.format}`);
}
