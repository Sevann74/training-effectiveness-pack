import { v4 as uuid } from 'uuid';
import type {
  CompetencyEnhancement,
  CompetencyEnhancementPack,
  CompetencyGap,
  EnhancementContentType,
  EnhancementMeasurementRow,
  EnhancementQualityStatus,
  EnhancementSafetyClassification,
  MeasurementActionPlanRow,
  LearningEffectivenessFollowUpPlan,
  OptimizationInputSource,
} from '@/models/types';
import type { ParsedDocument } from '@/services/docs/parse';
import { chatCompletion } from '@/services/ai/openai';
import { useAIStore } from '@/store/useAIStore';

export interface EnhancementPackProgress {
  phase: 'analyzing' | 'done';
  message: string;
}

interface RawCompetencyGap {
  competency: string;
  currentProficiency?: string;
  expectedProficiency?: string;
  severity: 'low' | 'medium' | 'high';
  evidence: string[];
}

interface RawEnhancement {
  enhancementTitle: string;
  findingObservedIssue: string;
  performanceEvidence: string;
  competencyAddressed: string;
  sourceSopRequirement: string;
  recommendedLearningEnhancement: string;
  recommendedPlacement: string;
  contentType: EnhancementContentType;
  learnerFacingContent: string;
  answerChoices?: string[];
  correctAnswer?: string;
  feedbackText?: string;
  sourceSopReference: string;
  safetyClassification: EnhancementSafetyClassification;
  smeReviewNote: string;
}

interface RawPack {
  title: string;
  executiveSummary: string;
  inputsAnalyzed: string[];
  competencyGapsIdentified: RawCompetencyGap[];
  recommendedLearningEnhancements: RawEnhancement[];
  sourceReferencesAndSafetyNotes: string[];
}

const CONTENT_TYPES: EnhancementContentType[] = [
  'scenario',
  'branchingChoice',
  'checklist',
  'knowledgeCheck',
  'processSteps',
  'reinforcementNote',
];

const SAFETY_CLASSIFICATIONS: EnhancementSafetyClassification[] = [
  'Source-based requirement',
  'Source-based reinforcement',
  'Optimization-driven practice',
  'Requires SME review',
];

