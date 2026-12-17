import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { chunkStructuredDocument, estimateTokens } from "@/lib/kb/chunker";
import {
  parseDocumentFromFile,
  parseMarkdownBuffer,
  parsePdfBuffer,
  parseTxtBuffer,
  parseXlsxBuffer,
} from "@/lib/kb/parsers";
import type { DocumentMetadata } from "@/types/knowledge";

function buildValidMinimalPdf(textContent: string): Buffer {
  const escaped = textContent.replace(/[()\\]/g, "\\$&");
  const stream = `BT /F1 12 Tf 72 720 Td (${escaped}) Tj ET`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

describe("Document Parsers & Chunking Service", () => {
  it("parses Markdown and strips YAML frontmatter while keeping structure", async () => {
    const md = `---
title: Contoh SOP
---
[HALAMAN 1]
# SOP Audit
## Pasal 1: Ketentuan Umum
Isi ketentuan audit internal.`;

    const parsed = await parseMarkdownBuffer(Buffer.from(md, "utf8"));
    expect(parsed).not.toContain("title: Contoh SOP");
    expect(parsed).toContain("# SOP Audit");
    expect(parsed).toContain("Pasal 1: Ketentuan Umum");
  });

  it("parses TXT buffer cleanly", async () => {
    const txt = "Panduan Pelayanan Publik\nBiaya layanan gratis.";
    const parsed = await parseTxtBuffer(Buffer.from(txt, "utf8"));
    expect(parsed).toContain("Biaya layanan gratis.");
  });

  it("parses real XLSX workbook generated with ExcelJS", async () => {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet("Tarif Layanan");
    sheet.addRow(["Jenis Layanan", "Waktu Penyelesaian", "Biaya"]);
    sheet.addRow(["Pengaduan Masyarakat", "3 Hari Kerja", "Rp 0 (Gratis)"]);
    const buffer = Buffer.from(await wb.xlsx.writeBuffer());

    const parsed = await parseXlsxBuffer(buffer);
    expect(parsed).toContain("[SHEET: Tarif Layanan]");
    expect(parsed).toContain("Pengaduan Masyarakat | 3 Hari Kerja | Rp 0 (Gratis)");
  });

  it("parses valid PDF text layer with page markers", async () => {
    const pdfBuffer = buildValidMinimalPdf(
      "Standar Pelayanan Publik Inspektorat Daerah"
    );
    const parsed = await parsePdfBuffer(pdfBuffer);
    expect(parsed.numPages).toBe(1);
    expect(parsed.text).toContain("[HALAMAN 1]");
    expect(parsed.text).toContain("Standar Pelayanan Publik Inspektorat Daerah");
  });

  it("supports offline OCR sidecar fallback for scanned PDF", async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "insp-ocr-test-"));
    try {
      const fakePdfPath = path.join(tmpDir, "scan.pdf");
      const sidecarPath = path.join(tmpDir, "scan.pdf.ocr.txt");
      const emptyScannedPdf = buildValidMinimalPdf("");
      await fs.writeFile(fakePdfPath, emptyScannedPdf);
      await fs.writeFile(
        sidecarPath,
        "[HALAMAN 1]\nHasil OCR offline surat keputusan resmi inspektorat.",
        "utf8"
      );

      const doc: DocumentMetadata = {
        documentId: "DOC-OCR-TEST",
        title: "Dokumen Scan OCR",
        category: "regulasi",
        accessMode: "public",
        documentNumber: "SK/OCR/01",
        version: "1.0",
        effectiveDate: "2025-01-01",
        status: "Published",
        unitKerja: "Sekretariat",
        sourcePath: "scan.pdf",
        format: "pdf",
        requiresOcr: true,
        updatedAt: "2025-01-01T00:00:00Z",
      };

      const result = await parseDocumentFromFile(doc, tmpDir);
      expect(result.usedOcr).toBe(true);
      expect(result.text).toContain("Hasil OCR offline surat keputusan resmi");
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it("chunks long structured text near target ~700 tokens with overlap and preserves page/section", () => {
    const paragraph =
      "Auditor Inspektorat wajib mendokumentasikan seluruh bukti pemeriksaan secara objektif ke dalam Kertas Kerja Audit sesuai standar pengawasan intern pemerintah. ";
    const longBody = Array.from({ length: 45 }, () => paragraph).join("\n\n");
    const docText = `[HALAMAN 1]\n## Bagian Kesatu: Persiapan\n${longBody}\n\n[HALAMAN 2]\n## Pasal 5: Pelaporan\n${longBody}`;

    const chunks = chunkStructuredDocument(docText, {
      targetTokens: 700,
      overlapTokens: 100,
    });

    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks[0]?.pageNumber).toBe(1);
    expect(chunks[0]?.section).toContain("Bagian Kesatu");

    const page2Chunk = chunks.find((c) => c.pageNumber === 2);
    expect(page2Chunk).toBeDefined();
    expect(estimateTokens(chunks[0].content)).toBeLessThanOrEqual(750);
  });
});
