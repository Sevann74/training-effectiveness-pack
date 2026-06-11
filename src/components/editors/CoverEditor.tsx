import type { ScreenCover } from '@/models/types';
import { Plus, X, Sparkles } from 'lucide-react';
import { useState } from 'react';

interface Props {
  cover?: ScreenCover;
  onChange: (cover: ScreenCover | undefined) => void;
}

const VARIANTS: { value: NonNullable<ScreenCover['variant']>; label: string; hint: string }[] = [
  { value: 'auto', label: 'Auto / Classic', hint: 'Use the existing background-driven layouts (banner, fullscreen, split)' },
  { value: 'split-hero', label: 'Split Hero (Magazine)', hint: 'Modern editorial layout — text left, image right, curved divider' },
];

export function CoverEditor({ cover, onChange }: Props) {
  const [open, setOpen] = useState(true);
  const c = cover || {};
  const variant = c.variant || 'auto';

  const update = (patch: Partial<ScreenCover>) => {
    onChange({ ...c, ...patch });
  };

  const addChip = () => update({ metaChips: [...(c.metaChips || []), ''] });
  const updateChip = (i: number, v: string) => {
    const arr = [...(c.metaChips || [])];
    arr[i] = v;
    update({ metaChips: arr });
  };
  const removeChip = (i: number) => {
    const arr = [...(c.metaChips || [])];
    arr.splice(i, 1);
    update({ metaChips: arr });
  };

  const addObj = () => update({ objectives: [...(c.objectives || []), ''] });
  const updateObj = (i: number, v: string) => {
    const arr = [...(c.objectives || [])];
    arr[i] = v;
    update({ objectives: arr });
  };
  const removeObj = (i: number) => {
    const arr = [...(c.objectives || [])];
    arr.splice(i, 1);
    update({ objectives: arr });
  };

  return (
    <div className="modern-card">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-violet-600" />
          <span className="text-sm font-semibold text-slate-900">Cover Layout</span>
          <span className="text-[10px] text-slate-500 font-normal">(optional)</span>
        </div>
        <span className="text-xs text-slate-500">{open ? '−' : '+'}</span>
      </button>

      {open && (
        <div className="px-4 pb-4 pt-1 space-y-4 border-t border-slate-100">
          <div>
            <label className="modern-label">Layout Variant</label>
            <select
              value={variant}
              onChange={(e) => update({ variant: e.target.value as ScreenCover['variant'] })}
              className="modern-input"
            >
              {VARIANTS.map((v) => (
                <option key={v.value} value={v.value}>{v.label}</option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1.5 leading-snug">
              {VARIANTS.find((v) => v.value === variant)?.hint}
            </p>
          </div>

          {variant === 'split-hero' && (
            <>
              <div>
                <label className="modern-label">Eyebrow Text</label>
                <input
                  type="text"
                  value={c.eyebrow || ''}
                  onChange={(e) => update({ eyebrow: e.target.value || undefined })}
                  placeholder="e.g. NEW MANAGER ESSENTIALS"
                  className="modern-input"
                />
              </div>

              <div>
                <label className="modern-label">CTA Button Label</label>
                <input
                  type="text"
                  value={c.ctaLabel || ''}
                  onChange={(e) => update({ ctaLabel: e.target.value || undefined })}
                  placeholder="e.g. Start Course"
                  className="modern-input"
                />
                <p className="text-[11px] text-slate-500 mt-1">Visual only — bottom Continue button still navigates.</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="modern-label !mb-0">Meta Chips</label>
                  <button onClick={addChip} className="text-xs text-violet-600 hover:text-violet-700 flex items-center gap-1">
                    <Plus size={12} /> Add
                  </button>
                </div>
                <div className="space-y-2">
                  {(c.metaChips || []).map((chip, i) => (
                    <div key={i} className="flex gap-2">
                      <input
                        type="text"
                        value={chip}
                        onChange={(e) => updateChip(i, e.target.value)}
                        placeholder="e.g. 20-30 minutes"
                        className="modern-input"
                      />
                      <button onClick={() => removeChip(i)} className="p-2 text-slate-400 hover:text-red-500">
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="modern-label">Objectives Title</label>
                <input
                  type="text"
                  value={c.objectivesTitle || ''}
                  onChange={(e) => update({ objectivesTitle: e.target.value || undefined })}
                  placeholder="In This Course, You'll Learn:"
                  className="modern-input"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="modern-label !mb-0">Objectives (bullet list)</label>
                  <button onClick={addObj} className="text-xs text-violet-600 hover:text-violet-700 flex items-center gap-1">
                    <Plus size={12} /> Add
                  </button>
                </div>
                <div className="space-y-2">
                  {(c.objectives || []).map((obj, i) => (
                    <div key={i} className="flex gap-2">
                      <input
                        type="text"
                        value={obj}
                        onChange={(e) => updateObj(i, e.target.value)}
                        placeholder="e.g. When and how to give feedback"
                        className="modern-input"
                      />
                      <button onClick={() => removeObj(i)} className="p-2 text-slate-400 hover:text-red-500">
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">Floating card on hero image. Leave empty to hide.</p>
              </div>

              <div>
                <label className="modern-label">Bottom Quote (optional)</label>
                <textarea
                  value={c.quote || ''}
                  onChange={(e) => update({ quote: e.target.value || undefined })}
                  rows={2}
                  placeholder="Great feedback isn't about pointing out mistakes."
                  className="modern-input resize-none"
                />
              </div>

              <div>
                <label className="modern-label">Quote Highlight (gold accent)</label>
                <input
                  type="text"
                  value={c.quoteHighlight || ''}
                  onChange={(e) => update({ quoteHighlight: e.target.value || undefined })}
                  placeholder="It's about unlocking potential."
                  className="modern-input"
                />
              </div>

              <div>
                <label className="modern-label">Accent Color Override</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={c.accentColor || '#d4a14a'}
                    onChange={(e) => update({ accentColor: e.target.value })}
                    className="w-10 h-10 rounded-lg cursor-pointer border border-slate-200"
                  />
                  <input
                    type="text"
                    value={c.accentColor || ''}
                    onChange={(e) => update({ accentColor: e.target.value || undefined })}
                    placeholder="Leave empty to use theme accent"
                    className="modern-input"
                  />
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
