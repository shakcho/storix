import * as mammoth from 'mammoth';
import { logger } from '../utils/logger';

export type ImportFormat = 'docx' | 'pdf';

export interface ParsedChapter {
  title: string;
  /** HTML string, compatible with the TipTap editor (matches Chapter.content). */
  content: string;
}

export interface ParseResult {
  format: ImportFormat;
  chapters: ParsedChapter[];
  warnings: string[];
}

// pdfjs-dist v6 is ESM-only (.mjs). The backend compiles to CommonJS, where a plain
// `import()` would be downleveled to `require()` and fail on an ES module. Wrapping it in
// a `Function` keeps it a genuine dynamic import at runtime (the node-fetch-style trick).
const importEsm = new Function('specifier', 'return import(specifier)') as (
  specifier: string
) => Promise<any>;

/** Strip tags and decode the handful of entities we care about, for titles/empty checks. */
function htmlToText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Convert a DOCX buffer to HTML. Mammoth maps Word heading styles to <h1>/<h2>/<h3> and
 * preserves bold/italic/lists/links; images are inlined as base64 data URIs (accepted by
 * the TipTap Image extension).
 */
export async function parseDocx(buffer: Buffer): Promise<{ html: string; warnings: string[] }> {
  const result = await mammoth.convertToHtml({ buffer });
  const warnings = (result.messages || [])
    .filter((m) => m.type === 'warning' || m.type === 'error')
    .map((m) => m.message);
  return { html: result.value, warnings };
}

interface PdfLine {
  text: string;
  fontSize: number;
  y: number;
}

/**
 * Extract text from a PDF and infer light structure (paragraphs + headings) from font
 * sizes and vertical gaps. PDFs store layout rather than semantics, so this is best-effort.
 */
export async function parsePdf(buffer: Buffer): Promise<{ html: string; warnings: string[] }> {
  const pdfjs = await importEsm('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    isEvalSupported: false,
  }).promise;

  const htmlParts: string[] = [];
  const allFontSizes: number[] = [];
  const pageLines: PdfLine[][] = [];

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const textContent = await page.getTextContent();

    // Group text items into lines by their y position (top of page first).
    const lines: PdfLine[] = [];
    for (const item of textContent.items as any[]) {
      const str: string = item.str ?? '';
      if (!str.trim()) continue;
      const transform: number[] = item.transform || [1, 0, 0, 1, 0, 0];
      const y = transform[5] ?? 0;
      const fontSize = Math.abs(transform[3] ?? item.height ?? 12) || 12;

      const last = lines[lines.length - 1];
      if (last && Math.abs(last.y - y) < fontSize * 0.6) {
        last.text += str;
        last.fontSize = Math.max(last.fontSize, fontSize);
      } else {
        lines.push({ text: str, fontSize, y });
      }
    }

    for (const line of lines) {
      line.text = line.text.replace(/\s+/g, ' ').trim();
      if (line.text) allFontSizes.push(line.fontSize);
    }
    pageLines.push(lines.filter((l) => l.text));
  }

  const medianFontSize = median(allFontSizes) || 12;

  for (const lines of pageLines) {
    let paragraph: string[] = [];
    let prevY: number | null = null;

    const flushParagraph = () => {
      if (paragraph.length) {
        htmlParts.push(`<p>${escapeHtml(paragraph.join(' '))}</p>`);
        paragraph = [];
      }
    };

    for (const line of lines) {
      const isHeading =
        line.fontSize > medianFontSize * 1.3 && htmlToText(line.text).length <= 80;
      // A large vertical gap from the previous line starts a new paragraph.
      const gap = prevY === null ? 0 : Math.abs(prevY - line.y);
      if (prevY !== null && gap > line.fontSize * 1.8) flushParagraph();

      if (isHeading) {
        flushParagraph();
        const level = line.fontSize > medianFontSize * 1.6 ? 1 : 2;
        htmlParts.push(`<h${level}>${escapeHtml(line.text)}</h${level}>`);
      } else {
        paragraph.push(line.text);
      }
      prevY = line.y;
    }
    flushParagraph();
  }

  await doc.cleanup?.();

  const warnings = [
    'PDF formatting is approximate — text and headings are inferred from layout; exact styling (bold, italics, spacing) may not carry over.',
  ];
  return { html: htmlParts.join('\n'), warnings };
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
  }
  return sorted[mid] ?? 0;
}

/**
 * Split a document's HTML into chapters on top-level heading boundaries (<h1>, falling back
 * to <h2>). The heading text becomes the chapter title and is removed from the body. Content
 * before the first heading becomes a leading chapter. If no headings are found, the whole
 * document is returned as a single chapter.
 */
export function splitIntoChapters(html: string, fallbackTitle: string): ParsedChapter[] {
  const trimmed = html.trim();
  if (!trimmed) return [];

  const level = /<h1\b/i.test(trimmed) ? 'h1' : /<h2\b/i.test(trimmed) ? 'h2' : null;
  if (!level) {
    return [{ title: fallbackTitle, content: trimmed }];
  }

  const headingRegex = new RegExp(`<${level}[^>]*>([\\s\\S]*?)<\\/${level}>`, 'gi');
  const matches = [...trimmed.matchAll(headingRegex)];
  if (!matches.length) {
    return [{ title: fallbackTitle, content: trimmed }];
  }

  const chapters: ParsedChapter[] = [];

  const firstIndex = matches[0]?.index ?? 0;
  const preamble = trimmed.slice(0, firstIndex).trim();
  if (htmlToText(preamble)) {
    chapters.push({ title: fallbackTitle, content: preamble });
  }

  matches.forEach((match, i) => {
    const matchIndex = match.index ?? 0;
    const title = htmlToText(match[1] ?? '') || `Chapter ${chapters.length + 1}`;
    const start = matchIndex + match[0].length;
    const end = i + 1 < matches.length ? matches[i + 1]?.index ?? trimmed.length : trimmed.length;
    const content = trimmed.slice(start, end).trim();
    chapters.push({ title, content });
  });

  return chapters;
}

/**
 * Parse an uploaded manuscript buffer into chapters, based on its format.
 * When `split` is false the whole document is returned as a single chapter (used when
 * importing into one existing chapter rather than creating a multi-chapter project).
 */
export async function parseManuscript(
  buffer: Buffer,
  format: ImportFormat,
  fallbackTitle: string,
  split = true
): Promise<ParseResult> {
  try {
    const { html, warnings } =
      format === 'docx' ? await parseDocx(buffer) : await parsePdf(buffer);
    const chapters = split
      ? splitIntoChapters(html, fallbackTitle)
      : html.trim()
        ? [{ title: fallbackTitle, content: html.trim() }]
        : [];
    return { format, chapters, warnings };
  } catch (error) {
    logger.error(`Failed to parse ${format} import:`, error);
    throw new Error(`Failed to parse ${format.toUpperCase()} file`);
  }
}
