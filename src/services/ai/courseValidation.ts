// Deterministic (code-based) quality checks for a generated course.
// These run AFTER generation and never call the model. They catch the
// structural failures that an AI self-review tends to miss or overclaim:
// empty screens, interaction screens missing their interaction, tables dumped
// as paragraphs, broken quiz questions, quiz items not traceable to taught
// content, and dropped compliance-critical qualifiers.

import type { Block, CourseProject, Screen } from '@/models/types';
import { PROTECTED_QUALIFIERS, type SourceModel } from '@/services/ai/sourceModel';

export type ValidationSeverity = 'error' | 'warning';

export interface CourseValidationIssue {
  severity: ValidationSeverity;
  category: string;
  screenTitle?: string;
  message: string;
}

const QUIZ_SCREEN_TYPES = new Set(['knowledgeCheck', 'finalQuiz']);

export function validateCourse(
  project: CourseProject,
  options?: { sourceModel?: SourceModel | null },
): CourseValidationIssue[] {
  const issues: CourseValidationIssue[] = [];
  const taught = taughtCourseText(project.screens);

  project.screens.forEach((screen) => {
    checkEmptyContent(screen, issues);
    checkInteractionElements(screen, issues);
    checkTablesAsParagraphs(screen, issues);
    checkDuplicateTitleHeading(screen, issues);
    checkQuizQuestions(screen, taught, issues);
  });

  checkSourceQualifierCoverage(taught, options?.sourceModel, issues);

  return issues;
}

export function summarizeValidation(issues: CourseValidationIssue[]): string[] {
  if (!issues.length) return ['All automated quality checks passed.'];
  return issues.map((issue) => `${issue.severity === 'error' ? 'Error' : 'Warning'}${issue.screenTitle ? ` — ${issue.screenTitle}` : ''}: ${issue.message}`);
}

// ---- individual checks --------------------------------------------------

function checkEmptyContent(screen: Screen, issues: CourseValidationIssue[]): void {
  if (QUIZ_SCREEN_TYPES.has(screen.type)) return;
  const meaningful = screen.blocks.filter((block) => blockToText(block).trim().length > 0
    || ['image', 'video', 'table', 'cards', 'steps', 'accordion', 'tabs', 'slideCanvas'].includes(block.type));
  if (!meaningful.length) {
    issues.push({
      severity: 'error',
      category: 'empty-screen',
      screenTitle: screen.title,
      message: 'Screen has no learner-facing content blocks.',
    });
  }
}

function checkInteractionElements(screen: Screen, issues: CourseValidationIssue[]): void {
  const has = (type: string) => screen.blocks.some((block) => block.type === type);
  const count = (type: string) => screen.blocks
    .filter((block) => block.type === type)
    .reduce((sum, block) => sum + itemCount(block), 0);

  switch (screen.type) {
    case 'flipCards':
      if (!has('cards')) flag(issues, 'error', screen, 'Flip-cards screen is missing its cards block.');
      else if (count('cards') < 3) flag(issues, 'warning', screen, `Flip-cards screen has only ${count('cards')} card(s); aim for 3+.`);
      break;
    case 'scenario':
      if (!has('cards')) flag(issues, 'warning', screen, 'Scenario screen has no choice cards — it reads as plain content, not a decision activity.');
      break;
    case 'branchingChoice':
      if (!has('cards')) flag(issues, 'warning', screen, 'Branching-choice screen has no choice cards — no real branch was generated.');
      else if (count('cards') < 2) flag(issues, 'warning', screen, 'Branching-choice screen has fewer than 2 choices.');
      break;
    case 'processSteps':
      if (!has('steps')) flag(issues, 'error', screen, 'Process-steps screen is missing its steps block.');
      else if (count('steps') < 3) flag(issues, 'warning', screen, `Process-steps screen has only ${count('steps')} step(s); aim for 3+.`);
      break;
    case 'accordion':
      if (!has('accordion')) flag(issues, 'error', screen, 'Accordion screen is missing its accordion block.');
      break;
    case 'tabs':
      if (!has('tabs')) flag(issues, 'error', screen, 'Tabs screen is missing its tabs block.');
      break;
    default:
      break;
  }
}

function checkTablesAsParagraphs(screen: Screen, issues: CourseValidationIssue[]): void {
  screen.blocks.forEach((block) => {
    if (block.type !== 'paragraph') return;
    const text = String((block.data as Record<string, unknown>).text || '');
    const pipeCells = (text.match(/\|/g) || []).length;
    const tabCells = (text.match(/\t/g) || []).length;
    if (pipeCells >= 2 || tabCells >= 2) {
      flag(issues, 'warning', screen, 'A paragraph appears to contain tabular data (pipes/tabs). Convert it to a table or list block.');
    }
  });
}

