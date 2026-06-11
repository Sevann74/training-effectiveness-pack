import { v4 as uuid } from 'uuid';
import type {
  Block,
  CourseProject,
  CourseStrategySelection,
  LearningOptimizationReport,
  OptimizationInputKind,
  OptimizationInputSource,
  OptimizationRecommendation,
  Screen,
  ScreenType,
} from '@/models/types';
import type { ParsedDocument } from '@/services/docs/parse';
import { chatCompletion } from '@/services/ai/openai';
import { buildCourseFromDocument, type ContentControlMode } from '@/services/ai/courseBuilder';
import { validateCourse, summarizeValidation } from '@/services/ai/courseValidation';
import { buildSourceModel, summarizeSourceModelForPrompt, type SourceModel } from '@/services/ai/sourceModel';
import { useAIStore } from '@/store/useAIStore';

export interface OptimizationProgress {
  phase: 'analyzing' | 'generating' | 'done';
  message: string;
  current?: number;
  total?: number;
}

export interface OptimizedProjectOptions {
  generateImages?: boolean;
  includeReportScreen?: boolean;
  contentControlMode?: ContentControlMode;
  courseStrategy?: CourseStrategySelection;
  additionalGuidance?: string;
}

interface RawCompetencyGap {
  competency: string;
  currentProficiency?: string;
  expectedProficiency?: string;
  severity: 'low' | 'medium' | 'high';
  evidence: string[];
}

interface RawFinding {
  title: string;
  observation: string;
  evidence: string;
  relatedCompetencies: string[];
  sourceKinds: OptimizationInputKind[];
  severity: 'low' | 'medium' | 'high';
}

interface RawRecommendation {
  priority: 'low' | 'medium' | 'high';
  actionType: 'add' | 'revise' | 'remove' | 'reinforce' | 'assess';
  interactionType?: ScreenType;
  targetScreenTitle?: string;
  observedIssue: string;
  evidence: string;
  competencyFocus: string[];
  suggestedImprovement: string;
  rationale: string;
  confidence: 'low' | 'medium' | 'high';
}

interface RawReport {
  title: string;
  executiveSummary: string;
  inputSummary: string[];
  weakCompetencies: RawCompetencyGap[];
  findings: RawFinding[];
  recommendations: RawRecommendation[];
}

const SCREEN_TYPES: ScreenType[] = [
  'content',
  'accordion',
  'tabs',
  'flipCards',
  'processSteps',
  'scenario',
  'branchingChoice',
  'knowledgeCheck',
  'summary',
];

const OPTIMIZATION_RULE = `Use the uploaded evidence and the current course/source only. Do not invent performance metrics, audit issues, competencies, learner behaviors, regulations, requirements, responsibilities, process steps, or examples. If evidence is weak or ambiguous, say so and lower confidence.`;

export async function analyzeOptimizationInputs(opts: {
  project: CourseProject | null;
  sourceDocument: ParsedDocument | null;
  inputs: OptimizationInputSource[];
  onProgress: (progress: OptimizationProgress) => void;
}): Promise<LearningOptimizationReport> {
  const { settings } = useAIStore.getState();
  if (!settings.apiKey) throw new Error('OpenAI API key is required.');

  opts.onProgress({ phase: 'analyzing', message: 'Analyzing competency and performance evidence...' });

  const courseContext = buildCourseContext(opts.project, opts.sourceDocument);
  const evidenceContext = opts.inputs.map(formatInputSource).join('\n\n');

  const system = `You are a senior learning effectiveness consultant for regulated training.

Your job is to analyze competency frameworks and performance evidence, then recommend learning design improvements.

${OPTIMIZATION_RULE}

IMPORTANT:
- This is a recommendation report, not an automatic rewrite.
- Focus on learning effectiveness: gaps, practice, assessment quality, reinforcement, decision support, and transfer to job performance.
- Prefer concrete learning-design actions: scenario-based practice, branching activity, decision tree, practice question, reinforcement screen, checklist, job-aid style process steps.
- Apply source-faithful learning design: improve learning design without changing the source procedure.
- Do not recommend scenarios where the correct answer cannot be traced back to the source content.
- Do not recommend hiding required information behind optional interactions.
- If a recommendation depends on weak evidence, mark confidence low or medium.
- Do not recommend adding unsupported factual content.
- Do not claim causality unless the evidence clearly supports it.

Return a concise report with 3-7 findings and 3-8 recommendations.`;

  const user = `CURRENT COURSE OR SOP CONTEXT:
${courseContext}

OPTIMIZATION INPUTS:
${evidenceContext}`;

  const res = await chatCompletion({
    apiKey: settings.apiKey,
    model: settings.model,
    temperature: 0.2,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    tools: [reportToolSchema()],
    toolChoice: 'required',
  });

  const toolCall = res.toolCalls[0];
  if (!toolCall) throw new Error('The model did not return an optimization report.');

  const raw = JSON.parse(toolCall.arguments) as RawReport;
  const report = normalizeReport(raw);
  opts.onProgress({ phase: 'done', message: 'Optimization report ready.' });
  return report;
}

