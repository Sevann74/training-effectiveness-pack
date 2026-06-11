import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  FileWarning,
  KeyRound,
  Loader2,
  MessageSquare,
  Save,
  Sparkles,
  Target,
  TrendingUp,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type {
  CourseMainGoal,
  CourseProject,
  CourseStrategySelection,
  CourseTrainingType,
  LearningOptimizationReport,
  OptimizationInputKind,
  OptimizationInputSource,
  OptimizationRecommendation,
} from '@/models/types';
import type { ParsedDocument } from '@/services/docs/parse';
import { parseDocument } from '@/services/docs/parse';
import { parseOptimizationFile } from '@/services/optimization/parse';
import { analyzeOptimizationInputs, generateOptimizedProject, type OptimizationProgress } from '@/services/ai/optimizationEngine';
import type { ContentControlMode } from '@/services/ai/courseBuilder';
import { generateCompetencyOptimizationReviewDocx } from '@/export/effectivenessReport';
import { useAIStore } from '@/store/useAIStore';
import { useProjectStore } from '@/store/useProjectStore';

type Step = 'inputs' | 'analyzing' | 'report' | 'generating' | 'done' | 'error';

interface EvidenceSlot {
  kind: OptimizationInputKind;
  title: string;
  description: string;
  icon: LucideIcon;
}

const EVIDENCE_SLOTS: EvidenceSlot[] = [
  { kind: 'competencyFramework', title: 'Competency Framework', description: 'Matrix, role profile, proficiency map', icon: Target },
  { kind: 'lmsPerformance', title: 'LMS Performance Data', description: 'Scores, misses, attempts, completions', icon: BarChart3 },
  { kind: 'auditFindings', title: 'Audit Findings', description: 'Findings, observations, recurring errors', icon: ClipboardCheck },
  { kind: 'capaTrends', title: 'CAPA Trends', description: 'CAPA themes and investigation patterns', icon: TrendingUp },
  { kind: 'incidentReports', title: 'Incident Reports', description: 'Deviations, incidents, observations', icon: FileWarning },
  { kind: 'managerFeedback', title: 'Manager Feedback', description: 'Coaching notes and field observations', icon: MessageSquare },
];

const OPTIMIZATION_ACCEPT = '.csv,.tsv,.xlsx,.json,.txt,.md';
const SOURCE_ACCEPT = '.pdf,.docx,.pptx,.txt,.md';

const CONTENT_CONTROL_OPTIONS: { mode: ContentControlMode; label: string; description: string }[] = [
  { mode: 'sourceFaithful', label: 'Source-Faithful', description: 'Better learning design without changing the source' },
  { mode: 'flexible', label: 'Flexible', description: 'More freedom for non-regulated design' },
];

const TRAINING_TYPE_OPTIONS: { value: CourseTrainingType; label: string }[] = [
  { value: 'sourceFaithfulSop', label: 'Source-faithful SOP' },
  { value: 'updateOnly', label: 'Update-only' },
  { value: 'competencyReinforcement', label: 'Competency reinforcement' },
  { value: 'scenarioPractice', label: 'Scenario practice' },
  { value: 'knowledgeCheckOnly', label: 'Knowledge check only' },
  { value: 'microlearning', label: 'Microlearning' },
];

const MAIN_GOAL_OPTIONS: { value: CourseMainGoal; label: string }[] = [
  { value: 'complianceCompletion', label: 'Compliance completion' },
  { value: 'correctExecution', label: 'Correct execution' },
  { value: 'reduceErrors', label: 'Reduce errors' },
  { value: 'auditReadiness', label: 'Audit readiness' },
  { value: 'reinforceWeakCompetency', label: 'Reinforce weak competency' },
];

const DEFAULT_OPTIMIZATION_STRATEGY: CourseStrategySelection = {
  trainingType: 'competencyReinforcement',
  mainGoal: 'reinforceWeakCompetency',
};

