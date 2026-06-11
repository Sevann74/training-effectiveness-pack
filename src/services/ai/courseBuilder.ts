// Build an entire course from a parsed document.
// Two-pass design:
//   1) Outline pass — model proposes screen list (titles, types, source-section ids)
//   2) Screen pass — for each outline item, model fills blocks using ONLY source content
// Optional 3) Image pass — DALL-E hero images for selected screens.
//
// Strict rule (enforced via system prompt + tool schema): every word in the
// generated course must be derivable from the uploaded document. No invention.

import { v4 as uuid } from 'uuid';
import type {
  Block,
  CourseProject,
  CourseStrategySelection,
  GeneratedElementOrigin,
  Screen,
  ScreenType,
} from '@/models/types';
import { DEFAULT_THEME, DEFAULT_QUIZ_SETTINGS, DEFAULT_TRACKING_SETTINGS } from '@/models/types';
import type { ParsedDocument } from '@/services/docs/parse';
import { chatCompletion, generateImage } from '@/services/ai/openai';
import { useAIStore } from '@/store/useAIStore';

export type ContentControlMode = 'flexible' | 'sourceFaithful' | 'regulatedEnhanced' | 'regulatedTraceable';

export interface BuildOptions {
  courseTitle: string;
  targetLength: 'short' | 'medium' | 'long'; // 5-7 / 8-12 / 13-20 screens
  allowedInteractions: ScreenType[]; // subset users can pick
  applyInstructionalDesign: boolean; // permits more aggressive condensing/restructuring
  generateImages: boolean;
  imageCount: number; // total images to generate (hero on N screens)
  generateKnowledgeChecks: boolean; // generate questions for knowledgeCheck screens
  generateFinalQuiz: boolean; // append a final quiz screen with 5-8 questions
  finalQuizQuestionCount: number; // default 5
  contentControlMode?: ContentControlMode;
  courseStrategy?: CourseStrategySelection;
  approvedStoryboard?: CourseStoryboardItem[];
  additionalGuidance?: string; // optional author guidance for tone, audience, emphasis, or structure
  optimizationGuidance?: string; // evidence-informed design guidance; not learner-facing source facts
}

export interface BuildResult {
  project: CourseProject;
  imageErrors: string[]; // accumulated image-generation error messages
  imagesGenerated: number;
  imagesAttempted: number;
}

export interface BuildProgress {
  phase: 'parsing' | 'outline' | 'screens' | 'images' | 'quizzes' | 'done' | 'error';
  message: string;
  current?: number;
  total?: number;
}

export interface CourseStoryboardItem {
  id: string;
  title: string;
  source: string;
  learningPurpose: string;
  interaction: ScreenType;
  risk: 'low' | 'medium' | 'high';
  sourceSectionIndices: number[];
  intent: string;
}

interface OutlineItem {
  title: string;
  type: ScreenType;
  sourceSectionIndices: number[]; // refs into parsed.sections
  intent: string; // 1-line note from model about what this screen covers
}

interface OutlineResponse {
  outline: OutlineItem[];
}

interface BlockSpec {
  type:
    | 'heading'
    | 'paragraph'
    | 'bulletList'
    | 'numberedList'
    | 'callout'
    | 'note'
    | 'accordion'
    | 'tabs'
    | 'cards'
    | 'steps';
  text?: string;
  level?: 1 | 2 | 3;
  variant?: string;
  title?: string;
  items?: string[];
  accordionItems?: { title: string; content: string }[];
  tabItems?: { label: string; content: string }[];
  cardItems?: { front: string; back: string }[];
  stepItems?: { title: string; description: string }[];
}

interface ScreenContentResponse {
  blocks: BlockSpec[];
  imagePrompt?: string; // optional visual prompt the model recommends for this screen
  imageCaption?: string; // optional short caption to display under the screen image
}

const TARGET_RANGE: Record<BuildOptions['targetLength'], [number, number]> = {
  short: [5, 7],
  medium: [8, 12],
  long: [13, 20],
};

const MANDATORY_QUALIFIER_GUIDANCE = `MANDATORY QUALIFIER PRESERVATION:
- Preserve procedural qualifiers and compliance-critical language, including "without delay", "where applicable", "within one business day", "within 30 calendar days", "unless approved by QA management", "at minimum", and "five years or longer if required" when those terms appear in the source.
- Do not generalize away required roles, timelines, conditions, exceptions, minimum fields, retention requirements, approval requirements, or access restrictions.`;

function getContentControlMode(opts: Pick<BuildOptions, 'contentControlMode'>): ContentControlMode {
  return opts.contentControlMode || 'sourceFaithful';
}

function isRegulatedMode(mode: ContentControlMode): boolean {
  return mode === 'regulatedEnhanced' || mode === 'regulatedTraceable';
}

function sourceRuleForMode(mode: ContentControlMode): string {
  if (mode === 'flexible') {
    return `FLEXIBLE SOURCE RULE: Core learner-facing facts, policies, definitions, procedures, metrics, names, and requirements must come from the source document. You may add light instructional framing, generic practice setup, and non-policy examples only when clearly presented as practice context, not as source facts. Never invent company policy, regulatory requirements, performance data, audit findings, names, dates, or metrics.`;
  }

  if (isRegulatedMode(mode)) {
    return `REGULATED TRACEABILITY RULE: Every learner-facing fact, requirement, process, role, timing, condition, exception, definition, and qualifier MUST be traceable to the source document. Preserve obligation language and meaning: shall, must, may, should, where applicable, unless approved, within X days, responsible role, exception, and condition. Do not convert optional or conditional source language into mandatory steps. Do not add examples, policy details, metrics, names, regulations, or process steps that are not in the source.`;
  }

  return `STRICT SOURCE RULE: Every fact, example, name, statistic, definition, and concept in the course MUST come from the source document. You may rephrase, condense, simplify, restructure, and reformat, but you MUST NOT introduce information that cannot be traced to the source. If a section is unclear or missing detail, prefer brevity over invention. Never add fictitious examples, quotes, or data.`;
}

function contentControlGuidance(mode: ContentControlMode): string {
  if (mode === 'flexible') {
    return `CONTENT CONTROL MODE: Flexible
- This is general (non-regulated) content. Prioritize engagement, clarity, and motivation.
- You have creative latitude: add helpful analogies, illustrative examples, relatable scenarios, transitions, and motivational framing to make the material memorable.
- Keep any factual claims, names, statistics, and definitions consistent with the source; clearly illustrative examples may be invented, but must not contradict the source or pose as official policy, metrics, or requirements.
- Favor varied, interactive screen types and a strong narrative arc over verbatim coverage.
- Optimization inputs may guide emphasis, practice, and assessment.`;
  }

  if (mode === 'regulatedEnhanced') {
    return `CONTENT CONTROL MODE: Regulated Enhanced
- Import the source-controlled SOP content completely, in the original order, and without changing the source requirements.
- Preserve all mandatory, optional, conditional, timing, approval, owner, record, retention, and exception language.
- Keep qualifiers attached to the requirement they qualify, especially "may", "where applicable", "unless", "shall", and "must".
- Use optimization findings only to add separate reinforcement, decision checks, practice framing, and assessment emphasis. Do not use optimization findings to create or change SOP policy content.
- Clearly separate source content from generated reinforcement so reviewers can approve the learning design without worrying that the SOP was rewritten.`;
  }

  if (mode === 'regulatedTraceable') {
    return `CONTENT CONTROL MODE: Regulated Verbatim
- Import the source-controlled SOP content completely, in the original order, and without changing the source requirements.
- Preserve all mandatory, optional, conditional, timing, approval, owner, record, retention, and exception language.
- Keep qualifiers attached to the requirement they qualify, especially "may", "where applicable", "unless", "shall", and "must".
- Do not convert a descriptive list into a required sequence unless the source clearly states the order.
- Add only source-grounded checks when requested. Do not add extra instructional scenarios or policy examples.
- Prefer source-faithful labels such as "requirements", "elements", or "considerations" unless the source explicitly defines ordered steps.`;
  }

  return `CONTENT CONTROL MODE: Source-Faithful
- Apply instructional design best practices while preserving the meaning, intent, and traceability of source requirements.
- Improve readability and interaction design while keeping all learner-facing facts grounded in the source.
- Rephrase and reorganize carefully, but do not add new policy content, metrics, process steps, names, or examples not supported by the source.
- Optimization inputs may guide emphasis, practice, and assessment.`;
}

const TRAINING_TYPE_LABELS: Record<CourseStrategySelection['trainingType'], string> = {
  sourceFaithfulSop: 'Source-faithful SOP course',
  updateOnly: 'Update-only course',
  competencyReinforcement: 'Competency reinforcement',
  scenarioPractice: 'Scenario practice',
  knowledgeCheckOnly: 'Knowledge check only',
  microlearning: 'Microlearning',
};

const MAIN_GOAL_LABELS: Record<CourseStrategySelection['mainGoal'], string> = {
  complianceCompletion: 'Compliance completion',
  correctExecution: 'Correct execution',
  reduceErrors: 'Reduce errors',
  auditReadiness: 'Improve audit readiness',
  reinforceWeakCompetency: 'Reinforce weak competency',
};

function courseStrategyGuidance(strategy?: CourseStrategySelection): string {
  if (!strategy) {
    return `COURSE STRATEGY:
- Default to a source-faithful course that improves readability, practice, and assessment without changing source meaning.`;
  }

  const type = TRAINING_TYPE_LABELS[strategy.trainingType];
  const goal = MAIN_GOAL_LABELS[strategy.mainGoal];
  const typeGuidance: Record<CourseStrategySelection['trainingType'], string> = {
    sourceFaithfulSop: 'Cover the source procedure completely. Use chunking, source references, checks, and decision support without changing requirements.',
    updateOnly: 'Focus on what changed, what learners must do differently, and which existing habits may need correction. Avoid reteaching unchanged background unless needed for context.',
    competencyReinforcement: 'Prioritize weak competency areas with reinforcement, practice, and assessment while preserving all source requirements.',
    scenarioPractice: 'Prioritize realistic, source-grounded decision practice. Every correct answer must trace back to the source.',
    knowledgeCheckOnly: 'Keep content concise and build assessment around the source requirements. Do not add decorative long-form screens.',
    microlearning: 'Keep the course short, focused, and action-oriented. Use one concept per screen and avoid broad background unless required by the source.',
  };
  const goalGuidance: Record<CourseStrategySelection['mainGoal'], string> = {
    complianceCompletion: 'Make required content clear, complete, auditable, and easy to complete.',
    correctExecution: 'Emphasize who does what, when, required documentation, conditions, and decision points.',
    reduceErrors: 'Emphasize likely error points, reinforcement checks, and practice around misunderstood requirements.',
    auditReadiness: 'Emphasize traceability, documentation expectations, records, timelines, and evidence of completion.',
    reinforceWeakCompetency: 'Emphasize competency gaps, practice, feedback, and targeted assessment.',
  };

  return `COURSE STRATEGY:
- Training type: ${type}.
- Main goal: ${goal}.
- Strategy guidance: ${typeGuidance[strategy.trainingType]}
- Goal guidance: ${goalGuidance[strategy.mainGoal]}`;
}

function lockedLearningPatternGuidance(): string {
  return `LOCKED LEARNING PATTERNS:
- SOP Section Template: what this section requires; key responsibilities; required timeline/condition; key takeaway; source reference.
- Procedure Step Template: step; who does it; when; required documentation; source reference. Use only when the source provides a true ordered process.
- Scenario Template: situation; decision; choices; feedback; source requirement. Scenario context may be generated, but the correct response must be traceable to the source.
- Checklist Template: required field/action; why it matters; source reference.
- Keep source-faithful content separate from generated practice, reinforcement, and assessment. Do not blend optimization evidence into source requirements.`;
}