export async function generateOptimizedProject(opts: {
  baseProject: CourseProject | null;
  sourceDocument: ParsedDocument | null;
  report: LearningOptimizationReport;
  approvedRecommendationIds: string[];
  options?: OptimizedProjectOptions;
  onProgress: (progress: OptimizationProgress) => void;
}): Promise<CourseProject> {
  const { settings } = useAIStore.getState();
  if (!settings.apiKey) throw new Error('OpenAI API key is required.');

  const approved = opts.report.recommendations.filter((rec) => opts.approvedRecommendationIds.includes(rec.id));
  if (!approved.length) throw new Error('Approve at least one recommendation before generating an optimized version.');

  const options: Required<OptimizedProjectOptions> = {
    generateImages: opts.options?.generateImages ?? true,
    includeReportScreen: opts.options?.includeReportScreen ?? false,
    contentControlMode: opts.options?.contentControlMode ?? 'sourceFaithful',
    courseStrategy: opts.options?.courseStrategy ?? {
      trainingType: 'competencyReinforcement',
      mainGoal: 'reinforceWeakCompetency',
    },
    additionalGuidance: opts.options?.additionalGuidance ?? '',
  };
  const source = opts.sourceDocument || projectToParsedDocument(opts.baseProject);
  if (!source) throw new Error('Upload an SOP/course source or open a course before generating.');

  const baseTitle = opts.sourceDocument?.inferredTitle || opts.baseProject?.title || source.inferredTitle || 'Optimized Training';
  const courseTitle = `${baseTitle.replace(/\s+\(Optimized\)$/i, '')} (Optimized)`;
  const optimizationGuidance = buildOptimizationGuidance(opts.report, approved);

  opts.onProgress({ phase: 'generating', message: 'Designing the full optimized course...' });
  const { project } = await buildCourseFromDocument(
    source,
    {
      courseTitle,
      targetLength: 'medium',
      allowedInteractions: ['content', 'accordion', 'tabs', 'flipCards', 'processSteps', 'scenario', 'branchingChoice', 'knowledgeCheck'],
      applyInstructionalDesign: true,
      generateImages: options.generateImages,
      imageCount: options.generateImages ? 4 : 0,
      generateKnowledgeChecks: true,
      generateFinalQuiz: true,
      finalQuizQuestionCount: 6,
      contentControlMode: options.contentControlMode,
      courseStrategy: options.courseStrategy,
      additionalGuidance: options.additionalGuidance.trim() || undefined,
      optimizationGuidance,
    },
    (progress) => {
      opts.onProgress({
        phase: progress.phase === 'done' ? 'done' : 'generating',
        message: progress.message,
        current: progress.current,
        total: progress.total,
      });
    },
  );

  const now = new Date().toISOString();
  let optimizedReport = markRecommendationStatuses(opts.report, opts.approvedRecommendationIds, project);

  // Deterministic quality checks on the generated course (no model call).
  const sourceModel = buildSourceModel(source);
  const validationIssues = summarizeValidation(validateCourse(project, { sourceModel }));
  optimizedReport.validationIssues = validationIssues;

  // AI critic pass: independent reviewer that can only DOWNGRADE overstated
  // "applied" claims and surface coverage gaps. It never upgrades a status.
  opts.onProgress({ phase: 'generating', message: 'Running independent review of the optimized course...' });
  try {
    const critique = await critiqueOptimizedCourse(project, sourceModel, optimizedReport, approved);
    optimizedReport = applyCritique(optimizedReport, critique);
  } catch (e) {
    console.warn('Optimization critic pass failed:', e);
    optimizedReport.critiqueNotes = ['Automated reviewer pass was unavailable; rely on the deterministic quality checks above.'];
  }

  project.title = courseTitle;
  project.description = `Full course generated with the Competency Optimization Engine${source.filename ? ` from ${source.filename}` : ''}.`;
  project.version = opts.baseProject ? incrementVersion(opts.baseProject.version) : '1.0';
  project.theme = opts.baseProject ? { ...opts.baseProject.theme, id: uuid() } : project.theme;
  project.optimizationReports = [
    ...(opts.baseProject?.optimizationReports || []),
    optimizedReport,
  ];
  project.createdAt = now;
  project.updatedAt = now;

  if (options.includeReportScreen) {
    const reportScreen = createReportScreen(opts.report, approved);
    const insertAt = project.screens[0]?.type === 'title' ? 1 : 0;
    project.screens.splice(insertAt, 0, reportScreen);
  }

  opts.onProgress({ phase: 'done', message: 'Full optimized course version ready.' });
  return project;
}

