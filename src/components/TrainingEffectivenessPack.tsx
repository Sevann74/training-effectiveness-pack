import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileJson,
  FileText,
  FileWarning,
  KeyRound,
  Loader2,
  MessageSquare,
  Sparkles,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  CompetencyEnhancement,
  CompetencyEnhancementPack as EnhancementPack,
  LearningEffectivenessFollowUpPlan,
  OptimizationInputKind,
  OptimizationInputSource,
} from '@/models/types';
import type { ParsedDocument } from '@/services/docs/parse';
import { parseDocument } from '@/services/docs/parse';
import { parseOptimizationFile } from '@/services/optimization/parse';
import { applyEnhancementPackQualityChecks, generateCompetencyEnhancementPack, type EnhancementPackProgress } from '@/services/ai/enhancementPack';
import {
  buildCompetencyEnhancementPackHtml,
  buildCompetencyEnhancementPackJson,
  generateCompetencyEnhancementPackDocx,
} from '@/export/enhancementPackExport';
import { useAIStore } from '@/store/useAIStore';

type Step = 'inputs' | 'analyzing' | 'pack' | 'error';

interface EvidenceSlot {
  kind: OptimizationInputKind;
  title: string;
  description: string;
  icon: LucideIcon;
}

const EVIDENCE_SLOTS: EvidenceSlot[] = [
  { kind: 'competencyFramework', title: 'Competency Framework', description: 'Matrix, role profile, proficiency map', icon: Target },
  { kind: 'auditFindings', title: 'Audit Findings', description: 'Findings, observations, recurring errors', icon: ClipboardCheck },
  { kind: 'incidentReports', title: 'Incident Reports', description: 'Deviations, incidents, observations', icon: FileWarning },
  { kind: 'managerFeedback', title: 'Manager Feedback', description: 'Coaching notes and field observations', icon: MessageSquare },
  { kind: 'lmsPerformance', title: 'LMS / Performance Data', description: 'Scores, misses, attempts, completions', icon: BarChart3 },
  { kind: 'capaTrends', title: 'CAPA Trends', description: 'CAPA themes and investigation patterns', icon: TrendingUp },
];

const SOURCE_ACCEPT = '.pdf,.docx,.pptx,.txt,.md';
const OPTIMIZATION_ACCEPT = '.csv,.tsv,.xlsx,.json,.txt,.md';