function sourceFaithfulLearningDesignGuidance(enabled: boolean, mode: ContentControlMode): string {
  if (!enabled) {
    return `SOURCE-FAITHFUL LEARNING DESIGN: Minimal
- Stay close to the source structure.
- Use only light cleanup, clear headings, and simple formatting.`;
  }

  const scenarioBoundary = mode === 'flexible'
    ? 'Generic practice context is allowed, but it must not read like a new policy, requirement, metric, audit finding, or SOP fact.'
    : 'Scenario context may be realistic and workplace-based, but every correct answer and learner-facing requirement must be traceable to the source content.';

  return `SOURCE-FAITHFUL LEARNING DESIGN
Guiding principle: Better learning design without changing the approved procedure.

Scenario-based learning:
- Use realistic workplace scenarios, decision points, case-based practice, role-based situations, "what would you do next?" activities, and application-focused questions.
- ${scenarioBoundary}
- Do not invent requirements, regulatory expectations, process steps, responsibilities, timelines, metrics, audit findings, or facts not found in the source.
- Do not use analogies that replace, reinterpret, or weaken source requirements.
- Do not create a scenario where the correct answer cannot be traced back to the source content.

Cognitive load reduction:
- Chunk long SOP sections into manageable screens.
- Keep one major concept per screen where possible.
- Use progressive disclosure, short summaries, decision trees, visual process maps, reinforcement questions, key takeaway blocks, visual hierarchy, and grouping of related information.
- Do not delete required content, change procedural meaning, remove conditions or qualifiers, or simplify requirements to the point of altering intent.
- Do not hide required information behind optional interactions. If an interaction reinforces a requirement, the requirement must also be visible in normal learner-facing content.`;
}

function targetRangeForMode(mode: ContentControlMode, targetLength: BuildOptions['targetLength'], parsed: ParsedDocument): [number, number] {
  const [baseMin, baseMax] = TARGET_RANGE[targetLength];
  if (!isRegulatedMode(mode)) return [baseMin, baseMax];

  const sourceSectionCount = parsed.sections.filter((section) => section.text.trim() || section.heading?.trim()).length;
  const regulatedMin = Math.max(baseMin, Math.min(16, Math.ceil(sourceSectionCount / 2) + 2));
  const regulatedMax = Math.max(baseMax, Math.min(24, sourceSectionCount + 4));
  return [regulatedMin, regulatedMax];
}

// ============================================================
// OUTLINE PASS
// ============================================================
async function generateOutline(
  parsed: ParsedDocument,
  opts: BuildOptions,
): Promise<OutlineResponse> {
  const { settings } = useAIStore.getState();
  const contentMode = getContentControlMode(opts);
  const [minScreens, maxScreens] = targetRangeForMode(contentMode, opts.targetLength, parsed);

  // Build numbered section map for the model to reference
  const sectionMap = parsed.sections
    .map((s, i) => `[${i}] ${s.heading ? `## ${s.heading}\n` : ''}${s.text}`)
    .join('\n\n');

  const allowedTypesList = ['title', ...opts.allowedInteractions, 'summary'].join(', ');

  const system = `You are a senior instructional designer building a professional e-learning course outline from a source document.

${sourceRuleForMode(contentMode)}

${MANDATORY_QUALIFIER_GUIDANCE}

${contentControlGuidance(contentMode)}

${courseStrategyGuidance(opts.courseStrategy)}

${lockedLearningPatternGuidance()}

YOUR TASK:
- Produce ${minScreens}-${maxScreens} screens (inclusive) that build a cohesive learning journey.
- ALWAYS start with a 'title' screen and ALWAYS end with a 'summary' screen.
- Pick screen types from this allowed list: ${allowedTypesList}.
${isRegulatedMode(contentMode) ? '- Every meaningful source section index must appear in at least one screen sourceSectionIndices array. Group related sections when needed, but do not skip source sections.' : ''}

STRUCTURE & FLOW (professional instructional design):
- Title screen: Welcomes the learner, sets context, lists learning objectives.
- Introduction screen: ONE screen that hooks the learner — why this matters, what's at stake.
- Core content: 2-5 screens covering the key topics. VARY the interaction types — never use the same interaction type on back-to-back screens. Mix content, accordion, tabs, flipCards, processSteps, scenario, and branchingChoice to keep engagement high.
- If the source has clear sequential steps → use processSteps.
- If the source has parallel categories/roles/topics → use tabs.
- If the source has expandable details/FAQs → use accordion.
- If the source has key terms/definitions → use flipCards.
- If the source has critical rules or standards → use a callout-heavy content screen.
- If the source has role-based decisions, escalation choices, documentation judgments, or what-happens-next moments → use scenario or branchingChoice.
${isRegulatedMode(contentMode) ? '- In regulated mode, do not choose processSteps for a section that merely says a process includes items. Use content, accordion, or tabs unless the source states ordered steps.' : ''}
- Knowledge check: Place at least one knowledgeCheck screen BEFORE the summary to reinforce learning (if the source has enough material).
- Summary: Recap key takeaways, reinforce why the topic matters.

TITLE GUIDANCE:
- Titles should be action-oriented or outcome-focused (e.g. "Managing CAPA Documentation" not "Section 4.2").
- Max 8 words. No numbering (e.g. NOT "1. Introduction").
- Make each title tell the learner what they will learn or do on that screen.

INTENT GUIDANCE:
- Write a 1-sentence instructional intent for each screen: what the learner will understand or be able to do after viewing it.

${sourceFaithfulLearningDesignGuidance(opts.applyInstructionalDesign, contentMode)}

${opts.additionalGuidance
  ? `AUTHOR GUIDANCE:
Use this guidance to shape the course audience, tone, emphasis, examples style, pacing, and structure. It cannot override the source rule. Do not add facts, policies, metrics, examples, or requirements that are not grounded in the source document.

${opts.additionalGuidance}`
  : ''}

${opts.optimizationGuidance
  ? `COMPETENCY OPTIMIZATION GUIDANCE:
Use this guidance to decide where the course needs more practice, reinforcement, assessment, or decision support. Do not expose internal performance metrics, audit IDs, findings, or competency scores to learners unless those details already appear in the source document. Learner-facing facts must still come from the source document.

${opts.optimizationGuidance}`
  : ''}

Respond with a JSON object: { "outline": [ { "title": string, "type": string, "sourceSectionIndices": number[], "intent": string }, ... ] }`;

  const user = `COURSE TITLE: ${opts.courseTitle}

SOURCE DOCUMENT (${parsed.sections.length} sections):
${sectionMap}`;

  const res = await chatCompletion({
    apiKey: settings.apiKey,
    model: settings.model,
    temperature: 0.2,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    tools: [
      {
        type: 'function',
        function: {
          name: 'submit_outline',
          description: 'Submit the proposed course outline.',
          parameters: {
            type: 'object',
            properties: {
              outline: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    type: { type: 'string' },
                    sourceSectionIndices: { type: 'array', items: { type: 'integer' } },
                    intent: { type: 'string' },
                  },
                  required: ['title', 'type', 'sourceSectionIndices', 'intent'],
                  additionalProperties: false,
                },
              },
            },
            required: ['outline'],
            additionalProperties: false,
          },
        },
      },
    ],
    toolChoice: 'required',
  });

  const tc = res.toolCalls[0];
  if (!tc) throw new Error('Model did not return an outline.');
  const parsedArgs = JSON.parse(tc.arguments) as OutlineResponse;
  if (!parsedArgs.outline?.length) throw new Error('Empty outline returned.');
  return parsedArgs;
}

export async function generateCourseStoryboard(
  parsed: ParsedDocument,
  opts: BuildOptions,
  onProgress?: (p: BuildProgress) => void,
): Promise<CourseStoryboardItem[]> {
  onProgress?.({ phase: 'outline', message: 'Creating storyboard for review...' });
  const outline = await generateOutline(parsed, opts);
  const contentMode = getContentControlMode(opts);
  const items = ensureOutlineCoverage(asObjectArray<OutlineItem>(outline.outline)
    .filter((item) => item.type === 'title' || item.type === 'summary' || opts.allowedInteractions.includes(item.type as ScreenType)),
    parsed,
    contentMode,
  );
  return items.map((item) => storyboardItemFromOutline(item, parsed));
}

function storyboardItemFromOutline(item: OutlineItem, parsed: ParsedDocument): CourseStoryboardItem {
  const source = sourceReferenceForItem(item, parsed) || 'General source context';
  const sourceText = sourceTextForItem(item, parsed);
  return {
    id: uuid(),
    title: stripMarkdown(item.title) || 'Course Screen',
    source,
    learningPurpose: stripMarkdown(item.intent) || 'Cover the referenced source content clearly.',
    interaction: item.type,
    risk: inferStoryboardRisk(item, sourceText),
    sourceSectionIndices: sanitizeSourceSectionIndices(item.sourceSectionIndices, parsed.sections.length),
    intent: stripMarkdown(item.intent) || 'Cover the referenced source content clearly.',
  };
}

function inferStoryboardRisk(item: Pick<OutlineItem, 'type'>, sourceText: string): CourseStoryboardItem['risk'] {
  const text = sourceText.toLowerCase();
  if (/\b(shall|must|required|within|without delay|qa|quality assurance|capa|deviation|audit|21\s*cfr|retention|approval|approved)\b/i.test(text)) {
    return 'high';
  }
  if (['scenario', 'branchingChoice', 'knowledgeCheck', 'finalQuiz'].includes(item.type) || /\b(should|may|where applicable|record|document|timeline|responsib)/i.test(text)) {
    return 'medium';
  }
  return 'low';
}

function outlineItemsFromStoryboard(storyboard: CourseStoryboardItem[], opts: BuildOptions, parsed: ParsedDocument): OutlineItem[] {
  return storyboard
    .map((item) => ({
      title: stripMarkdown(item.title) || 'Course Screen',
      type: item.interaction,
      sourceSectionIndices: sanitizeSourceSectionIndices(item.sourceSectionIndices, parsed.sections.length),
      intent: stripMarkdown(item.learningPurpose || item.intent) || 'Cover the referenced source content clearly.',
    }))
    .filter((item) => item.type === 'title' || item.type === 'summary' || opts.allowedInteractions.includes(item.type as ScreenType) || item.type === 'finalQuiz');
}