function reportToolSchema() {
  return {
    type: 'function',
    function: {
      name: 'submit_optimization_report',
      description: 'Submit the Competency Optimization Engine report.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          executiveSummary: { type: 'string' },
          inputSummary: { type: 'array', items: { type: 'string' } },
          weakCompetencies: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                competency: { type: 'string' },
                currentProficiency: { type: 'string' },
                expectedProficiency: { type: 'string' },
                severity: { type: 'string', enum: ['low', 'medium', 'high'] },
                evidence: { type: 'array', items: { type: 'string' } },
              },
              required: ['competency', 'severity', 'evidence'],
              additionalProperties: false,
            },
          },
          findings: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                observation: { type: 'string' },
                evidence: { type: 'string' },
                relatedCompetencies: { type: 'array', items: { type: 'string' } },
                sourceKinds: {
                  type: 'array',
                  items: {
                    type: 'string',
                    enum: ['sourceCourse', 'competencyFramework', 'lmsPerformance', 'auditFindings', 'capaTrends', 'incidentReports', 'managerFeedback', 'other'],
                  },
                },
                severity: { type: 'string', enum: ['low', 'medium', 'high'] },
              },
              required: ['title', 'observation', 'evidence', 'relatedCompetencies', 'sourceKinds', 'severity'],
              additionalProperties: false,
            },
          },
          recommendations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                priority: { type: 'string', enum: ['low', 'medium', 'high'] },
                actionType: { type: 'string', enum: ['add', 'revise', 'remove', 'reinforce', 'assess'] },
                interactionType: {
                  type: 'string',
                  enum: ['content', 'accordion', 'tabs', 'flipCards', 'processSteps', 'scenario', 'branchingChoice', 'knowledgeCheck', 'summary'],
                },
                targetScreenTitle: { type: 'string' },
                observedIssue: { type: 'string' },
                evidence: { type: 'string' },
                competencyFocus: { type: 'array', items: { type: 'string' } },
                suggestedImprovement: { type: 'string' },
                rationale: { type: 'string' },
                confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
              },
              required: ['priority', 'actionType', 'observedIssue', 'evidence', 'competencyFocus', 'suggestedImprovement', 'rationale', 'confidence'],
              additionalProperties: false,
            },
          },
        },
        required: ['title', 'executiveSummary', 'inputSummary', 'weakCompetencies', 'findings', 'recommendations'],
        additionalProperties: false,
      },
    },
  };
}

function normalizeReport(raw: RawReport): LearningOptimizationReport {
  return {
    id: uuid(),
    title: stripMarkdown(raw.title) || 'Learning Optimization Report',
    executiveSummary: stripMarkdown(raw.executiveSummary),
    createdAt: new Date().toISOString(),
    inputSummary: asTextArray(raw.inputSummary),
    weakCompetencies: asObjectArray<RawCompetencyGap>(raw.weakCompetencies).map((gap) => ({
      id: uuid(),
      competency: stripMarkdown(gap.competency),
      currentProficiency: stripMarkdown(gap.currentProficiency),
      expectedProficiency: stripMarkdown(gap.expectedProficiency),
      severity: gap.severity || 'medium',
      evidence: asTextArray(gap.evidence),
    })),
    findings: asObjectArray<RawFinding>(raw.findings).map((finding) => ({
      id: uuid(),
      title: stripMarkdown(finding.title),
      observation: stripMarkdown(finding.observation),
      evidence: stripMarkdown(finding.evidence),
      relatedCompetencies: asTextArray(finding.relatedCompetencies),
      sourceKinds: asSourceKinds(finding.sourceKinds),
      severity: finding.severity || 'medium',
    })),
    recommendations: asObjectArray<RawRecommendation>(raw.recommendations).map((rec) => ({
      id: uuid(),
      priority: rec.priority || 'medium',
      actionType: rec.actionType || 'reinforce',
      interactionType: isScreenType(rec.interactionType) ? rec.interactionType : inferInteractionType(rec),
      targetScreenTitle: stripMarkdown(rec.targetScreenTitle),
      observedIssue: stripMarkdown(rec.observedIssue),
      evidence: stripMarkdown(rec.evidence),
      competencyFocus: asTextArray(rec.competencyFocus),
      suggestedImprovement: stripMarkdown(rec.suggestedImprovement),
      rationale: stripMarkdown(rec.rationale),
      confidence: rec.confidence || 'medium',
      status: 'recommended',
    })),
  };
}