function checkDuplicateTitleHeading(screen: Screen, issues: CourseValidationIssue[]): void {
  const titleNorm = normalize(screen.title);
  if (!titleNorm) return;
  screen.blocks.forEach((block) => {
    if (block.type !== 'heading') return;
    if (normalize(String((block.data as Record<string, unknown>).text || '')) === titleNorm) {
      flag(issues, 'warning', screen, 'A heading block duplicates the screen title.');
    }
  });
}

function checkQuizQuestions(screen: Screen, taught: string, issues: CourseValidationIssue[]): void {
  const questions = screen.quizQuestions || [];
  if (QUIZ_SCREEN_TYPES.has(screen.type) && !questions.length) {
    flag(issues, 'warning', screen, 'Quiz screen has no questions.');
    return;
  }

  questions.forEach((question, index) => {
    const label = `Q${index + 1}`;
    if (['multipleChoice', 'multipleResponse', 'trueFalse'].includes(question.type)) {
      const options = question.options || [];
      if (options.length < 2) {
        flag(issues, 'error', screen, `${label} has fewer than 2 answer options.`);
      }
      if (!options.some((option) => option.isCorrect)) {
        flag(issues, 'error', screen, `${label} has no correct answer marked.`);
      }
    }
    // Traceability: a question should test something the learner was taught.
    if (screen.type === 'finalQuiz') {
      const terms = distinctiveTerms(question.text);
      if (terms.length && !terms.some((term) => taught.includes(term))) {
        flag(issues, 'warning', screen, `${label} tests terms that do not appear in any taught screen.`);
      }
    }
  });
}

function checkSourceQualifierCoverage(
  taught: string,
  sourceModel: SourceModel | null | undefined,
  issues: CourseValidationIssue[],
): void {
  if (!sourceModel) return;
  const present = new Set<string>();
  PROTECTED_QUALIFIERS.forEach((qualifier) => {
    const lower = qualifier.toLowerCase();
    if (sourceModel.protectedQualifiers.includes(qualifier) && !taught.includes(lower)) {
      present.add(qualifier);
    }
  });
  present.forEach((qualifier) => {
    issues.push({
      severity: 'warning',
      category: 'qualifier-coverage',
      message: `Compliance qualifier "${qualifier}" is in the source but not present in any taught screen.`,
    });
  });
}

// ---- helpers ------------------------------------------------------------

function flag(issues: CourseValidationIssue[], severity: ValidationSeverity, screen: Screen, message: string): void {
  issues.push({ severity, category: 'screen', screenTitle: screen.title, message });
}

function itemCount(block: Block): number {
  const data = block.data as Record<string, unknown>;
  return Array.isArray(data.items) ? data.items.length : 0;
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
}

function distinctiveTerms(value: string): string[] {
  const stop = new Set(['which', 'these', 'their', 'there', 'about', 'would', 'should', 'before', 'after', 'where', 'when', 'what', 'following', 'because']);
  return [...new Set((value.toLowerCase().match(/[a-z]{5,}/g) || []).filter((term) => !stop.has(term)))].slice(0, 8);
}

function taughtCourseText(screens: Screen[]): string {
  return screens
    .filter((screen) => screen.type !== 'finalQuiz')
    .map((screen) => [screen.title, screen.blocks.map(blockToText).join('\n')].join('\n'))
    .join('\n\n')
    .toLowerCase();
}

function blockToText(block: Block): string {
  const data = block.data as Record<string, unknown>;
  switch (block.type) {
    case 'heading':
    case 'paragraph':
    case 'callout':
    case 'warning':
    case 'note':
      return [data.title, data.text].filter((value): value is string => typeof value === 'string').join(': ');
    case 'bulletList':
    case 'numberedList':
      return asStringArray(data.items).join('\n');
    case 'accordion':
      return asRecordArray(data.items).map((item) => `${str(item.title)}: ${str(item.content)}`).join('\n');
    case 'tabs':
      return asRecordArray(data.items).map((item) => `${str(item.label)}: ${str(item.content)}`).join('\n');
    case 'cards':
      return asRecordArray(data.items).map((item) => `${str(item.front)}: ${str(item.back)}`).join('\n');
    case 'steps':
      return asRecordArray(data.items).map((item) => `${str(item.title)}: ${str(item.description)}`).join('\n');
    case 'table':
      return [asStringArray(data.headers).join(' '), asRecordArray(data.rows).map((row) => String(row)).join(' ')].join(' ');
    default:
      return '';
  }
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function asRecordArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object')
    : [];
}