// ============================================================
// SCREEN PASS
// ============================================================
async function generateScreenContent(
  parsed: ParsedDocument,
  outlineItem: OutlineItem,
  opts: BuildOptions,
): Promise<ScreenContentResponse> {
  const { settings } = useAIStore.getState();
  const contentMode = getContentControlMode(opts);

  const referencedSections = outlineItem.sourceSectionIndices
    .map((i) => parsed.sections[i])
    .filter(Boolean)
    .map((s, idx) => `[${idx}] ${s.heading ? `## ${s.heading}\n` : ''}${s.text}`)
    .join('\n\n');

  const system = `You are writing the BLOCKS for a single course screen using ONLY the provided source sections.

${sourceRuleForMode(contentMode)}

${MANDATORY_QUALIFIER_GUIDANCE}

${contentControlGuidance(contentMode)}

${courseStrategyGuidance(opts.courseStrategy)}

${lockedLearningPatternGuidance()}

SCREEN: "${outlineItem.title}" (type: ${outlineItem.type})
INTENT: ${outlineItem.intent}

CRITICAL FORMATTING RULES — VIOLATIONS WILL BREAK THE COURSE:
1. NEVER include a heading block whose text matches or paraphrases the screen title "${outlineItem.title}". The screen title is rendered automatically by the player; a duplicate heading looks broken.
2. NEVER use Markdown syntax in any text field. NO **bold**, NO *italic*, NO \`code\`, NO ###, NO bullet dashes (-), NO pipe-tables (|). Output plain learner-facing prose only. Emphasis is achieved by using callout blocks or short bulletList items, NOT by markdown.
3. If the source contains a table or list-like data, restructure it into a proper bulletList, accordion, tabs, or stepItems block — NEVER dump raw table text into a paragraph.
4. Keep paragraphs SHORT (1-3 sentences). Break long ideas into multiple small blocks.
5. Each block should add NEW information; do not restate the previous block.

BLOCK GUIDANCE BY SCREEN TYPE:
- title: ONE short paragraph (1-2 sentences) that orients the learner. NO heading. NO bullet list. Tone: welcoming and professional.
- content / imageText: 1-2 short paragraphs that set up the concept + ONE supporting visual block (bulletList, numberedList, OR a callout). Total 2-3 blocks. If the content has a key rule or warning, use a callout with variant 'important' or 'warning'. NO duplicate-of-title heading.
- accordion: 3-6 accordionItems. Each title is 2-5 words, action-oriented (e.g. "Review the plan"). Each content is 1-2 punchy sentences. Optionally one very short paragraph (1 sentence) BEFORE the accordion as context.
- tabs: 2-5 tabItems. Each label is 1-3 words. Each content is 2-4 sentences — give real substance, not filler. Use tabs when the source naturally has parallel categories (roles, phases, types).
- flipCards: MUST include one cards block with 3-8 cardItems. Front = a key term, acronym, or concept question (3-8 words). Back = a crisp definition, fact, or answer (1-2 sentences). If the source sections do not provide enough term/definition pairs, do not force flip cards; use standard content blocks instead.
- processSteps: 3-7 stepItems in clear sequence. Each title is 2-5 words (imperative verb preferred: "Document", "Review", "Submit"). Each description is 1-2 sentences with a clear action.
${isRegulatedMode(contentMode) ? '- Regulated mode processSteps rule: use processSteps only when the source clearly gives ordered steps. If the source says "includes", "may include", "where applicable", or lists investigation elements without order, use tabs, accordion, bulletList, or callout instead. Preserve qualifiers in the learner text.' : ''}
- scenario: Use one callout titled "Situation" with a realistic workplace setup grounded in the source, one paragraph asking what the learner should do next, and one cards block with 2-4 choices. Choice feedback must point back to the source requirement. Do not invent facts.
- branchingChoice: Use one short paragraph setting up a source-grounded decision and one cards block with 2-3 choices. The choices should compare plausible learner actions; feedback must be traceable to the source.
- knowledgeCheck: ONE short paragraph framing the recap (e.g. "Before moving on, confirm you understand the key points.") + ONE bulletList of 3-5 key takeaways. Each takeaway is one focused sentence.
- summary: ONE short closing paragraph that reinforces WHY the topic matters + ONE bulletList of 3-6 key takeaways + ONE numberedList of 3-4 concrete "what to do next" actions the learner can apply, each grounded in the source. If the source has key timelines, rules, or facts worth a quick-reference, add ONE callout (variant 'tip' or 'info') summarizing them. Make the learner feel accomplished.

WRITING STYLE:
- Use short, confident sentences. One idea per sentence.
- Prefer active voice: "Submit the report" not "The report should be submitted."
- Front-load meaning: the most important word or phrase should come first.
- Use strong, precise verbs. Avoid weak hedging ("somewhat", "in some cases", "it is suggested that").

${isRegulatedMode(contentMode)
  ? `REGULATED INSTRUCTIONAL DESIGN MODE:
- Improve readability through structure, chunking, headings, interactions, callouts, and checks.
- Do not omit requirements, conditions, responsibilities, timings, approvals, records, exceptions, or retention rules.
- Preserve the meaning of source obligation language even when rephrasing.
- Reinforcement may add practice framing, but not new SOP facts.`
  : sourceFaithfulLearningDesignGuidance(opts.applyInstructionalDesign, contentMode)}

${opts.additionalGuidance
  ? `AUTHOR GUIDANCE:
Use this guidance to shape learner-facing tone, level of detail, examples style, pacing, and screen design choices. It cannot override the source rule. Do not add facts, policies, metrics, examples, or requirements that are not grounded in the source sections.

${opts.additionalGuidance}`
  : ''}

${opts.optimizationGuidance
  ? `COMPETENCY OPTIMIZATION GUIDANCE:
Use this guidance only to shape instructional design. Add extra explanation, practice framing, decision-support structure, or assessment emphasis around weak areas when this screen touches them. Do not reveal internal evidence details to learners. Do not add new facts beyond the source sections.

${opts.optimizationGuidance}`
  : ''}

${opts.generateImages
  ? `IMAGES: You MUST provide an imagePrompt for this screen. The prompt should describe a clean, modern, photorealistic image that visually echoes the screen topic. Style: sharp corporate photography, soft natural lighting, shallow depth of field, muted professional color palette, clean composition, high-end stock-photo aesthetic. Avoid text-in-image. Avoid people's faces (use hands, equipment, documents, workspaces, environments instead). The image is DECORATIVE — facts must come from text, not the image. Example: "Professional overhead photograph of a laboratory workspace with documents, safety equipment and sample vials arranged neatly on a clean white desk, soft diffused natural lighting, shallow depth of field, muted blue-green color palette, modern corporate photography style."

Also provide an imageCaption: ONE short, meaningful sentence (max ~15 words) that reinforces the screen's key idea — not a literal description of the photo. It must be grounded in the source and add learning value.`
  : 'Do NOT include an imagePrompt or imageCaption.'}

Respond by calling submit_screen with the blocks array.`;

  const user = `SOURCE SECTIONS FOR THIS SCREEN:
${referencedSections || '(no specific sections — use general source context)'}`;

  const res = await chatCompletion({
    apiKey: settings.apiKey,
    model: settings.model,
    temperature: 0.3,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    tools: [
      {
        type: 'function',
        function: {
          name: 'submit_screen',
          description: 'Submit the block content for this screen.',
          parameters: {
            type: 'object',
            properties: {
              blocks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    type: {
                      type: 'string',
                      enum: ['heading', 'paragraph', 'bulletList', 'numberedList', 'callout', 'note', 'accordion', 'tabs', 'cards', 'steps'],
                    },
                    text: { type: 'string' },
                    level: { type: 'integer', enum: [1, 2, 3] },
                    variant: { type: 'string', enum: ['info', 'warning', 'note', 'tip', 'important'] },
                    title: { type: 'string' },
                    items: { type: 'array', items: { type: 'string' } },
                    accordionItems: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: { title: { type: 'string' }, content: { type: 'string' } },
                        required: ['title', 'content'],
                        additionalProperties: false,
                      },
                    },
                    tabItems: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: { label: { type: 'string' }, content: { type: 'string' } },
                        required: ['label', 'content'],
                        additionalProperties: false,
                      },
                    },
                    cardItems: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: { front: { type: 'string' }, back: { type: 'string' } },
                        required: ['front', 'back'],
                        additionalProperties: false,
                      },
                    },
                    stepItems: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: { title: { type: 'string' }, description: { type: 'string' } },
                        required: ['title', 'description'],
                        additionalProperties: false,
                      },
                    },
                  },
                  required: ['type'],
                  additionalProperties: false,
                },
              },
              imagePrompt: { type: 'string' },
              imageCaption: { type: 'string' },
            },
            required: ['blocks'],
            additionalProperties: false,
          },
        },
      },
    ],
    toolChoice: 'required',
  });

  const tc = res.toolCalls[0];
  if (!tc) throw new Error('Model did not return screen content.');
  return JSON.parse(tc.arguments) as ScreenContentResponse;
}

// ============================================================
// QUIZ GENERATION PASS
// Generates multiple-choice questions for knowledgeCheck screens and final quiz.
// ============================================================
interface RawQuizQuestion {
  text: string;
  options: { text: string; isCorrect: boolean }[];
  feedbackCorrect: string;
  feedbackIncorrect: string;
}

async function generateQuizQuestions(
  contextText: string,
  topic: string,
  questionCount: number,
  scope: 'screen' | 'final',
  optimizationGuidance?: string,
  additionalGuidance?: string,
  contentControlMode: ContentControlMode = 'sourceFaithful',
  courseStrategy?: CourseStrategySelection,
): Promise<RawQuizQuestion[]> {
  const { settings } = useAIStore.getState();

  const system = `You are writing assessment questions for a course using ONLY the provided source content.

${sourceRuleForMode(contentControlMode)}

${MANDATORY_QUALIFIER_GUIDANCE}

${contentControlGuidance(contentControlMode)}

${courseStrategyGuidance(courseStrategy)}

CRITICAL RULES:
- Every question MUST be answerable purely from the source content below. Do not invent facts.
- Use multiple-choice format: exactly 4 options, exactly ONE correct.
- Distractors must be plausible but clearly wrong against the source. Do NOT use "all of the above" or "none of the above".
- Question text must be a clear, learner-facing question (NOT "Which of the following statements about X is true?" style filler).
- NO markdown syntax anywhere (no **, *, backticks, headers).
- Feedback fields are 1 short sentence each.
- ${scope === 'final' ? 'These are FINAL-EXAM questions covering the WHOLE course. Vary difficulty and topic.' : `These questions check the learner's understanding of "${topic}" specifically.`}
- ${additionalGuidance ? 'Use the author guidance to shape difficulty, audience fit, tone, and emphasis, while staying fully grounded in the source content.' : 'Write for the intended professional learner using clear, direct language.'}
- ${optimizationGuidance ? 'Use the optimization guidance to prioritize topics that need reinforcement, but every answer must still be grounded in the source content.' : 'Balance question coverage across the most important source content.'}
- ${isRegulatedMode(contentControlMode) ? 'Preserve source qualifiers in questions and answers. Do not test a conditional item as if it were mandatory.' : 'Keep questions clear and practical.'}
- For compliance questions, correct answers must include all required parties, timelines, conditions, and qualifiers from the provided content. Do not present a partial requirement as the full correct answer.

Produce EXACTLY ${questionCount} question(s).`;

  const user = `TOPIC: ${topic}

${additionalGuidance ? `AUTHOR GUIDANCE:
${additionalGuidance}

` : ''}
${optimizationGuidance ? `OPTIMIZATION GUIDANCE:
${optimizationGuidance}

` : ''}
SOURCE CONTENT:
${contextText.slice(0, 12000)}`;

  const res = await chatCompletion({
    apiKey: settings.apiKey,
    model: settings.model,
    temperature: 0.35,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    tools: [
      {
        type: 'function',
        function: {
          name: 'submit_questions',
          description: 'Submit multiple-choice questions grounded in the source.',
          parameters: {
            type: 'object',
            properties: {
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    text: { type: 'string' },
                    options: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          text: { type: 'string' },
                          isCorrect: { type: 'boolean' },
                        },
                        required: ['text', 'isCorrect'],
                        additionalProperties: false,
                      },
                    },
                    feedbackCorrect: { type: 'string' },
                    feedbackIncorrect: { type: 'string' },
                  },
                  required: ['text', 'options', 'feedbackCorrect', 'feedbackIncorrect'],
                  additionalProperties: false,
                },
              },
            },
            required: ['questions'],
            additionalProperties: false,
          },
        },
      },
    ],
    toolChoice: 'required',
  });

  const tc = res.toolCalls[0];
  if (!tc) throw new Error('Model did not return questions.');
  const parsedArgs = JSON.parse(tc.arguments) as { questions: RawQuizQuestion[] };
  return repairQuizQuestionsAgainstContext(asObjectArray<RawQuizQuestion>(parsedArgs.questions), contextText);
}

function repairQuizQuestionsAgainstContext(questions: RawQuizQuestion[], contextText: string): RawQuizQuestion[] {
  const requiresSupervisorManagerAndQa =
    /\bsupervisor\/manager\b[\s\S]{0,120}\bqa\b[\s\S]{0,120}\bwithout delay\b/i.test(contextText)
    || /\bsupervisor\b[\s\S]{0,60}\bmanager\b[\s\S]{0,120}\bqa\b[\s\S]{0,120}\bwithout delay\b/i.test(contextText)
    || /\bqa\b[\s\S]{0,120}\bsupervisor\/manager\b[\s\S]{0,120}\bwithout delay\b/i.test(contextText);
  const mentionsContainment = /\bcontainment actions?\b|\bimmediate actions?\b/i.test(contextText);
  const hasDeviationReportMinimums =
    /deviation report form/i.test(contextText)
    && /\bat minimum\b|\bminimum\b/i.test(contextText)
    && /affected process|affected material|affected equipment|affected batch|date and time|immediate actions|impacted systems|impacted records/i.test(contextText);

  return questions.map((question) => {
    const text = stripMarkdown(question.text);
    const lowerQuestion = text.toLowerCase();
    const options = asObjectArray<{ text?: unknown; isCorrect?: unknown }>(question.options)
      .map((option) => ({
        text: stripMarkdown(option.text),
        isCorrect: !!option.isCorrect,
      }))
      .filter((option) => option.text);

    const repaired: RawQuizQuestion = {
      ...question,
      text,
      options,
      feedbackCorrect: stripMarkdown(question.feedbackCorrect),
      feedbackIncorrect: stripMarkdown(question.feedbackIncorrect),
    };

    const correct = repaired.options.find((option) => option.isCorrect);
    if (!correct) return repaired;

    const correctText = correct.text.toLowerCase();

    if (
      requiresSupervisorManagerAndQa
      && /\b(first action|upon identifying|identif(?:y|ying).{0,40}deviation|report.{0,40}deviation|notify)\b/i.test(lowerQuestion)
      && (/\bqa\b|quality assurance/i.test(correctText))
      && !/\bsupervisor|manager/i.test(correctText)
    ) {
      correct.text = mentionsContainment
        ? 'Notify Supervisor/Manager and Quality Assurance (QA) without delay and implement containment actions where applicable.'
        : 'Notify Supervisor/Manager and Quality Assurance (QA) without delay.';
      repaired.feedbackCorrect = 'Correct. The notification must include Supervisor/Manager and QA without delay.';
      repaired.feedbackIncorrect = 'Review the reporting requirement and preserve all required parties and timing.';
    }

    if (
      hasDeviationReportMinimums
      && /deviation report form/i.test(lowerQuestion)
      && /\binclude|included|contain|document/i.test(lowerQuestion)
      && !/affected process|affected material|affected equipment|affected batch|date|time|immediate actions|impacted systems|impacted records/i.test(correctText)
    ) {
      correct.text = 'At minimum, include the deviation description, known occurrence and detection date/time, affected process/material/equipment/batch, immediate actions taken, and impacted systems or records where applicable.';
      repaired.feedbackCorrect = 'Correct. The report must preserve the minimum required information and applicable qualifiers.';
      repaired.feedbackIncorrect = 'Review the minimum Deviation Report Form fields and applicable qualifiers.';
    }

    return repaired;
  });
}

function rawToQuizQuestion(raw: RawQuizQuestion): import('@/models/types').QuizQuestion {
  return {
    id: uuid(),
    type: 'multipleChoice',
    text: stripMarkdown(raw.text),
    options: asObjectArray<{ text?: unknown; isCorrect?: unknown }>(raw.options).map((o) => ({
      id: uuid(),
      text: stripMarkdown(o.text),
      isCorrect: !!o.isCorrect,
    })),
    feedbackCorrect: stripMarkdown(raw.feedbackCorrect) || 'Correct.',
    feedbackIncorrect: stripMarkdown(raw.feedbackIncorrect) || 'Not quite — review the related content.',
    points: 1,
    required: true,
    origin: 'assessment',
  };
}

// ============================================================
// SANITIZATION — strip markdown artifacts the model may still emit
// ============================================================
function stripMarkdown(value: unknown): string {
  const text = textFromUnknown(value);
  if (!text) return '';
  let t = text;
  // Bold/italic markers
  t = t.replace(/\*\*([^*]+)\*\*/g, '$1');
  t = t.replace(/__([^_]+)__/g, '$1');
  t = t.replace(/(?<!\w)\*([^*\n]+)\*(?!\w)/g, '$1');
  t = t.replace(/(?<!\w)_([^_\n]+)_(?!\w)/g, '$1');
  // Inline code
  t = t.replace(/`([^`]+)`/g, '$1');
  // Headings (### Foo)
  t = t.replace(/^\s{0,3}#{1,6}\s+/gm, '');
  // Leading bullet dashes "- " or "* "
  t = t.replace(/^\s*[-*]\s+/gm, '');
  // Numbered list "1. "
  t = t.replace(/^\s*\d+\.\s+/gm, '');
  // Pipe-table rows -> drop entirely (a paragraph that looks like a table)
  t = t.replace(/^\s*\|.*\|\s*$/gm, '');
  // Separator rows ---|--- 
  t = t.replace(/^\s*\|?[\s\-:|]+\|[\s\-:|]+\s*$/gm, '');
  // Collapse 3+ newlines
  t = t.replace(/\n{3,}/g, '\n\n');
  return t.trim();
}

function textFromUnknown(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(textFromUnknown).filter(Boolean).join(', ');
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const preferred = record.text ?? record.title ?? record.label ?? record.name ?? record.value ?? record.content ?? record.description;
    if (preferred !== undefined) return textFromUnknown(preferred);
    return Object.values(record).map(textFromUnknown).filter(Boolean).join(' ');
  }
  return '';
}

function asObjectArray<T>(value: unknown): T[] {
  return Array.isArray(value)
    ? value.filter((item) => item !== null && typeof item === 'object') as T[]
    : [];
}

function asTextArray(value: unknown): string[] {
  const items = Array.isArray(value) ? value : value == null ? [] : [value];
  return items.map(stripMarkdown).filter(Boolean);
}

function sanitizeBlockSpec(spec: BlockSpec): BlockSpec {
  return {
    ...spec,
    text: stripMarkdown(spec.text),
    title: stripMarkdown(spec.title),
    items: asTextArray(spec.items),
    accordionItems: asObjectArray<{ title?: unknown; content?: unknown }>(spec.accordionItems).map((it) => ({
      title: stripMarkdown(it.title),
      content: stripMarkdown(it.content),
    })),
    tabItems: asObjectArray<{ label?: unknown; content?: unknown }>(spec.tabItems).map((it) => ({
      label: stripMarkdown(it.label),
      content: stripMarkdown(it.content),
    })),
    cardItems: asObjectArray<{ front?: unknown; back?: unknown }>(spec.cardItems).map((it) => ({
      front: stripMarkdown(it.front),
      back: stripMarkdown(it.back),
    })),
    stepItems: asObjectArray<{ title?: unknown; description?: unknown }>(spec.stepItems).map((it) => ({
      title: stripMarkdown(it.title),
      description: stripMarkdown(it.description),
    })),
  };
}

// Drop heading blocks whose text is the same as the screen title (or close enough)
function filterDuplicateTitleHeading(specs: BlockSpec[], screenTitle: string): BlockSpec[] {
  const norm = (s: unknown) => stripMarkdown(s).toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  const titleNorm = norm(screenTitle);
  return specs.filter((s, idx) => {
    if (s.type !== 'heading') return true;
    // Only filter if it's near the top (first 2 blocks) to allow deliberate sub-headings deeper
    if (idx > 1) return true;
    const headingNorm = norm(s.text || '');
    if (!headingNorm) return false;
    if (headingNorm === titleNorm) return false;
    // also drop if heading is a substring containment either way
    if (titleNorm.includes(headingNorm) || headingNorm.includes(titleNorm)) return false;
    return true;
  });
}

// Default photorealistic prompt fallback
function fallbackImagePrompt(screenTitle: string): string {
  return `Professional corporate photograph representing "${screenTitle}". Clean modern workspace or equipment scene, soft natural lighting, shallow depth of field, muted professional color palette, no text, no faces, high-end stock-photo aesthetic.`;
}

// ============================================================
// BLOCK SPEC → real Block
// ============================================================
function specToBlock(spec: BlockSpec): Block {
  const id = uuid();
  switch (spec.type) {
    case 'heading':
      return { id, type: 'heading', data: { level: spec.level ?? 2, text: spec.text ?? '' } };
    case 'paragraph':
      return { id, type: 'paragraph', data: { text: spec.text ?? '' } };
    case 'bulletList':
      return { id, type: 'bulletList', data: { items: spec.items ?? [] } };
    case 'numberedList':
      return { id, type: 'numberedList', data: { items: spec.items ?? [] } };
    case 'callout':
    case 'note':
      return {
        id,
        type: spec.type,
        data: { variant: spec.variant ?? 'info', title: spec.title ?? '', text: spec.text ?? '' },
      };
    case 'accordion':
      return { id, type: 'accordion', data: { items: spec.accordionItems ?? [] } };
    case 'tabs':
      return { id, type: 'tabs', data: { items: spec.tabItems ?? [] } };
    case 'cards':
      return { id, type: 'cards', data: { items: spec.cardItems ?? [] } };
    case 'steps':
      return { id, type: 'steps', data: { items: spec.stepItems ?? [] } };
    default:
      return { id, type: 'paragraph', data: { text: spec.text ?? '' } };
  }
}

function cleanGeneratedBlock(block: Block): Block | null {
  const data = block.data as Record<string, unknown>;
  switch (block.type) {
    case 'heading':
    case 'paragraph': {
      const text = stripMarkdown(data.text);
      return text ? { ...block, data: { ...data, text } } : null;
    }
    case 'callout':
    case 'warning':
    case 'note': {
      const text = stripMarkdown(data.text);
      const title = stripMarkdown(data.title);
      if (!text) return null;
      return { ...block, data: { ...data, title, text } };
    }
    case 'bulletList':
    case 'numberedList': {
      const items = asTextArray(data.items);
      return items.length ? { ...block, data: { ...data, items } } : null;
    }
    case 'accordion': {
      const items = asObjectArray<{ title?: unknown; content?: unknown }>(data.items)
        .map((item) => ({ title: stripMarkdown(item.title), content: stripMarkdown(item.content) }))
        .filter((item) => item.title && item.content);
      return items.length ? { ...block, data: { ...data, items } } : null;
    }
    case 'tabs': {
      const items = asObjectArray<{ label?: unknown; content?: unknown }>(data.items)
        .map((item) => ({ label: stripMarkdown(item.label), content: stripMarkdown(item.content) }))
        .filter((item) => item.label && item.content);
      return items.length ? { ...block, data: { ...data, items } } : null;
    }
    case 'cards': {
      const items = asObjectArray<{ front?: unknown; back?: unknown }>(data.items)
        .map((item) => ({ front: stripMarkdown(item.front), back: stripMarkdown(item.back) }))
        .filter((item) => item.front && item.back);
      return items.length ? { ...block, data: { ...data, items } } : null;
    }
    case 'steps': {
      const items = asObjectArray<{ title?: unknown; description?: unknown }>(data.items)
        .map((item) => ({ title: stripMarkdown(item.title), description: stripMarkdown(item.description) }))
        .filter((item) => item.title && item.description);
      return items.length ? { ...block, data: { ...data, items } } : null;
    }
    case 'table': {
      const headers = asTextArray(data.headers);
      const rows = asObjectArray<unknown[]>(data.rows)
        .map((row) => asTextArray(row))
        .filter((row) => row.length);
      return headers.length && rows.length ? { ...block, data: { ...data, headers, rows } } : null;
    }
    case 'image':
    case 'video':
    case 'button':
    case 'resourceDownload':
    case 'question':
    case 'slideCanvas':
      return block;
    default:
      return block;
  }
}

function cleanupGeneratedScreens(screens: Screen[]): void {
  screens.forEach((screen) => {
    screen.title = stripMarkdown(screen.title) || 'Course Screen';
    screen.blocks = screen.blocks
      .map(cleanGeneratedBlock)
      .filter((block): block is Block => !!block);

    repairScreenStructure(screen);

    if (!screen.blocks.length && screen.type !== 'finalQuiz' && screen.type !== 'knowledgeCheck') {
      screen.blocks = [{
        id: uuid(),
        type: 'paragraph',
        data: { text: 'Review the course requirements for this topic.' },
      }];
    }
  });
}

function repairScreenStructure(screen: Screen, sourceText = ''): void {
  if (screen.type === 'flipCards') {
    const hasCards = screen.blocks.some((block) => (
      block.type === 'cards'
      && asObjectArray<{ front?: unknown; back?: unknown }>((block.data as Record<string, unknown>).items).length >= 2
    ));

    if (!hasCards) {
      const cards = definitionCardsFromSourceText(sourceText);
      if (cards.length >= 2) {
        screen.blocks.push({
          id: uuid(),
          type: 'cards',
          data: { items: cards.slice(0, 8) },
        });
        return;
      }

      screen.type = 'content';
      screen.notes = [screen.notes, 'Flip-card layout was changed to content because no valid source-based card items were generated.']
        .filter(Boolean)
        .join(' ');
    }
  }
}

function labelGeneratedElements(
  screen: Screen,
  opts: Pick<BuildOptions, 'optimizationGuidance'>,
  fallbackOrigin: GeneratedElementOrigin = 'sourceBased',
): void {
  const assessmentScreen = screen.type === 'knowledgeCheck' || screen.type === 'finalQuiz';
  const referenceScreen = /source coverage validation|source section was not represented/i.test(screen.notes || '');
  const practiceScreen = screen.type === 'scenario' || screen.type === 'branchingChoice';
  const screenOrigin: GeneratedElementOrigin = referenceScreen
    ? 'referenceAppendix'
    : assessmentScreen
      ? 'assessment'
      : practiceScreen
        ? (opts.optimizationGuidance ? 'optimizationDriven' : 'instructionalEnhancement')
        : fallbackOrigin;

  screen.origin = screen.origin || screenOrigin;
  screen.blocks = screen.blocks.map((block) => {
    const blockOrigin: GeneratedElementOrigin = assessmentScreen
      ? 'assessment'
      : referenceScreen
        ? 'referenceAppendix'
        : practiceScreen && ['callout', 'cards'].includes(block.type)
          ? (opts.optimizationGuidance ? 'optimizationDriven' : 'instructionalEnhancement')
          : block.origin || fallbackOrigin;
    return {
      ...block,
      origin: block.origin || blockOrigin,
      sourceReference: block.sourceReference || screen.sourceReference,
    };
  });
  screen.quizQuestions = (screen.quizQuestions || []).map((question) => ({
    ...question,
    origin: question.origin || 'assessment',
    sourceReference: question.sourceReference || screen.sourceReference,
  }));
}

function labelProjectElements(screens: Screen[], opts: Pick<BuildOptions, 'optimizationGuidance'>): void {
  screens.forEach((screen) => labelGeneratedElements(screen, opts));
}

// Deterministic engagement gating. Mirrors the hand-authored portfolio courses:
// interaction screens require the learner to explore all items, and quizzes
// require a passing score before advancing. Existing gating is never overwritten.
function applyEngagementGating(screens: Screen[], finalPassScore: number): void {
  const hasInteractiveBlock = (screen: Screen): boolean =>
    screen.blocks.some((block) => block.type === 'tabs' || block.type === 'accordion' || block.type === 'cards');

  screens.forEach((screen) => {
    if (screen.gating) return; // respect anything already set

    if (screen.type === 'tabs' || screen.type === 'accordion' || screen.type === 'flipCards' || (screen.type === 'content' && hasInteractiveBlock(screen))) {
      screen.gating = {
        enabled: true,
        type: 'all-revealed',
        message: 'Explore all items on this screen to continue',
      };
      return;
    }

    if (screen.type === 'knowledgeCheck' && screen.quizQuestions && screen.quizQuestions.length > 0) {
      screen.gating = {
        enabled: true,
        type: 'quiz-passed',
        minScore: 67,
        message: 'Pass this knowledge check to continue',
      };
      return;
    }

    if (screen.type === 'finalQuiz' && screen.quizQuestions && screen.quizQuestions.length > 0) {
      screen.gating = {
        enabled: true,
        type: 'quiz-passed',
        minScore: finalPassScore,
        message: 'Pass the final assessment to complete the course',
      };
    }
  });
}

function definitionCardsFromSourceText(sourceText: string): { front: string; back: string }[] {
  const lines = sourceText
    .split(/\n+/)
    .map((line) => stripMarkdown(line))
    .filter(Boolean);
  const cards: { front: string; back: string }[] = [];

  lines.forEach((line, index) => {
    const colonMatch = line.match(/^([A-Z][A-Za-z0-9 /()&-]{1,70})\s*[:\-]\s*(.{20,})$/);
    if (colonMatch) {
      cards.push({ front: colonMatch[1].trim(), back: colonMatch[2].trim() });
      return;
    }

    const next = lines[index + 1] || '';
    if (
      line.length <= 70
      && next.length >= 20
      && !/[.!?]$/.test(line)
      && /^(a|an|the|any|documented|process|action|personnel|quality|corrective|preventive|root|departure|non-conformance)\b/i.test(next)
    ) {
      cards.push({ front: line, back: next });
    }
  });

  const seen = new Set<string>();
  return cards.filter((card) => {
    const key = card.front.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return card.front.length <= 90 && card.back.length <= 260;
  });
}

function blockToLearnerText(block: Block): string {
  const data = block.data as Record<string, unknown>;
  switch (block.type) {
    case 'heading':
    case 'paragraph':
    case 'callout':
    case 'warning':
    case 'note':
      return [data.title, data.text].map(textFromUnknown).filter(Boolean).join(': ');
    case 'bulletList':
    case 'numberedList':
      return asTextArray(data.items).join('\n');
    case 'accordion':
      return asObjectArray<{ title?: unknown; content?: unknown }>(data.items)
        .map((item) => `${textFromUnknown(item.title)}: ${textFromUnknown(item.content)}`)
        .join('\n');
    case 'tabs':
      return asObjectArray<{ label?: unknown; content?: unknown }>(data.items)
        .map((item) => `${textFromUnknown(item.label)}: ${textFromUnknown(item.content)}`)
        .join('\n');
    case 'cards':
      return asObjectArray<{ front?: unknown; back?: unknown }>(data.items)
        .map((item) => `${textFromUnknown(item.front)}: ${textFromUnknown(item.back)}`)
        .join('\n');
    case 'steps':
      return asObjectArray<{ title?: unknown; description?: unknown }>(data.items)
        .map((item) => `${textFromUnknown(item.title)}: ${textFromUnknown(item.description)}`)
        .join('\n');
    case 'table':
      return [
        asTextArray(data.headers).join(' | '),
        ...asObjectArray<unknown[]>(data.rows).map((row) => asTextArray(row).join(' | ')),
      ].filter(Boolean).join('\n');
    default:
      return '';
  }
}

function taughtCourseText(screens: Screen[]): string {
  return screens
    .filter((screen) => screen.type !== 'finalQuiz')
    .map((screen) => [
      `# ${screen.title}`,
      screen.blocks.map(blockToLearnerText).filter(Boolean).join('\n'),
      (screen.quizQuestions || []).map((question) => `Question: ${question.text}`).join('\n'),
    ].filter(Boolean).join('\n'))
    .join('\n\n')
    .slice(0, 30_000);
}

function sanitizeSourceSectionIndices(value: unknown, totalSections: number): number[] {
  const raw = Array.isArray(value) ? value : [];
  return [...new Set(raw
    .map((item) => Number(item))
    .filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < totalSections))]
    .sort((a, b) => a - b);
}