function markRecommendationStatuses(
  report: LearningOptimizationReport,
  approvedRecommendationIds: string[],
  project: CourseProject,
): LearningOptimizationReport {
  return {
    ...JSON.parse(JSON.stringify(report)),
    recommendations: report.recommendations.map((rec) => {
      if (!approvedRecommendationIds.includes(rec.id)) return { ...rec };
      const implementation = evaluateRecommendationImplementation(rec, project);
      return {
        ...rec,
        status: implementation.status,
        implementationEvidence: implementation.evidence,
      };
    }),
  };
}

function evaluateRecommendationImplementation(
  recommendation: OptimizationRecommendation,
  project: CourseProject,
): { status: 'applied' | 'partiallyApplied' | 'needsReview'; evidence: string[] } {
  const expectedType = recommendation.interactionType || inferInteractionType(recommendation);
  const terms = recommendationSearchTerms(recommendation);
  const competencyTerms = competencyFocusTerms(recommendation);
  // The same screen must satisfy BOTH topical relevance AND the expected
  // interaction element before we may claim a recommendation was applied.
  const requiredHits = terms.length >= 6 ? 3 : terms.length >= 3 ? 2 : 1;
  const targetTitle = normalizeTitle(recommendation.targetScreenTitle);

  const evaluated = project.screens.map((screen) => {
    const text = screenImplementationText(screen);
    const termHits = terms.filter((term) => text.includes(term)).length;
    const competencyHit = competencyTerms.some((term) => text.includes(term));
    const titleMatch = !!targetTitle && screenTitleMatches(screen, targetTitle);
    // Relevance requires a strong topical link: an explicit target-title match,
    // a competency-focus term hit, or enough distinctive keyword hits.
    const relevant = titleMatch || competencyHit || (!!terms.length && termHits >= requiredHits);
    const element = evaluateScreenElement(screen, expectedType);
    return { screen, relevant, titleMatch, competencyHit, termHits, element };
  });

  // Applied = a single screen that is both relevant and carries a SUBSTANTIVE
  // instance of the expected interaction element.
  const applied = evaluated.find((item) => item.relevant && item.element.strong);
  if (applied) {
    return {
      status: 'applied',
      evidence: [implementationEvidence(applied.screen, expectedType, applied.element.detail)],
    };
  }

  // Partially applied = the expected element exists but is weak/thin on a
  // relevant screen, OR a clearly relevant screen addresses the competency in
  // prose for a content/reinforce/revise action without the full interaction.
  const partial = evaluated.filter((item) => {
    if (item.relevant && item.element.present) return true;
    const contentAction = ['content', 'summary'].includes(expectedType)
      || ['reinforce', 'revise'].includes(recommendation.actionType);
    return contentAction && (item.titleMatch || item.competencyHit) && item.element.present;
  });

  if (partial.length) {
    return {
      status: 'partiallyApplied',
      evidence: partial
        .slice(0, 2)
        .map((item) => `${implementationEvidence(item.screen, expectedType, item.element.detail)} — present but not a full ${expectedType} activity; review before claiming applied.`),
    };
  }

  return {
    status: 'needsReview',
    evidence: [`No relevant screen with a substantive ${expectedType} element was found. Review the generated course before claiming this recommendation was applied.`],
  };
}

function blockItemCount(block: Block): number {
  const data = block.data as Record<string, unknown>;
  return Array.isArray(data.items) ? data.items.length : 0;
}