export async function generateCompetencyEnhancementPack(opts: {
  sourceDocument: ParsedDocument;
  inputs: OptimizationInputSource[];
  onProgress: (progress: EnhancementPackProgress) => void;
}): Promise<CompetencyEnhancementPack> {
  const { settings } = useAIStore.getState();
  if (!settings.apiKey) throw new Error('OpenAI API key is required.');

  opts.onProgress({ phase: 'analyzing', message: 'Creating competency enhancement pack...' });

  const sourceContext = formatSourceDocument(opts.sourceDocument);
  const inputContext = opts.inputs.length
    ? opts.inputs.map(formatInputSource).join('\n\n')
    : 'No optional competency or performance inputs were provided.';

  const system = `You are a senior learning designer creating a pre-build Competency Enhancement Pack.

This is a planning and content-preparation step only.

NON-NEGOTIABLE RULES:
- Do not inspect existing course screens.
- Do not say "screens reviewed".
- Do not claim anything was implemented.
- Do not insert content into a course.
- Do not rebuild or update course JSON.
- Do not mark anything as Applied, Partially Applied, or Needs Review.
- Generate reviewable, copy-ready learning enhancements that can be manually inserted later.

SOURCE FIDELITY:
- Preserve source requirements and mandatory qualifiers EXACTLY when present, including "without delay", "where applicable", "at minimum", "within one business day", "within 30 calendar days", "unless approved by QA management", "five years or longer if required", and "date and time of occurrence, if known, and date/time of detection".
- Do not simplify qualifiers away. For example, do not shorten "date and time of occurrence, if known, and date/time of detection" to "date and time of occurrence".
- Scenarios may add realistic workplace context, but the correct answer must come from the source SOP/document.
- Optimization-driven content must be clearly labeled as learning practice or reinforcement, not as a new procedural requirement.
- Avoid generic language such as "This is important for compliance", "This ensures quality", or "This improves understanding". Tie the language to the specific finding and SOP requirement.

EVIDENCE SEPARATION:
- SOP content is source requirement evidence. It is NOT performance evidence.
- Competency frameworks, audit findings, incidents, manager feedback, CAPA trends, and LMS/performance data may be performance evidence.
- In competency gaps and enhancements, do not use an SOP requirement as evidence of poor performance.
- In competencyGapsIdentified.evidence, use only competency/performance evidence such as proficiency level, audit finding, incident pattern, manager feedback, CAPA trend, or LMS result. Do not list source SOP requirements as gap evidence.
- If no performance evidence is available for an enhancement, say "No performance evidence provided; enhancement is based on source requirement review." and classify conservatively.

SAFETY CLASSIFICATION:
- Use "Source-based requirement" when the enhancement is a direct copy-ready requirement from the SOP with no performance-driven emphasis.
- Use "Source-based reinforcement" when the requirement comes from the SOP but the reason for emphasis comes from audit findings, incidents, manager feedback, LMS/performance data, CAPA trends, or a competency framework.
- Use "Optimization-driven practice" when the scenario/practice emphasis comes from optimization evidence and is clearly framed as practice, not a new procedural requirement.
- Use "Requires SME review" when the source support is weak, the context is site-specific, or the enhancement could imply a process detail not explicitly described in the SOP.

SCENARIO QUALITY:
- A scenario must include realistic work context, a clear decision point, answer choices, correct answer, feedback, source reference, and optional consequence/explanation.
- Do not create a "scenario" that is only a generic question.
- Correct answers must preserve all applicable source qualifiers.

CHECKLIST QUALITY:
- Checklist enhancements must include the full source-based required field/action list.
- If the SOP says "at minimum", do not shorten the checklist.
- For Deviation Report Form completeness, include: accurate, objective, and complete description of the deviation; date and time of occurrence, if known, and date/time of detection; affected process, material, equipment, or batch; immediate actions taken; identification of impacted systems or records, if applicable.

SME REVIEW NOTE:
- Each enhancement must include what is directly from the SOP, what AI added as practice/context, and whether SME review is recommended.
- Example: "SME review recommended: Confirm that the scenario context is realistic for this site and does not imply any process step not described in the SOP."

OUTPUT REQUIREMENTS:
- Create a concise pack with 3-8 enhancements.
- For each enhancement, include exact learner-facing content.
- For scenario, branchingChoice, and knowledgeCheck content, include answer choices, correct answer, and feedback when applicable.
- Recommended placement should reference a source section/topic, not an existing course screen.
- Source SOP reference must identify the source section or topic that supports the correct answer/content.
- Each enhancement must include: enhancement title, content type, finding / observed issue, performance evidence, competency addressed, source SOP requirement, recommended placement, learner-facing content, answer choices if applicable, correct answer if applicable, feedback if applicable, source reference, safety classification, and SME review note.`;

  const user = `SOURCE SOP / DOCUMENT:
${sourceContext}

OPTIONAL OPTIMIZATION INPUTS:
${inputContext}`;

  const response = await chatCompletion({
    apiKey: settings.apiKey,
    model: settings.model,
    temperature: 0.2,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    tools: [packToolSchema()],
    toolChoice: 'required',
  });

  const toolCall = response.toolCalls[0];
  if (!toolCall) throw new Error('The model did not return a competency enhancement pack.');
  const raw = JSON.parse(toolCall.arguments) as RawPack;
  const pack = applyEnhancementPackQualityChecks(normalizePack(raw));
  opts.onProgress({ phase: 'done', message: 'Competency enhancement pack ready.' });
  return pack;
}

function packToolSchema() {
  return {
    type: 'function',
    function: {
      name: 'submit_competency_enhancement_pack',
      description: 'Submit the reviewable Competency Enhancement Pack.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          executiveSummary: { type: 'string' },
          inputsAnalyzed: { type: 'array', items: { type: 'string' } },
          competencyGapsIdentified: {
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
          recommendedLearningEnhancements: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                enhancementTitle: { type: 'string' },
                findingObservedIssue: { type: 'string' },
                performanceEvidence: { type: 'string' },
                competencyAddressed: { type: 'string' },
                sourceSopRequirement: { type: 'string' },
                recommendedLearningEnhancement: { type: 'string' },
                recommendedPlacement: { type: 'string' },
                contentType: { type: 'string', enum: CONTENT_TYPES },
                learnerFacingContent: { type: 'string' },
                answerChoices: { type: 'array', items: { type: 'string' } },
                correctAnswer: { type: 'string' },
                feedbackText: { type: 'string' },
                sourceSopReference: { type: 'string' },
                safetyClassification: { type: 'string', enum: SAFETY_CLASSIFICATIONS },
                smeReviewNote: { type: 'string' },
              },
              required: [
                'enhancementTitle',
                'findingObservedIssue',
                'performanceEvidence',
                'competencyAddressed',
                'sourceSopRequirement',
                'recommendedLearningEnhancement',
                'recommendedPlacement',
                'contentType',
                'learnerFacingContent',
                'sourceSopReference',
                'safetyClassification',
                'smeReviewNote',
              ],
              additionalProperties: false,
            },
          },
          sourceReferencesAndSafetyNotes: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'title',
          'executiveSummary',
          'inputsAnalyzed',
          'competencyGapsIdentified',
          'recommendedLearningEnhancements',
          'sourceReferencesAndSafetyNotes',
        ],
        additionalProperties: false,
      },
    },
  };
}