function ensureOutlineCoverage(items: OutlineItem[], parsed: ParsedDocument, mode: ContentControlMode): OutlineItem[] {
  const normalized = items.map((item) => ({
    ...item,
    title: stripMarkdown(item.title) || 'Course Screen',
    intent: stripMarkdown(item.intent) || 'Cover the referenced source content clearly.',
    sourceSectionIndices: sanitizeSourceSectionIndices(item.sourceSectionIndices, parsed.sections.length),
  }));

  if (!isRegulatedMode(mode)) return normalized;

  const required = parsed.sections
    .map((section, index) => ({ section, index }))
    .filter(({ section }) => section.text.trim() || section.heading?.trim())
    .map(({ index }) => index);
  const covered = new Set(normalized.flatMap((item) => item.sourceSectionIndices));
  const missing = required.filter((index) => !covered.has(index));
  if (!missing.length) return normalized;

  const eligible = normalized.filter((item) => item.type !== 'title' && item.type !== 'summary');
  if (!eligible.length) {
    const insertAt = Math.max(0, normalized.findIndex((item) => item.type === 'summary'));
    const sourceScreen: OutlineItem = {
      title: 'Source Requirements',
      type: 'content',
      sourceSectionIndices: missing,
      intent: 'Preserve source requirements that were not covered elsewhere in the outline.',
    };
    if (insertAt >= 0) normalized.splice(insertAt, 0, sourceScreen);
    else normalized.push(sourceScreen);
    return normalized;
  }

  missing.forEach((sectionIndex, idx) => {
    const target = eligible[idx % eligible.length];
    target.sourceSectionIndices = [...new Set([...target.sourceSectionIndices, sectionIndex])].sort((a, b) => a - b);
  });
  return normalized;
}

