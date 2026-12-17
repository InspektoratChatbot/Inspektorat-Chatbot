import { CHUNK_OVERLAP_TOKENS, CHUNK_TARGET_TOKENS } from "@/lib/config";

export interface RawChunkDraft {
  content: string;
  section: string;
  pageNumber: number | null;
  tokenCount: number;
  chunkIndex: number;
}

export function estimateTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  // Estimasi token berbasis panjang karakter (~4 karakter per token untuk teks Bahasa Indonesia/Inggris)
  return Math.ceil(trimmed.length / 4);
}

export function cleanDocumentText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    // Normalisasi spasi berlebih namun pertahankan break baris dan form feed (\f)
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const HEADING_PATTERNS = [
  /^#{1,4}\s+(.+)$/,
  /^(BAB\s+[IVXLCDM0-9]+(?:\s*[:.-]\s*.*)?)$/i,
  /^(Pasal\s+\d+(?:\s*[:.-]\s*.*)?)$/i,
  /^(Bagian\s+(?:Kesatu|Kedua|Ketiga|Keempat|Kelima|\d+|[A-Z])(?:\s*[:.-]\s*.*)?)$/i,
  /^(\[SHEET:\s*.+\])$/i,
];

const PAGE_MARKER_REGEX = /^(?:\f|\[HALAMAN\s+(\d+)\]|---\s*Halaman\s+(\d+)\s*---)$/i;

function detectHeading(line: string): string | null {
  const trimmed = line.trim();
  for (const pattern of HEADING_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) {
      return (match[1] ?? trimmed).replace(/^#+\s*/, "").trim();
    }
  }
  return null;
}

interface TextBlock {
  text: string;
  section: string;
  pageNumber: number | null;
}

function splitIntoStructuredBlocks(cleanedText: string): TextBlock[] {
  const lines = cleanedText.split("\n");
  const blocks: TextBlock[] = [];

  let currentSection = "Umum";
  let currentPage: number | null = null;
  let buffer: string[] = [];

  const flushBuffer = () => {
    const joined = buffer.join("\n").trim();
    if (joined) {
      blocks.push({
        text: joined,
        section: currentSection,
        pageNumber: currentPage,
      });
    }
    buffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (line.includes("\f")) {
      const parts = line.split("\f");
      for (let i = 0; i < parts.length; i++) {
        if (i > 0) {
          flushBuffer();
          currentPage = (currentPage ?? 1) + 1;
        }
        const sub = parts[i].trim();
        if (sub) {
          const heading = detectHeading(sub);
          if (heading) {
            flushBuffer();
            currentSection = heading;
          }
          buffer.push(sub);
        }
      }
      continue;
    }

    const pageMatch = line.match(PAGE_MARKER_REGEX);
    if (pageMatch) {
      flushBuffer();
      const parsedPage = Number(pageMatch[1] ?? pageMatch[2]);
      if (Number.isFinite(parsedPage) && parsedPage > 0) {
        currentPage = parsedPage;
      }
      continue;
    }

    if (!line) {
      flushBuffer();
      continue;
    }

    const heading = detectHeading(line);
    if (heading) {
      flushBuffer();
      currentSection = heading;
      buffer.push(line);
      continue;
    }

    buffer.push(line);
  }

  flushBuffer();
  return blocks;
}

function takeTailOverlap(text: string, overlapTokens: number): string {
  if (overlapTokens <= 0 || !text) return "";
  const targetChars = overlapTokens * 4;
  if (text.length <= targetChars) return text;

  const sliceStart = text.length - targetChars;
  // Cari batas spasi terdekat agar tidak memotong kata di tengah
  const nextSpace = text.indexOf(" ", sliceStart);
  if (nextSpace !== -1 && nextSpace < text.length - 10) {
    return text.slice(nextSpace + 1).trim();
  }
  return text.slice(sliceStart).trim();
}

