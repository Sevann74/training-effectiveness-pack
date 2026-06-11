// ============================================================
// CourseProject Data Model
// All imports normalize into this model.
// Editor, preview, SCORM export, and PPTX export all read from it.
// ============================================================

// --- Screen Types ---
export type ScreenType =
  | 'title'
  | 'content'
  | 'slide'           // Faithful PPT slide — absolute-positioned canvas
  | 'imageText'
  | 'video'
  | 'accordion'
  | 'tabs'
  | 'flipCards'
  | 'processSteps'
  | 'timeline'
  | 'clickReveal'
  | 'hotspot'
  | 'checklist'
  | 'scenario'
  | 'branchingChoice'
  | 'knowledgeCheck'
  | 'finalQuiz'
  | 'summary'
  | 'acknowledgment';

// --- Block Types ---
export type BlockType =
  | 'heading'
  | 'paragraph'
  | 'bulletList'
  | 'numberedList'
  | 'image'
  | 'video'
  | 'callout'
  | 'warning'
  | 'note'
  | 'table'
  | 'accordion'
  | 'tabs'
  | 'cards'
  | 'steps'
  | 'button'
  | 'resourceDownload'
  | 'question'
  | 'slideCanvas';   // Absolutely-positioned canvas mirroring a PPT slide

export type GeneratedElementOrigin =
  | 'sourceBased'
  | 'instructionalEnhancement'
  | 'optimizationDriven'
  | 'assessment'
  | 'referenceAppendix';

export type CourseTrainingType =
  | 'sourceFaithfulSop'
  | 'updateOnly'
  | 'competencyReinforcement'
  | 'scenarioPractice'
  | 'knowledgeCheckOnly'
  | 'microlearning';

export type CourseMainGoal =
  | 'complianceCompletion'
  | 'correctExecution'
  | 'reduceErrors'
  | 'auditReadiness'
  | 'reinforceWeakCompetency';

export interface CourseStrategySelection {
  trainingType: CourseTrainingType;
  mainGoal: CourseMainGoal;
}

// --- Quiz Question Types ---
export type QuizQuestionType =
  | 'multipleChoice'
  | 'multipleResponse'
  | 'trueFalse'
  | 'matching'
  | 'sequence'
  | 'fillBlank'
  | 'hotspot'
  | 'scenarioDecision'
  | 'shortAnswerReflection';

// --- Interfaces ---

export interface Asset {
  id: string;
  name: string;
  type: 'image' | 'video' | 'audio' | 'document';
  url: string;       // blob URL or data URL for local storage
  data?: Blob;       // raw blob for IndexedDB storage
  altText?: string;
  transcript?: string;
  captions?: string;
  size?: number;
  mimeType?: string;
  createdAt: string;
}

export interface Block {
  id: string;
  type: BlockType;
  data: Record<string, unknown>;
  origin?: GeneratedElementOrigin;
  sourceReference?: string;
}

// Specific block data shapes
export interface HeadingBlockData {
  level: 1 | 2 | 3;
  text: string;
}

export interface ParagraphBlockData {
  text: string;
}

export interface ListBlockData {
  items: string[];
}

export interface ImageBlockData {
  assetId?: string;
  url?: string;
  altText: string;
  caption?: string;
  position?: 'left' | 'right' | 'center' | 'full';
  width?: 'narrow' | 'normal' | 'wide' | 'full-bleed';
  padding?: number;
  align?: 'left' | 'center' | 'right';
}

export interface VideoBlockData {
  assetId?: string;
  url?: string;
  embedCode?: string;
  altText?: string;
  transcript?: string;
  captions?: string;
}

export interface CalloutBlockData {
  variant: 'info' | 'warning' | 'note' | 'tip' | 'important';
  title?: string;
  text: string;
}

export interface AccordionBlockData {
  items: { title: string; content: string }[];
}

// --- Slide Canvas (faithful PPT slide) ---
export interface SlideCanvasElement {
  id: string;
  kind: 'text' | 'image' | 'shape';
  // Position and size in percent of slide (0-100)
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  zIndex?: number;
  // Text element
  text?: string;
  paragraphs?: { text: string; bold?: boolean; fontSize?: number; bullet?: boolean; numbered?: boolean; level?: number; align?: 'left' | 'center' | 'right'; color?: string }[];
  fontFamily?: string;
  // Image element
  assetId?: string;
  url?: string;
  altText?: string;
  // Shape element
  shapeType?: string;
  fillColor?: string;
  strokeColor?: string;
}