export function TrainingEffectivenessPack({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings, updateSettings } = useAIStore();
  const [step, setStep] = useState<Step>('inputs');
  const [sourceDocument, setSourceDocument] = useState<ParsedDocument | null>(null);
  const [inputs, setInputs] = useState<OptimizationInputSource[]>([]);
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [progress, setProgress] = useState<EnhancementPackProgress | null>(null);
  const [pack, setPack] = useState<EnhancementPack | null>(null);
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
    setPack(null);
    setError(null);
    setShowSettings(!settings.apiKey);
    setApiKeyDraft(settings.apiKey);
  }, [open, settings.apiKey]);

  if (!open) return null;

  const canAnalyze = !!settings.apiKey && !!sourceDocument && !busySlot;

  const handleSourceFile = async (file: File) => {
    setBusySlot('sourceDocument');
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
    if (!canAnalyze || !sourceDocument) return;
    setStep('analyzing');
    setError(null);
    try {
      const result = await generateCompetencyEnhancementPack({
        sourceDocument,
        inputs,
        onProgress: setProgress,
      });
      setPack(result);
      setStep('pack');
    } catch (err) {
      setError((err as Error).message);
      setStep('error');
    }
  };

  const exportDocx = async () => {
    if (!pack) return;
    setBusySlot('exportDocx');
    try {
      const checkedPack = applyEnhancementPackQualityChecks(pack);
      setPack(checkedPack);
      const blob = await generateCompetencyEnhancementPackDocx(checkedPack);
      downloadBlob(blob, `${safeFileName(checkedPack.title)}-summary-report.docx`);
    } catch (err) {
      alert('DOCX export failed: ' + (err as Error).message);
    } finally {
      setBusySlot(null);
    }
  };

  const exportHtml = () => {
    if (!pack) return;
    const checkedPack = applyEnhancementPackQualityChecks(pack);
    setPack(checkedPack);
    downloadText(`${safeFileName(checkedPack.title)}-summary-report.html`, buildCompetencyEnhancementPackHtml(checkedPack), 'text/html;charset=utf-8');
  };

  const exportJson = () => {
    if (!pack) return;
    const checkedPack = applyEnhancementPackQualityChecks(pack);
    setPack(checkedPack);
    downloadText(`${safeFileName(checkedPack.title)}-detailed-pack.json`, buildCompetencyEnhancementPackJson(checkedPack), 'application/json;charset=utf-8');
  };

  const selectFile = (key: string) => inputRefs.current[key]?.click();

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center">
              <BrainCircuit size={20} className="text-white" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">Training Effectiveness Pack</div>
              <div className="text-xs text-slate-500">Identify gaps, recommend enhancements, and create a measurement plan</div>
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
            <InputStep
              sourceDocument={sourceDocument}
              inputs={inputs}
              busySlot={busySlot}
              error={error}
              hasApiKey={!!settings.apiKey}
              onPickSource={() => selectFile('sourceDocument')}
              onPickEvidence={(kind) => selectFile(kind)}
              onRemoveEvidence={(kind) => setInputs((current) => current.filter((input) => input.kind !== kind))}
            />
          )}

          {step === 'analyzing' && <BusyPanel progress={progress} />}

          {step === 'pack' && pack && (
            <PackReview pack={pack} onExportDocx={exportDocx} onExportHtml={exportHtml} onExportJson={exportJson} exporting={busySlot} />
          )}

          {step === 'error' && (
            <div className="py-6">
              <Notice tone="red" title="Enhancement pack failed" text={error || 'Something went wrong.'} />
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-white flex-shrink-0">
          <button
            onClick={() => {
              if (step === 'pack' || step === 'error') setStep('inputs');
              else onClose();
            }}
            className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            {step === 'pack' || step === 'error' ? 'Back' : 'Close'}
          </button>

          {step === 'inputs' && (
            <button
              onClick={startAnalysis}
              disabled={!canAnalyze}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Generate Effectiveness Pack
              <ArrowRight size={15} />
            </button>
          )}
        </div>

        <input
          ref={(node) => { inputRefs.current.sourceDocument = node; }}
          type="file"
          accept={SOURCE_ACCEPT}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void handleSourceFile(file);
          }}
        />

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
    </div>
  );
}

