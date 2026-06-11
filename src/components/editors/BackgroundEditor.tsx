import { useState } from 'react';
import type { ScreenBackground } from '@/models/types';
import { AssetPicker } from '@/components/AssetPicker';
import { ChevronDown, ChevronRight, Image as ImageIcon, Palette, Square, Layers } from 'lucide-react';

interface Props {
  background?: ScreenBackground;
  onChange: (bg: ScreenBackground) => void;
  isTitleScreen?: boolean;
}

const DEFAULT_BG: ScreenBackground = {
  type: 'none',
  color: '#0d9488',
  gradientFrom: '#0d9488',
  gradientTo: '#0ea5e9',
  overlayOpacity: 40,
  textColor: 'light',
  fullBleed: true,
  layout: 'banner',
};

export function BackgroundEditor({ background, onChange, isTitleScreen }: Props) {
  const [expanded, setExpanded] = useState(!!background && background.type !== 'none');
  const bg = { ...DEFAULT_BG, ...background };

  const update = (patch: Partial<ScreenBackground>) => {
    onChange({ ...bg, ...patch });
  };

  const typeOptions: { value: ScreenBackground['type']; label: string; icon: React.ElementType }[] = [
    { value: 'none', label: 'None', icon: Square },
    { value: 'solid', label: 'Color', icon: Palette },
    { value: 'gradient', label: 'Gradient', icon: Layers },
    { value: 'image', label: 'Image', icon: ImageIcon },
  ];

  return (
    <div className="bg-white border border-border rounded-lg overflow-hidden">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-3 py-2.5 bg-muted/30 hover:bg-muted/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <span className="text-xs font-semibold uppercase tracking-wide">Background & Cover</span>
          {bg.type !== 'none' && (
            <span className="text-[10px] px-1.5 py-0.5 bg-primary/10 text-primary rounded-full font-medium">
              {bg.type}
            </span>
          )}
        </div>
      </button>

      {expanded && (
        <div className="p-4 space-y-4 border-t border-border/50">
          {/* Type Selector */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Background Type</label>
            <div className="grid grid-cols-4 gap-1.5">
              {typeOptions.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  onClick={() => update({ type: value })}
                  className={`flex flex-col items-center gap-1 px-2 py-2.5 text-xs font-medium rounded-md border transition-colors ${
                    bg.type === value
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border hover:bg-muted/50'
                  }`}
                >
                  <Icon size={14} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Solid Color */}
          {bg.type === 'solid' && (
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Color</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={bg.color || '#0d9488'}
                  onChange={(e) => update({ color: e.target.value })}
                  className="w-12 h-9 rounded border border-border cursor-pointer"
                />
                <input
                  type="text"
                  value={bg.color || ''}
                  onChange={(e) => update({ color: e.target.value })}
                  className="flex-1 text-sm px-3 py-1.5 border border-border rounded-md font-mono"
                />
              </div>
            </div>
          )}

          {/* Gradient */}
          {bg.type === 'gradient' && (
            <>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">From</label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={bg.gradientFrom || '#0d9488'}
                    onChange={(e) => update({ gradientFrom: e.target.value })}
                    className="w-12 h-9 rounded border border-border cursor-pointer"
                  />
                  <input
                    type="text"
                    value={bg.gradientFrom || ''}
                    onChange={(e) => update({ gradientFrom: e.target.value })}
                    className="flex-1 text-sm px-3 py-1.5 border border-border rounded-md font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">To</label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={bg.gradientTo || '#0ea5e9'}
                    onChange={(e) => update({ gradientTo: e.target.value })}
                    className="w-12 h-9 rounded border border-border cursor-pointer"
                  />
                  <input
                    type="text"
                    value={bg.gradientTo || ''}
                    onChange={(e) => update({ gradientTo: e.target.value })}
                    className="flex-1 text-sm px-3 py-1.5 border border-border rounded-md font-mono"
                  />
                </div>
              </div>
              <div
                className="h-12 rounded-md border border-border"
                style={{ background: `linear-gradient(135deg, ${bg.gradientFrom} 0%, ${bg.gradientTo} 100%)` }}
              />
            </>
          )}

          {/* Image */}
          {bg.type === 'image' && (
            <>
              <AssetPicker
                value={bg.imageAssetId || bg.imageUrl || ''}
                onChange={(assetId) => update({ imageAssetId: assetId, imageUrl: undefined })}
                onUrlChange={(url) => update({ imageUrl: url, imageAssetId: undefined })}
                label="Background Image"
                accept="image/*"
                showUrlOption={true}
              />
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                  Overlay Darkness ({bg.overlayOpacity}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={80}
                  value={bg.overlayOpacity || 0}
                  onChange={(e) => update({ overlayOpacity: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
            </>
          )}

          {/* Common settings for all non-none types */}
          {bg.type !== 'none' && (
            <>
              {/* Layout */}
              {isTitleScreen && (
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1.5">Layout</label>
                  <select
                    value={bg.layout || 'banner'}
                    onChange={(e) => update({ layout: e.target.value as ScreenBackground['layout'] })}
                    className="w-full text-sm px-2 py-1.5 border border-border rounded-md"
                  >
                    <option value="banner">Banner (Top Section)</option>
                    <option value="fullscreen">Full Screen (Text Overlay)</option>
                    <option value="split-left">Split — Image Left</option>
                    <option value="split-right">Split — Image Right</option>
                  </select>
                </div>
              )}

              {/* Text Color */}
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Text Color</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => update({ textColor: 'light' })}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                      bg.textColor === 'light'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border hover:bg-muted/50'
                    }`}
                  >
                    Light (White)
                  </button>
                  <button
                    onClick={() => update({ textColor: 'dark' })}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                      bg.textColor === 'dark'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border hover:bg-muted/50'
                    }`}
                  >
                    Dark (Black)
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