export interface SlideCanvasBlockData {
  aspectRatio: '16:9' | '4:3';
  backgroundColor?: string;
  elements: SlideCanvasElement[];
}

export interface TabsBlockData {
  items: { label: string; content: string }[];
}

export interface CardsBlockData {
  items: { front: string; back: string; image?: string }[];
}

export interface StepsBlockData {
  items: { title: string; description: string }[];
}

export interface TableBlockData {
  headers: string[];
  rows: string[][];
}

// --- Quiz ---

export interface QuizOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface MatchingPair {
  id: string;
  left: string;
  right: string;
}

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  text: string;
  options?: QuizOption[];
  matchingPairs?: MatchingPair[];
  sequenceItems?: { id: string; text: string; order: number }[];
  fillBlankAnswer?: string;
  feedbackCorrect: string;
  feedbackIncorrect: string;
  remediationText?: string;
  points: number;
  required: boolean;
  sourceReference?: string;
  origin?: GeneratedElementOrigin;
}

export interface QuizSettings {
  passScore: number;
  maxAttempts: number;
  randomizeQuestions: boolean;
  showFeedback: boolean;
  showResults: boolean;
}

// --- Branching ---

export interface BranchingRule {
  id: string;
  condition: 'choice' | 'quizPass' | 'quizFail' | 'always';
  choiceValue?: string;
  targetScreenId: string;
}

// --- Screen ---

export interface ScreenBackground {
  type: 'none' | 'solid' | 'gradient' | 'image';
  color?: string;
  gradientFrom?: string;
  gradientTo?: string;
  imageAssetId?: string;
  imageUrl?: string;
  overlayOpacity?: number;
  textColor?: 'light' | 'dark';
  fullBleed?: boolean;
  layout?: 'banner' | 'fullscreen' | 'split-left' | 'split-right';
}

export interface ScreenGating {
  enabled: boolean;
  type: 'all-revealed' | 'all-clicked' | 'quiz-passed' | 'video-watched' | 'interaction-complete';
  minScore?: number; // For quiz-passed
  message?: string; // Custom message shown when gating is active
}

// Optional, additive cover/hero config. Every field is optional. Authors can
// leave this empty and the renderer will fall back to existing behavior.
export interface ScreenCover {
  // Layout variant. 'auto' (default) keeps existing logic.
  variant?: 'auto' | 'classic' | 'centered' | 'split-hero' | 'banner' | 'fullscreen';
  // Small uppercase label above the headline (e.g. "NEW MANAGER ESSENTIALS").
  eyebrow?: string;
  // Short meta chips like "20-30 min", "Interactive". Each is just a label.
  metaChips?: string[];
  // Bullet list shown in a floating card (e.g. "In This Course, You'll Learn").
  objectivesTitle?: string;
  objectives?: string[];
  // Custom CTA label (defaults to "Continue" elsewhere).
  ctaLabel?: string;
  // Optional footer banner pull-quote (navy strip in reference).
  quote?: string;
  quoteHighlight?: string; // optional emphasized portion
  // Optional accent color override (else uses theme.accentColor).
  accentColor?: string;
}

export interface Screen {
  id: string;
  title: string;
  type: ScreenType;
  blocks: Block[];
  branchingRules: BranchingRule[];
  completionRequired: boolean;
  origin?: GeneratedElementOrigin;
  sourceReference?: string;
  notes?: string;
  quizQuestions?: QuizQuestion[];
  background?: ScreenBackground;
  gating?: ScreenGating;
  cover?: ScreenCover;
}

// --- Theme ---

export interface Theme {
  id: string;
  name: string;
  logoAssetId?: string;
  logoUrl?: string; // Optional direct URL/data-URL fallback when no asset is uploaded
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontFamily: string;
  buttonStyle: 'rounded' | 'square' | 'pill';
  coverStyle: 'gradient' | 'image' | 'solid';
  darkMode: boolean;
}

// --- Tracking ---

export interface TrackingSettings {
  completionCriteria: 'allScreens' | 'requiredScreens' | 'quizPass' | 'manual';
  scoreTracking: boolean;
  bookmarking: boolean;
  debugMode: boolean;
}