// Returns whether the expected interaction is present on a screen and whether
// it is SUBSTANTIVE enough to count as a real learning activity.
function evaluateScreenElement(
  screen: Screen,
  expectedType: ScreenType,
): { present: boolean; strong: boolean; detail: string } {
  const text = screenImplementationText(screen);
  const cards = screen.blocks.find((block) => block.type === 'cards');
  const cardCount = cards ? blockItemCount(cards) : 0;

  switch (expectedType) {
    case 'knowledgeCheck': {
      const questions = (screen.quizQuestions || []).length;
      const present = screen.type === 'knowledgeCheck' || screen.type === 'finalQuiz' || questions > 0;
      return { present, strong: present && questions >= 2, detail: `${questions} question(s)` };
    }
    case 'scenario': {
      const framing = /situation|scenario|case study|imagine|you (are|notice|discover)/i.test(text);
      const present = (screen.type === 'scenario' || !!cards) && (framing || screen.type === 'scenario');
      return { present, strong: present && cardCount >= 2 && framing, detail: `${cardCount} choice(s), situation framing ${framing ? 'present' : 'missing'}` };
    }
    case 'branchingChoice': {
      const framing = /decision|choose|choice|what would you do|what should|next step|select the/i.test(text);
      const present = (screen.type === 'branchingChoice' || !!cards) && (framing || screen.type === 'branchingChoice');
      return { present, strong: present && cardCount >= 2 && framing, detail: `${cardCount} choice(s), decision framing ${framing ? 'present' : 'missing'}` };
    }
    case 'processSteps': {
      const steps = screen.blocks.find((block) => block.type === 'steps');
      const count = steps ? blockItemCount(steps) : 0;
      const present = screen.type === 'processSteps' || !!steps;
      return { present, strong: present && count >= 3, detail: `${count} step(s)` };
    }
    case 'flipCards': {
      const present = screen.type === 'flipCards' && !!cards;
      return { present, strong: present && cardCount >= 3, detail: `${cardCount} card(s)` };
    }
    case 'accordion': {
      const acc = screen.blocks.find((block) => block.type === 'accordion');
      const count = acc ? blockItemCount(acc) : 0;
      const present = screen.type === 'accordion' || !!acc;
      return { present, strong: present && count >= 3, detail: `${count} item(s)` };
    }
    case 'tabs': {
      const tabs = screen.blocks.find((block) => block.type === 'tabs');
      const count = tabs ? blockItemCount(tabs) : 0;
      const present = screen.type === 'tabs' || !!tabs;
      return { present, strong: present && count >= 2, detail: `${count} tab(s)` };
    }
    case 'summary': {
      const present = screen.type === 'summary';
      return { present, strong: present && screen.blocks.length > 0, detail: 'summary screen' };
    }
    default: {
      // content / imageText / other: require real prose + a supporting block.
      const hasProse = screen.blocks.some((block) => block.type === 'paragraph' && blockToText(block).trim().length > 40);
      const supporting = screen.blocks.some((block) => ['bulletList', 'numberedList', 'callout', 'cards', 'steps', 'accordion', 'tabs'].includes(block.type));
      const present = screen.blocks.length > 0;
      return { present, strong: present && hasProse && supporting, detail: `${screen.blocks.length} block(s)` };
    }
  }
}

function implementationEvidence(screen: Screen, expectedType: ScreenType, detail: string): string {
  return `Screen "${screen.title}" (${screen.type}) — ${expectedType} element: ${detail}`;
}

function competencyFocusTerms(recommendation: OptimizationRecommendation): string[] {
  return [...new Set(
    recommendation.competencyFocus
      .join(' ')
      .toLowerCase()
      .match(/[a-z0-9]{4,}/g) || [],
  )];
}