function normalizePack(raw: RawPack): CompetencyEnhancementPack {
  const packWithoutPlan = {
    id: uuid(),
    title: stripMarkdown(raw.title) || 'Competency Enhancement Pack',
    executiveSummary: stripMarkdown(raw.executiveSummary),
    createdAt: new Date().toISOString(),
    inputsAnalyzed: asTextArray(raw.inputsAnalyzed),
    competencyGapsIdentified: asObjectArray<RawCompetencyGap>(raw.competencyGapsIdentified).map((gap): CompetencyGap => ({
      id: uuid(),
      competency: stripMarkdown(gap.competency),
      currentProficiency: stripMarkdown(gap.currentProficiency),
      expectedProficiency: stripMarkdown(gap.expectedProficiency),
      severity: gap.severity || 'medium',
      evidence: asTextArray(gap.evidence),
    })),
    recommendedLearningEnhancements: asObjectArray<RawEnhancement>(raw.recommendedLearningEnhancements).map((enhancement) => ({
      id: uuid(),
      enhancementTitle: stripMarkdown(enhancement.enhancementTitle) || stripMarkdown(enhancement.recommendedLearningEnhancement),
      findingObservedIssue: stripMarkdown(enhancement.findingObservedIssue),
      performanceEvidence: stripMarkdown(enhancement.performanceEvidence),
      competencyAddressed: stripMarkdown(enhancement.competencyAddressed),
      sourceSopRequirement: stripMarkdown(enhancement.sourceSopRequirement),
      recommendedLearningEnhancement: stripMarkdown(enhancement.recommendedLearningEnhancement),
      recommendedPlacement: stripMarkdown(enhancement.recommendedPlacement),
      contentType: isEnhancementContentType(enhancement.contentType) ? enhancement.contentType : 'reinforcementNote',
      learnerFacingContent: stripMarkdown(enhancement.learnerFacingContent),
      answerChoices: asTextArray(enhancement.answerChoices),
      correctAnswer: stripMarkdown(enhancement.correctAnswer),
      feedbackText: stripMarkdown(enhancement.feedbackText),
      sourceSopReference: stripMarkdown(enhancement.sourceSopReference),
      safetyClassification: isSafetyClassification(enhancement.safetyClassification)
        ? enhancement.safetyClassification
        : 'Requires SME review',
      smeReviewNote: stripMarkdown(enhancement.smeReviewNote),
    })),
    sourceReferencesAndSafetyNotes: asTextArray(raw.sourceReferencesAndSafetyNotes),
  };

  return {
    ...packWithoutPlan,
    learningEffectivenessPlan: buildLearningEffectivenessPlan(packWithoutPlan),
  };
}

export function applyEnhancementPackQualityChecks(pack: CompetencyEnhancementPack): CompetencyEnhancementPack {
  const checked = {
    ...pack,
    recommendedLearningEnhancements: pack.recommendedLearningEnhancements.map((enhancement) => {
      const qualityIssues = qualityIssuesForEnhancement(enhancement);
      const qualityStatus: EnhancementQualityStatus = qualityIssues.length ? 'Needs revision' : 'Ready for review';
      return {
        ...enhancement,
        qualityIssues,
        qualityStatus,
      };
    }),
  };
  return {
    ...checked,
    learningEffectivenessPlan: buildLearningEffectivenessPlan(checked),
  };
}

