import { useState, useRef, useEffect } from 'react';
import {
  X,
  Upload,
  FileText,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  Image as ImageIcon,
  Wand2,
  Settings as SettingsIcon,
  HelpCircle,
  GraduationCap,
  ClipboardList,
  Download,
  RefreshCw,
} from 'lucide-react';
import type { CourseProject, CourseStrategySelection, ScreenType } from '@/models/types';
import { parseDocument, type ParsedDocument } from '@/services/docs/parse';
import { buildCourseFromDocument, type BuildOptions, type BuildProgress, type ContentControlMode } from '@/services/ai/courseBuilder';
import { useAIStore } from '@/store/useAIStore';
import { useProjectStore } from '@/store/useProjectStore';

type Step = 'upload' | 'strategy' | 'options' | 'building' | 'done' | 'error';

const INTERACTION_OPTIONS: { type: ScreenType; label: string; description: string }[] = [
  { type: 'content', label: 'Content', description: 'Standard text + images' },
  { type: 'imageText', label: 'Image + Text', description: 'Side-by-side visual + copy' },
  { type: 'accordion', label: 'Accordion', description: 'Expandable sections' },
  { type: 'tabs', label: 'Tabs', description: 'Tabbed sub-topics' },
  { type: 'flipCards', label: 'Flip Cards', description: 'Term ↔ definition cards' },
  { type: 'processSteps', label: 'Process Steps', description: 'Numbered sequence' },
  { type: 'scenario', label: 'Scenario', description: 'Workplace decision practice' },
  { type: 'branchingChoice', label: 'Branching Choice', description: 'Choose the next action' },
  { type: 'knowledgeCheck', label: 'Knowledge Check', description: 'Quick check question' },
];

const DEFAULT_INTERACTIONS: ScreenType[] = ['content', 'accordion', 'tabs', 'flipCards', 'processSteps', 'scenario', 'branchingChoice', 'knowledgeCheck'];

interface CoursePreset {
  id: string;
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
  label: string;
  tagline: string;
  description: string;
  badge?: string;
  contentControlMode: ContentControlMode;
  courseStrategy: CourseStrategySelection;
}

const COURSE_PRESETS: CoursePreset[] = [
  {
    id: 'best-course',
    icon: Wand2,
    iconColor: 'text-violet-600',
    iconBg: 'bg-violet-50',
    label: 'Design the best course',
    tagline: 'AI decides structure, interactions, and flow',
    description: 'AI reads your content, picks the right interactions (tabs, flip cards, scenarios, quizzes), and creates a complete, engaging learning journey. Works for any topic.',
    badge: 'Recommended',
    contentControlMode: 'flexible',
    courseStrategy: { trainingType: 'scenarioPractice', mainGoal: 'correctExecution' },
  },
  {
    id: 'source-faithful',
    icon: ClipboardList,
    iconColor: 'text-emerald-600',
    iconBg: 'bg-emerald-50',
    label: 'Follow the source exactly',
    tagline: 'For regulated procedures, SOPs, and policies',
    description: 'AI preserves all requirements, qualifiers, conditions, and source language. No facts are added or changed. Best for regulated content where every word matters.',
    contentControlMode: 'sourceFaithful',
    courseStrategy: { trainingType: 'sourceFaithfulSop', mainGoal: 'complianceCompletion' },
  },
  {
    id: 'quick-check',
    icon: GraduationCap,
    iconColor: 'text-amber-600',
    iconBg: 'bg-amber-50',
    label: 'Quick knowledge check',
    tagline: 'Assessment only — no full content screens',
    description: 'AI generates a focused quiz without building full content screens. Good for refreshers, re-certifications, or verifying prior knowledge.',
    contentControlMode: 'flexible',
    courseStrategy: { trainingType: 'knowledgeCheckOnly', mainGoal: 'complianceCompletion' },
  },
];