function normalizeTitle(value: string | undefined): string {
  return (value || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
}

function screenTitleMatches(screen: Screen, normalizedTarget: string): boolean {
  if (!normalizedTarget) return false;
  const title = normalizeTitle(screen.title);
  if (!title) return false;
  return title === normalizedTarget || title.includes(normalizedTarget) || normalizedTarget.includes(title);
}

// ============================================================
// AI CRITIC PASS
// An independent reviewer that checks the generated course against the
// structured source model and the recommendation statuses. It can only
// DOWNGRADE overstated claims and surface coverage gaps — never upgrade.
// ============================================================
interface CritiqueResult {
  overstated: { id: string; reason: string }[];
  coverageGaps: string[];
  notes: string[];
}

async function critiqueOptimizedCourse(
  project: CourseProject,
  sourceModel: SourceModel,
  report: LearningOptimizationReport,
  approved: OptimizationRecommendation[],
): Promise<CritiqueResult> {
  const { settings } = useAIStore.getState();
  if (!settings.apiKey) throw new Error('OpenAI API key is required.');

  const courseSummary = project.screens
    .map((screen, idx) => {
      const body = truncateText(screen.blocks.map(blockToText).filter(Boolean).join(' '), 280);
      const quiz = (screen.quizQuestions || []).length ? ` [${(screen.quizQuestions || []).length} question(s)]` : '';
      return `[${idx + 1}] ${screen.title} (${screen.type})${quiz}: ${body}`;
    })
    .join('\n');

  const claims = approved
    .map((rec) => {
      const current = report.recommendations.find((r) => r.id === rec.id);
      const status = current?.status || 'recommended';
      const evidence = (current?.implementationEvidence || []).join(' | ') || 'none';
      return `ID ${rec.id} | status: ${status} | type: ${rec.interactionType || inferInteractionType(rec)} | improvement: ${truncateText(rec.suggestedImprovement, 160)} | evidence: ${truncateText(evidence, 200)}`;
    })
    .join('\n');

  const system = `You are an independent QA reviewer for regulated training. You did NOT build this course.
Your only job is to catch overstated claims and missing required source content.

RULES:
- You may only DOWNGRADE a claim (mark it overstated). You may never say something is more complete than reported.
- A recommendation should be flagged overstated if its status is "applied" or "partiallyApplied" but the cited screen does not actually contain a real, substantive instance of the recommended activity (e.g. a "branching scenario" claim backed only by an intro/content screen).
- Report coverage gaps: required source statements or protected qualifiers that do not appear anywhere in the taught course.
- Be specific and conservative. Do not invent issues. If everything checks out, return empty arrays.`;

  const user = `STRUCTURED SOURCE MODEL:
${summarizeSourceModelForPrompt(sourceModel, 5000)}

GENERATED COURSE (screens):
${truncateText(courseSummary, 14000)}

RECOMMENDATION CLAIMS TO VERIFY:
${claims || '(none)'}`;

  const res = await chatCompletion({
    apiKey: settings.apiKey,
    model: settings.model,
    temperature: 0.1,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    tools: [
      {
        type: 'function',
        function: {
          name: 'submit_critique',
          description: 'Submit the independent review of the optimized course.',
          parameters: {
            type: 'object',
            properties: {
              overstated: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    reason: { type: 'string' },
                  },
                  required: ['id', 'reason'],
                  additionalProperties: false,
                },
              },
              coverageGaps: { type: 'array', items: { type: 'string' } },
              notes: { type: 'array', items: { type: 'string' } },
            },
            required: ['overstated', 'coverageGaps', 'notes'],
            additionalProperties: false,
          },
        },
      },
    ],
    toolChoice: 'required',
  });

  const toolCall = res.toolCalls[0];
  if (!toolCall) throw new Error('The reviewer did not return a critique.');
  const raw = JSON.parse(toolCall.arguments) as Partial<CritiqueResult>;
  return {
    overstated: asObjectArray<{ id: string; reason: string }>(raw.overstated)
      .filter((item) => item && typeof item.id === 'string')
      .map((item) => ({ id: item.id, reason: stripMarkdown(item.reason) })),
    coverageGaps: asTextArray(raw.coverageGaps),
    notes: asTextArray(raw.notes),
  };
}

function applyCritique(
  report: LearningOptimizationReport,
  critique: CritiqueResult,
): LearningOptimizationReport {
  const overstatedById = new Map(critique.overstated.map((item) => [item.id, item.reason]));

  const recommendations = report.recommendations.map((rec) => {
    const reason = overstatedById.get(rec.id);
    if (!reason) return rec;
    const downgraded = downgradeStatus(rec.status);
    if (downgraded === rec.status) return rec;
    return {
      ...rec,
      status: downgraded,
      implementationEvidence: [
        ...(rec.implementationEvidence || []),
        `Reviewer downgraded: ${reason}`,
      ],
    };
  });

  const notes = [
    ...critique.notes,
    ...critique.coverageGaps.map((gap) => `Coverage gap: ${gap}`),
  ];

  return {
    ...report,
    recommendations,
    critiqueNotes: notes.length ? notes : ['Independent reviewer found no overstated claims or coverage gaps.'],
  };
}

function downgradeStatus(
  status: OptimizationRecommendation['status'],
): OptimizationRecommendation['status'] {
  if (status === 'applied') return 'partiallyApplied';
  if (status === 'partiallyApplied') return 'needsReview';
  return status;
}

