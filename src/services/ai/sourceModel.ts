// Structured "truth layer" extracted from a parsed source document.
//
// The course generator works from free-text sections. For regulated / GxP
// content that is not enough: we need to know which numbered sections exist,
// which statements are obligations ("shall", "must", "within one business
// day"), and which compliance-critical qualifiers must survive into the
// course. This module turns a ParsedDocument into that structured model so
// downstream code (coverage validation, the deterministic validator, and the
// AI critic prompt) can reason about requirements instead of raw prose.

import type { ParsedDocument } from '@/services/docs/parse';

// Compliance-critical phrases that must not be dropped or generalized away.
export const PROTECTED_QUALIFIERS: string[] = [
  'without delay',
  'where applicable',
  'within one business day',
  'within 30 calendar days',
  'within 24 hours',
  'unless approved by qa',
  'unless approved by quality assurance',
  'at minimum',
  'as applicable',
  'if applicable',
  'where required',
  'as required',
  'prior to',
];

export type StatementKind = 'shall' | 'must' | 'may' | 'should' | 'timing' | 'conditional' | 'other';

export interface SourceSectionModel {
  index: number;          // index into ParsedDocument.sections
  number?: string;        // detected section number e.g. "5.2"
  title: string;
  text: string;
  requiredStatements: string[];
  qualifiers: string[];
}

export interface SourceModel {
  sections: SourceSectionModel[];
  requiredStatements: string[];
  protectedQualifiers: string[];
  roles: string[];
  timelines: string[];
}

const SECTION_NUMBER_RE = /^\s*(\d+(?:\.\d+){0,3})[.)]?\s+(.*)$/;
const OBLIGATION_RE = /\b(shall|must|may not|must not|is required to|are required to|required to|will)\b/i;
const TIMING_RE = /\b(within\s+(?:one|two|three|\d+)\s+(?:business|calendar)?\s*days?|within\s+\d+\s*hours?|without delay|immediately|prior to|no later than)\b/i;
const CONDITIONAL_RE = /\b(where applicable|if applicable|as applicable|where required|unless|except|provided that)\b/i;

const ROLE_KEYWORDS = [
  'QA', 'Quality Assurance', 'Quality Unit', 'Supervisor', 'Manager', 'Department Head',
  'Subject Matter Expert', 'SME', 'Process Owner', 'Operator', 'Reviewer', 'Approver',
  'Site Head', 'Management', 'Auditor',
];

export function buildSourceModel(parsed: ParsedDocument): SourceModel {
  const sections: SourceSectionModel[] = parsed.sections.map((section, index) => {
    const heading = (section.heading || '').trim();
    const headingMatch = heading.match(SECTION_NUMBER_RE);
    const text = section.text || '';
    const statements = extractRequiredStatements(text);
    return {
      index,
      number: headingMatch?.[1],
      title: headingMatch ? headingMatch[2] : heading || deriveTitle(text, index),
      text,
      requiredStatements: statements,
      qualifiers: detectQualifiers(text),
    };
  });

  const allText = parsed.sections.map((section) => `${section.heading || ''}\n${section.text}`).join('\n').toLowerCase();

  return {
    sections,
    requiredStatements: unique(sections.flatMap((section) => section.requiredStatements)).slice(0, 120),
    protectedQualifiers: PROTECTED_QUALIFIERS.filter((qualifier) => allText.includes(qualifier)),
    roles: detectRoles(allText),
    timelines: detectTimelines(parsed.sections.map((s) => s.text).join('\n')),
  };
}

export function summarizeSourceModelForPrompt(model: SourceModel, maxChars = 6000): string {
  const lines: string[] = [];
  if (model.protectedQualifiers.length) {
    lines.push(`PROTECTED QUALIFIERS (must survive verbatim where used): ${model.protectedQualifiers.join('; ')}`);
  }
  if (model.roles.length) lines.push(`ROLES: ${model.roles.join('; ')}`);
  if (model.timelines.length) lines.push(`TIMELINES: ${unique(model.timelines).slice(0, 12).join('; ')}`);
  lines.push('REQUIRED STATEMENTS BY SECTION:');
  model.sections.forEach((section) => {
    if (!section.requiredStatements.length) return;
    const label = section.number ? `${section.number} ${section.title}` : section.title;
    lines.push(`- ${label}:`);
    section.requiredStatements.slice(0, 6).forEach((statement) => lines.push(`   • ${statement}`));
  });
  return lines.join('\n').slice(0, maxChars);
}

// ---- extraction helpers -------------------------------------------------

function extractRequiredStatements(text: string): string[] {
  return unique(
    splitSentences(text).filter((sentence) =>
      OBLIGATION_RE.test(sentence) || TIMING_RE.test(sentence) || CONDITIONAL_RE.test(sentence) || /\bat minimum\b/i.test(sentence),
    ),
  ).slice(0, 12);
}

function detectQualifiers(text: string): string[] {
  const lower = text.toLowerCase();
  return PROTECTED_QUALIFIERS.filter((qualifier) => lower.includes(qualifier));
}

function detectRoles(lowerText: string): string[] {
  return ROLE_KEYWORDS.filter((role) => lowerText.includes(role.toLowerCase()));
}

function detectTimelines(text: string): string[] {
  const matches: string[] = [];
  const re = new RegExp(TIMING_RE.source, 'gi');
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    matches.push(m[0].trim());
  }
  return matches;
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.;:])\s+(?=[A-Z(])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 12 && sentence.length <= 320);
}

function deriveTitle(text: string, index: number): string {
  const first = text.split(/\n+/).map((line) => line.trim()).find(Boolean);
  if (!first) return `Source Section ${index + 1}`;
  const words = first.split(/\s+/).slice(0, 8).join(' ');
  return words.length < first.length ? `${words}...` : words;
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}