function InputStep({
  sourceDocument,
  inputs,
  busySlot,
  error,
  hasApiKey,
  onPickSource,
  onPickEvidence,
  onRemoveEvidence,
}: {
  sourceDocument: ParsedDocument | null;
  inputs: OptimizationInputSource[];
  busySlot: string | null;
  error: string | null;
  hasApiKey: boolean;
  onPickSource: () => void;
  onPickEvidence: (kind: OptimizationInputKind) => void;
  onRemoveEvidence: (kind: OptimizationInputKind) => void;
}) {
  return (
    <div className="space-y-5">
      {!hasApiKey && <Notice tone="amber" title="API key required" text="Add your OpenAI API key in settings to generate a training effectiveness pack." />}
      {error && <Notice tone="red" title="Input issue" text={error} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <UploadSourceCard
          title="Source SOP / Document"
          description="Required source for all learner-facing requirements"
          fileName={sourceDocument?.filename}
          busy={busySlot === 'sourceDocument'}
          onPick={onPickSource}
        />

        <div className="modern-card p-4 lg:col-span-2 bg-slate-900 text-white">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
              <Sparkles size={17} />
            </div>
            <div>
              <div className="text-sm font-semibold">Pre-build planning only</div>
              <div className="text-xs text-slate-300 mt-1">
                This creates copy-ready learning enhancements for review. It does not inspect course screens, modify JSON, or claim implementation.
              </div>
            </div>
          </div>
        </div>
      </div>

      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">Optional Evidence Inputs</div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {EVIDENCE_SLOTS.map((slot) => {
            const parsed = inputs.find((input) => input.kind === slot.kind);
            return (
              <EvidenceUploadCard
                key={slot.kind}
                slot={slot}
                parsed={parsed}
                busy={busySlot === slot.kind}
                onPick={() => onPickEvidence(slot.kind)}
                onRemove={() => onRemoveEvidence(slot.kind)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PackReview({
  pack,
  onExportDocx,
  onExportHtml,
  onExportJson,
  exporting,
}: {
  pack: EnhancementPack;
  onExportDocx: () => void;
  onExportHtml: () => void;
  onExportJson: () => void;
  exporting: string | null;
}) {
  return (
    <div className="space-y-5">
      <div className="modern-card p-5 bg-white">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-teal-700 mb-2">Training Effectiveness Pack</div>
            <h2 className="text-xl font-bold text-slate-950">{pack.title}</h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">{pack.executiveSummary}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={onExportDocx} disabled={exporting === 'exportDocx'} className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50">
              <FileText size={14} />
              {exporting === 'exportDocx' ? 'Exporting...' : 'Summary DOCX'}
            </button>
            <button onClick={onExportHtml} className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50">
              <Download size={14} />
              Summary HTML
            </button>
            <button onClick={onExportJson} className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50">
              <FileJson size={14} />
              Detailed JSON
            </button>
          </div>
        </div>
      </div>

      <Section title="1. Executive Summary">
        <p className="text-sm text-slate-700 leading-relaxed">{pack.executiveSummary}</p>
      </Section>

      <Section title="2. Inputs Analyzed">
        <ul className="space-y-1">
          {(pack.inputsAnalyzed.length ? pack.inputsAnalyzed : ['Source document only.']).map((item, index) => (
            <li key={index} className="text-sm text-slate-700 flex gap-2">
              <span className="text-teal-700">-</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="3. Competency Gaps Identified">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {pack.competencyGapsIdentified.length ? pack.competencyGapsIdentified.map((gap) => (
            <div key={gap.id} className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-semibold text-slate-900">{gap.competency}</div>
                <SeverityPill severity={gap.severity} />
              </div>
              {(gap.currentProficiency || gap.expectedProficiency) && (
                <div className="text-[11px] text-slate-500 mt-1">{gap.currentProficiency || 'Current unclear'} to {gap.expectedProficiency || 'target unclear'}</div>
              )}
              {gap.evidence.length > 0 && <div className="text-xs text-slate-600 mt-2">{gap.evidence.join('; ')}</div>}
            </div>
          )) : (
            <div className="text-sm text-slate-500">No specific competency gaps identified.</div>
          )}
        </div>
      </Section>

      <Section title="4. Recommended Learning Enhancements">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left border border-slate-200 rounded-lg overflow-hidden">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="px-3 py-2 text-xs">Finding</th>
                <th className="px-3 py-2 text-xs">Competency</th>
                <th className="px-3 py-2 text-xs">Type</th>
                <th className="px-3 py-2 text-xs">Placement</th>
                <th className="px-3 py-2 text-xs">Safety</th>
                <th className="px-3 py-2 text-xs">Quality</th>
              </tr>
            </thead>
            <tbody>
              {pack.recommendedLearningEnhancements.map((item) => (
                <tr key={item.id} className="border-t border-slate-200 bg-white align-top">
                  <td className="px-3 py-2 text-xs text-slate-700">{item.findingObservedIssue}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{item.competencyAddressed}</td>
                  <td className="px-3 py-2 text-xs font-semibold text-teal-700">{item.contentType}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{item.recommendedPlacement}</td>
                  <td className="px-3 py-2 text-xs"><SafetyPill value={item.safetyClassification} /></td>
                  <td className="px-3 py-2 text-xs"><QualityPill value={item.qualityStatus || 'Ready for review'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="5. Copy-Ready Enhancement Content">
        <div className="space-y-4">
          {pack.recommendedLearningEnhancements.map((enhancement) => (
            <EnhancementCard key={enhancement.id} enhancement={enhancement} />
          ))}
        </div>
      </Section>

      <Section title="6. Learning Effectiveness & Follow-Up Plan">
        <EffectivenessPlanView plan={pack.learningEffectivenessPlan} />
      </Section>

      <Section title="7. Source References and Safety Notes">
        <ul className="space-y-1">
          {(pack.sourceReferencesAndSafetyNotes.length ? pack.sourceReferencesAndSafetyNotes : ['Review source references before insertion into a course.']).map((note, index) => (
            <li key={index} className="text-sm text-slate-700 flex gap-2">
              <span className="text-teal-700">-</span>
              <span>{note}</span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

function EffectivenessPlanView({ plan }: { plan: LearningEffectivenessFollowUpPlan }) {
  return (
    <div className="space-y-5">
      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Measurement Summary</div>
        <p className="text-sm text-slate-700 leading-relaxed">{plan.measurementSummary}</p>
      </div>

      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Effectiveness Measures by Level</div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {plan.measuresByLevel.map((level) => (
            <div key={level.level} className="p-3 rounded-lg border border-slate-200 bg-slate-50">
              <div className="text-sm font-bold text-slate-900">{level.level}</div>
              <div className="text-xs text-slate-600 mt-1">{level.purpose}</div>
              <ul className="mt-2 space-y-1">
                {level.measures.map((measure, index) => (
                  <li key={index} className="text-xs text-slate-700 flex gap-2">
                    <span className="text-teal-700">-</span>
                    <span>{measure}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Measurement Action Plan</div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left border border-slate-200 rounded-lg overflow-hidden">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="px-3 py-2 text-xs">Level</th>
                <th className="px-3 py-2 text-xs">Measurement focus</th>
                <th className="px-3 py-2 text-xs">What to measure</th>
                <th className="px-3 py-2 text-xs">How to measure</th>
                <th className="px-3 py-2 text-xs">Data source</th>
                <th className="px-3 py-2 text-xs">Review timing</th>
                <th className="px-3 py-2 text-xs">Success signal</th>
                <th className="px-3 py-2 text-xs">Action if weak</th>
              </tr>
            </thead>
            <tbody>
              {plan.measurementActionPlan.map((row) => (
                <tr key={row.level} className="border-t border-slate-200 bg-white align-top">
                  <td className="px-3 py-2 text-xs font-semibold text-teal-700">{row.level}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{row.measurementFocus}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{row.whatToMeasure}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{row.howToMeasure}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{row.dataSource}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{row.reviewTiming}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{row.successSignal}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{row.actionIfWeak}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Follow-Up Review Plan</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {plan.followUpReviewPlan.map((item) => (
            <div key={item.timing} className="p-3 rounded-lg border border-slate-200 bg-white">
              <div className="text-sm font-bold text-teal-700">{item.timing}</div>
              <ul className="mt-2 space-y-1">
                {item.reviewFocus.map((focus, index) => (
                  <li key={index} className="text-xs text-slate-700 flex gap-2">
                    <span>-</span>
                    <span>{focus}</span>
                  </li>
                ))}
              </ul>
              <div className="text-xs text-slate-500 mt-2">{item.objective}</div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Measurement Table by Recommendation</div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1200px] text-left border border-slate-200 rounded-lg overflow-hidden">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="px-3 py-2 text-xs">Enhancement</th>
                <th className="px-3 py-2 text-xs">Competency</th>
                <th className="px-3 py-2 text-xs">What to measure</th>
                <th className="px-3 py-2 text-xs">How to measure</th>
                <th className="px-3 py-2 text-xs">Data source</th>
                <th className="px-3 py-2 text-xs">Review timing</th>
                <th className="px-3 py-2 text-xs">Success signal</th>
                <th className="px-3 py-2 text-xs">Follow-up if weak</th>
              </tr>
            </thead>
            <tbody>
              {plan.measurementTableByRecommendation.map((row, index) => (
                <tr key={`${row.enhancementTitle}-${index}`} className="border-t border-slate-200 bg-white align-top">
                  <td className="px-3 py-2 text-xs text-slate-700">{row.enhancementTitle}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{row.competencyAddressed}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{row.whatToMeasure}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{row.howToMeasure}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{row.dataSource}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{row.reviewTiming}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{row.successSignal}</td>
                  <td className="px-3 py-2 text-xs text-slate-700">{row.followUpActionIfWeak}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Suggested Follow-Up Actions</div>
          <ul className="space-y-1">
            {plan.suggestedFollowUpActions.map((action, index) => (
              <li key={index} className="text-sm text-slate-700 flex gap-2">
                <span className="text-teal-700">-</span>
                <span>{action}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Success Indicators</div>
          <ul className="space-y-1">
            {plan.successIndicators.map((indicator, index) => (
              <li key={index} className="text-sm text-slate-700 flex gap-2">
                <span className="text-teal-700">-</span>
                <span>{indicator}</span>
              </li>
            ))}
          </ul>
          <div className="text-xs text-slate-500 mt-3">{plan.baselineNote}</div>
        </div>
      </div>
    </div>
  );
}

function EnhancementCard({ enhancement }: { enhancement: CompetencyEnhancement }) {
  return (
    <div className="p-4 rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 bg-teal-50 px-2 py-1 rounded">{enhancement.contentType}</span>
        <SafetyPill value={enhancement.safetyClassification} />
        <QualityPill value={enhancement.qualityStatus || 'Ready for review'} />
      </div>
      <div className="text-sm font-bold text-slate-900">{enhancement.enhancementTitle || enhancement.recommendedLearningEnhancement}</div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
        <Meta label="Finding / observed issue" value={enhancement.findingObservedIssue} />
        <Meta label="Performance evidence" value={enhancement.performanceEvidence} />
        <Meta label="Competency addressed" value={enhancement.competencyAddressed} />
        <Meta label="Source SOP requirement" value={enhancement.sourceSopRequirement} />
        <Meta label="Recommended placement" value={enhancement.recommendedPlacement} />
        <Meta label="Source reference" value={enhancement.sourceSopReference} />
      </div>
      <div className="mt-4">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Exact learner-facing content</div>
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
          {enhancement.learnerFacingContent}
        </div>
      </div>
      {!!enhancement.answerChoices?.length && (
        <div className="mt-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Answer choices</div>
          <ul className="space-y-1">
            {enhancement.answerChoices.map((choice, index) => (
              <li key={index} className="text-sm text-slate-700">{index + 1}. {choice}</li>
            ))}
          </ul>
        </div>
      )}
      {enhancement.correctAnswer && <Meta className="mt-3" label="Correct answer" value={enhancement.correctAnswer} />}
      {enhancement.feedbackText && <Meta className="mt-3" label="Feedback text" value={enhancement.feedbackText} />}
      <Meta className="mt-3" label="SME review note" value={enhancement.smeReviewNote} />
      {!!enhancement.qualityIssues?.length && (
        <div className="mt-3 p-3 rounded-lg bg-amber-50 border border-amber-200">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-800 mb-2">Quality check flags</div>
          <ul className="space-y-1">
            {enhancement.qualityIssues.map((issue, index) => (
              <li key={index} className="text-xs text-amber-800 flex gap-2">
                <span>-</span>
                <span>{issue}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function StepBar({ step }: { step: Step }) {
  const steps: { id: Step; label: string }[] = [
    { id: 'inputs', label: 'Inputs' },
    { id: 'analyzing', label: 'Analyze' },
    { id: 'pack', label: 'Pack' },
  ];
  const currentIndex = step === 'error' ? 1 : Math.max(0, steps.findIndex((item) => item.id === step));

  return (
    <div className="px-6 py-3 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
      {steps.map((item, index) => (
        <div key={item.id} className="flex items-center gap-2 flex-1 last:flex-none">
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
            index < currentIndex ? 'bg-teal-600 text-white' : index === currentIndex ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-500'
          }`}>
            {index < currentIndex ? <CheckCircle2 size={12} /> : index + 1}
          </div>
          <span className={`text-xs font-semibold ${index <= currentIndex ? 'text-slate-900' : 'text-slate-400'}`}>{item.label}</span>
          {index < steps.length - 1 && <div className={`flex-1 h-px ${index < currentIndex ? 'bg-teal-300' : 'bg-slate-200'}`} />}
        </div>
      ))}
    </div>
  );
}

function UploadSourceCard({
  title,
  description,
  fileName,
  busy,
  onPick,
}: {
  title: string;
  description: string;
  fileName?: string;
  busy: boolean;
  onPick: () => void;
}) {
  return (
    <div className={`modern-card p-4 ${fileName ? 'border-teal-200 bg-teal-50/40' : ''}`}>
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
          {busy ? <Loader2 size={17} className="text-teal-700 animate-spin" /> : <FileText size={17} className="text-slate-700" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-slate-900">{title}</div>
          <div className="text-xs text-slate-500 truncate">{fileName || description}</div>
          <button
            onClick={onPick}
            disabled={busy}
            className="mt-3 w-full px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50"
          >
            {fileName ? 'Replace' : 'Upload'}
          </button>
        </div>
      </div>
    </div>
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
    <div className={`modern-card p-4 ${parsed ? 'border-teal-200 bg-white' : ''}`}>
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
          {busy ? <Loader2 size={16} className="text-teal-700 animate-spin" /> : <Icon size={16} className="text-slate-700" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-slate-900">{slot.title}</div>
              <div className="text-xs text-slate-500 truncate">{parsed?.filename || slot.description}</div>
            </div>
            {parsed && (
              <button onClick={onRemove} className="text-slate-400 hover:text-red-600" title="Remove">
                <X size={14} />
              </button>
            )}
          </div>
          <button
            onClick={onPick}
            disabled={busy}
            className="mt-3 w-full px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50"
          >
            {parsed ? 'Replace' : 'Upload'}
          </button>
        </div>
      </div>
    </div>
  );
}

function BusyPanel({ progress }: { progress: EnhancementPackProgress | null }) {
  return (
    <div className="py-12 text-center space-y-4">
      <div className="w-16 h-16 rounded-2xl bg-slate-900 mx-auto flex items-center justify-center">
        <Loader2 size={28} className="text-white animate-spin" />
      </div>
      <div>
        <div className="text-base font-bold text-slate-900">Generating effectiveness pack</div>
        <div className="text-sm text-slate-600">{progress?.message || 'Analyzing source and evidence...'}</div>
      </div>
      <div className="text-[11px] text-slate-400 max-w-md mx-auto">
        This step creates copy-ready recommendations only. It does not update the course.
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="modern-card p-5 bg-white">
      <h3 className="text-sm font-bold text-teal-700 mb-3">{title}</h3>
      {children}
    </section>
  );
}

function Meta({ label, value, className = '' }: { label: string; value: string; className?: string }) {
  return (
    <div className={className}>
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="text-xs text-slate-700 mt-1 leading-relaxed">{value || 'Not specified'}</div>
    </div>
  );
}

function SafetyPill({ value }: { value: string }) {
  const cls = value === 'Source-based requirement'
    ? 'bg-emerald-50 text-emerald-700'
    : value === 'Source-based reinforcement'
      ? 'bg-teal-50 text-teal-700'
      : value === 'Optimization-driven practice'
      ? 'bg-blue-50 text-blue-700'
      : 'bg-amber-50 text-amber-700';
  return <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded ${cls}`}>{value}</span>;
}

function QualityPill({ value }: { value: string }) {
  const cls = value === 'Needs revision'
    ? 'bg-amber-100 text-amber-800'
    : 'bg-slate-100 text-slate-700';
  return <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded ${cls}`}>{value}</span>;
}

function SeverityPill({ severity }: { severity: 'low' | 'medium' | 'high' }) {
  const classes = {
    high: 'bg-red-50 text-red-700',
    medium: 'bg-amber-50 text-amber-700',
    low: 'bg-slate-100 text-slate-600',
  };
  return <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${classes[severity]}`}>{severity}</span>;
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
    .slice(0, 90) || 'competency-enhancement-pack';
}