function screenImplementationText(screen: Screen): string {
  return [
    screen.title,
    screen.sourceReference,
    screen.notes,
    screen.blocks.map(blockToText).join('\n'),
    (screen.quizQuestions || []).map((question) => question.text).join('\n'),
  ].join('\n').toLowerCase();
}

function recommendationSearchTerms(recommendation: OptimizationRecommendation): string[] {
  const stopWords = new Set([
    'add',
    'added',
    'create',
    'develop',
    'introduce',
    'course',
    'training',
    'screen',
    'activity',
    'practice',
    'question',
    'questions',
    'scenario',
    'branching',
    'knowledge',
    'check',
    'reinforce',
    'reinforcement',
    'learners',
    'based',
    'correct',
    'actions',
    'source',
    'content',
    'areas',
    'improvement',
    'support',
  ]);
  const source = [
    recommendation.targetScreenTitle,
    recommendation.observedIssue,
    recommendation.suggestedImprovement,
    recommendation.rationale,
    ...recommendation.competencyFocus,
  ].join(' ').toLowerCase();

  return [...new Set((source.match(/[a-z0-9]{5,}/g) || [])
    .filter((term) => !stopWords.has(term))
    .slice(0, 12))];
}

function truncateText(value: string, maxLength: number): string {
  return value.length > maxLength ? `${value.slice(0, maxLength - 3)}...` : value;
}

function createReportScreen(
  report: LearningOptimizationReport,
  approved: OptimizationRecommendation[],
): Screen {
  return {
    id: uuid(),
    title: 'Learning Optimization Report',
    type: 'content',
    blocks: [
      {
        id: uuid(),
        type: 'callout',
        data: {
          variant: 'important',
          title: 'Competency Optimization Engine',
          text: report.executiveSummary,
        },
      },
      {
        id: uuid(),
        type: 'bulletList',
        data: {
          items: approved.map((rec) => `${priorityLabel(rec.priority)}: ${rec.suggestedImprovement}`),
        },
      },
    ],
    branchingRules: [],
    completionRequired: true,
    quizQuestions: [],
    notes: 'Visible summary of approved optimization recommendations.',
  };
}

function projectToParsedDocument(project: CourseProject | null): ParsedDocument | null {
  if (!project) return null;
  const sections = project.screens.map((screen) => {
    const body = [
      screen.blocks.map(blockToText).filter(Boolean).join('\n'),
      (screen.quizQuestions || []).map((question) => `Question: ${question.text}`).join('\n'),
    ].filter(Boolean).join('\n\n');
    return {
      heading: screen.title,
      text: body || screen.notes || screen.title,
    };
  });
  const rawText = sections
    .map((section) => `## ${section.heading}\n${section.text}`)
    .join('\n\n')
    .slice(0, 60_000);

  return {
    filename: `${project.title}.course`,
    kind: 'text',
    inferredTitle: project.title,
    sections,
    rawText,
  };
}

function buildOptimizationGuidance(
  report: LearningOptimizationReport,
  approved: OptimizationRecommendation[],
): string {
  const weakAreas = report.weakCompetencies
    .slice(0, 8)
    .map((gap) => `- ${gap.competency}: ${gap.currentProficiency || 'current unclear'} to ${gap.expectedProficiency || 'target unclear'} (${gap.severity})`)
    .join('\n');
  const approvedGuidance = approved
    .map((rec, index) => [
      `${index + 1}. ${priorityLabel(rec.priority)} ${rec.actionType}: ${rec.suggestedImprovement}`,
      `   Observed issue: ${rec.observedIssue}`,
      `   Competency focus: ${rec.competencyFocus.join(', ') || 'General training effectiveness'}`,
      `   Preferred interaction: ${rec.interactionType || inferInteractionType(rec)}`,
      `   Rationale: ${rec.rationale}`,
    ].join('\n'))
    .join('\n');

  return [
    `Optimization report summary: ${report.executiveSummary}`,
    weakAreas ? `Weak competencies to reinforce:\n${weakAreas}` : '',
    approvedGuidance ? `Approved instructional design changes:\n${approvedGuidance}` : '',
    'Course design instruction: Build a complete learner-facing course from the source content. Use the approved changes to add reinforcement, source-grounded scenario-based practice, decision support, cognitive-load reduction, and assessment emphasis where appropriate. Preserve the meaning, intent, and traceability of source requirements. Do not show this report as course content.',
  ].filter(Boolean).join('\n\n').slice(0, 12_000);
}