function buildLearningEffectivenessPlan(pack: Pick<
  CompetencyEnhancementPack,
  'executiveSummary' | 'competencyGapsIdentified' | 'recommendedLearningEnhancements'
>): LearningEffectivenessFollowUpPlan {
  const competencies = unique([
    ...pack.recommendedLearningEnhancements.map((enhancement) => enhancement.competencyAddressed),
    ...pack.competencyGapsIdentified.map((gap) => gap.competency),
  ]).filter(Boolean);
  const evidenceThemes = unique(pack.recommendedLearningEnhancements
    .map((enhancement) => enhancement.performanceEvidence)
    .filter(Boolean))
    .slice(0, 4);

  return {
    measurementSummary: [
      `These measures are intended to help training, quality, and process owners evaluate whether, after deployment, the planned learning enhancements support learner understanding, on-the-job application, and related performance signals.`,
      competencies.length ? `The enhancements are intended to support ${listPhrase(competencies.slice(0, 5))}.` : '',
      evidenceThemes.length ? `The recommendations were triggered by evidence such as ${listPhrase(evidenceThemes)}.` : '',
      `Effectiveness should be reviewed after rollout using knowledge, application, and impact signals. This is a training effectiveness support plan, not a formal quality-system CAPA, audit record, or signoff.`,
    ].filter(Boolean).join(' '),
    measuresByLevel: [
      {
        level: 'Knowledge',
        purpose: 'Measures whether learners understand the requirement.',
        measures: [
          'Quiz performance by competency',
          'Most frequently missed questions',
          'Scenario and knowledge check results',
          'Learner confidence rating, if available',
        ],
      },
      {
        level: 'Application',
        purpose: 'Measures whether learners apply the requirement correctly in work activities.',
        measures: [
          'Manager observation',
          'QA spot checks',
          'Documentation review',
          'Review of completed Deviation Report Forms',
          'Review of CAPA closure evidence',
        ],
      },
      {
        level: 'Impact',
        purpose: 'Measures whether related performance signals move in the desired direction after training.',
        measures: [
          'Trend in late deviation reports',
          'Trend in incomplete deviation reports',
          'Trend in missing immediate action records',
          'Trend in CAPA records with objective effectiveness evidence',
          'Trend in repeat audit findings related to the process',
        ],
      },
    ],
    measurementActionPlan: buildMeasurementActionPlan(),
    followUpReviewPlan: [
      {
        timing: '30 Days',
        reviewFocus: [
          'Review quiz and knowledge check results',
          'Review most frequently missed questions',
          'Identify whether learners still struggle with key requirements',
        ],
        objective: 'Identify remaining knowledge gaps after deployment.',
      },
      {
        timing: '60 Days',
        reviewFocus: [
          'Review manager observations, QA spot checks, and sample records',
          'Check whether learners are applying the updated behaviors correctly',
        ],
        objective: 'Validate on-the-job application of the trained requirements.',
      },
      {
        timing: '90 Days',
        reviewFocus: [
          'Review audit findings, deviation trends, CAPA trends, and repeat issues',
          'Determine whether additional reinforcement or content updates are needed',
        ],
        objective: 'Assess whether related performance signals are moving in the desired direction.',
      },
    ],
    measurementTableByRecommendation: pack.recommendedLearningEnhancements.map(measurementRowForEnhancement),
    suggestedFollowUpActions: buildSuggestedFollowUpActions(pack.recommendedLearningEnhancements),
    successIndicators: [
      'Post-training data shows improved quiz/scenario performance.',
      'QA samples show fewer missing documentation fields.',
      'Deviation records show fewer late deviation reports.',
      'Sample records show more consistent documentation of immediate actions.',
      'CAPA reviews show more records with objective effectiveness evidence.',
      'Post-training review shows fewer repeat findings related to the trained process.',
    ],
    baselineNote: 'Baseline should be established from current LMS results, audit findings, deviation records, or QA review samples.',
  };
}