// --- Source Map (for imported content) ---

export interface SourceMapEntry {
  screenId: string;
  sourceFile?: string;
  sourcePage?: number;
  sourceHeading?: string;
}

// --- CourseProject (Root Model) ---

export interface CourseProject {
  id: string;
  title: string;
  description: string;
  version: string;
  theme: Theme;
  assets: Asset[];
  screens: Screen[];
  quizSettings: QuizSettings;
  trackingSettings: TrackingSettings;
  sourceMap: SourceMapEntry[];
  courseStrategy?: CourseStrategySelection;
  optimizationReports?: LearningOptimizationReport[];
  createdAt: string;
  updatedAt: string;
}

// --- Competency Optimization Engine ---

export type OptimizationInputKind =
  | 'sourceCourse'
  | 'competencyFramework'
  | 'lmsPerformance'
  | 'auditFindings'
  | 'capaTrends'
  | 'incidentReports'
  | 'managerFeedback'
  | 'other';

export interface OptimizationInputSource {
  id: string;
  kind: OptimizationInputKind;
  label: string;
  filename: string;
  summary: string;
  rawText: string;
  rows?: Record<string, string>[];
  createdAt: string;
}

export interface CompetencyGap {
  id: string;
  competency: string;
  currentProficiency?: string;
  expectedProficiency?: string;
  severity: 'low' | 'medium' | 'high';
  evidence: string[];
}

export interface OptimizationFinding {
  id: string;
  title: string;
  observation: string;
  evidence: string;
  relatedCompetencies: string[];
  sourceKinds: OptimizationInputKind[];
  severity: 'low' | 'medium' | 'high';
}

export interface OptimizationRecommendation {
  id: string;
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
  status?: 'recommended' | 'approved' | 'applied' | 'partiallyApplied' | 'rejected' | 'notApplied' | 'needsReview';
  implementationEvidence?: string[];
}

export interface LearningOptimizationReport {
  id: string;
  title: string;
  executiveSummary: string;
  createdAt: string;
  inputSummary: string[];
  weakCompetencies: CompetencyGap[];
  findings: OptimizationFinding[];
  recommendations: OptimizationRecommendation[];
  validationIssues?: string[];   // deterministic quality-check results on the generated course
  critiqueNotes?: string[];      // AI reviewer notes (coverage gaps, overstated claims)
}

// --- Competency Enhancement Pack ---

export type EnhancementContentType =
  | 'scenario'
  | 'branchingChoice'
  | 'checklist'
  | 'knowledgeCheck'
  | 'processSteps'
  | 'reinforcementNote';

export type EnhancementSafetyClassification =
  | 'Source-based requirement'
  | 'Source-based reinforcement'
  | 'Optimization-driven practice'
  | 'Requires SME review';

export type EnhancementQualityStatus =
  | 'Ready for review'
  | 'Needs revision';

export interface CompetencyEnhancement {
  id: string;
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
  qualityStatus?: EnhancementQualityStatus;
  qualityIssues?: string[];
}

export interface EffectivenessMeasureLevel {
  level: 'Knowledge' | 'Application' | 'Impact';
  purpose: string;
  measures: string[];
}

export interface FollowUpReviewItem {
  timing: '30 Days' | '60 Days' | '90 Days';
  reviewFocus: string[];
  objective: string;
}

export interface MeasurementActionPlanRow {
  level: 'Knowledge' | 'Application' | 'Impact';
  measurementFocus: string;
  whatToMeasure: string;
  howToMeasure: string;
  dataSource: string;
  reviewTiming: string;
  successSignal: string;
  actionIfWeak: string;
}

export interface EnhancementMeasurementRow {
  enhancementTitle: string;
  competencyAddressed: string;
  whatToMeasure: string;
  howToMeasure: string;
  dataSource: string;
  reviewTiming: string;
  successSignal: string;
  followUpActionIfWeak: string;
}

export interface LearningEffectivenessFollowUpPlan {
  measurementSummary: string;
  measuresByLevel: EffectivenessMeasureLevel[];
  measurementActionPlan: MeasurementActionPlanRow[];
  followUpReviewPlan: FollowUpReviewItem[];
  measurementTableByRecommendation: EnhancementMeasurementRow[];
  suggestedFollowUpActions: string[];
  successIndicators: string[];
  baselineNote: string;
}