function buildCourseContext(project: CourseProject | null, sourceDocument: ParsedDocument | null): string {
  const parts: string[] = [];

  if (project) {
    parts.push(`Project: ${project.title}`);
    parts.push(`Description: ${project.description || '(none)'}`);
    parts.push(
      project.screens
        .map((screen, idx) => {
          const blockText = screen.blocks.map(blockToText).filter(Boolean).join('\n');
          const quizText = (screen.quizQuestions || [])
            .map((question) => `Question: ${question.text}`)
            .join('\n');
          return `[Screen ${idx + 1}] ${screen.title} (${screen.type})\n${blockText}\n${quizText}`.trim();
        })
        .join('\n\n'),
    );
  }

  if (sourceDocument) {
    parts.push(`Uploaded source: ${sourceDocument.filename}`);
    parts.push(sourceDocument.rawText.slice(0, 20_000));
  }

  return parts.filter(Boolean).join('\n\n').slice(0, 30_000) || 'No course context supplied.';
}

function formatInputSource(source: OptimizationInputSource): string {
  return `INPUT: ${source.label}
Filename: ${source.filename}
Summary: ${source.summary}
Kind: ${source.kind}
Content:
${source.rawText.slice(0, 12_000)}`;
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
      return asRecordArray(data.items)
        .map((item) => `${String(item.title || '')}: ${String(item.content || '')}`)
        .join('\n');
    case 'tabs':
      return asRecordArray(data.items)
        .map((item) => `${String(item.label || '')}: ${String(item.content || '')}`)
        .join('\n');
    case 'cards':
      return asRecordArray(data.items)
        .map((item) => `${String(item.front || '')}: ${String(item.back || '')}`)
        .join('\n');
    case 'steps':
      return asRecordArray(data.items)
        .map((item) => `${String(item.title || '')}: ${String(item.description || '')}`)
        .join('\n');
    default:
      return '';
  }
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function asRecordArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object')
    : [];
}

function asObjectArray<T>(value: unknown): T[] {
  return asRecordArray(value) as unknown as T[];
}

function asTextArray(value: unknown): string[] {
  const items = Array.isArray(value) ? value : value == null ? [] : [value];
  return items.map(stripMarkdown).filter(Boolean);
}

function asSourceKinds(value: unknown): OptimizationInputKind[] {
  const allowed: OptimizationInputKind[] = [
    'sourceCourse',
    'competencyFramework',
    'lmsPerformance',
    'auditFindings',
    'capaTrends',
    'incidentReports',
    'managerFeedback',
    'other',
  ];
  return asTextArray(value)
    .filter((item): item is OptimizationInputKind => allowed.includes(item as OptimizationInputKind));
}

function inferInteractionType(recommendation: Pick<RawRecommendation | OptimizationRecommendation, 'actionType' | 'suggestedImprovement'>): ScreenType {
  const text = stripMarkdown(recommendation.suggestedImprovement).toLowerCase();
  if (recommendation.actionType === 'assess' || text.includes('question') || text.includes('quiz')) return 'knowledgeCheck';
  if (text.includes('scenario')) return 'scenario';
  if (text.includes('branch')) return 'branchingChoice';
  if (text.includes('decision tree') || text.includes('process') || text.includes('step')) return 'processSteps';
  if (text.includes('card')) return 'flipCards';
  if (text.includes('tab')) return 'tabs';
  if (text.includes('accordion')) return 'accordion';
  return 'content';
}

function isScreenType(value: unknown): value is ScreenType {
  return typeof value === 'string' && SCREEN_TYPES.includes(value as ScreenType);
}

function incrementVersion(version: string): string {
  const match = version.match(/^(\d+)(?:\.(\d+))?/);
  if (!match) return `${version}-optimized`;
  const major = Number(match[1]);
  const minor = Number(match[2] || 0) + 1;
  return `${major}.${minor}`;
}

function priorityLabel(priority: OptimizationRecommendation['priority']): string {
  return priority === 'high' ? 'High priority' : priority === 'medium' ? 'Medium priority' : 'Low priority';
}

function stripMarkdown(value: unknown): string {
  const text = textFromUnknown(value);
  if (!text) return '';
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function textFromUnknown(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(textFromUnknown).filter(Boolean).join(', ');
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const preferred = record.text ?? record.title ?? record.label ?? record.name ?? record.value ?? record.content ?? record.summary;
    if (preferred !== undefined) return textFromUnknown(preferred);
    return Object.values(record).map(textFromUnknown).filter(Boolean).join(' ');
  }
  return '';
}
