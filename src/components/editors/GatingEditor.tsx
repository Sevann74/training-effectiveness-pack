import { useState } from 'react';
import type { ScreenGating } from '@/models/types';
import { ChevronDown, ChevronRight, Lock, CheckCircle } from 'lucide-react';

interface Props {
  gating?: ScreenGating;
  onChange: (gating: ScreenGating | undefined) => void;
  screenType: string;
}

const DEFAULT_GATING: ScreenGating = {
  enabled: false,
  type: 'interaction-complete',
  message: 'Complete all interactions to continue',
};

export function GatingEditor({ gating, onChange, screenType }: Props) {
  const [expanded, setExpanded] = useState(!!gating?.enabled);
  const config = { ...DEFAULT_GATING, ...gating };

  const update = (patch: Partial<ScreenGating>) => {
    onChange({ ...config, ...patch });
  };

  const toggleEnabled = () => {
    if (config.enabled) {
      onChange(undefined);
    } else {
      onChange({ ...DEFAULT_GATING, enabled: true });
    }
  };

  const gatingOptions: { value: ScreenGating['type']; label: string; description: string; supportedTypes?: string[] }[] = [
    {
      value: 'all-revealed',
      label: 'All Revealed',
      description: 'User must reveal all accordion/tabs items',
      supportedTypes: ['accordion', 'tabs'],
    },
    {
      value: 'all-clicked',
      label: 'All Clicked',
      description: 'User must click all cards/hotspots',
      supportedTypes: ['flipCards', 'hotspot', 'clickReveal'],
    },
    {
      value: 'interaction-complete',
      label: 'Interaction Complete',
      description: 'User must complete the interaction',
    },
    {
      value: 'video-watched',
      label: 'Video Watched',
      description: 'User must watch the video to completion',
      supportedTypes: ['video'],
    },
    {
      value: 'quiz-passed',
      label: 'Quiz Passed',
      description: 'User must pass the quiz',
      supportedTypes: ['knowledgeCheck', 'finalQuiz'],
    },
  ];

  const relevantOptions = gatingOptions.filter(
    (opt) => !opt.supportedTypes || opt.supportedTypes.includes(screenType)
  );

  return (
    <div className="bg-white border border-border rounded-lg overflow-hidden">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-3 py-2.5 bg-muted/30 hover:bg-muted/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <Lock size={14} className="text-muted-foreground" />
          <span className="text-xs font-semibold uppercase tracking-wide">Interaction Gating</span>
          {config.enabled && (
            <span className="text-[10px] px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded-full font-medium">
              Required
            </span>
          )}
        </div>
      </button>

      {expanded && (
        <div className="p-4 space-y-4 border-t border-border/50">
          {/* Enable Toggle */}
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">Require Completion</div>
              <div className="text-xs text-muted-foreground">Prevent advancing until requirement is met</div>
            </div>
            <button
              onClick={toggleEnabled}
              className={`relative w-11 h-6 rounded-full transition-colors ${
                config.enabled ? 'bg-primary' : 'bg-slate-300'
              }`}
            >
              <div
                className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                  config.enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {config.enabled && (
            <>
              {/* Gating Type */}
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-2">Completion Requirement</label>
                <div className="space-y-1.5">
                  {relevantOptions.map((option) => (
                    <button
                      key={option.value}
                      onClick={() => update({ type: option.value })}
                      className={`w-full text-left px-3 py-2.5 rounded-md border transition-colors ${
                        config.type === option.value
                          ? 'border-primary bg-primary/5'
                          : 'border-border hover:bg-muted/30'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <CheckCircle
                          size={16}
                          className={`mt-0.5 flex-shrink-0 ${
                            config.type === option.value ? 'text-primary' : 'text-muted-foreground'
                          }`}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium">{option.label}</div>
                          <div className="text-xs text-muted-foreground">{option.description}</div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Min Score for Quiz */}
              {config.type === 'quiz-passed' && (
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                    Minimum Score (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={config.minScore || 70}
                    onChange={(e) => update({ minScore: Number(e.target.value) })}
                    className="w-full text-sm px-3 py-1.5 border border-border rounded-md"
                  />
                </div>
              )}

              {/* Custom Message */}
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                  Message (shown when locked)
                </label>
                <input
                  type="text"
                  value={config.message || ''}
                  onChange={(e) => update({ message: e.target.value })}
                  placeholder="Complete all interactions to continue"
                  className="w-full text-sm px-3 py-1.5 border border-border rounded-md"
                />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