function buildMeasurementActionPlan(): MeasurementActionPlanRow[] {
  return [
    {
      level: 'Knowledge',
      measurementFocus: 'Learner understanding of SOP requirements after training.',
      whatToMeasure: 'Quiz score by competency, most frequently missed questions, scenario/knowledge check first-attempt results, and learner confidence rating if available.',
      howToMeasure: 'Review LMS quiz results by question and competency. Identify questions missed by many learners and compare performance on source-critical topics such as notifying Supervisor/Manager and QA without delay, completing the Deviation Report Form within one business day, documenting immediate actions, and verifying CAPA effectiveness through follow-up audits or monitoring.',
      dataSource: 'LMS results, quiz item analysis, scenario results, confidence ratings if captured.',
      reviewTiming: '30 days after deployment.',
      successSignal: 'Post-training data shows stronger performance on source-critical questions; target to be defined by training/QA owner.',
      actionIfWeak: 'Add targeted reinforcement, rewrite confusing questions, add a short refresher activity, or add more scenario-based practice for the weak competency.',
    },
    {
      level: 'Application',
      measurementFocus: 'Correct application of SOP requirements in actual work.',
      whatToMeasure: 'Whether deviation reports include all minimum required fields, immediate containment actions are documented, QA notification occurs without delay, investigation timelines are followed, and CAPA closure records include objective effectiveness evidence.',
      howToMeasure: 'Sample completed Deviation Report Forms, review deviation files for immediate action documentation, review investigation closure dates and QA management-approved extension records, review CAPA closure records for follow-up audit or monitoring evidence, and use manager observation or QA spot-check checklists.',
      dataSource: 'Completed Deviation Report Forms, deviation files, investigation records, extension approvals, CAPA closure records, manager observations, QA spot checks.',
      reviewTiming: '60 days after deployment.',
      successSignal: 'Sampled work records show more consistent application of the trained requirement; target to be defined by training/QA owner.',
      actionIfWeak: 'Add targeted coaching, a job aid or checklist, a focused refresher on the missed behavior, or a scenario/knowledge check tied to the recurring issue.',
    },
    {
      level: 'Impact',
      measurementFocus: 'Trend in related performance signals after training.',
      whatToMeasure: 'Trend in late deviation reports, incomplete Deviation Report Forms, missing immediate action documentation, investigations exceeding 30 calendar days without QA management-approved extension, CAPAs closed without objective effectiveness evidence, and repeat audit findings related to the deviation/CAPA process.',
      howToMeasure: 'Compare pre-training and post-training trends using available audit findings, deviation records, CAPA records, and manager feedback. Establish baseline during the first review cycle if no baseline exists.',
      dataSource: 'Audit findings, deviation records, CAPA records, trend reports, manager feedback.',
      reviewTiming: '90 days after deployment and during the next available trend review cycle.',
      successSignal: 'Post-training trend review shows movement in the desired direction; target to be defined by training/QA owner.',
      actionIfWeak: 'Add targeted retraining for the specific weak competency, improve the learning enhancement content, add job aids or manager coaching support, or flag a potential process/tooling or SOP clarification issue if training alone does not address the gap.',
    },
  ];
}

