import { useProjectStore } from '@/store/useProjectStore';
import { useAIStore } from '@/store/useAIStore';
import { Save, Eye, Download, Settings, Palette, ChevronDown, FileJson, Package, Presentation, Sparkles, BrainCircuit, FileText } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { generateScormPackage } from '@/export/scormExport';
import { generatePptxBlob } from '@/export/pptxExport';
import { generateCompetencyOptimizationReviewDocx } from '@/export/effectivenessReport';

export function Toolbar({ onOpenOptimization }: { onOpenOptimization: () => void }) {
  const { project, isDirty, save, setRightPanel, rightPanel } = useProjectStore();
  const [saving, setSaving] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) setExportOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  if (!project) return null;

  const safeName = project.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'course';

  const handleSave = async () => {
    setSaving(true);
    await save();
    setSaving(false);
  };

  const download = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    download(blob, `${safeName}.json`);
    setExportOpen(false);
  };

  const handleExportScorm = async (version: '1.2' | '2004') => {
    setExporting(`SCORM ${version}`);
    try {
      const blob = await generateScormPackage(project, version);
      download(blob, `${safeName}-scorm-${version}.zip`);
    } catch (err) {
      console.error(err);
      alert('SCORM export failed: ' + (err as Error).message);
    } finally {
      setExporting(null);
      setExportOpen(false);
    }
  };

  const handleExportPptx = async () => {
    setExporting('PPTX');
    try {
      const blob = await generatePptxBlob(project);
      download(blob, `${safeName}.pptx`);
    } catch (err) {
      console.error(err);
      alert('PPTX export failed: ' + (err as Error).message);
    } finally {
      setExporting(null);
      setExportOpen(false);
    }
  };

  const handleExportOptimizationReview = async () => {
    setExporting('Review');
    try {
      const blob = await generateCompetencyOptimizationReviewDocx(project);
      download(blob, `${safeName}-competency-optimization-review.docx`);
    } catch (err) {
      console.error(err);
      alert('Competency optimization review export failed: ' + (err as Error).message);
    } finally {
      setExporting(null);
      setExportOpen(false);
    }
  };

  return (
    <div className="h-14 bg-white border-b border-slate-100 flex items-center justify-between px-6">
      {/* Left - Project info */}
      <div className="flex items-center gap-3">
        <span className="text-base font-semibold text-slate-900">{project.title}</span>
        {isDirty && (
          <span className="text-[10px] text-amber-600 font-semibold bg-amber-50 px-2 py-0.5 rounded-full uppercase tracking-wide">
            Unsaved
          </span>
        )}
      </div>

      {/* Right - Actions */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => setRightPanel(rightPanel === 'theme' ? null : 'theme')}
          className={`p-2.5 rounded-lg transition-all ${rightPanel === 'theme' ? 'bg-slate-100 text-slate-900' : 'hover:bg-slate-50 text-slate-600'}`}
          title="Theme"
        >
          <Palette size={18} />
        </button>
        <button
          onClick={() => setRightPanel(rightPanel === 'settings' ? null : 'settings')}
          className={`p-2.5 rounded-lg transition-all ${rightPanel === 'settings' ? 'bg-slate-100 text-slate-900' : 'hover:bg-slate-50 text-slate-600'}`}
          title="Settings"
        >
          <Settings size={18} />
        </button>

        <div className="w-px h-8 bg-slate-200 mx-2" />

        <button
          onClick={handleSave}
          disabled={!isDirty || saving}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-40 text-slate-700"
          title="Save"
        >
          <Save size={16} />
          {saving ? 'Saving...' : 'Save'}
        </button>

        <button
          onClick={() => useAIStore.getState().setOpen(true)}
          className="flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-all bg-gradient-to-r from-violet-50 to-fuchsia-50 hover:from-violet-100 hover:to-fuchsia-100 text-violet-700 border border-violet-200"
          title="AI assistant"
        >
          <Sparkles size={16} />
          AI
        </button>

        <button
          onClick={onOpenOptimization}
          className="flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-all bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200"
          title="Competency Enhancement Pack"
        >
          <BrainCircuit size={16} />
          Pack
        </button>

        <button
          onClick={() => useProjectStore.getState().setPreviewMode(true)}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors text-slate-700"
          title="Preview as learner"
        >
          <Eye size={16} />
          Preview
        </button>

        <div className="relative" ref={exportRef}>
          <button
            onClick={() => setExportOpen((o) => !o)}
            disabled={!!exporting}
            className="btn-modern-primary text-sm px-4 py-2"
            title="Export"
          >
            <Download size={16} />
            {exporting ? `Exporting ${exporting}...` : 'Export'}
            <ChevronDown size={14} className={`transition-transform ${exportOpen ? 'rotate-180' : ''}`} />
          </button>
          {exportOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 modern-card shadow-xl z-50">
              <button onClick={handleExportJSON} className="w-full flex items-start gap-3 px-4 py-3 hover:bg-slate-50 text-left transition-colors">
                <FileJson size={18} className="text-blue-600 mt-0.5 flex-shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-slate-900">JSON Project</div>
                  <div className="text-xs text-slate-500">Editable source file</div>
                </div>
              </button>
              <button onClick={() => handleExportScorm('1.2')} className="w-full flex items-start gap-3 px-4 py-3 hover:bg-slate-50 text-left transition-colors border-t border-slate-100">
                <Package size={18} className="text-emerald-600 mt-0.5 flex-shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-slate-900">SCORM 1.2 Package</div>
                  <div className="text-xs text-slate-500">For most LMS systems (Moodle, etc.)</div>
                </div>
              </button>
              <button onClick={() => handleExportScorm('2004')} className="w-full flex items-start gap-3 px-4 py-3 hover:bg-slate-50 text-left transition-colors border-t border-slate-100">
                <Package size={18} className="text-emerald-700 mt-0.5 flex-shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-slate-900">SCORM 2004 Package</div>
                  <div className="text-xs text-slate-500">Modern LMS (SuccessFactors, etc.)</div>
                </div>
              </button>
              <button onClick={handleExportPptx} className="w-full flex items-start gap-3 px-4 py-3 hover:bg-slate-50 text-left transition-colors border-t border-slate-100">
                <Presentation size={18} className="text-orange-600 mt-0.5 flex-shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-slate-900">PowerPoint (.pptx)</div>
                  <div className="text-xs text-slate-500">Import into Storyline for further editing</div>
                </div>
              </button>
              <button onClick={handleExportOptimizationReview} className="w-full flex items-start gap-3 px-4 py-3 hover:bg-slate-50 text-left transition-colors border-t border-slate-100">
                <FileText size={18} className="text-teal-700 mt-0.5 flex-shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-slate-900">Competency Optimization Review</div>
                  <div className="text-xs text-slate-500">Short Word report for measurement and improvement</div>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
