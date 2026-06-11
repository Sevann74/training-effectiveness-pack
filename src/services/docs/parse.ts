// Unified document parser for PDF, DOCX, PPTX.
// Returns plain-text sections that the AI uses as the only source of truth
// when generating the course (no new content beyond what's here).

import JSZip from 'jszip';
import mammoth from 'mammoth';

export interface DocSection {
  heading?: string;
  text: string;
}

export interface ParsedDocument {
  filename: string;
  kind: 'pdf' | 'docx' | 'pptx' | 'text';
  inferredTitle: string;
  sections: DocSection[];
  rawText: string; // joined plain text (cap to keep prompt size sane)
  meta?: { pageCount?: number; slideCount?: number };
}

const MAX_TEXT_CHARS = 60_000; // hard cap to keep prompts well within context

export async function parseDocument(file: File): Promise<ParsedDocument> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const filename = file.name;
  const inferredTitle = filename.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();

  let parsed: Omit<ParsedDocument, 'filename' | 'inferredTitle' | 'rawText'>;

  if (ext === 'pdf') parsed = await parsePdf(file);
  else if (ext === 'docx') parsed = await parseDocx(file);
  else if (ext === 'pptx') parsed = await parsePptx(file);
  else if (ext === 'txt' || ext === 'md') parsed = await parseTxt(file);
  else throw new Error(`Unsupported file type: .${ext}. Please upload PDF, DOCX, PPTX, TXT or MD.`);

  // Build joined raw text (capped)
  let rawText = parsed.sections
    .map((s) => (s.heading ? `## ${s.heading}\n${s.text}` : s.text))
    .join('\n\n')
    .trim();
  if (rawText.length > MAX_TEXT_CHARS) {
    rawText = rawText.slice(0, MAX_TEXT_CHARS) + '\n\n[…content truncated…]';
  }

  return { filename, inferredTitle, rawText, ...parsed };
}

// ============================================================
// PDF
// ============================================================
async function parsePdf(file: File): Promise<Omit<ParsedDocument, 'filename' | 'inferredTitle' | 'rawText'>> {
  // Dynamic import so PDF.js isn't loaded for non-PDF flows
  const pdfjs: any = await import('pdfjs-dist');
  // Use the bundled worker (Vite-friendly URL import)
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const buf = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: buf }).promise;
  const pageCount = pdf.numPages;
  const sections: DocSection[] = [];

  for (let p = 1; p <= pageCount; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const text = tc.items
      .map((it: any) => (typeof it.str === 'string' ? it.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) sections.push({ heading: `Page ${p}`, text });
  }

  return { kind: 'pdf', sections, meta: { pageCount } };
}

// ============================================================
// DOCX
// ============================================================
async function parseDocx(file: File): Promise<Omit<ParsedDocument, 'filename' | 'inferredTitle' | 'rawText'>> {
  const buf = await file.arrayBuffer();
  // mammoth gives us HTML — we extract headings + paragraphs as sections
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer: buf });

  const doc = new DOMParser().parseFromString(html, 'text/html');
  const sections: DocSection[] = [];
  let current: DocSection | null = null;

  doc.body.childNodes.forEach((node) => {
    if (!(node instanceof HTMLElement)) return;
    const tag = node.tagName.toLowerCase();
    const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) return;

    if (/^h[1-6]$/.test(tag)) {
      if (current) sections.push(current);
      current = { heading: text, text: '' };
    } else {
      if (!current) current = { text: '' };
      current.text += (current.text ? '\n' : '') + text;
    }
  });
  if (current) sections.push(current);

  // Fallback: nothing extracted
  if (sections.length === 0) {
    const all = (doc.body.textContent || '').trim();
    if (all) sections.push({ text: all });
  }

  return { kind: 'docx', sections };
}

// ============================================================
// PPTX (parse slide XML directly)
// ============================================================
async function parsePptx(file: File): Promise<Omit<ParsedDocument, 'filename' | 'inferredTitle' | 'rawText'>> {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);

  // Slide files: ppt/slides/slide1.xml, slide2.xml, ...
  const slideFiles = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)\.xml/)![1], 10);
      const nb = parseInt(b.match(/slide(\d+)\.xml/)![1], 10);
      return na - nb;
    });

  const sections: DocSection[] = [];
  for (let i = 0; i < slideFiles.length; i++) {
    const xml = await zip.files[slideFiles[i]].async('string');
    // Extract <a:t>...</a:t> text runs
    const matches = xml.match(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g) || [];
    const lines = matches
      .map((m) => m.replace(/<a:t[^>]*>/, '').replace(/<\/a:t>$/, ''))
      .map((t) => decodeXmlEntities(t).trim())
      .filter(Boolean);

    if (!lines.length) continue;
    const heading = lines[0].length < 120 ? lines[0] : `Slide ${i + 1}`;
    const body = lines.slice(heading === lines[0] ? 1 : 0).join('\n');
    sections.push({ heading: `Slide ${i + 1}: ${heading}`, text: body });
  }

  return { kind: 'pptx', sections, meta: { slideCount: slideFiles.length } };
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

// ============================================================
// TXT / MD
// ============================================================
async function parseTxt(file: File): Promise<Omit<ParsedDocument, 'filename' | 'inferredTitle' | 'rawText'>> {
  const text = await file.text();
  // Split on markdown-ish headings
  const blocks = text.split(/\n(?=#{1,6}\s)/);
  const sections: DocSection[] = blocks
    .map((b) => {
      const headingMatch = b.match(/^#{1,6}\s+(.+?)\n([\s\S]*)/);
      if (headingMatch) return { heading: headingMatch[1].trim(), text: headingMatch[2].trim() };
      return { text: b.trim() };
    })
    .filter((s) => s.text || s.heading);

  return { kind: 'text', sections };
}