export function CompetencyOptimizationEngine({ open, onClose }: { open: boolean; onClose: () => void }) {
  const project = useProjectStore((state) => state.project);
  const loadProject = useProjectStore((state) => state.loadProject);
  const saveProject = useProjectStore((state) => state.save);
  const { settings, updateSettings } = useAIStore();
  const [step, setStep] = useState<Step>('inputs');
  const [sourceDocument, setSourceDocument] = useState<ParsedDocument | null>(null);
  const [inputs, setInputs] = useState<OptimizationInputSource[]>([]);
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [progress, setProgress] = useState<OptimizationProgress | null>(null);
  const [report, setReport] = useState<LearningOptimizationReport | null>(null);
  const [selectedRecommendationIds, setSelectedRecommendationIds] = useState<string[]>([]);
  const [selectionSavedAt, setSelectionSavedAt] = useState<string | null>(null);
  const [generateImages, setGenerateImages] = useState(true);
  const [includeReportScreen, setIncludeReportScreen] = useState(false);
  const [contentControlMode, setContentControlMode] = useState<ContentControlMode>('sourceFaithful');
  const [courseStrategy, setCourseStrategy] = useState<CourseStrategySelection>(DEFAULT_OPTIMIZATION_STRATEGY);
  const [additionalGuidance, setAdditionalGuidance] = useState('');
  const [optimizedProject, setOptimizedProject] = useState<ReturnType<typeof useProjectStore.getState>['project']>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState(settings.apiKey);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (!open) return;
    setStep('inputs');
    setSourceDocument(null);
    setInputs([]);
    setBusySlot(null);
    setProgress(null);
    setReport(null);
    setSelectedRecommendationIds([]);
    setSelectionSavedAt(null);
    setGenerateImages(true);
    setIncludeReportScreen(false);
    setContentControlMode('sourceFaithful');
    setCourseStrategy(DEFAULT_OPTIMIZATION_STRATEGY);
    setAdditionalGuidance('');
    setOptimizedProject(null);
    setError(null);
    setShowSettings(!settings.apiKey);
    setApiKeyDraft(settings.apiKey);
  }, [open, settings.apiKey]);

  if (!open) return null;

  const canAnalyze = !!settings.apiKey && (!!project || !!sourceDocument) && inputs.length > 0 && !busySlot;
  const canGenerate = !!report && selectedRecommendationIds.length > 0 && (!!project || !!sourceDocument);

  const updateSelectedRecommendationIds = (ids: string[]) => {
    setSelectedRecommendationIds(ids);
    setSelectionSavedAt(null);
  };

  const saveRecommendationSelections = () => {
    if (!report) return;
    try {
      const savedAt = new Date().toLocaleString();
      localStorage.setItem(
        selectionStorageKey(report.id),
        JSON.stringify({
          reportId: report.id,
          selectedRecommendationIds,
          savedAt,
        }),
      );
      setSelectionSavedAt(savedAt);
    } catch {
      setSelectionSavedAt('Saved for this session');
    }
  };

  const exportClientReport = () => {
    if (!report) return;
    downloadText(
      `${safeFileName(report.title)}-client-review.html`,
      buildClientReportHtml(report, selectedRecommendationIds),
      'text/html;charset=utf-8',
    );
  };

  const exportOptimizedActionPlan = async () => {
    if (!optimizedProject) return;
    setBusySlot('actionPlan');
    try {
      const blob = await generateCompetencyOptimizationReviewDocx(optimizedProject);
      downloadBlob(blob, `${safeFileName(optimizedProject.title)}-competency-optimization-review.docx`);
    } catch (err) {
      console.error(err);
      alert('Competency optimization review export failed: ' + (err as Error).message);
    } finally {
      setBusySlot(null);
    }
  };

  const handleSourceFile = async (file: File) => {
    setBusySlot('sourceCourse');
    setError(null);
    try {
      setSourceDocument(await parseDocument(file));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusySlot(null);
    }
  };

  const handleEvidenceFile = async (kind: OptimizationInputKind, file: File) => {
    setBusySlot(kind);
    setError(null);
    try {
      const parsed = await parseOptimizationFile(file, kind);
      setInputs((current) => [...current.filter((item) => item.kind !== kind), parsed]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusySlot(null);
    }
  };

  const startAnalysis = async () => {
    if (!canAnalyze) return;
    setStep('analyzing');
    setError(null);
    try {
      const result = await analyzeOptimizationInputs({
        project,
        sourceDocument,
        inputs,
        onProgress: setProgress,
      });
      setReport(result);
      const defaultSelected = result.recommendations
        .filter((recommendation) => recommendation.priority !== 'low')
        .map((recommendation) => recommendation.id);
      setSelectedRecommendationIds(defaultSelected.length ? defaultSelected : result.recommendations.map((recommendation) => recommendation.id));
      setSelectionSavedAt(null);
      setStep('report');
    } catch (err) {
      setError((err as Error).message);
      setStep('error');
    }
  };

  const startGeneration = async () => {
    if (!report || !canGenerate) return;
    setStep('generating');
    setError(null);
    try {
      saveRecommendationSelections();
      const result = await generateOptimizedProject({
        baseProject: project,
        sourceDocument,
        report,
        approvedRecommendationIds: selectedRecommendationIds,
        options: {
          generateImages,
          includeReportScreen,
          contentControlMode,
          courseStrategy,
          additionalGuidance,
        },
        onProgress: setProgress,
      });
      setOptimizedProject(result);
      setStep('done');
    } catch (err) {
      setError((err as Error).message);
      setStep('error');
    }
  };

  const openOptimizedProject = () => {
    if (!optimizedProject) return;
    loadProject(optimizedProject);
    void saveProject();
    onClose();
  };

  const selectFile = (key: string) => inputRefs.current[key]?.click();
  const currentProjectLabel = project ? `${project.screens.length} screens loaded` : 'No course open';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center">
              <BrainCircuit size={20} className="text-white" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">Competency Optimization Engine</div>
              <div className="text-xs text-slate-500">Evidence-informed learning design recommendations</div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowSettings((value) => !value)}
              className={`p-2 rounded-lg hover:bg-slate-100 transition-colors ${showSettings ? 'bg-slate-100' : ''}`}
              title="AI settings"
            >
              <KeyRound size={18} className="text-slate-600" />
            </button>
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100 transition-colors" title="Close">
              <X size={18} className="text-slate-600" />
            </button>
          </div>
        </div>

        <StepBar step={step} />

        {showSettings && (
          <div className="border-b border-slate-100 bg-slate-50 px-6 py-4">
            <label className="text-xs font-semibold text-slate-700 block mb-1">OpenAI API Key</label>
            <input
              type="password"
              value={apiKeyDraft}
              onChange={(event) => setApiKeyDraft(event.target.value)}
              onBlur={() => updateSettings({ apiKey: apiKeyDraft })}
              placeholder="sk-..."
              className="w-full max-w-xl px-3 py-2 text-xs bg-white border border-slate-200 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
            <div className="text-[10px] text-slate-500 mt-1">Stored locally in this browser only.</div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
          {step === 'inputs' && (
            <div className="space-y-5">
              {!settings.apiKey && (
                <Notice
                  tone="amber"
                  title="API key required"
                  text="Add your OpenAI API key in settings to analyze optimization inputs."
                />
              )}

              {error && <Notice tone="red" title="Input issue" text={error} />}

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="modern-card p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
                      <FileText size={17} className="text-slate-700" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">Current Course</div>
                      <div className="text-xs text-slate-500 truncate">{currentProjectLabel}</div>
                    </div>
                  </div>
                </div>

                <UploadSourceCard
                  title="SOP / Course Source"
                  fileName={sourceDocument?.filename}
                  busy={busySlot === 'sourceCourse'}
                  onPick={() => selectFile('sourceCourse')}
                />

                <div className="modern-card p-4 bg-slate-900 text-white">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
                      <Sparkles size={17} />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">Analyze Before Generating</div>
                      <div className="text-xs text-slate-300 mt-1">Recommendations stay pending until you approve them.</div>
                    </div>
                  </div>
                </div>
              </div>

              <input
                ref={(node) => { inputRefs.current.sourceCourse = node; }}
                type="file"
                accept={SOURCE_ACCEPT}
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void handleSourceFile(file);
                }}
              />

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">Optimization Inputs</div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {EVIDENCE_SLOTS.map((slot) => {
                    const parsed = inputs.find((input) => input.kind === slot.kind);
                    return (
                      <EvidenceUploadCard
                        key={slot.kind}
                        slot={slot}
                        parsed={parsed}
                        busy={busySlot === slot.kind}
                        onPick={() => selectFile(slot.kind)}
                        onRemove={() => setInputs((current) => current.filter((input) => input.kind !== slot.kind))}
                      />
                    );
                  })}
                </div>
              </div>

              {EVIDENCE_SLOTS.map((slot) => (
                <input
                  key={slot.kind}
                  ref={(node) => { inputRefs.current[slot.kind] = node; }}
                  type="file"
                  accept={OPTIMIZATION_ACCEPT}
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) void handleEvidenceFile(slot.kind, file);
                  }}
                />
              ))}
            </div>
          )}

          {(step === 'analyzing' || step === 'generating') && (
            <BusyPanel
              icon={step === 'analyzing' ? BrainCircuit : Wand2}
              title={step === 'analyzing' ? 'Analyzing evidence' : 'Generating full optimized course'}
              progress={progress}
            />
          )}

          {step === 'report' && report && (
            <ReportPanel
              report={report}
              selectedIds={selectedRecommendationIds}
              setSelectedIds={updateSelectedRecommendationIds}
              selectionSavedAt={selectionSavedAt}
              generateImages={generateImages}
              setGenerateImages={setGenerateImages}
              includeReportScreen={includeReportScreen}
              setIncludeReportScreen={setIncludeReportScreen}
              contentControlMode={contentControlMode}
              setContentControlMode={setContentControlMode}
              courseStrategy={courseStrategy}
              setCourseStrategy={setCourseStrategy}
              additionalGuidance={additionalGuidance}
              setAdditionalGuidance={setAdditionalGuidance}
              onSaveSelections={saveRecommendationSelections}
              onExportReport={exportClientReport}
            />
          )}

          {step === 'done' && optimizedProject && (
            <div className="py-8 space-y-5">
              <div className="text-center space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-emerald-600 mx-auto flex items-center justify-center">
                  <CheckCircle2 size={30} className="text-white" />
                </div>
                <div>
                  <div className="text-lg font-bold text-slate-900">Optimized course ready</div>
                  <div className="text-sm text-slate-600">{optimizedProject.title}</div>
                </div>
                <div className="text-xs text-slate-500 max-w-md mx-auto">
                  The original course remains intact. This new version uses the approved recommendations to improve the full learner-facing course.
                </div>
              </div>
              <QualitySummary project={optimizedProject} />
            </div>
          )}

          {step === 'error' && (
            <div className="py-6">
              <Notice tone="red" title="Optimization failed" text={error || 'Something went wrong.'} />
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-white flex-shrink-0">
          <button
            onClick={() => {
              if (step === 'report' || step === 'error') setStep('inputs');
              else onClose();
            }}
            className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            {step === 'report' || step === 'error' ? 'Back' : 'Close'}
          </button>

          <div className="flex items-center gap-2">
            {step === 'inputs' && (
              <button
                onClick={startAnalysis}
                disabled={!canAnalyze}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Analyze
                <ArrowRight size={15} />
              </button>
            )}
            {step === 'report' && (
              <button
                onClick={startGeneration}
                disabled={!canGenerate}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Generate Full Optimized Course
                <ArrowRight size={15} />
              </button>
            )}
            {step === 'done' && (
              <>
                <button
                  onClick={exportOptimizedActionPlan}
                  disabled={busySlot === 'actionPlan'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50 disabled:opacity-40"
                >
                  <FileText size={15} />
                  {busySlot === 'actionPlan' ? 'Exporting...' : 'Export Review'}
                </button>
                <button
                  onClick={openOptimizedProject}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700"
                >
                  Open Optimized Course
                  <ArrowRight size={15} />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StepBar({ step }: { step: Step }) {
  const steps = [
    { id: 'inputs', label: 'Inputs' },
    { id: 'analyzing', label: 'Analyze' },
    { id: 'report', label: 'Report' },
    { id: 'generating', label: 'Generate' },
    { id: 'done', label: 'Done' },
  ];
  const currentIndex = Math.max(0, steps.findIndex((item) => item.id === step));

  return (
    <div className="px-6 py-3 border-b border-slate-100 bg-white flex items-center gap-2">
      {steps.map((item, index) => (
        <div key={item.id} className="flex items-center gap-2 flex-1 last:flex-none">
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
            index < currentIndex ? 'bg-emerald-600 text-white' : index === currentIndex ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-500'
          }`}>
            {index < currentIndex ? <Check size={12} /> : index + 1}
          </div>
          <span className={`text-xs font-semibold ${index <= currentIndex ? 'text-slate-900' : 'text-slate-400'}`}>{item.label}</span>
          {index < steps.length - 1 && <div className={`flex-1 h-px ${index < currentIndex ? 'bg-emerald-300' : 'bg-slate-200'}`} />}
        </div>
      ))}
    </div>
  );
}

function UploadSourceCard({
  title,
  fileName,
  busy,
  onPick,
}: {
  title: string;
  fileName?: string;
  busy: boolean;
  onPick: () => void;
}) {
  return (
    <button
      onClick={onPick}
      disabled={busy}
      className="modern-card modern-card-hover p-4 text-left disabled:opacity-60"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
          {busy ? <Loader2 size={17} className="animate-spin text-blue-700" /> : <Upload size={17} className="text-blue-700" />}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900">{title}</div>
          <div className="text-xs text-slate-500 truncate">{fileName || 'Optional PDF, Word, PowerPoint, text, or markdown'}</div>
        </div>
      </div>
    </button>
  );
}

function EvidenceUploadCard({
  slot,
  parsed,
  busy,
  onPick,
  onRemove,
}: {
  slot: EvidenceSlot;
  parsed?: OptimizationInputSource;
  busy: boolean;
  onPick: () => void;
  onRemove: () => void;
}) {
  const Icon = slot.icon;

  return (
    <div className={`modern-card p-4 ${parsed ? 'border-emerald-200' : ''}`}>
      <div className="flex items-start gap-3">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${parsed ? 'bg-emerald-50' : 'bg-slate-100'}`}>
          {busy ? (
            <Loader2 size={17} className="animate-spin text-slate-700" />
          ) : parsed ? (
            <CheckCircle2 size={17} className="text-emerald-700" />
          ) : (
            <Icon size={17} className="text-slate-700" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-slate-900">{slot.title}</div>
          <div className="text-xs text-slate-500 truncate">{parsed?.filename || slot.description}</div>
          {parsed && <div className="text-[10px] text-slate-400 mt-1 truncate">{parsed.summary}</div>}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          onClick={onPick}
          disabled={busy}
          className="flex-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {parsed ? 'Replace' : 'Upload'}
        </button>
        {parsed && (
          <button
            onClick={onRemove}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            Remove
          </button>
        )}
      </div>
    </div>
  );
}

function BusyPanel({
  icon: Icon,
  title,
  progress,
}: {
  icon: LucideIcon;
  title: string;
  progress: OptimizationProgress | null;
}) {
  return (
    <div className="py-12 text-center space-y-4">
      <div className="w-16 h-16 rounded-2xl bg-slate-900 mx-auto flex items-center justify-center">
        <Icon size={28} className="text-white" />
      </div>
      <div>
        <div className="text-base font-bold text-slate-900">{title}</div>
        <div className="text-sm text-slate-600 mt-1">{progress?.message || 'Starting...'}</div>
      </div>
      {progress?.current && progress.total && (
        <div className="max-w-sm mx-auto">
          <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-slate-900 transition-all"
              style={{ width: `${(progress.current / progress.total) * 100}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-500 mt-1">{progress.current} of {progress.total}</div>
        </div>
      )}
    </div>
  );
}

function ReportPanel({
  report,
  selectedIds,
  setSelectedIds,
  selectionSavedAt,
  generateImages,
  setGenerateImages,
  includeReportScreen,
  setIncludeReportScreen,
  contentControlMode,
  setContentControlMode,
  courseStrategy,
  setCourseStrategy,
  additionalGuidance,
  setAdditionalGuidance,
  onSaveSelections,
  onExportReport,
}: {
  report: LearningOptimizationReport;
  selectedIds: string[];
  setSelectedIds: (ids: string[]) => void;
  selectionSavedAt: string | null;
  generateImages: boolean;
  setGenerateImages: (value: boolean) => void;
  includeReportScreen: boolean;
  setIncludeReportScreen: (value: boolean) => void;
  contentControlMode: ContentControlMode;
  setContentControlMode: (value: ContentControlMode) => void;
  courseStrategy: CourseStrategySelection;
  setCourseStrategy: (value: CourseStrategySelection) => void;
  additionalGuidance: string;
  setAdditionalGuidance: (value: string) => void;
  onSaveSelections: () => void;
  onExportReport: () => void;
}) {
  const toggleRecommendation = (id: string) => {
    setSelectedIds(selectedIds.includes(id) ? selectedIds.filter((selected) => selected !== id) : [...selectedIds, id]);
  };
  const highPriorityIds = report.recommendations
    .filter((recommendation) => recommendation.priority === 'high')
    .map((recommendation) => recommendation.id);

  return (
    <div className="space-y-5">
      <div className="modern-card p-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center flex-shrink-0">
            <BrainCircuit size={19} className="text-white" />
          </div>
          <div>
            <div className="text-lg font-bold text-slate-900">{report.title}</div>
            <p className="text-sm text-slate-600 leading-relaxed mt-1">{report.executiveSummary}</p>
          </div>
        </div>
      </div>

      <div className="modern-card p-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-slate-900">Client Approval</div>
            <div className="text-xs text-slate-500 mt-1">
              Export the report, select the approved improvements, then save the approval set.
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={onExportReport}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <Download size={14} />
              Export Report
            </button>
            <button
              onClick={onSaveSelections}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800"
            >
              <Save size={14} />
              Save Selections
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedIds(report.recommendations.map((recommendation) => recommendation.id))}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Select All
            </button>
            <button
              onClick={() => setSelectedIds(highPriorityIds)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              High Priority
            </button>
            <button
              onClick={() => setSelectedIds([])}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Clear
            </button>
            <div className="text-xs text-slate-500 flex items-center">
              {selectionSavedAt ? `Saved: ${selectionSavedAt}` : 'Unsaved approval changes'}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={generateImages}
                onChange={(event) => setGenerateImages(event.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-400"
              />
              Generate images
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={includeReportScreen}
                onChange={(event) => setIncludeReportScreen(event.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-400"
              />
              Add report screen
            </label>
          </div>
        </div>

        <div className="mt-4">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Course Strategy</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <select
              value={courseStrategy.trainingType}
              onChange={(event) => setCourseStrategy({ ...courseStrategy, trainingType: event.target.value as CourseTrainingType })}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200"
            >
              {TRAINING_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <select
              value={courseStrategy.mainGoal}
              onChange={(event) => setCourseStrategy({ ...courseStrategy, mainGoal: event.target.value as CourseMainGoal })}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200"
            >
              {MAIN_GOAL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Content Control Mode</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {CONTENT_CONTROL_OPTIONS.map((option) => (
              <button
                key={option.mode}
                onClick={() => setContentControlMode(option.mode)}
                className={`px-3 py-2 rounded-lg border-2 text-left transition-all ${
                  contentControlMode === option.mode
                    ? 'border-emerald-500 bg-emerald-50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-bold text-slate-900">{option.label}</div>
                <div className="text-[10px] text-slate-500 mt-0.5 leading-snug">{option.description}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-600 block mb-2">
            Course Generation Guidance
          </label>
          <textarea
            value={additionalGuidance}
            onChange={(event) => setAdditionalGuidance(event.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Example: Make the improved course feel like a practical QA investigation workshop. Add more scenario practice around escalation timing and documentation. Keep language simple for frontline supervisors."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-300 resize-none"
          />
          <div className="text-[10px] text-slate-500 mt-1 text-right">{additionalGuidance.length}/2000</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="modern-card p-4 lg:col-span-1">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">Weak Competencies</div>
          <div className="space-y-2">
            {report.weakCompetencies.length ? report.weakCompetencies.map((gap) => (
              <div key={gap.id} className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-900">{gap.competency}</div>
                  <SeverityPill severity={gap.severity} />
                </div>
                {(gap.currentProficiency || gap.expectedProficiency) && (
                  <div className="text-[11px] text-slate-500 mt-1">
                    {gap.currentProficiency || 'Current unknown'} to {gap.expectedProficiency || 'target unknown'}
                  </div>
                )}
              </div>
            )) : (
              <div className="text-sm text-slate-500">No clear competency gap identified.</div>
            )}
          </div>
        </div>

        <div className="modern-card p-4 lg:col-span-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">Observed Issues</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {report.findings.map((finding) => (
              <div key={finding.id} className="p-3 rounded-lg bg-white border border-slate-200">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-900">{finding.title}</div>
                  <SeverityPill severity={finding.severity} />
                </div>
                <div className="text-xs text-slate-600 mt-2 leading-relaxed">{finding.observation}</div>
                <div className="text-[11px] text-slate-500 mt-2">{finding.evidence}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600">Approve Recommendations</div>
          <div className="text-xs text-slate-500">{selectedIds.length} selected</div>
        </div>
        <div className="space-y-3">
          {report.recommendations.map((recommendation) => (
            <RecommendationCard
              key={recommendation.id}
              recommendation={recommendation}
              selected={selectedIds.includes(recommendation.id)}
              onToggle={() => toggleRecommendation(recommendation.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function RecommendationCard({
  recommendation,
  selected,
  onToggle,
}: {
  recommendation: OptimizationRecommendation;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className={`w-full modern-card p-4 text-left transition-all ${selected ? 'border-emerald-300 ring-2 ring-emerald-100' : 'hover:border-slate-200'}`}
    >
      <div className="flex gap-4">
        <div className={`w-6 h-6 rounded-md border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${selected ? 'bg-emerald-600 border-emerald-600' : 'border-slate-300'}`}>
          {selected && <Check size={14} className="text-white" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <PriorityPill priority={recommendation.priority} />
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{recommendation.actionType}</span>
            {recommendation.interactionType && (
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                {recommendation.interactionType}
              </span>
            )}
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Confidence: {recommendation.confidence}</span>
          </div>
          <div className="text-sm font-semibold text-slate-900">{recommendation.suggestedImprovement}</div>
          <div className="text-xs text-slate-600 leading-relaxed mt-2">{recommendation.observedIssue}</div>
          <div className="text-[11px] text-slate-500 mt-2">
            <span className="font-semibold">Evidence:</span> {recommendation.evidence}
          </div>
          {recommendation.competencyFocus.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {recommendation.competencyFocus.map((competency) => (
                <span key={competency} className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-1 rounded">
                  {competency}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

function SeverityPill({ severity }: { severity: 'low' | 'medium' | 'high' }) {
  const classes = {
    high: 'bg-red-50 text-red-700',
    medium: 'bg-amber-50 text-amber-700',
    low: 'bg-slate-100 text-slate-600',
  };
  return <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${classes[severity]}`}>{severity}</span>;
}

function PriorityPill({ priority }: { priority: 'low' | 'medium' | 'high' }) {
  const classes = {
    high: 'bg-red-600 text-white',
    medium: 'bg-amber-500 text-white',
    low: 'bg-slate-200 text-slate-700',
  };
  return <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${classes[priority]}`}>{priority}</span>;
}

function Notice({ tone, title, text }: { tone: 'amber' | 'red'; title: string; text: string }) {
  const classes = tone === 'amber'
    ? 'bg-amber-50 border-amber-200 text-amber-900'
    : 'bg-red-50 border-red-200 text-red-900';
  const iconClass = tone === 'amber' ? 'text-amber-700' : 'text-red-700';

  return (
    <div className={`border rounded-xl p-4 flex items-start gap-3 ${classes}`}>
      <AlertCircle size={18} className={`${iconClass} mt-0.5 flex-shrink-0`} />
      <div>
        <div className="text-sm font-semibold">{title}</div>
        <div className="text-xs mt-1 opacity-90 break-words">{text}</div>
      </div>
    </div>
  );
}

function QualitySummary({ project }: { project: CourseProject }) {
  const reports = project.optimizationReports || [];
  const report = reports.length
    ? [...reports].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0]
    : null;
  if (!report) return null;

  const validation = report.validationIssues || [];
  const critique = report.critiqueNotes || [];
  const statusCounts = report.recommendations.reduce<Record<string, number>>((acc, rec) => {
    const key = rec.status || 'recommended';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const errors = validation.filter((line) => line.startsWith('Error'));
  const warnings = validation.filter((line) => line.startsWith('Warning'));

  return (
    <div className="max-w-3xl mx-auto space-y-4 text-left">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatChip label="Applied" value={statusCounts.applied || 0} tone="emerald" />
        <StatChip label="Partially" value={statusCounts.partiallyApplied || 0} tone="amber" />
        <StatChip label="Needs review" value={statusCounts.needsReview || 0} tone="slate" />
        <StatChip label="Quality flags" value={errors.length + warnings.length} tone={errors.length ? 'red' : 'slate'} />
      </div>

      <div className="modern-card p-4">
        <div className="flex items-center gap-2 mb-2">
          <ClipboardCheck size={15} className="text-slate-700" />
          <div className="text-sm font-semibold text-slate-900">Automated quality checks</div>
        </div>
        <ul className="space-y-1">
          {(validation.length ? validation.slice(0, 8) : ['All automated quality checks passed.']).map((line, idx) => (
            <li key={idx} className={`text-xs flex items-start gap-2 ${line.startsWith('Error') ? 'text-red-700' : line.startsWith('Warning') ? 'text-amber-700' : 'text-slate-600'}`}>
              <span className="mt-0.5">{line.startsWith('Error') ? '●' : line.startsWith('Warning') ? '▲' : '✓'}</span>
              <span className="break-words">{line}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="modern-card p-4">
        <div className="flex items-center gap-2 mb-2">
          <MessageSquare size={15} className="text-slate-700" />
          <div className="text-sm font-semibold text-slate-900">Independent reviewer notes</div>
        </div>
        <ul className="space-y-1">
          {(critique.length ? critique.slice(0, 8) : ['No independent reviewer notes were recorded.']).map((line, idx) => (
            <li key={idx} className="text-xs text-slate-600 flex items-start gap-2">
              <span className="mt-0.5">–</span>
              <span className="break-words">{line}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function StatChip({ label, value, tone }: { label: string; value: number; tone: 'emerald' | 'amber' | 'slate' | 'red' }) {
  const tones: Record<string, string> = {
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    slate: 'bg-slate-50 text-slate-700 border-slate-200',
    red: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <div className={`border rounded-xl px-3 py-2 text-center ${tones[tone]}`}>
      <div className="text-lg font-bold leading-none">{value}</div>
      <div className="text-[10px] font-semibold uppercase tracking-wider mt-1">{label}</div>
    </div>
  );
}

function selectionStorageKey(reportId: string): string {
  return `authoring-tool:optimization-selection:${reportId}`;
}

function downloadText(filename: string, text: string, mimeType: string): void {
  const blob = new Blob([text], { type: mimeType });
  downloadBlob(blob, filename);
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function safeFileName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'optimization-report';
}

function buildClientReportHtml(report: LearningOptimizationReport, selectedIds: string[]): string {
  const selected = new Set(selectedIds);
  const generatedAt = new Date().toLocaleString();
  const recommendationRows = report.recommendations.map((rec) => `
    <section class="item ${selected.has(rec.id) ? 'approved' : 'deferred'}">
      <div class="item-head">
        <h3>${escapeHtml(rec.suggestedImprovement)}</h3>
        <span>${selected.has(rec.id) ? 'Approved for generation' : 'Deferred'}</span>
      </div>
      <p><strong>Priority:</strong> ${escapeHtml(rec.priority)} | <strong>Action:</strong> ${escapeHtml(rec.actionType)} | <strong>Confidence:</strong> ${escapeHtml(rec.confidence)}</p>
      <p><strong>Observed issue:</strong> ${escapeHtml(rec.observedIssue)}</p>
      <p><strong>Evidence:</strong> ${escapeHtml(rec.evidence)}</p>
      <p><strong>Competency focus:</strong> ${escapeHtml(rec.competencyFocus.join(', ') || 'General training effectiveness')}</p>
      <p><strong>Rationale:</strong> ${escapeHtml(rec.rationale)}</p>
    </section>
  `).join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(report.title)}</title>
  <style>
    body { margin: 0; font-family: Inter, Arial, sans-serif; color: #0f172a; background: #f8fafc; }
    main { max-width: 960px; margin: 0 auto; padding: 40px 24px; }
    header { background: #0f172a; color: white; border-radius: 18px; padding: 32px; margin-bottom: 24px; }
    h1 { margin: 0 0 12px; font-size: 30px; line-height: 1.15; }
    h2 { margin: 28px 0 12px; font-size: 18px; }
    h3 { margin: 0; font-size: 16px; }
    p, li { font-size: 14px; line-height: 1.6; }
    .meta { color: #cbd5e1; font-size: 13px; }
    .panel, .item, .signoff { background: white; border: 1px solid #e2e8f0; border-radius: 14px; padding: 18px; margin-bottom: 14px; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
    .item-head { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; }
    .item-head span { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; padding: 5px 8px; border-radius: 999px; white-space: nowrap; }
    .approved .item-head span { background: #dcfce7; color: #166534; }
    .deferred .item-head span { background: #f1f5f9; color: #475569; }
    .line { border-bottom: 1px solid #cbd5e1; height: 28px; margin-top: 4px; }
    @media print { body { background: white; } main { padding: 0; } header, .panel, .item, .signoff { break-inside: avoid; } }
    @media (max-width: 720px) { .grid { grid-template-columns: 1fr; } .item-head { flex-direction: column; } }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>${escapeHtml(report.title)}</h1>
      <p>${escapeHtml(report.executiveSummary)}</p>
      <div class="meta">Generated ${escapeHtml(generatedAt)} | ${selected.size} of ${report.recommendations.length} recommendations selected</div>
    </header>

    <section class="panel">
      <h2>Optimization Inputs</h2>
      <ul>${report.inputSummary.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
    </section>

    <section class="panel">
      <h2>Weak Competencies</h2>
      <div class="grid">
        ${report.weakCompetencies.map((gap) => `
          <div>
            <strong>${escapeHtml(gap.competency)}</strong>
            <p>${escapeHtml(gap.currentProficiency || 'Current unclear')} to ${escapeHtml(gap.expectedProficiency || 'target unclear')} | ${escapeHtml(gap.severity)}</p>
          </div>
        `).join('') || '<p>No weak competencies identified.</p>'}
      </div>
    </section>

    <section class="panel">
      <h2>Observed Issues</h2>
      ${report.findings.map((finding) => `
        <div>
          <strong>${escapeHtml(finding.title)}</strong>
          <p>${escapeHtml(finding.observation)}</p>
          <p><strong>Evidence:</strong> ${escapeHtml(finding.evidence)}</p>
        </div>
      `).join('')}
    </section>

    <h2>Recommendations for Approval</h2>
    ${recommendationRows}

    <section class="signoff">
      <h2>Client Sign-Off</h2>
      <p>Reviewer name</p><div class="line"></div>
      <p>Date</p><div class="line"></div>
      <p>Decision or comments</p><div class="line"></div>
    </section>
  </main>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