function sourceReferenceForItem(item: OutlineItem, parsed: ParsedDocument): string {
  return item.sourceSectionIndices
    .map((sectionIndex) => parsed.sections[sectionIndex]?.heading || `Source section ${sectionIndex + 1}`)
    .join('; ');
}

function sourceTextForItem(item: OutlineItem, parsed: ParsedDocument): string {
  return item.sourceSectionIndices
    .map((sectionIndex) => parsed.sections[sectionIndex])
    .filter(Boolean)
    .map((section) => `${section.heading ? `${section.heading}\n` : ''}${section.text}`)
    .join('\n\n');
}

interface RegulatedSourcePart {
  kind: 'heading' | 'paragraph' | 'listItem';
  text: string;
}

interface RegulatedSourceSegment {
  heading?: string;
  text: string;
  sectionIndex: number;
}

interface RegulatedSourceGroup {
  title: string;
  parts: RegulatedSourcePart[];
  sectionIndices: number[];
}

function cleanSourceLabel(value: unknown): string {
  const text = textFromUnknown(value);
  if (!text) return '';
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function removeLeadingSectionNumber(value: string): string {
  return value.replace(/^\d{1,2}\.\s+/, '').trim();
}

function isNumberedSectionHeading(value: string): boolean {
  const text = cleanSourceLabel(value);
  return /^\d{1,2}\.\s+\S/.test(text) && text.length <= 140;
}

function isKnownMajorHeading(value: string): boolean {
  const base = removeLeadingSectionNumber(cleanSourceLabel(value)).toLowerCase();
  return [
    'purpose',
    'scope',
    'definitions',
    'roles and responsibilities',
    'deviation reporting steps',
    'investigation process',
    'capa implementation',
    'documentation and records',
    'training and communication',
    'deviation log table',
  ].includes(base);
}

function isMajorRegulatedSectionHeading(value: string): boolean {
  const heading = cleanSourceLabel(value);
  if (!heading) return false;
  return isNumberedSectionHeading(heading) || isKnownMajorHeading(heading);
}

function isEmbeddedNumberedHeadingLine(value: string): boolean {
  const heading = cleanSourceLabel(value);
  if (!isNumberedSectionHeading(heading)) return false;
  return heading.split(/\s+/).length <= 9;
}

function expandEmbeddedRegulatedSections(parsed: ParsedDocument): RegulatedSourceSegment[] {
  const segments: RegulatedSourceSegment[] = [];

  parsed.sections.forEach((section, sectionIndex) => {
    const heading = cleanSourceLabel(section.heading) || undefined;
    const lines = section.text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (!lines.some((line) => isEmbeddedNumberedHeadingLine(line))) {
      segments.push({ heading, text: section.text.trim(), sectionIndex });
      return;
    }

    let activeHeading = heading;
    let activeLines: string[] = [];
    const pushActive = () => {
      if (!activeHeading && !activeLines.length) return;
      segments.push({
        heading: activeHeading,
        text: activeLines.join('\n').trim(),
        sectionIndex,
      });
    };

    lines.forEach((line) => {
      if (isEmbeddedNumberedHeadingLine(line) && (activeLines.length || activeHeading)) {
        pushActive();
        activeHeading = cleanSourceLabel(line);
        activeLines = [];
        return;
      }

      if (!activeHeading && !activeLines.length && isEmbeddedNumberedHeadingLine(line)) {
        activeHeading = cleanSourceLabel(line);
        return;
      }

      activeLines.push(line);
    });

    pushActive();
  });

  return segments;
}

function addUniqueSectionIndex(group: RegulatedSourceGroup, sectionIndex: number): void {
  if (!group.sectionIndices.includes(sectionIndex)) {
    group.sectionIndices.push(sectionIndex);
    group.sectionIndices.sort((a, b) => a - b);
  }
}

function classifyRegulatedHeadingPart(heading: string, group?: RegulatedSourceGroup): RegulatedSourcePart['kind'] {
  const text = cleanSourceLabel(heading);
  if (!text) return 'paragraph';
  if (text.length <= 80 && /:$/.test(text)) return 'heading';
  if (/[.!?]$/.test(text) || (text.length > 70 && /\b(shall|must|should|may|is|are|will|include|includes)\b/i.test(text))) {
    return 'paragraph';
  }
  const hasListIntro = group?.parts.some((part) => /\binclude\b[\s\S]{0,80}\bminimum\b/i.test(part.text));
  if (hasListIntro && text.length <= 90) return 'listItem';
  if (text.length <= 90) return 'heading';
  return 'paragraph';
}

function appendSegmentToGroup(group: RegulatedSourceGroup, segment: RegulatedSourceSegment, includeHeading: boolean): void {
  addUniqueSectionIndex(group, segment.sectionIndex);

  const heading = cleanSourceLabel(segment.heading);
  if (includeHeading && heading) {
    group.parts.push({ kind: classifyRegulatedHeadingPart(heading, group), text: heading });
  }

  segment.text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .forEach((line) => {
      group.parts.push({ kind: 'paragraph', text: line });
    });
}

function groupRegulatedSourceSections(parsed: ParsedDocument): RegulatedSourceGroup[] {
  const segments = expandEmbeddedRegulatedSections(parsed);
  const groups: RegulatedSourceGroup[] = [];
  let current: RegulatedSourceGroup | null = null;

  segments.forEach((segment, segmentIndex) => {
    const heading = cleanSourceLabel(segment.heading);
    const text = segment.text.trim();
    if (!heading && !text) return;

    const earlyDocumentHeading = segmentIndex <= 1 && heading && !text && !isMajorRegulatedSectionHeading(heading);
    const startsMajorGroup = isMajorRegulatedSectionHeading(heading);

    if (!current || (startsMajorGroup && !earlyDocumentHeading)) {
      const title = heading || (segmentIndex === 0 ? 'Source Overview' : deriveSectionTitle(text, segment.sectionIndex));
      current = {
        title: cleanSourceLabel(title) || `Source Section ${segment.sectionIndex + 1}`,
        parts: [],
        sectionIndices: [],
      };
      groups.push(current);
      appendSegmentToGroup(current, segment, false);
      return;
    }

    appendSegmentToGroup(current, segment, true);
  });

  return groups.filter((group) => group.parts.length || group.title);
}

function regulatedGroupSourceReference(group: RegulatedSourceGroup, parsed: ParsedDocument): string {
  return group.sectionIndices
    .map((index) => cleanSourceLabel(parsed.sections[index]?.heading) || `Source section ${index + 1}`)
    .join('; ');
}

function tryDeviationLogTableBlock(text: string): Block | null {
  if (!/Deviation ID\s+Date Reported\s+Description\s+Status\s+Responsible Person/i.test(text)) return null;

  const rows: string[][] = [];
  const rowPattern = /(DV-\d{4}-\d{3})\s+(\d{2}\/\d{2}\/\d{4})\s+(.+?)\s+(Open|Closed|In Progress)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)(?=\s+DV-\d{4}-\d{3}|\s*$)/g;
  let match: RegExpExecArray | null;
  while ((match = rowPattern.exec(text)) !== null) {
    rows.push([match[1], match[2], match[3].trim(), match[4], match[5]]);
  }

  if (!rows.length) return null;
  return {
    id: uuid(),
    type: 'table',
    data: {
      headers: ['Deviation ID', 'Date Reported', 'Description', 'Status', 'Responsible Person'],
      rows,
    },
  };
}