function measurementRowForEnhancement(enhancement: CompetencyEnhancement): EnhancementMeasurementRow {
  const text = [
    enhancement.enhancementTitle,
    enhancement.recommendedLearningEnhancement,
    enhancement.findingObservedIssue,
    enhancement.sourceSopRequirement,
  ].join(' ').toLowerCase();
  const enhancementTitle = enhancement.enhancementTitle || enhancement.recommendedLearningEnhancement;

  if (/\bcapa\b|effectiveness|closure|objective evidence|follow-up audit|monitoring evidence/i.test(text)) {
    return {
      enhancementTitle,
      competencyAddressed: enhancement.competencyAddressed,
      whatToMeasure: 'Whether CAPA closure includes objective effectiveness evidence.',
      howToMeasure: 'Review CAPA closure records for documented follow-up audit or monitoring evidence.',
      dataSource: 'CAPA closure records, CAPA trends, and related audit observations.',
      reviewTiming: '90 days after deployment.',
      successSignal: 'Post-training CAPA samples include objective effectiveness evidence; target to be defined by training/QA owner.',
      followUpActionIfWeak: 'Add targeted CAPA effectiveness practice focused on objective evidence and follow-up verification.',
    };
  }

  if (/investigation|30 calendar days|extension|qa management|timeline|closure date/i.test(text)) {
    return {
      enhancementTitle,
      competencyAddressed: enhancement.competencyAddressed,
      whatToMeasure: 'Whether investigations close within 30 calendar days or include QA management-approved extensions.',
      howToMeasure: 'Review investigation closure dates against initiation dates and verify extension records when the 30-calendar-day timeline is exceeded.',
      dataSource: 'Deviation investigation records and QA management-approved extension records.',
      reviewTiming: '60-90 days after deployment.',
      successSignal: 'Post-training record review shows investigations follow the 30-calendar-day rule or include approved extensions; target to be defined by training/QA owner.',
      followUpActionIfWeak: 'Add a focused refresher on the investigation timeline and QA management-approved extension rule.',
    };
  }

  if (/immediate action|containment/i.test(text)) {
    return {
      enhancementTitle,
      competencyAddressed: enhancement.competencyAddressed,
      whatToMeasure: 'Whether immediate containment actions are documented clearly where applicable.',
      howToMeasure: 'Sample deviation files and check whether immediate actions are recorded with enough detail for QA review.',
      dataSource: 'Deviation files, QA spot checks, and sample deviation record review.',
      reviewTiming: '60 days after deployment.',
      successSignal: 'Sampled deviation files show immediate actions documented where applicable; target to be defined by training/QA owner.',
      followUpActionIfWeak: 'Add targeted reinforcement on documenting containment actions.',
    };
  }

  if (/without delay|late|notify|escalat|one business day/i.test(text)) {
    return {
      enhancementTitle,
      competencyAddressed: enhancement.competencyAddressed,
      whatToMeasure: 'Whether Supervisor/Manager and QA are notified without delay and the Deviation Report Form is completed within one business day when required.',
      howToMeasure: 'Review notification timestamps, report form completion dates, deviation records, and manager or QA spot-check notes.',
      dataSource: 'Deviation records, Deviation Report Forms, notification logs if available, manager observations, QA spot checks.',
      reviewTiming: '30 and 60 days after deployment.',
      successSignal: 'Post-training records show notification and reporting timelines are followed; target to be defined by training/QA owner.',
      followUpActionIfWeak: 'Add targeted reinforcement on who must be notified and the required timing.',
    };
  }

  if (/deviation report|report form|documentation|required field|complete|minimum field/i.test(text)) {
    return {
      enhancementTitle,
      competencyAddressed: enhancement.competencyAddressed,
      whatToMeasure: 'Whether all minimum required Deviation Report Form fields are included.',
      howToMeasure: 'QA review of completed Deviation Report Forms against the required field list.',
      dataSource: 'Completed Deviation Report Forms and QA documentation review samples.',
      reviewTiming: '60 days after deployment.',
      successSignal: 'Sampled Deviation Report Forms include the required minimum fields; target to be defined by training/QA owner.',
      followUpActionIfWeak: 'Revise the checklist, add a job aid, or add targeted refresher content.',
    };
  }

  return {
    enhancementTitle,
    competencyAddressed: enhancement.competencyAddressed,
    whatToMeasure: `${enhancement.competencyAddressed || 'Related competency'} performance and learner response patterns tied to this enhancement.`,
    howToMeasure: 'Review the related quiz or scenario results first, then sample work records or observations connected to the same competency.',
    dataSource: 'Quiz results, scenario results, manager observations, QA spot checks, and related process records.',
    reviewTiming: enhancement.contentType === 'knowledgeCheck' ? '30 days after deployment.' : '60 days after deployment.',
    successSignal: 'Post-training review shows stronger performance on the related competency; target to be defined by training/QA owner.',
    followUpActionIfWeak: 'Add targeted reinforcement instead of assigning the full SOP again.',
  };
}