export interface CompetencyEnhancementPack {
  id: string;
  title: string;
  executiveSummary: string;
  createdAt: string;
  inputsAnalyzed: string[];
  competencyGapsIdentified: CompetencyGap[];
  recommendedLearningEnhancements: CompetencyEnhancement[];
  learningEffectivenessPlan: LearningEffectivenessFollowUpPlan;
  sourceReferencesAndSafetyNotes: string[];
}

// --- Defaults ---

export const DEFAULT_THEME: Theme = {
  id: 'default',
  name: 'Default',
  primaryColor: '#0d9488',
  secondaryColor: '#0ea5e9',
  accentColor: '#f59e0b',
  fontFamily: 'Inter, system-ui, sans-serif',
  buttonStyle: 'rounded',
  coverStyle: 'gradient',
  darkMode: false,
};

export const DEFAULT_QUIZ_SETTINGS: QuizSettings = {
  passScore: 80,
  maxAttempts: 3,
  randomizeQuestions: false,
  showFeedback: true,
  showResults: true,
};

export const DEFAULT_TRACKING_SETTINGS: TrackingSettings = {
  completionCriteria: 'allScreens',
  scoreTracking: true,
  bookmarking: true,
  debugMode: false,
};

// --- Screen Type Metadata ---

export interface ScreenTypeMeta {
  type: ScreenType;
  label: string;
  description: string;
  icon: string; // lucide icon name
  category: 'layout' | 'interaction' | 'assessment' | 'navigation';
}

export const SCREEN_TYPE_META: ScreenTypeMeta[] = [
  { type: 'title', label: 'Title Screen', description: 'Course or section title with optional subtitle', icon: 'Type', category: 'layout' },
  { type: 'content', label: 'Content', description: 'Text, images, and mixed content', icon: 'FileText', category: 'layout' },
  { type: 'slide', label: 'Slide (Faithful)', description: 'PowerPoint-style canvas with absolute positioning', icon: 'LayoutGrid', category: 'layout' },
  { type: 'imageText', label: 'Image & Text', description: 'Side-by-side image and text layout', icon: 'Image', category: 'layout' },
  { type: 'video', label: 'Video', description: 'Embedded video with optional transcript', icon: 'Play', category: 'layout' },
  { type: 'accordion', label: 'Accordion', description: 'Expandable/collapsible content sections', icon: 'ChevronsUpDown', category: 'interaction' },
  { type: 'tabs', label: 'Tabs', description: 'Tabbed content panels', icon: 'Columns', category: 'interaction' },
  { type: 'flipCards', label: 'Flip Cards', description: 'Cards with front and back content', icon: 'Layers', category: 'interaction' },
  { type: 'processSteps', label: 'Process Steps', description: 'Numbered step-by-step flow', icon: 'ListOrdered', category: 'interaction' },
  { type: 'timeline', label: 'Timeline', description: 'Chronological event sequence', icon: 'Clock', category: 'interaction' },
  { type: 'clickReveal', label: 'Click & Reveal', description: 'Hidden content revealed on click', icon: 'MousePointerClick', category: 'interaction' },
  { type: 'hotspot', label: 'Hotspot', description: 'Interactive labeled image', icon: 'Target', category: 'interaction' },
  { type: 'checklist', label: 'Checklist', description: 'Interactive checklist items', icon: 'CheckSquare', category: 'interaction' },
  { type: 'scenario', label: 'Scenario', description: 'Situation with decision and feedback', icon: 'MessageSquare', category: 'interaction' },
  { type: 'branchingChoice', label: 'Branching Choice', description: 'Choice that routes to different screens', icon: 'GitBranch', category: 'navigation' },
  { type: 'knowledgeCheck', label: 'Knowledge Check', description: 'Inline quiz question', icon: 'HelpCircle', category: 'assessment' },
  { type: 'finalQuiz', label: 'Final Quiz', description: 'Scored assessment with multiple questions', icon: 'ClipboardCheck', category: 'assessment' },
  { type: 'summary', label: 'Summary', description: 'Course summary and key takeaways', icon: 'BookOpen', category: 'layout' },
  { type: 'acknowledgment', label: 'Acknowledgment', description: 'Completion confirmation and sign-off', icon: 'Award', category: 'layout' },
];