function groupToVerbatimBlocks(group: RegulatedSourceGroup): Block[] {
  const blocks: Block[] = [];
  let listItems: string[] = [];

  const flushList = () => {
    if (!listItems.length) return;
    blocks.push({
      id: uuid(),
      type: 'bulletList',
      data: { items: listItems },
    });
    listItems = [];
  };

  group.parts.forEach((part) => {
    if (part.kind === 'listItem') {
      listItems.push(part.text);
      return;
    }

    flushList();

    if (part.kind === 'heading') {
      blocks.push({
        id: uuid(),
        type: 'heading',
        data: { level: 3, text: part.text },
      });
      return;
    }

    const table = tryDeviationLogTableBlock(part.text);
    if (table) {
      blocks.push(table);
      return;
    }

    blocks.push({
      id: uuid(),
      type: 'paragraph',
      data: { text: part.text },
    });
  });

  flushList();

  if (!blocks.length) {
    blocks.push({
      id: uuid(),
      type: 'paragraph',
      data: { text: group.title },
    });
  }

  return blocks;
}

function isFrontMatterSection(section: ParsedDocument['sections'][number], index: number): boolean {
  const heading = cleanSourceLabel(section.heading);
  const text = cleanSourceLabel(section.text);
  if (index > 1) return false;
  if (!heading && /standard operating procedure|confidential|internal use|page\s+\d+/i.test(text)) return true;
  if (heading && !text && !isMajorRegulatedSectionHeading(heading)) return true;
  return false;
}

function requiredSourceSectionIndices(parsed: ParsedDocument): number[] {
  return parsed.sections
    .map((section, index) => ({ section, index }))
    .filter(({ section, index }) => !isFrontMatterSection(section, index))
    .filter(({ section }) => section.text.trim() || section.heading?.trim())
    .map(({ index }) => index);
}

function knownRequirementBlocks(heading: string, text: string): Block[] {
  const combined = `${heading}\n${text}`;
  const blocks: Block[] = [];

  const deviationReportFields = [
    [/description of the deviation/i, 'Description of the deviation'],
    [/date and time.*occurrence|occurrence.*date and time/i, 'Date/time of occurrence, if known'],
    [/date and time.*detection|detection.*date and time/i, 'Date/time of detection'],
    [/affected process/i, 'Affected process'],
    [/affected material/i, 'Affected material'],
    [/affected equipment/i, 'Affected equipment'],
    [/affected batch/i, 'Affected batch'],
    [/immediate actions? taken/i, 'Immediate actions taken'],
    [/impacted systems?/i, 'Impacted systems, where applicable'],
    [/impacted records?/i, 'Impacted records, where applicable'],
  ]
    .filter(([pattern]) => (pattern as RegExp).test(combined))
    .map(([, label]) => label as string);

  if (/deviation report form|minimum.*deviation report|reporting steps/i.test(combined) && deviationReportFields.length >= 3) {
    blocks.push({
      id: uuid(),
      type: 'callout',
      data: {
        variant: 'important',
        title: 'Minimum Deviation Report Fields',
        text: 'The course must preserve these minimum source-required reporting details.',
      },
    });
    blocks.push({
      id: uuid(),
      type: 'bulletList',
      data: { items: deviationReportFields },
    });
    return blocks;
  }

  const documentationItems = [
    [/good documentation practices|\bgdp\b/i, 'Follow Good Documentation Practices (GDP).'],
    [/secure.*retriev|retriev.*secure/i, 'Store records securely and make them retrievable.'],
    [/authorized access/i, 'Limit access to authorized personnel.'],
    [/21\s*cfr\s*part\s*11/i, 'Maintain electronic records in compliance with 21 CFR Part 11.'],
    [/data integrity/i, 'Follow applicable data integrity standards.'],
    [/five years|5 years/i, 'Retain records for a minimum of five years or longer if required.'],
  ]
    .filter(([pattern]) => (pattern as RegExp).test(combined))
    .map(([, label]) => label as string);

  if (/documentation and records|records/i.test(heading) && documentationItems.length >= 2) {
    blocks.push({
      id: uuid(),
      type: 'callout',
      data: {
        variant: 'important',
        title: 'Documentation and Records Requirements',
        text: 'Keep these source requirements visible in the learner-facing course.',
      },
    });
    blocks.push({
      id: uuid(),
      type: 'bulletList',
      data: { items: documentationItems },
    });
    return blocks;
  }

  const trainingItems = [
    [/initial training/i, 'Provide initial training.'],
    [/periodic training/i, 'Provide periodic training.'],
    [/training department.*record|record.*training department/i, 'Training Department maintains training records.'],
    [/sop revisions?|revisions?.*communicat|communicat.*revisions?/i, 'Communicate SOP revisions to impacted personnel in a timely manner.'],
  ]
    .filter(([pattern]) => (pattern as RegExp).test(combined))
    .map(([, label]) => label as string);

  if (/training and communication|training/i.test(heading) && trainingItems.length >= 2) {
    blocks.push({
      id: uuid(),
      type: 'callout',
      data: {
        variant: 'important',
        title: 'Training and Communication Requirements',
        text: 'This source section should be treated as required training content, not only a role note.',
      },
    });
    blocks.push({
      id: uuid(),
      type: 'bulletList',
      data: { items: trainingItems },
    });
    return blocks;
  }

  return blocks;
}

function sourceSectionLines(text: string): string[] {
  return text
    .split(/\n+|(?<=\.)\s+(?=[A-Z][a-z])/)
    .map((line) => stripMarkdown(line))
    .filter(Boolean);
}

function isRequirementListLine(line: string): boolean {
  if (line.length > 140) return false;
  if (/^(the|this|when|where|if|records?|deviations?)\b/i.test(line) && /[.!?]$/.test(line)) return false;
  return (
    !/[.!?]$/.test(line)
    || /\b(required|minimum|where applicable|if known|without delay|within|shall|must|responsible|authorized|retention)\b/i.test(line)
  );
}

function missingSourceScreenTitle(section: ParsedDocument['sections'][number], index: number): string {
  const heading = cleanSourceLabel(section.heading);
  if (heading) return removeLeadingSectionNumber(heading);
  return `Source Requirement ${index + 1}`;
}

function findBestScreenForMissingSource(screens: Screen[], section: ParsedDocument['sections'][number]): Screen | null {
  const heading = cleanSourceLabel(section.heading);
  const tokens = heading
    .toLowerCase()
    .match(/[a-z0-9]{5,}/g)
    ?.filter((token) => !['section', 'requirements', 'source'].includes(token)) || [];
  if (!tokens.length) return null;

  const candidates: { screen: Screen; score: number }[] = [];
  screens
    .filter((screen) => !['title', 'summary', 'finalQuiz', 'knowledgeCheck'].includes(screen.type))
    .forEach((screen) => {
      const text = [
        screen.title,
        screen.sourceReference,
        screen.blocks.map(blockToLearnerText).join('\n'),
      ].join('\n').toLowerCase();
      const score = tokens.filter((token) => text.includes(token)).length;
      if (score) candidates.push({ screen, score });
    });

  const best = candidates.sort((a, b) => b.score - a.score)[0];
  const requiredScore = Math.min(2, tokens.length);
  return best && best.score >= requiredScore ? best.screen : null;
}

