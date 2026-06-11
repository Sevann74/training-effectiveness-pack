import JSZip from 'jszip';
import { v4 as uuid } from 'uuid';
import type { OptimizationInputKind, OptimizationInputSource } from '@/models/types';

const MAX_RAW_TEXT_CHARS = 60_000;
const MAX_ROWS = 500;

const KIND_LABELS: Record<OptimizationInputKind, string> = {
  sourceCourse: 'Course Source',
  competencyFramework: 'Competency Framework',
  lmsPerformance: 'LMS Performance Data',
  auditFindings: 'Audit Findings',
  capaTrends: 'CAPA Trends',
  incidentReports: 'Incident Reports',
  managerFeedback: 'Manager Feedback',
  other: 'Other Evidence',
};

export async function parseOptimizationFile(
  file: File,
  kind: OptimizationInputKind,
): Promise<OptimizationInputSource> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  let rows: Record<string, string>[] | undefined;
  let rawText = '';

  if (ext === 'xlsx') {
    const table = await parseXlsx(file);
    rows = table.rows;
    rawText = rowsToText(table.rows);
  } else if (ext === 'csv' || ext === 'tsv') {
    const text = await file.text();
    rows = parseDelimitedRows(text, ext === 'tsv' ? '\t' : undefined);
    rawText = rowsToText(rows);
  } else if (ext === 'json') {
    const text = await file.text();
    rawText = jsonToReadableText(text);
  } else if (['txt', 'md'].includes(ext)) {
    rawText = await file.text();
  } else {
    throw new Error(`Unsupported optimization input: .${ext}. Use CSV, TSV, XLSX, JSON, TXT, or MD.`);
  }

  rawText = normalizeText(rawText).slice(0, MAX_RAW_TEXT_CHARS);
  if (!rawText) throw new Error(`No readable text found in ${file.name}.`);

  return {
    id: uuid(),
    kind,
    label: KIND_LABELS[kind],
    filename: file.name,
    summary: buildSummary(rawText, rows),
    rawText,
    rows,
    createdAt: new Date().toISOString(),
  };
}

function buildSummary(rawText: string, rows?: Record<string, string>[]): string {
  if (rows?.length) {
    const headers = Object.keys(rows[0] || {}).slice(0, 8);
    return `${rows.length} rows; columns: ${headers.join(', ')}`;
  }
  const words = rawText.split(/\s+/).filter(Boolean).length;
  return `${words} words of unstructured evidence`;
}

function normalizeText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[ \f\v]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function jsonToReadableText(text: string): string {
  try {
    const parsed = JSON.parse(text);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return text;
  }
}

function rowsToText(rows: Record<string, string>[]): string {
  return rows
    .slice(0, MAX_ROWS)
    .map((row, idx) => {
      const fields = Object.entries(row)
        .filter(([, value]) => value.trim())
        .map(([key, value]) => `${key}: ${value}`)
        .join('; ');
      return `Row ${idx + 1}: ${fields}`;
    })
    .filter((line) => line.replace(/^Row \d+:\s*/, '').trim())
    .join('\n');
}

function parseDelimitedRows(text: string, forcedDelimiter?: string): Record<string, string>[] {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter((line) => line.trim());
  if (!lines.length) return [];

  const delimiter = forcedDelimiter || detectDelimiter(lines[0]);
  const rows = lines.map((line) => parseDelimitedLine(line, delimiter));
  const headers = rows[0].map((h, idx) => h.trim() || `Column ${idx + 1}`);

  return rows.slice(1, MAX_ROWS + 1).map((cells) => {
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = (cells[idx] || '').trim();
    });
    return row;
  });
}

function detectDelimiter(headerLine: string): string {
  const candidates = [',', '\t', ';', '|'];
  return candidates
    .map((delimiter) => ({ delimiter, count: parseDelimitedLine(headerLine, delimiter).length }))
    .sort((a, b) => b.count - a.count)[0].delimiter;
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const next = line[i + 1];

    if (char === '"' && inQuotes && next === '"') {
      current += '"';
      i++;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === delimiter && !inQuotes) {
      cells.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  cells.push(current);
  return cells;
}

async function parseXlsx(file: File): Promise<{ rows: Record<string, string>[] }> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const sheetPath = Object.keys(zip.files)
    .filter((path) => /^xl\/worksheets\/sheet\d+\.xml$/.test(path))
    .sort()[0];

  if (!sheetPath) throw new Error('No worksheet found in XLSX file.');

  const sharedStrings = await readSharedStrings(zip);
  const sheetXml = await zip.files[sheetPath].async('string');
  const doc = new DOMParser().parseFromString(sheetXml, 'application/xml');
  const rows = Array.from(doc.querySelectorAll('sheetData row')).map((rowEl) => {
    const values: Record<number, string> = {};
    Array.from(rowEl.querySelectorAll('c')).forEach((cellEl) => {
      const ref = cellEl.getAttribute('r') || '';
      const colIndex = columnRefToIndex(ref.replace(/\d+/g, ''));
      const type = cellEl.getAttribute('t');
      const valueEl = cellEl.querySelector('v');
      const inlineText = Array.from(cellEl.querySelectorAll('is t')).map((t) => t.textContent || '').join('');
      let value = valueEl?.textContent || inlineText || '';
      if (type === 's') value = sharedStrings[Number(value)] || '';
      values[colIndex] = decodeXml(value).trim();
    });
    return values;
  });

  if (!rows.length) return { rows: [] };

  const headerMap = rows[0];
  const maxCol = Math.max(...Object.keys(headerMap).map(Number));
  const headers = Array.from({ length: maxCol + 1 }, (_, idx) => headerMap[idx] || `Column ${idx + 1}`);

  const parsedRows = rows.slice(1, MAX_ROWS + 1).map((row) => {
    const parsed: Record<string, string> = {};
    headers.forEach((header, idx) => {
      parsed[header] = row[idx] || '';
    });
    return parsed;
  });

  return { rows: parsedRows };
}

async function readSharedStrings(zip: JSZip): Promise<string[]> {
  const file = zip.files['xl/sharedStrings.xml'];
  if (!file) return [];

  const xml = await file.async('string');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  return Array.from(doc.querySelectorAll('si')).map((si) =>
    Array.from(si.querySelectorAll('t')).map((t) => t.textContent || '').join(''),
  );
}

function columnRefToIndex(ref: string): number {
  let index = 0;
  for (let i = 0; i < ref.length; i++) {
    index = index * 26 + (ref.charCodeAt(i) - 64);
  }
  return Math.max(0, index - 1);
}

function decodeXml(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}