function splitOversizedBlock(
  block: TextBlock,
  targetTokens: number,
  overlapTokens: number
): TextBlock[] {
  if (estimateTokens(block.text) <= targetTokens) {
    return [block];
  }

  const sentences = block.text.split(/(?<=[.!?])\s+/);
  const result: TextBlock[] = [];
  let current = "";

  for (const sentence of sentences) {
    // Jika satu kalimat sangat panjang melebihi targetTokens, potong berdasarkan kata
    if (estimateTokens(sentence) > targetTokens) {
      if (current.trim()) {
        result.push({
          text: current.trim(),
          section: block.section,
          pageNumber: block.pageNumber,
        });
        current = "";
      }
      const words = sentence.split(/\s+/);
      let wordBuf = "";
      for (const word of words) {
        const candidate = wordBuf ? `${wordBuf} ${word}` : word;
        if (estimateTokens(candidate) > targetTokens && wordBuf) {
          result.push({
            text: wordBuf.trim(),
            section: block.section,
            pageNumber: block.pageNumber,
          });
          const overlap = takeTailOverlap(wordBuf, overlapTokens);
          wordBuf = overlap ? `${overlap} ${word}` : word;
        } else {
          wordBuf = candidate;
        }
      }
      if (wordBuf.trim()) {
        current = wordBuf.trim();
      }
      continue;
    }

    const candidate = current ? `${current} ${sentence}` : sentence;
    if (estimateTokens(candidate) > targetTokens && current) {
      result.push({
        text: current.trim(),
        section: block.section,
        pageNumber: block.pageNumber,
      });
      const overlap = takeTailOverlap(current, overlapTokens);
      current = overlap ? `${overlap} ${sentence}` : sentence;
    } else {
      current = candidate;
    }
  }

  if (current.trim()) {
    result.push({
      text: current.trim(),
      section: block.section,
      pageNumber: block.pageNumber,
    });
  }

  return result;
}

export function chunkStructuredDocument(
  rawText: string,
  options?: {
    targetTokens?: number;
    overlapTokens?: number;
  }
): RawChunkDraft[] {
  const targetTokens = options?.targetTokens ?? CHUNK_TARGET_TOKENS;
  const overlapTokens = options?.overlapTokens ?? CHUNK_OVERLAP_TOKENS;

  const cleaned = cleanDocumentText(rawText);
  if (!cleaned) return [];

  const structuredBlocks = splitIntoStructuredBlocks(cleaned);
  const normalizedBlocks = structuredBlocks.flatMap((block) =>
    splitOversizedBlock(block, targetTokens, overlapTokens)
  );

  const chunks: RawChunkDraft[] = [];
  let accText = "";
  let accSection = normalizedBlocks[0]?.section ?? "Umum";
  let accPage = normalizedBlocks[0]?.pageNumber ?? null;

  for (const block of normalizedBlocks) {
    if (!accText) {
      accText = block.text;
      accSection = block.section;
      accPage = block.pageNumber;
      continue;
    }

    const candidate = `${accText}\n\n${block.text}`;
    if (estimateTokens(candidate) <= targetTokens) {
      accText = candidate;
      // Pertahankan section terbaru jika sebelumnya masih Umum
      if (accSection === "Umum" && block.section !== "Umum") {
        accSection = block.section;
      }
      if (accPage === null && block.pageNumber !== null) {
        accPage = block.pageNumber;
      }
    } else {
      chunks.push({
        content: accText.trim(),
        section: accSection,
        pageNumber: accPage,
        tokenCount: estimateTokens(accText),
        chunkIndex: chunks.length,
      });

      const overlap = takeTailOverlap(accText, overlapTokens);
      accText = overlap ? `${overlap}\n\n${block.text}` : block.text;
      accSection = block.section;
      accPage = block.pageNumber;
    }
  }

  if (accText.trim()) {
    chunks.push({
      content: accText.trim(),
      section: accSection,
      pageNumber: accPage,
      tokenCount: estimateTokens(accText),
      chunkIndex: chunks.length,
    });
  }

  return chunks;
}