function sourceCoverageBlocksForSection(section: ParsedDocument['sections'][number], index: number): Block[] {
  const heading = cleanSourceLabel(section.heading) || `Source section ${index + 1}`;
  const text = section.text.trim();
  const knownBlocks = knownRequirementBlocks(heading, text);
  if (knownBlocks.length) return knownBlocks;

  const table = tryDeviationLogTableBlock(text);
  if (table) {
    return [
      {
        id: uuid(),
        type: 'paragraph',
        data: { text: 'Review this source table as a reference for the required deviation log information.' },
      },
      table,
    ];
  }

  const lines = sourceSectionLines(text);
  if (!lines.length) {
    return [{
      id: uuid(),
      type: 'paragraph',
      data: { text: heading },
    }];
  }

  const listItems = lines.filter(isRequirementListLine);
  const proseLines = lines.filter((line) => !listItems.includes(line));
  const blocks: Block[] = [];

  proseLines.slice(0, 3).forEach((line) => {
    blocks.push({
      id: uuid(),
      type: 'paragraph',
      data: { text: line },
    });
  });

  if (listItems.length >= 2) {
    blocks.push({
      id: uuid(),
      type: 'callout',
      data: {
        variant: 'important',
        title: 'Required source detail',
        text: 'These items are included to preserve source coverage and should remain visible to learners.',
      },
    });
    blocks.push({
      id: uuid(),
      type: 'bulletList',
      data: { items: listItems },
    });
  } else {
    lines.slice(proseLines.length, proseLines.length + 4).forEach((line) => {
      blocks.push({
        id: uuid(),
        type: 'paragraph',
        data: { text: line },
      });
    });
  }

  return blocks;
}

async function addMissingSourceCoverageScreens(
  screens: Screen[],
  sourceMap: CourseProject['sourceMap'],
  parsed: ParsedDocument,
  coveredIndices: number[],
  mode: ContentControlMode,
  opts: BuildOptions,
): Promise<void> {
  if (mode === 'flexible') return;

  const covered = new Set(coveredIndices);
  const missing = requiredSourceSectionIndices(parsed).filter((index) => !covered.has(index));
  if (!missing.length) return;

  const insertAt = (() => {
    const finalQuizIndex = screens.findIndex((screen) => screen.type === 'finalQuiz');
    if (finalQuizIndex >= 0) return finalQuizIndex;
    const summaryIndex = screens.findIndex((screen) => screen.type === 'summary');
    return summaryIndex >= 0 ? summaryIndex : screens.length;
  })();

  const newScreens: Screen[] = [];

  for (const sectionIndex of missing) {
    const section = parsed.sections[sectionIndex];
    const sourceHeading = cleanSourceLabel(section.heading) || `Source section ${sectionIndex + 1}`;
    const target = findBestScreenForMissingSource(screens, section);

    // When a related screen already exists, merge the raw required detail into
    // it so nothing required is lost (keeps the source fully traceable).
    if (target) {
      const blocks = sourceCoverageBlocksForSection(section, sectionIndex);
      target.blocks.push(...blocks);
      target.sourceReference = [target.sourceReference, sourceHeading].filter(Boolean).join('; ');
      target.notes = [
        target.notes,
        'Additional required source detail was merged by source coverage validation.',
      ].filter(Boolean).join(' ');
      sourceMap.push({
        screenId: target.id,
        sourceFile: parsed.filename,
        sourceHeading,
      });
      continue;
    }

    // No related screen exists — design a real learning screen for this section
    // instead of dumping raw source lines. Fall back to raw blocks only if the
    // model call fails.
    const screenTitle = missingSourceScreenTitle(section, sectionIndex);
    const outlineItem: OutlineItem = {
      title: screenTitle,
      type: 'content',
      sourceSectionIndices: [sectionIndex],
      intent: `Teach the required content from source section "${sourceHeading}" that was missing from the outline.`,
    };

    let blocks: Block[];
    try {
      const content = await generateScreenContent(parsed, outlineItem, { ...opts, generateImages: false });
      const cleanedSpecs = filterDuplicateTitleHeading(
        asObjectArray<BlockSpec>(content.blocks).map(sanitizeBlockSpec),
        screenTitle,
      ).filter((s) => {
        if (s.type === 'paragraph' && !s.text?.trim()) return false;
        if ((s.type === 'bulletList' || s.type === 'numberedList') && !(s.items && s.items.length)) return false;
        return true;
      });
      blocks = cleanedSpecs.map(specToBlock);
      if (!blocks.length) blocks = sourceCoverageBlocksForSection(section, sectionIndex);
    } catch (e) {
      console.warn('Source-coverage screen regeneration failed; using raw source blocks.', e);
      blocks = sourceCoverageBlocksForSection(section, sectionIndex);
    }

    const screen: Screen = {
      id: uuid(),
      title: screenTitle,
      type: 'content',
      blocks,
      branchingRules: [],
      completionRequired: true,
      sourceReference: sourceHeading,
      notes: 'Generated by source coverage validation because this source section was not represented in the AI outline.',
      quizQuestions: [],
    };
    repairScreenStructure(screen, section.text || '');

    sourceMap.push({
      screenId: screen.id,
      sourceFile: parsed.filename,
      sourceHeading,
    });

    newScreens.push(screen);
  }

  screens.splice(insertAt, 0, ...newScreens);
}

async function buildRegulatedTraceableCourse(
  parsed: ParsedDocument,
  opts: BuildOptions,
  onProgress: (p: BuildProgress) => void,
): Promise<BuildResult> {
  const { settings } = useAIStore.getState();
  if (!settings.apiKey) throw new Error('OpenAI API key is required.');

  const projectId = uuid();
  const now = new Date().toISOString();
  const screens: Screen[] = [];
  const sourceMap: CourseProject['sourceMap'] = [];
  const imageErrors: string[] = [];
  let imagesGenerated = 0;
  let imagesAttempted = 0;
  const contentMode = getContentControlMode(opts);
  const enhanced = contentMode === 'regulatedEnhanced';
  const groups = groupRegulatedSourceSections(parsed);
  const modeLabel = enhanced ? 'Regulated Enhanced' : 'Regulated Verbatim';
  const sourceLabel = enhanced ? 'Source-controlled + reinforcement' : 'Verbatim source import';

  onProgress({ phase: 'outline', message: 'Importing grouped source sections in document order...' });

  const titleScreen: Screen = {
    id: uuid(),
    title: opts.courseTitle || parsed.inferredTitle,
    type: 'title',
    blocks: [
      {
        id: uuid(),
        type: 'paragraph',
        data: { text: parsed.inferredTitle || parsed.filename },
      },
    ],
    branchingRules: [],
    completionRequired: true,
    quizQuestions: [],
    cover: {
      variant: 'split-hero',
      eyebrow: modeLabel.toUpperCase(),
      metaChips: [`${groups.length} source sections`, sourceLabel],
      objectivesTitle: enhanced ? 'Source-Controlled Learning Flow' : 'Source Sections',
      objectives: groups
        .map((group) => group.title)
        .filter((title) => title !== 'Source Overview')
        .slice(0, 4),
      ctaLabel: 'Start Course',
    },
  };
  screens.push(titleScreen);

  groups.forEach((group, index) => {
    const sourceReference = regulatedGroupSourceReference(group, parsed);
    const screen: Screen = {
      id: uuid(),
      title: group.title,
      type: 'content',
      blocks: groupToVerbatimBlocks(group),
      branchingRules: [],
      completionRequired: true,
      sourceReference,
      notes: `${modeLabel} import. Source content is grouped for readability while preserving document order. Source sections: ${sourceReference}`,
      quizQuestions: [],
    };
    screens.push(screen);
    sourceMap.push({
      screenId: screen.id,
      sourceFile: parsed.filename,
      sourceHeading: sourceReference || `Source group ${index + 1}`,
    });
  });

  if (opts.generateKnowledgeChecks) {
    onProgress({ phase: 'quizzes', message: 'Writing source-grounded reinforcement check...' });
    try {
      const raws = await generateQuizQuestions(
        fullSourceText(parsed),
        opts.courseTitle,
        3,
        'screen',
        opts.optimizationGuidance,
        opts.additionalGuidance,
        contentMode,
        opts.courseStrategy,
      );
      if (raws.length) {
        screens.push({
          id: uuid(),
          title: enhanced ? 'Application Reinforcement' : 'Reinforcement Check',
          type: 'knowledgeCheck',
          blocks: [
            {
              id: uuid(),
              type: 'paragraph',
              data: {
                text: enhanced
                  ? 'Use this check to apply the source requirements in the areas selected for reinforcement.'
                  : 'Use this check to reinforce the source requirements covered in the preceding sections.',
              },
            },
          ],
          branchingRules: [],
          completionRequired: true,
          quizQuestions: raws.map(rawToQuizQuestion),
          notes: 'Generated reinforcement only. Source requirements are preserved in the preceding source-controlled screens.',
        });
      }
    } catch (e) {
      console.warn('Regulated reinforcement check generation failed:', e);
    }
  }

  if (opts.generateFinalQuiz) {
    const count = Math.max(3, Math.min(15, opts.finalQuizQuestionCount || 5));
    onProgress({ phase: 'quizzes', message: `Writing source-grounded final quiz (${count} questions)...` });
    try {
      const raws = await generateQuizQuestions(
        fullSourceText(parsed),
        opts.courseTitle,
        count,
        'final',
        opts.optimizationGuidance,
        opts.additionalGuidance,
        contentMode,
        opts.courseStrategy,
      );
      if (raws.length) {
        screens.push({
          id: uuid(),
          title: 'Final Quiz',
          type: 'finalQuiz',
          blocks: [
            {
              id: uuid(),
              type: 'paragraph',
              data: { text: 'This final quiz checks your understanding of the source requirements. Questions are grounded in the source document.' },
            },
          ],
          branchingRules: [],
          completionRequired: true,
          quizQuestions: raws.map(rawToQuizQuestion),
          notes: 'Generated assessment only. Source requirements are preserved in source-controlled screens.',
        });
      }
    } catch (e) {
      console.warn('Regulated final quiz generation failed:', e);
    }
  }

  if (opts.generateImages && opts.imageCount > 0) {
    const imageTargets = screens
      .filter((screen) => screen.type === 'title' || screen.type === 'content')
      .slice(0, Math.max(1, Math.min(opts.imageCount, screens.length)));

    for (let i = 0; i < imageTargets.length; i++) {
      const screen = imageTargets[i];
      imagesAttempted++;
      onProgress({
        phase: 'images',
        message: `Generating decorative image ${i + 1}/${imageTargets.length}...`,
        current: i + 1,
        total: imageTargets.length,
      });
      try {
        const { assetId } = await generateImage({
          apiKey: settings.apiKey,
          model: settings.imageModel,
          prompt: fallbackImagePrompt(screen.title),
          size: settings.imageSize,
          quality: settings.imageQuality,
          projectId,
          altText: `Decorative image for ${screen.title}`,
        });
        if (screen.type === 'title') {
          screen.background = {
            type: 'image',
            imageAssetId: assetId,
            textColor: 'light',
            layout: 'fullscreen',
            overlayOpacity: 35,
          };
        } else {
          screen.blocks.unshift({
            id: uuid(),
            type: 'image',
            data: { assetId, altText: `Decorative image for ${screen.title}`, width: 'wide', align: 'center' },
          });
        }
        imagesGenerated++;
      } catch (e) {
        const errorMsg = e instanceof Error ? e.message : String(e);
        console.warn('Regulated image generation failed:', errorMsg);
        imageErrors.push(errorMsg);
      }
    }
  }

  cleanupGeneratedScreens(screens);
  labelProjectElements(screens, opts);
  applyEngagementGating(screens, DEFAULT_QUIZ_SETTINGS.passScore ?? 80);

  const project: CourseProject = {
    id: projectId,
    title: opts.courseTitle || parsed.inferredTitle,
    description: enhanced
      ? `Regulated enhanced course generated from ${parsed.filename}. Source content is grouped in document order, with separate reinforcement driven by approved optimization inputs.`
      : `Regulated verbatim course generated from ${parsed.filename}. Source content screens preserve source text and document order.`,
    version: '1.0',
    theme: { ...DEFAULT_THEME, id: uuid() },
    assets: [],
    screens,
    quizSettings: { ...DEFAULT_QUIZ_SETTINGS },
    trackingSettings: { ...DEFAULT_TRACKING_SETTINGS },
    sourceMap,
    courseStrategy: opts.courseStrategy,
    createdAt: now,
    updatedAt: now,
  };

  onProgress({ phase: 'done', message: `${modeLabel} course ready.` });
  return { project, imageErrors, imagesGenerated, imagesAttempted };
}