function AISettingsPanel() {
  const { settings, updateSettings } = useAIStore();
  const [key, setKey] = useState(settings.apiKey);

  return (
    <div className="border-b border-slate-100 bg-slate-50 px-6 py-4 space-y-3">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">OpenAI Settings</div>
      
      <div>
        <label className="text-xs font-semibold text-slate-700 block mb-1">API Key</label>
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          onBlur={() => updateSettings({ apiKey: key })}
          placeholder="sk-..."
          className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-400"
        />
        <div className="text-[10px] text-slate-500 mt-1">
          Stored locally only. Get your key from{' '}
          <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-violet-600 hover:underline">
            platform.openai.com
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Chat Model</label>
          <select
            value={settings.model}
            onChange={(e) => updateSettings({ model: e.target.value })}
            className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
          >
            <option value="gpt-4o-mini">gpt-4o-mini (fast/cheap)</option>
            <option value="gpt-4o">gpt-4o (best quality)</option>
            <option value="gpt-4-turbo">gpt-4-turbo</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Image Size</label>
          <select
            value={settings.imageSize}
            onChange={(e) => updateSettings({ imageSize: e.target.value as any })}
            className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
          >
            <option value="1792x1024">Landscape (1792×1024)</option>
            <option value="1024x1024">Square (1024×1024)</option>
            <option value="1024x1792">Portrait (1024×1792)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Image Model</label>
          <select
            value={settings.imageModel}
            onChange={(e) => updateSettings({ imageModel: e.target.value })}
            className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
          >
            <option value="gpt-image-1">gpt-image-1 (recommended)</option>
            <option value="dall-e-3">dall-e-3</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Image Quality</label>
          <select
            value={settings.imageQuality}
            onChange={(e) => updateSettings({ imageQuality: e.target.value as any })}
            className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
          >
            <option value="standard">Standard</option>
            <option value="hd">HD (higher cost)</option>
          </select>
        </div>
      </div>
      <div className="text-[10px] text-slate-500">
        If images fail with "model does not exist", your account may not have access to that model. Try switching the Image Model above. <span className="font-semibold">gpt-image-1</span> requires a verified organization at platform.openai.com.
      </div>
    </div>
  );
}