function buildSuggestedFollowUpActions(enhancements: CompetencyEnhancement[]): string[] {
  const combined = enhancements.map((enhancement) => [
    enhancement.enhancementTitle,
    enhancement.findingObservedIssue,
    enhancement.sourceSopRequirement,
    enhancement.competencyAddressed,
  ].join(' ').toLowerCase()).join('\n');
  const actions = new Set<string>();

  actions.add('Review missed questions related to the recommended enhancements after 30 days.');

  if (/deviation report|report form|documentation|required field|complete/i.test(combined)) {
    actions.add('Sample completed Deviation Report Forms after 60 days to confirm required fields are included.');
  }
  if (/immediate action|containment/i.test(combined)) {
    actions.add('Review whether immediate containment actions are documented consistently.');
  }
  if (/capa|effectiveness|closure|objective evidence/i.test(combined)) {
    actions.add('Check CAPA closure records for objective effectiveness evidence.');
  }
  if (/without delay|late|notify|escalat|one business day/i.test(combined)) {
    actions.add('Monitor the trend in late deviation reporting after training.');
  }

  actions.add('If weak areas persist, add targeted reinforcement instead of assigning the full SOP again.');
  return [...actions];
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function listPhrase(values: string[]): string {
  if (values.length <= 1) return values[0] || '';
  if (values.length === 2) return `${values[0]} and ${values[1]}`;
  return `${values.slice(0, -1).join(', ')}, and ${values[values.length - 1]}`;
}

function formatSourceDocument(source: ParsedDocument): string {
  return [
    `Filename: ${source.filename}`,
    `Inferred title: ${source.inferredTitle}`,
    source.sections
      .map((section, index) => `[${index + 1}] ${section.heading || `Source section ${index + 1}`}\n${section.text}`)
      .join('\n\n'),
  ].join('\n\n').slice(0, 40_000);
}

const PROTECTED_QUALIFIER_PATTERNS: { label: string; pattern: RegExp }[] = [
  { label: 'without delay', pattern: /\bwithout delay\b/i },
  { label: 'where applicable', pattern: /\bwhere applicable\b/i },
  { label: 'at minimum', pattern: /\bat minimum\b/i },
  { label: 'within one business day', pattern: /\bwithin one business day\b/i },
  { label: 'within 30 calendar days', pattern: /\bwithin 30 calendar days\b/i },
  { label: 'unless approved by QA management', pattern: /\bunless approved by QA management\b/i },
  { label: 'five years or longer if required', pattern: /\bfive years or longer if required\b/i },
  { label: 'date and time of occurrence, if known, and date/time of detection', pattern: /\bdate and time of occurrence,\s*if known,\s*and date\/time of detection\b/i },
];

const DEVIATION_REPORT_REQUIRED_FIELDS = [
  'accurate, objective, and complete description of the deviation',
  'date and time of occurrence, if known, and date/time of detection',
  'affected process, material, equipment, or batch',
  'immediate actions taken',
  'identification of impacted systems or records, if applicable',
];

function qualityIssuesForEnhancement(enhancement: CompetencyEnhancementPack['recommendedLearningEnhancements'][number]): string[] {
  const issues: string[] = [];
  const requirementText = [
    enhancement.sourceSopRequirement,
    enhancement.sourceSopReference,
  ].join('\n');
  const generatedText = [
    enhancement.learnerFacingContent,
    enhancement.correctAnswer,
    enhancement.feedbackText,
    ...(enhancement.answerChoices || []),
  ].join('\n');

  PROTECTED_QUALIFIER_PATTERNS.forEach(({ label, pattern }) => {
    if (pattern.test(requirementText) && !pattern.test(generatedText)) {
      issues.push(`Missing source qualifier: ${label}.`);
    }
  });

  if (unsupportedProceduralClaimRisk(enhancement)) {
    issues.push('Potential unsupported procedural claim: classify for SME review or tie the claim to a specific SOP requirement.');
  }

  if (['scenario', 'branchingChoice'].includes(enhancement.contentType)) {
    if (!hasDecisionPoint(enhancement.learnerFacingContent)) {
      issues.push('Scenario/branching content does not include a clear decision point.');
    }
    if ((enhancement.answerChoices || []).length < 2) {
      issues.push('Scenario/branching content is missing answer choices.');
    }
    if (!enhancement.correctAnswer?.trim()) {
      issues.push('Scenario/branching content is missing a correct answer.');
    }
    if (!enhancement.feedbackText?.trim()) {
      issues.push('Scenario/branching content is missing feedback text.');
    }
  }

  if (enhancement.contentType === 'knowledgeCheck') {
    if ((enhancement.answerChoices || []).length < 2) issues.push('Knowledge check is missing answer choices.');
    if (!enhancement.correctAnswer?.trim()) issues.push('Knowledge check is missing a correct answer.');
    if (!enhancement.feedbackText?.trim()) issues.push('Knowledge check is missing feedback text.');
  }

  if (enhancement.contentType === 'checklist' && isDeviationReportChecklist(enhancement)) {
    DEVIATION_REPORT_REQUIRED_FIELDS.forEach((field) => {
      if (!containsMeaningfully(generatedText, field)) {
        issues.push(`Checklist missing required source field: ${field}.`);
      }
    });
  }

  const genericPhrase = genericLanguagePhrase(generatedText);
  if (genericPhrase) {
    issues.push(`Generic language should be replaced with finding- and SOP-specific wording: "${genericPhrase}".`);
  }

  if (!hasPerformanceEvidence(enhancement.performanceEvidence)) {
    issues.push('Recommendation does not include performance evidence. If none was provided, state that explicitly and classify conservatively.');
  }

  if (!enhancement.safetyClassification) {
    issues.push('Safety classification is missing.');
  }

  if (!enhancement.smeReviewNote?.trim()) {
    issues.push('SME review note is missing.');
  }

  return issues;
}

function hasDecisionPoint(value: string): boolean {
  return /\bwhat should|what would|which action|choose|select|decide|decision|do first|next step\b/i.test(value);
}

function hasPerformanceEvidence(value: string): boolean {
  const text = value.trim().toLowerCase();
  if (!text) return false;
  if (/no performance evidence provided/.test(text)) return false;
  if (/\b(manager feedback|audit|finding|incident|lms|score|missed|quiz|observation|capa trend|performance|competency framework|proficiency|basic|intermediate|advanced)\b/i.test(text)) return true;
  if (/\bshall|must|required|sop requires|procedure requires|source requirement\b/i.test(text)) return false;
  return text.length > 20;
}

function genericLanguagePhrase(value: string): string | null {
  const generic = [
    'this is important for compliance',
    'this ensures quality',
    'this improves understanding',
    'this helps learners understand',
    'this reinforces compliance',
  ];
  const lower = value.toLowerCase();
  return generic.find((phrase) => lower.includes(phrase)) || null;
}

function unsupportedProceduralClaimRisk(enhancement: CompetencyEnhancementPack['recommendedLearningEnhancements'][number]): boolean {
  if (enhancement.safetyClassification === 'Requires SME review') return false;
  const contextText = [
    enhancement.findingObservedIssue,
    enhancement.learnerFacingContent,
    enhancement.correctAnswer,
    enhancement.feedbackText,
  ].join(' ');
  const sourceText = [
    enhancement.sourceSopRequirement,
    enhancement.sourceSopReference,
  ].join(' ');
  const riskyClaims = contextText.match(/\b(must|shall|required|requires|responsible for|within \d+|notify|approve|submit|document|retain|close)\b[^.?!]*/gi) || [];
  return riskyClaims.some((claim) => {
    const terms = (claim.toLowerCase().match(/[a-z0-9]{5,}/g) || [])
      .filter((term) => !['required', 'requires', 'shall', 'within', 'notify', 'document'].includes(term));
    return terms.length >= 2 && !terms.some((term) => sourceText.toLowerCase().includes(term));
  });
}

function isDeviationReportChecklist(enhancement: CompetencyEnhancementPack['recommendedLearningEnhancements'][number]): boolean {
  const text = [
    enhancement.enhancementTitle,
    enhancement.recommendedLearningEnhancement,
    enhancement.sourceSopRequirement,
    enhancement.learnerFacingContent,
  ].join(' ');
  return /deviation report|report form|at minimum/i.test(text);
}

function containsMeaningfully(haystack: string, requiredField: string): boolean {
  const normalized = normalizeText(haystack);
  const terms = normalizeText(requiredField)
    .split(/\s+/)
    .filter((term) => term.length >= 4 && !['with', 'that', 'this'].includes(term));
  const hits = terms.filter((term) => normalized.includes(term)).length;
  return hits >= Math.max(2, Math.ceil(terms.length * 0.55));
}

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9 /]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function formatInputSource(source: OptimizationInputSource): string {
  return `INPUT: ${source.label}
Kind: ${source.kind}
Filename: ${source.filename}
Summary: ${source.summary}
Content:
${source.rawText.slice(0, 12_000)}`;
}

function isEnhancementContentType(value: unknown): value is EnhancementContentType {
  return typeof value === 'string' && CONTENT_TYPES.includes(value as EnhancementContentType);
}

function isSafetyClassification(value: unknown): value is EnhancementSafetyClassification {
  return typeof value === 'string' && SAFETY_CLASSIFICATIONS.includes(value as EnhancementSafetyClassification);
}

function asObjectArray<T>(value: unknown): T[] {
  return Array.isArray(value)
    ? value.filter((item): item is T => item !== null && typeof item === 'object')
    : [];
}

function asTextArray(value: unknown): string[] {
  const items = Array.isArray(value) ? value : value == null ? [] : [value];
  return items.map(stripMarkdown).filter(Boolean);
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