function deriveSectionTitle(text: string, index: number): string {
  const firstLine = text.split(/\n+/).map((line) => line.trim()).find(Boolean);
  if (!firstLine) return `Source Section ${index + 1}`;
  const words = firstLine.split(/\s+/).slice(0, 8).join(' ');
  return words.length < firstLine.length ? `${words}...` : words;
}

function fullSourceText(parsed: ParsedDocument): string {
  return parsed.sections
    .map((section, index) => `${section.heading || `Source section ${index + 1}`}\n${section.text}`)
    .join('\n\n')
    .slice(0, 30_000);
}

// ============================================================
// MAIN: build entire course
// ============================================================
export async function buildCourseFromDocument(
  parsed: ParsedDocument,
  opts: BuildOptions,
  onProgress: (p: BuildProgress) => void,
): Promise<BuildResult> {
  if (isRegulatedMode(getContentControlMode(opts))) {
    return buildRegulatedTraceableCourse(parsed, opts, onProgress);
  }

  const { settings } = useAIStore.getState();
  if (!settings.apiKey) throw new Error('OpenAI API key is required.');

  const imageErrors: string[] = [];
  let imagesGenerated = 0;
  let imagesAttempted = 0;

  // 1. Outline
  onProgress({ phase: 'outline', message: 'Designing course outline…' });
  const contentMode = getContentControlMode(opts);
  const outline = opts.approvedStoryboard?.length
    ? { outline: outlineItemsFromStoryboard(opts.approvedStoryboard, opts, parsed) }
    : await generateOutline(parsed, opts);
  const items = ensureOutlineCoverage(asObjectArray<OutlineItem>(outline.outline).filter(
    (it) => it.type === 'title' || it.type === 'summary' || opts.allowedInteractions.includes(it.type as ScreenType),
  ), parsed, contentMode);

  // 2. Screens (sequential to keep API friendly + show progress)
  const projectId = uuid();
  const screens: Screen[] = [];
  const sourceMap: CourseProject['sourceMap'] = [];
  const outlineItemByScreenId = new Map<string, OutlineItem>();
  const imagePromptsByScreen: { screenId: string; prompt: string; caption?: string }[] = [];

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const screenTitle = stripMarkdown(it.title) || `Screen ${i + 1}`;
    const sourceReference = sourceReferenceForItem(it, parsed);
    onProgress({
      phase: 'screens',
      message: `Generating screen ${i + 1}/${items.length}: ${screenTitle}`,
      current: i + 1,
      total: items.length,
    });

    let content: ScreenContentResponse;
    try {
      content = await generateScreenContent(parsed, it, opts);
    } catch (e) {
      // fall back to a single paragraph using the raw section text
      const fallbackText = it.sourceSectionIndices
        .map((idx) => parsed.sections[idx]?.text)
        .filter(Boolean)
        .join('\n\n')
        .slice(0, 1000);
      content = { blocks: [{ type: 'paragraph', text: fallbackText || it.intent }] };
    }

    // Sanitize markdown artifacts and drop heading blocks that duplicate the screen title
    const cleanedSpecs = filterDuplicateTitleHeading(
      asObjectArray<BlockSpec>(content.blocks).map(sanitizeBlockSpec),
      screenTitle,
    ).filter((s) => {
      // Drop empty paragraphs/bullets that may result from sanitization
      if (s.type === 'paragraph' && !s.text?.trim()) return false;
      if ((s.type === 'bulletList' || s.type === 'numberedList') && !(s.items && s.items.length)) return false;
      return true;
    });

    const blocks = cleanedSpecs.map(specToBlock);
    const screen: Screen = {
      id: uuid(),
      title: screenTitle,
      type: it.type,
      blocks,
      branchingRules: [],
      completionRequired: true,
      sourceReference,
      notes: isRegulatedMode(contentMode) && sourceReference ? `Source sections: ${sourceReference}` : undefined,
      quizQuestions: [],
    };
    repairScreenStructure(screen, sourceTextForItem(it, parsed));
    labelGeneratedElements(screen, opts);
    screens.push(screen);
    outlineItemByScreenId.set(screen.id, it);
    it.sourceSectionIndices.forEach((sectionIndex) => {
      sourceMap.push({
        screenId: screen.id,
        sourceFile: parsed.filename,
        sourceHeading: parsed.sections[sectionIndex]?.heading || `Source section ${sectionIndex + 1}`,
      });
    });

    // Always queue an image prompt when image generation is enabled.
    // Use the model's prompt if it provided one; otherwise synthesize a safe decorative fallback.
    if (opts.generateImages) {
      const prompt = content.imagePrompt && content.imagePrompt.trim().length > 10
        ? content.imagePrompt
        : fallbackImagePrompt(screenTitle);
      const caption = content.imageCaption && content.imageCaption.trim().length > 3
        ? stripMarkdown(content.imageCaption).trim()
        : undefined;
      imagePromptsByScreen.push({ screenId: screen.id, prompt, caption });
    }
  }

  // 3. Optional image pass — pick top N screens with prompts
  await addMissingSourceCoverageScreens(
    screens,
    sourceMap,
    parsed,
    items.flatMap((item) => item.sourceSectionIndices),
    contentMode,
    opts,
  );
  cleanupGeneratedScreens(screens);

  if (opts.generateImages && imagePromptsByScreen.length > 0 && opts.imageCount > 0) {
    // Spread images: title first, then evenly across the rest
    const sorted = [...imagePromptsByScreen];
    const titleIdx = sorted.findIndex((p) => screens.find((s) => s.id === p.screenId)?.type === 'title');
    const ordered: typeof sorted = [];
    if (titleIdx >= 0) ordered.push(sorted.splice(titleIdx, 1)[0]);
    // pick evenly from remaining
    const remainingNeeded = Math.max(0, opts.imageCount - ordered.length);
    if (remainingNeeded > 0 && sorted.length > 0) {
      const step = Math.max(1, Math.floor(sorted.length / remainingNeeded));
      for (let i = 0; i < sorted.length && ordered.length < opts.imageCount; i += step) {
        ordered.push(sorted[i]);
      }
    }

    for (let i = 0; i < ordered.length; i++) {
      const { screenId, prompt, caption } = ordered[i];
      imagesAttempted++;
      onProgress({
        phase: 'images',
        message: `Generating image ${i + 1}/${ordered.length}…`,
        current: i + 1,
        total: ordered.length,
      });
      try {
        const { assetId } = await generateImage({
          apiKey: settings.apiKey,
          model: settings.imageModel,
          prompt,
          size: settings.imageSize,
          quality: settings.imageQuality,
          projectId,
          altText: `Photograph for ${screens.find((s) => s.id === screenId)?.title || 'screen'}`,
        });
        const screen = screens.find((s) => s.id === screenId);
        if (screen) {
          // Title screens → background; others → image block
          if (screen.type === 'title') {
            screen.background = {
              type: 'image',
              imageAssetId: assetId,
              textColor: 'light',
              layout: 'fullscreen',
              overlayOpacity: 35,
            };
          } else {
            screen.blocks.unshift({
              id: uuid(),
              type: 'image',
              data: { assetId, altText: `Photograph for ${screen.title}`, width: 'wide', align: 'center', ...(caption ? { caption } : {}) },
            });
          }
          imagesGenerated++;
        }
      } catch (e) {
        const errorMsg = e instanceof Error ? e.message : String(e);
        console.warn('Image generation failed:', errorMsg);
        imageErrors.push(errorMsg);
        onProgress({
          phase: 'images',
          message: `⚠️ Image ${i + 1} failed: ${errorMsg}`,
          current: i + 1,
          total: ordered.length,
        });
        // Continue — image failures shouldn't kill the whole course build
      }
    }
  }

  // 4. Apply split-hero cover to title screen
  const titleScreen = screens.find((s) => s.type === 'title');
  if (titleScreen) {
    const estMinutes = Math.max(5, Math.round(screens.length * 2.5));
    const eyebrow = (opts.courseStrategy && TRAINING_TYPE_LABELS[opts.courseStrategy.trainingType]
      ? TRAINING_TYPE_LABELS[opts.courseStrategy.trainingType]
      : 'Interactive Course').toUpperCase();
    titleScreen.cover = {
      variant: 'split-hero',
      eyebrow,
      metaChips: [`${estMinutes}\u2013${estMinutes + 10} minutes`, 'Interactive Course'],
      objectivesTitle: "In This Course, You'll Learn:",
      objectives: items
        .filter((it) => it.type !== 'title' && it.type !== 'summary')
        .slice(0, 4)
        .map((it) => stripMarkdown(it.title)),
      ctaLabel: 'Start Course',
    };
  }

  // 5. Quiz generation pass
  // 5a. Per-screen knowledge-check questions
  if (opts.generateKnowledgeChecks) {
    const kcScreens = screens.filter((s) => s.type === 'knowledgeCheck');
    for (let i = 0; i < kcScreens.length; i++) {
      const screen = kcScreens[i];
      onProgress({
        phase: 'quizzes',
        message: `Writing knowledge check ${i + 1}/${kcScreens.length}…`,
        current: i + 1,
        total: kcScreens.length,
      });
      try {
        // Build context from this screen's source sections
        const outlineItem = outlineItemByScreenId.get(screen.id);
        const ctxText = outlineItem
          ? outlineItem.sourceSectionIndices
              .map((idx) => parsed.sections[idx])
              .filter(Boolean)
              .map((s) => `${s.heading ? `## ${s.heading}\n` : ''}${s.text}`)
              .join('\n\n')
          : screen.blocks.map((b) => JSON.stringify(b.data)).join('\n');
        const raws = await generateQuizQuestions(
          ctxText,
          screen.title,
          2,
          'screen',
          opts.optimizationGuidance,
          opts.additionalGuidance,
          getContentControlMode(opts),
          opts.courseStrategy,
        );
        screen.quizQuestions = raws.map(rawToQuizQuestion);
      } catch (e) {
        console.warn('Knowledge-check generation failed for', screen.title, e);
      }
    }
  }

  // 5b. Final quiz screen at the end (before any summary)
  if (opts.generateFinalQuiz) {
    const count = Math.max(3, Math.min(15, opts.finalQuizQuestionCount || 5));
    onProgress({ phase: 'quizzes', message: `Writing final quiz (${count} questions)…` });
    try {
      // Use the taught course content after source-coverage repair so the quiz
      // does not test content that learners never saw.
      const ctxText = taughtCourseText(screens);
      const raws = await generateQuizQuestions(
        ctxText,
        opts.courseTitle,
        count,
        'final',
        opts.optimizationGuidance,
        opts.additionalGuidance,
        getContentControlMode(opts),
        opts.courseStrategy,
      );
      const quizScreen: Screen = {
        id: uuid(),
        title: 'Final Quiz',
        type: 'finalQuiz',
        blocks: [
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: `This final quiz checks your understanding of the key concepts in ${opts.courseTitle}. Answer each question to complete the course.` },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: raws.map(rawToQuizQuestion),
      };
      // Insert before the last summary screen if present, else append
      const summaryIdx = screens.findIndex((s) => s.type === 'summary');
      if (summaryIdx >= 0) screens.splice(summaryIdx, 0, quizScreen);
      else screens.push(quizScreen);
    } catch (e) {
      console.warn('Final quiz generation failed:', e);
    }
  }

  cleanupGeneratedScreens(screens);
  labelProjectElements(screens, opts);
  applyEngagementGating(screens, DEFAULT_QUIZ_SETTINGS.passScore ?? 80);

  // 6. Build CourseProject
  const project: CourseProject = {
    id: projectId,
    title: opts.courseTitle,
    description: `Generated from ${parsed.filename}`,
    version: '1.0',
    theme: { ...DEFAULT_THEME, id: uuid() },
    assets: [],
    screens,
    quizSettings: { ...DEFAULT_QUIZ_SETTINGS },
    trackingSettings: { ...DEFAULT_TRACKING_SETTINGS },
    sourceMap,
    courseStrategy: opts.courseStrategy,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  onProgress({ phase: 'done', message: 'Course ready.' });
  return { project, imageErrors, imagesGenerated, imagesAttempted };
}