export function CourseBuilderWizard({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState<Step>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [parsed, setParsed] = useState<ParsedDocument | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const [courseTitle, setCourseTitle] = useState('');
  const [targetLength, setTargetLength] = useState<BuildOptions['targetLength']>('medium');
  const [interactions, setInteractions] = useState<ScreenType[]>(DEFAULT_INTERACTIONS);
  const [generateImages, setGenerateImages] = useState(true);
  const [imageCount, setImageCount] = useState(3);
  const [generateKnowledgeChecks, setGenerateKnowledgeChecks] = useState(true);
  const [generateFinalQuiz, setGenerateFinalQuiz] = useState(true);
  const [finalQuizQuestionCount, setFinalQuizQuestionCount] = useState(5);
  const [selectedPreset, setSelectedPreset] = useState<string>('best-course');
  const [contentControlMode, setContentControlMode] = useState<ContentControlMode>('flexible');
  const [courseStrategy, setCourseStrategy] = useState<CourseStrategySelection>({ trainingType: 'scenarioPractice', mainGoal: 'correctExecution' });
  const [additionalGuidance, setAdditionalGuidance] = useState('');

  const [progress, setProgress] = useState<BuildProgress | null>(null);
  const [builtProject, setBuiltProject] = useState<CourseProject | null>(null);
  const [buildResult, setBuildResult] = useState<{ imageErrors: string[]; imagesGenerated: number; imagesAttempted: number } | null>(null);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const apiKey = useAIStore((s) => s.settings.apiKey);
  const updateSettings = useAIStore((s) => s.updateSettings);
  const loadProject = useProjectStore((s) => s.loadProject);

  // Reset on open
  useEffect(() => {
    if (open) {
      setStep('upload');
      setFile(null);
      setParsed(null);
      setParseError(null);
      setBuiltProject(null);
      setBuildResult(null);
      setBuildError(null);
      setProgress(null);
      setSelectedPreset('best-course');
      setContentControlMode('flexible');
      setCourseStrategy({ trainingType: 'scenarioPractice', mainGoal: 'correctExecution' });
      setAdditionalGuidance('');
    }
  }, [open]);

  if (!open) return null;

  const handleFile = async (f: File) => {
    setFile(f);
    setParsing(true);
    setParseError(null);
    try {
      const p = await parseDocument(f);
      setParsed(p);
      setCourseTitle(p.inferredTitle);
      setStep('strategy');
    } catch (e) {
      setParseError((e as Error).message);
    } finally {
      setParsing(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f) void handleFile(f);
  };

  const toggleInteraction = (t: ScreenType) => {
    setInteractions((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  };

  const startBuild = async () => {
    if (!parsed) return;
    setStep('building');
    setBuildError(null);
    try {
      const result = await buildCourseFromDocument(
        parsed,
        {
          courseTitle: courseTitle.trim() || parsed.inferredTitle,
          targetLength,
          allowedInteractions: interactions,
          applyInstructionalDesign: true,
          generateImages,
          imageCount: generateImages ? imageCount : 0,
          generateKnowledgeChecks,
          generateFinalQuiz,
          finalQuizQuestionCount,
          contentControlMode,
          courseStrategy,
          additionalGuidance: additionalGuidance.trim() || undefined,
        },
        (p) => setProgress(p),
      );
      setBuiltProject(result.project);
      setBuildResult({
        imageErrors: result.imageErrors,
        imagesGenerated: result.imagesGenerated,
        imagesAttempted: result.imagesAttempted,
      });
      setStep('done');
    } catch (e) {
      setBuildError((e as Error).message);
      setStep('error');
    }
  };

  const handleOpenCourse = () => {
    if (builtProject) {
      loadProject(builtProject);
      // Persist immediately
      void useProjectStore.getState().save();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center">
              <Sparkles size={18} className="text-white" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">Create Course with AI</div>
              <div className="text-xs text-slate-500">Upload a document — AI builds the entire course</div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
              title="AI Settings"
            >
              <SettingsIcon size={18} className="text-slate-600" />
            </button>
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100">
              <X size={18} className="text-slate-600" />
            </button>
          </div>
        </div>

        {/* Step indicator */}
        <StepBar step={step} />

        {/* Settings Panel */}
        {showSettings && <AISettingsPanel />}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {!apiKey && step === 'upload' && (
            <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
              <KeyRound size={18} className="text-amber-700 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <div className="text-sm font-semibold text-amber-900 mb-1">OpenAI API key required</div>
                <input
                  type="password"
                  placeholder="sk-..."
                  onChange={(e) => updateSettings({ apiKey: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-amber-300 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-amber-300"
                />
                <div className="text-[10px] text-amber-700 mt-1">Stored locally only.</div>
              </div>
            </div>
          )}

          {step === 'upload' && (
            <UploadStep
              file={file}
              parsing={parsing}
              parseError={parseError}
              onPick={() => fileInputRef.current?.click()}
              onDrop={onDrop}
              fileInputRef={fileInputRef}
              onFile={handleFile}
            />
          )}

          {step === 'strategy' && parsed && (
            <StrategyStep
              parsed={parsed}
              selectedPreset={selectedPreset}
              setSelectedPreset={setSelectedPreset}
              setContentControlMode={setContentControlMode}
              setCourseStrategy={setCourseStrategy}
              additionalGuidance={additionalGuidance}
              setAdditionalGuidance={setAdditionalGuidance}
            />
          )}

          {step === 'options' && parsed && (
            <OptionsStep
              parsed={parsed}
              courseTitle={courseTitle}
              setCourseTitle={setCourseTitle}
              targetLength={targetLength}
              setTargetLength={setTargetLength}
              interactions={interactions}
              toggleInteraction={toggleInteraction}
              generateImages={generateImages}
              setGenerateImages={setGenerateImages}
              imageCount={imageCount}
              setImageCount={setImageCount}
              generateKnowledgeChecks={generateKnowledgeChecks}
              setGenerateKnowledgeChecks={setGenerateKnowledgeChecks}
              generateFinalQuiz={generateFinalQuiz}
              setGenerateFinalQuiz={setGenerateFinalQuiz}
              finalQuizQuestionCount={finalQuizQuestionCount}
              setFinalQuizQuestionCount={setFinalQuizQuestionCount}
            />
          )}

          {step === 'building' && <BuildingStep progress={progress} />}

          {step === 'done' && builtProject && (
            <DoneStep
              project={builtProject}
              buildResult={buildResult}
              onRegenerate={() => setStep('options')}
            />
          )}

          {step === 'error' && <ErrorStep error={buildError} onRetry={() => setStep('options')} />}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between flex-shrink-0 bg-slate-50">
          <div>
            {step === 'strategy' && (
              <button onClick={() => setStep('upload')} className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1">
                <ArrowLeft size={14} /> Back
              </button>
            )}
            {step === 'options' && (
              <button onClick={() => setStep('strategy')} className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1">
                <ArrowLeft size={14} /> Back
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {step === 'strategy' && (
              <button
                onClick={() => setStep('options')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 transition-all"
              >
                Continue
                <ArrowRight size={14} />
              </button>
            )}
            {step === 'options' && (
              <button
                onClick={startBuild}
                disabled={!apiKey || !courseTitle.trim() || interactions.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-semibold text-sm hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                <Wand2 size={16} />
                Generate Course
                <ArrowRight size={14} />
              </button>
            )}
            {step === 'done' && (
              <button
                onClick={handleOpenCourse}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-semibold text-sm hover:shadow-lg transition-all"
              >
                Open Course
                <ArrowRight size={14} />
              </button>
            )}
            {step === 'error' && (
              <button
                onClick={() => setStep('options')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800"
              >
                Try Again
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StepBar({ step }: { step: Step }) {
  const steps: { id: Step; label: string }[] = [
    { id: 'upload', label: 'Upload' },
    { id: 'strategy', label: 'Strategy' },
    { id: 'options', label: 'Options' },
    { id: 'building', label: 'Generate' },
    { id: 'done', label: 'Done' },
  ];
  const currentIdx = steps.findIndex((s) => s.id === step) === -1 ? (step === 'error' ? 3 : 0) : steps.findIndex((s) => s.id === step);
  return (
    <div className="px-6 py-3 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
      {steps.map((s, i) => (
        <div key={s.id} className="flex items-center gap-2 flex-1 last:flex-none">
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
            i < currentIdx ? 'bg-violet-600 text-white' : i === currentIdx ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-500'
          }`}>
            {i < currentIdx ? <CheckCircle2 size={12} /> : i + 1}
          </div>
          <span className={`text-xs font-semibold ${i <= currentIdx ? 'text-slate-900' : 'text-slate-400'}`}>{s.label}</span>
          {i < steps.length - 1 && <div className={`flex-1 h-px ${i < currentIdx ? 'bg-violet-300' : 'bg-slate-200'}`} />}
        </div>
      ))}
    </div>
  );
}

function UploadStep({
  file,
  parsing,
  parseError,
  onPick,
  onDrop,
  fileInputRef,
  onFile,
}: {
  file: File | null;
  parsing: boolean;
  parseError: string | null;
  onPick: () => void;
  onDrop: (e: React.DragEvent) => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
  onFile: (f: File) => void;
}) {
  return (
    <div className="space-y-4">
      <div
        onClick={onPick}
        onDrop={onDrop}
        onDragOver={(e) => e.preventDefault()}
        className="border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-violet-400 hover:bg-violet-50/30 transition-all cursor-pointer"
      >
        <div className="w-14 h-14 rounded-2xl bg-violet-100 mx-auto mb-4 flex items-center justify-center">
          <Upload size={24} className="text-violet-600" />
        </div>
        <div className="text-base font-semibold text-slate-900 mb-1">Drop a document here</div>
        <div className="text-sm text-slate-600 mb-3">or click to browse</div>
        <div className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">PDF · DOCX · PPTX · TXT · MD</div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.pptx,.txt,.md"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
          }}
          className="hidden"
        />
      </div>

      {parsing && (
        <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl">
          <Loader2 size={18} className="text-violet-600 animate-spin" />
          <div>
            <div className="text-sm font-semibold text-slate-900">Reading {file?.name}…</div>
            <div className="text-xs text-slate-500">Extracting text and structure</div>
          </div>
        </div>
      )}

      {parseError && (
        <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl">
          <AlertCircle size={18} className="text-red-600 mt-0.5" />
          <div>
            <div className="text-sm font-semibold text-red-900">Could not read this file</div>
            <div className="text-xs text-red-700 mt-1">{parseError}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function StrategyStep({
  parsed,
  selectedPreset,
  setSelectedPreset,
  setContentControlMode,
  setCourseStrategy,
  additionalGuidance,
  setAdditionalGuidance,
}: {
  parsed: ParsedDocument;
  selectedPreset: string;
  setSelectedPreset: (id: string) => void;
  setContentControlMode: (mode: ContentControlMode) => void;
  setCourseStrategy: (strategy: CourseStrategySelection) => void;
  additionalGuidance: string;
  setAdditionalGuidance: (v: string) => void;
}) {
  const handlePresetSelect = (preset: CoursePreset) => {
    setSelectedPreset(preset.id);
    setContentControlMode(preset.contentControlMode);
    setCourseStrategy(preset.courseStrategy);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 px-3 py-2 bg-slate-50 rounded-lg border border-slate-200">
        <FileText size={16} className="text-slate-600 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="text-xs font-semibold text-slate-900 truncate">{parsed.filename}</div>
          <div className="text-[11px] text-slate-500">{parsed.sections.length} source sections detected</div>
        </div>
      </div>

      <Field label="What kind of course do you want?">
        <div className="space-y-3">
          {COURSE_PRESETS.map((preset) => {
            const Icon = preset.icon;
            const isSelected = selectedPreset === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => handlePresetSelect(preset)}
                className={`w-full flex items-start gap-4 p-4 rounded-xl border-2 text-left transition-all ${
                  isSelected
                    ? 'border-violet-500 bg-violet-50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className={`w-12 h-12 rounded-xl ${preset.iconBg} flex items-center justify-center flex-shrink-0`}>
                  <Icon size={24} className={preset.iconColor} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="text-sm font-bold text-slate-900">{preset.label}</div>
                    {preset.badge && (
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-violet-600 text-white rounded-full">
                        {preset.badge}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600 mb-2">{preset.tagline}</div>
                  <div className="text-[11px] text-slate-500 leading-relaxed">{preset.description}</div>
                </div>
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="Any context for the AI?" hint="Optional. Tell the AI about your audience, tone, emphasis, or structure preferences.">
        <textarea
          value={additionalGuidance}
          onChange={(e) => setAdditionalGuidance(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="Example: Make this practical for QA investigators. Use short scenarios, emphasize decision points, avoid legal jargon, and reinforce documentation mistakes."
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-400 resize-none"
        />
        <div className="text-[10px] text-slate-500 mt-1 text-right">{additionalGuidance.length}/2000</div>
      </Field>
    </div>
  );
}

function OptionsStep({
  parsed,
  courseTitle,
  setCourseTitle,
  targetLength,
  setTargetLength,
  interactions,
  toggleInteraction,
  generateImages,
  setGenerateImages,
  imageCount,
  setImageCount,
  generateKnowledgeChecks,
  setGenerateKnowledgeChecks,
  generateFinalQuiz,
  setGenerateFinalQuiz,
  finalQuizQuestionCount,
  setFinalQuizQuestionCount,
}: {
  parsed: ParsedDocument;
  courseTitle: string;
  setCourseTitle: (v: string) => void;
  targetLength: BuildOptions['targetLength'];
  setTargetLength: (v: BuildOptions['targetLength']) => void;
  interactions: ScreenType[];
  toggleInteraction: (t: ScreenType) => void;
  generateImages: boolean;
  setGenerateImages: (v: boolean) => void;
  imageCount: number;
  setImageCount: (v: number) => void;
  generateKnowledgeChecks: boolean;
  setGenerateKnowledgeChecks: (v: boolean) => void;
  generateFinalQuiz: boolean;
  setGenerateFinalQuiz: (v: boolean) => void;
  finalQuizQuestionCount: number;
  setFinalQuizQuestionCount: (v: number) => void;
}) {
  return (
    <div className="space-y-4">
      {/* Source summary */}
      <div className="flex items-center gap-3 px-3 py-2 bg-slate-50 rounded-lg border border-slate-200">
        <FileText size={16} className="text-slate-600 flex-shrink-0" />
        <div className="flex-1 min-w-0 flex items-center gap-2">
          <div className="text-xs font-semibold text-slate-900 truncate">{parsed.filename}</div>
          <div className="text-[11px] text-slate-500 flex-shrink-0">
            · {parsed.kind.toUpperCase()}
            {parsed.meta?.pageCount ? ` · ${parsed.meta.pageCount}p` : ''}
            {parsed.meta?.slideCount ? ` · ${parsed.meta.slideCount} slides` : ''}
            {' '}· {parsed.sections.length} sections
          </div>
        </div>
      </div>

      {/* Two-column main grid */}
      <div className="grid grid-cols-2 gap-5">
        {/* LEFT: Title + Length */}
        <div className="space-y-4">
          <Field label="Course Title">
            <input
              type="text"
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-400"
            />
          </Field>

          <Field label="Course Length">
            <div className="grid grid-cols-3 gap-2">
              {(['short', 'medium', 'long'] as const).map((len) => (
                <button
                  key={len}
                  onClick={() => setTargetLength(len)}
                  className={`px-2 py-2 rounded-lg text-xs font-semibold border-2 transition-all ${
                    targetLength === len
                      ? 'border-violet-500 bg-violet-50 text-violet-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="capitalize">{len}</div>
                  <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                    {len === 'short' ? '5–7' : len === 'medium' ? '8–12' : '13–20'} screens
                  </div>
                </button>
              ))}
            </div>
          </Field>
        </div>

        {/* RIGHT: Toggles */}
        <Field label="Enhancements">
          <div className="space-y-2">
            <ToggleRow
              on={generateImages}
              onChange={setGenerateImages}
              icon={<ImageIcon size={14} className="text-fuchsia-600" />}
              title="Hero images (DALL-E 3)"
              description={generateImages ? `${imageCount} image${imageCount > 1 ? 's' : ''} · ~$${(imageCount * 0.04).toFixed(2)}` : 'Decorative illustrations'}
            />
            {generateImages && (
              <div className="ml-7 pl-2 border-l-2 border-violet-100">
                <input
                  type="range"
                  min={1}
                  max={8}
                  value={imageCount}
                  onChange={(e) => setImageCount(parseInt(e.target.value))}
                  className="w-full accent-violet-600"
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>1</span><span>8 images</span>
                </div>
              </div>
            )}
            <ToggleRow
              on={generateKnowledgeChecks}
              onChange={setGenerateKnowledgeChecks}
              icon={<HelpCircle size={14} className="text-emerald-600" />}
              title="Knowledge check questions"
              description="2 MCQs per knowledge-check screen"
            />
            <ToggleRow
              on={generateFinalQuiz}
              onChange={setGenerateFinalQuiz}
              icon={<GraduationCap size={14} className="text-amber-600" />}
              title="Final quiz"
              description={generateFinalQuiz ? `${finalQuizQuestionCount} questions covering the whole course` : 'End-of-course assessment'}
            />
            {generateFinalQuiz && (
              <div className="ml-7 pl-2 border-l-2 border-amber-100">
                <input
                  type="range"
                  min={3}
                  max={15}
                  value={finalQuizQuestionCount}
                  onChange={(e) => setFinalQuizQuestionCount(parseInt(e.target.value))}
                  className="w-full accent-amber-500"
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>3</span><span>15 questions</span>
                </div>
              </div>
            )}
          </div>
        </Field>
      </div>

      {/* Interactions — full width grid of 3 columns to fit without scrolling */}
      <Field label="Allowed Screen Types" hint="AI picks from these based on the source.">
        <div className="grid grid-cols-3 gap-2">
          {INTERACTION_OPTIONS.map((opt) => {
            const on = interactions.includes(opt.type);
            return (
              <button
                key={opt.type}
                onClick={() => toggleInteraction(opt.type)}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border-2 text-left transition-all ${
                  on ? 'border-violet-500 bg-violet-50' : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className={`w-3.5 h-3.5 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                  on ? 'border-violet-600 bg-violet-600' : 'border-slate-300'
                }`}>
                  {on && <CheckCircle2 size={8} className="text-white" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-900 truncate">{opt.label}</div>
                  <div className="text-[10px] text-slate-500 leading-tight truncate">{opt.description}</div>
                </div>
              </button>
            );
          })}
        </div>
      </Field>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">{label}</div>
      {hint && <div className="text-[11px] text-slate-500 mb-2 -mt-1">{hint}</div>}
      {children}
    </div>
  );
}

function ToggleRow({
  on,
  onChange,
  icon,
  title,
  description,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <button
      onClick={() => onChange(!on)}
      className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 text-left transition-all ${
        on ? 'border-violet-500 bg-violet-50' : 'border-slate-200 bg-white hover:border-slate-300'
      }`}
    >
      <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-slate-900">{title}</div>
        <div className="text-[11px] text-slate-500">{description}</div>
      </div>
      <div className={`w-9 h-5 rounded-full relative transition-colors flex-shrink-0 ${on ? 'bg-violet-600' : 'bg-slate-300'}`}>
        <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${on ? 'left-4' : 'left-0.5'}`} />
      </div>
    </button>
  );
}

function BuildingStep({ progress }: { progress: BuildProgress | null }) {
  const phaseLabels: Record<BuildProgress['phase'], string> = {
    parsing: 'Reading document',
    outline: 'Designing outline',
    screens: 'Generating screens',
    images: 'Generating images',
    quizzes: 'Writing quiz questions',
    done: 'Finished',
    error: 'Error',
  };

  return (
    <div className="py-8 text-center space-y-4">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 mx-auto flex items-center justify-center">
        <Loader2 size={28} className="text-white animate-spin" />
      </div>
      <div>
        <div className="text-base font-bold text-slate-900 mb-1">
          {progress ? phaseLabels[progress.phase] : 'Starting…'}
        </div>
        <div className="text-sm text-slate-600">{progress?.message ?? 'Initializing…'}</div>
      </div>
      {progress?.current && progress?.total && (
        <div className="max-w-xs mx-auto">
          <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all"
              style={{ width: `${(progress.current / progress.total) * 100}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {progress.current} of {progress.total}
          </div>
        </div>
      )}
      <div className="text-[11px] text-slate-400 max-w-sm mx-auto">
        AI is grounded only on your uploaded document. No new facts are invented.
      </div>
    </div>
  );
}

function exportCourseToWord(project: CourseProject): void {
  const interactionLabel: Record<string, string> = {
    title: 'Title', content: 'Content', imageText: 'Image + Text', accordion: 'Accordion',
    tabs: 'Tabs', flipCards: 'Flip Cards', processSteps: 'Process Steps',
    scenario: 'Scenario', branchingChoice: 'Branching Choice', knowledgeCheck: 'Knowledge Check',
    summary: 'Summary', finalQuiz: 'Final Quiz',
  };

  const d = (block: CourseProject['screens'][0]['blocks'][0]) => block.data as Record<string, unknown>;

  const blockToHtml = (block: CourseProject['screens'][0]['blocks'][0]): string => {
    const data = d(block);
    if (block.type === 'paragraph') return `<p style="margin:0 0 6pt 0;font-size:11pt">${String(data.text ?? '')}</p>`;
    if (block.type === 'heading') return `<h3 style="margin:10pt 0 4pt 0;font-size:12pt;color:#4c1d95">${String(data.text ?? '')}</h3>`;
    if (block.type === 'bulletList') return `<ul style="margin:0 0 6pt 0;padding-left:18pt">${((data.items ?? []) as string[]).map((i) => `<li style="font-size:11pt;margin-bottom:3pt">${i}</li>`).join('')}</ul>`;
    if (block.type === 'numberedList') return `<ol style="margin:0 0 6pt 0;padding-left:18pt">${((data.items ?? []) as string[]).map((i) => `<li style="font-size:11pt;margin-bottom:3pt">${i}</li>`).join('')}</ol>`;
    if (block.type === 'callout') return `<div style="background:#f5f3ff;border-left:4px solid #7c3aed;padding:8pt 10pt;margin:6pt 0;font-size:11pt"><strong>${String(data.title ?? '')}</strong><br/>${String(data.body ?? '')}</div>`;
    if (block.type === 'cards') return `<div style="margin:6pt 0">${((data.cards ?? []) as {title?: string; body?: string}[]).map((c) => `<div style="border:1px solid #e2e8f0;border-radius:4pt;padding:6pt 8pt;margin-bottom:4pt;font-size:11pt"><strong>${c.title ?? ''}</strong>${c.body ? `<br/><span style="color:#64748b">${c.body}</span>` : ''}</div>`).join('')}</div>`;
    if (block.type === 'tabs') return `<div style="margin:6pt 0">${((data.tabs ?? []) as {label?: string; content?: string}[]).map((t) => `<div style="border:1px solid #e2e8f0;border-radius:4pt;padding:6pt 8pt;margin-bottom:4pt;font-size:11pt"><strong style="color:#7c3aed">${t.label ?? ''}</strong><br/>${t.content ?? ''}</div>`).join('')}</div>`;
    if (block.type === 'accordion') return `<div style="margin:6pt 0">${((data.items ?? []) as {title?: string; content?: string}[]).map((a) => `<div style="border:1px solid #e2e8f0;border-radius:4pt;padding:6pt 8pt;margin-bottom:4pt;font-size:11pt"><strong>${a.title ?? ''}</strong><br/>${a.content ?? ''}</div>`).join('')}</div>`;
    if (block.type === 'steps') return `<ol style="margin:0 0 6pt 0;padding-left:18pt">${((data.steps ?? []) as {title?: string; description?: string}[]).map((s) => `<li style="font-size:11pt;margin-bottom:5pt"><strong>${s.title ?? ''}</strong>${s.description ? `<br/>${s.description}` : ''}</li>`).join('')}</ol>`;
    return '';
  };

  const screensHtml = project.screens.map((screen, idx) => {
    const blocksHtml = screen.blocks.map(blockToHtml).join('');
    const quizHtml = screen.quizQuestions?.length
      ? `<div style="background:#fafaf9;border:1px solid #e7e5e4;border-radius:4pt;padding:8pt;margin-top:8pt"><strong style="font-size:10pt;color:#78716c;text-transform:uppercase">Quiz Questions</strong>${screen.quizQuestions.map((q) => { const opts = (q.options ?? []) as {id: string; text: string; isCorrect?: boolean}[]; return `<p style="font-size:11pt;margin:6pt 0 3pt 0"><strong>Q: ${q.text}</strong></p><ul style="margin:0;padding-left:16pt">${opts.map((o) => `<li style="font-size:10pt;color:${o.isCorrect ? '#16a34a' : '#374151'}">${o.isCorrect ? '✓ ' : ''}${o.text}</li>`).join('')}</ul>`; }).join('')}</div>`
      : '';
    return `
      <div style="page-break-inside:avoid;border:1px solid #e2e8f0;border-radius:6pt;padding:14pt 16pt;margin-bottom:16pt">
        <div style="display:flex;align-items:center;gap:8pt;margin-bottom:10pt;border-bottom:1px solid #f1f5f9;padding-bottom:8pt">
          <span style="font-size:9pt;color:#94a3b8;font-weight:600">${idx + 1}</span>
          <h2 style="margin:0;font-size:13pt;color:#0f172a;flex:1">${screen.title ?? `Screen ${idx + 1}`}</h2>
          <span style="font-size:9pt;background:#f5f3ff;color:#7c3aed;padding:2pt 7pt;border-radius:20pt;font-weight:600">${interactionLabel[screen.type] ?? screen.type}</span>
        </div>
        ${blocksHtml}
        ${quizHtml}
      </div>`;
  }).join('');

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="utf-8"/><title>${project.title}</title>
    <!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>90</w:Zoom></w:WordDocument></xml><![endif]-->
    <style>body{font-family:Calibri,Arial,sans-serif;margin:36pt;color:#0f172a;}h1{font-size:18pt;color:#4c1d95;}p,li{line-height:1.5;}</style>
    </head><body>
    <h1 style="color:#4c1d95;margin-bottom:4pt">${project.title}</h1>
    <p style="font-size:10pt;color:#64748b;margin-bottom:20pt">${project.screens.length} screens · Generated by AI Course Builder</p>
    ${screensHtml}
    </body></html>`;

  const blob = new Blob([html], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.title.replace(/[^a-z0-9]/gi, '_')}_course.doc`;
  a.click();
  URL.revokeObjectURL(url);
}

function DoneStep({
  project,
  buildResult,
  onRegenerate,
}: {
  project: CourseProject;
  buildResult: { imageErrors: string[]; imagesGenerated: number; imagesAttempted: number } | null;
  onRegenerate: () => void;
}) {
  const screensWithImages = project.screens.filter(
    (s) => s.background?.imageAssetId || s.blocks.some((b) => b.type === 'image'),
  ).length;
  const totalQuestions = project.screens.reduce(
    (n, s) => n + (s.quizQuestions?.length || 0),
    0,
  );
  const imageErrors = buildResult?.imageErrors || [];
  const imagesAttempted = buildResult?.imagesAttempted ?? 0;

  return (
    <div className="py-6 space-y-5">
      <div className="text-center space-y-3">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 mx-auto flex items-center justify-center">
          <CheckCircle2 size={28} className="text-white" />
        </div>
        <div>
          <div className="text-lg font-bold text-slate-900">Course ready</div>
          <div className="text-sm text-slate-600">&ldquo;{project.title}&rdquo;</div>
        </div>
        <div className="grid grid-cols-4 gap-3 max-w-2xl mx-auto">
          <Stat value={project.screens.length} label="Screens" />
          <Stat value={project.screens.reduce((n, s) => n + s.blocks.length, 0)} label="Blocks" />
          <Stat value={screensWithImages} label="Images" />
          <Stat value={totalQuestions} label="Questions" />
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex flex-col sm:flex-row gap-3 max-w-xl mx-auto">
        <button
          onClick={() => exportCourseToWord(project)}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-slate-200 bg-white text-slate-700 font-semibold text-sm hover:border-violet-400 hover:bg-violet-50 transition-all"
        >
          <Download size={16} className="text-violet-600" />
          Export to Word
        </button>
        <button
          onClick={onRegenerate}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-slate-200 bg-white text-slate-700 font-semibold text-sm hover:border-amber-400 hover:bg-amber-50 transition-all"
        >
          <RefreshCw size={16} className="text-amber-600" />
          Regenerate Course
        </button>
      </div>

      {/* Image error report */}
      {imagesAttempted > 0 && imageErrors.length > 0 && (
        <div className="max-w-xl mx-auto text-left p-3 bg-amber-50 border border-amber-200 rounded-xl">
          <div className="flex items-start gap-2">
            <AlertCircle size={16} className="text-amber-700 mt-0.5 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-amber-900">
                {imageErrors.length} of {imagesAttempted} image{imagesAttempted > 1 ? 's' : ''} failed
              </div>
              <div className="text-[11px] text-amber-800 mt-1 font-mono break-words max-h-24 overflow-y-auto">
                {imageErrors[0]}
              </div>
              <div className="text-[10px] text-amber-700 mt-1">
                Common causes: API key lacks DALL-E access, content-policy refusal, billing/quota limit, or organization not verified for image generation.
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="text-xs text-slate-500 text-center max-w-sm mx-auto">
        Refine any screen with the per-screen AI assistant after opening. Regenerate keeps all your current settings.
      </div>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="bg-slate-50 rounded-xl p-3">
      <div className="text-2xl font-bold text-slate-900">{value}</div>
      <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">{label}</div>
    </div>
  );
}

function ErrorStep({ error, onRetry: _onRetry }: { error: string | null; onRetry: () => void }) {
  return (
    <div className="py-6 space-y-3">
      <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl">
        <AlertCircle size={20} className="text-red-600 mt-0.5 flex-shrink-0" />
        <div>
          <div className="text-sm font-semibold text-red-900 mb-1">Generation failed</div>
          <div className="text-xs text-red-700 break-words">{error || 'Unknown error'}</div>
        </div>
      </div>
      <div className="text-xs text-slate-500">
        Common causes: missing or invalid API key, rate limits, or document text could not be extracted.
      </div>
    </div>
  );
}
