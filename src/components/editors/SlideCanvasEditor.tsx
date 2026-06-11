import { useState } from 'react';
import { SlideCanvasRenderer } from '../SlideCanvasRenderer';
import type { SlideCanvasBlockData, SlideCanvasElement } from '@/models/types';
import { Type, Image as ImageIcon, Square, Trash2, ArrowUp, ArrowDown } from 'lucide-react';

interface Props {
  data: SlideCanvasBlockData;
  onUpdate: (data: SlideCanvasBlockData) => void;
}

/**
 * Editor for slideCanvas blocks. Renders the slide as it appears to learners
 * (via SlideCanvasRenderer), and provides a properties panel for the
 * currently-selected element.
 *
 * Inline edits supported:
 *   - Click to select an element
 *   - Double-click to edit text directly on the canvas
 *   - Right-side panel: x/y/w/h, font size, bold, color, image URL, z-order
 */
export function SlideCanvasEditor({ data, onUpdate }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedElement = data.elements.find((el) => el.id === selectedId);

  const updateElement = (id: string, patch: Partial<SlideCanvasElement>) => {
    onUpdate({
      ...data,
      elements: data.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
    });
  };

  const updateTextElement = (id: string, newText: string) => {
    onUpdate({
      ...data,
      elements: data.elements.map((el) => {
        if (el.id !== id) return el;
        // Keep paragraph structure if present, but replace combined text
        const lines = newText.split('\n');
        const newParagraphs = lines.map((text, idx) => ({
          ...(el.paragraphs?.[idx] || {}),
          text,
        }));
        return { ...el, text: newText, paragraphs: newParagraphs };
      }),
    });
  };

  const deleteElement = (id: string) => {
    onUpdate({ ...data, elements: data.elements.filter((el) => el.id !== id) });
    setSelectedId(null);
  };

  const reorderElement = (id: string, direction: 'up' | 'down') => {
    const sorted = [...data.elements].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
    const idx = sorted.findIndex((el) => el.id === id);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx + 1 : idx - 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    const a = sorted[idx];
    const b = sorted[swapIdx];
    const aZ = a.zIndex ?? 0;
    const bZ = b.zIndex ?? 0;
    onUpdate({
      ...data,
      elements: data.elements.map((el) => {
        if (el.id === a.id) return { ...el, zIndex: bZ };
        if (el.id === b.id) return { ...el, zIndex: aZ };
        return el;
      }),
    });
  };

  const addElement = (kind: 'text' | 'image' | 'shape') => {
    const id = crypto.randomUUID();
    const maxZ = Math.max(0, ...data.elements.map((el) => el.zIndex ?? 0));
    const newEl: SlideCanvasElement =
      kind === 'text'
        ? { id, kind: 'text', x: 30, y: 40, width: 40, height: 15, text: 'New text', paragraphs: [{ text: 'New text', fontSize: 18 }], zIndex: maxZ + 1 }
        : kind === 'image'
        ? { id, kind: 'image', x: 30, y: 30, width: 40, height: 30, url: '', altText: '', zIndex: maxZ + 1 }
        : { id, kind: 'shape', x: 30, y: 30, width: 30, height: 20, shapeType: 'rect', fillColor: '#0d9488', zIndex: maxZ + 1 };
    onUpdate({ ...data, elements: [...data.elements, newEl] });
    setSelectedId(id);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4">
      {/* Canvas */}
      <div onClick={() => setSelectedId(null)}>
        <SlideCanvasRenderer
          data={data}
          editable
          selectedElementId={selectedId || undefined}
          onElementClick={(id) => setSelectedId(id)}
          onTextChange={updateTextElement}
        />
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>Tip:</span>
          <span>Click an element to select. Double-click text to edit.</span>
        </div>
      </div>

      {/* Properties panel */}
      <div className="bg-white border border-border rounded-lg p-3 space-y-3 self-start">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-muted-foreground uppercase">
            {selectedElement ? `${selectedElement.kind} element` : 'Add element'}
          </span>
        </div>

        {!selectedElement && (
          <div className="space-y-2">
            <button onClick={() => addElement('text')} className="w-full flex items-center gap-2 px-3 py-2 text-xs bg-muted/50 hover:bg-muted rounded">
              <Type size={14} /> Add Text
            </button>
            <button onClick={() => addElement('image')} className="w-full flex items-center gap-2 px-3 py-2 text-xs bg-muted/50 hover:bg-muted rounded">
              <ImageIcon size={14} /> Add Image
            </button>
            <button onClick={() => addElement('shape')} className="w-full flex items-center gap-2 px-3 py-2 text-xs bg-muted/50 hover:bg-muted rounded">
              <Square size={14} /> Add Shape
            </button>
          </div>
        )}

        {selectedElement && (
          <ElementProperties
            element={selectedElement}
            onUpdate={(patch) => updateElement(selectedElement.id, patch)}
            onDelete={() => deleteElement(selectedElement.id)}
            onReorder={(dir) => reorderElement(selectedElement.id, dir)}
          />
        )}
      </div>
    </div>
  );
}

function ElementProperties({
  element,
  onUpdate,
  onDelete,
  onReorder,
}: {
  element: SlideCanvasElement;
  onUpdate: (patch: Partial<SlideCanvasElement>) => void;
  onDelete: () => void;
  onReorder: (dir: 'up' | 'down') => void;
}) {
  return (
    <div className="space-y-3">
      {/* Text-specific */}
      {element.kind === 'text' && (
        <>
          <div>
            <label className="text-[10px] uppercase font-semibold text-muted-foreground">Text</label>
            <textarea
              value={element.text || ''}
              onChange={(e) => {
                const text = e.target.value;
                const lines = text.split('\n');
                const newParagraphs = lines.map((t, i) => ({
                  ...(element.paragraphs?.[i] || {}),
                  text: t,
                }));
                onUpdate({ text, paragraphs: newParagraphs });
              }}
              rows={3}
              className="w-full text-sm px-2 py-1.5 border border-border rounded resize-y mt-1"
            />
          </div>
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="text-[10px] uppercase font-semibold text-muted-foreground">Font Size</label>
              <input
                type="number"
                value={element.paragraphs?.[0]?.fontSize || 14}
                onChange={(e) => {
                  const size = Number(e.target.value);
                  onUpdate({
                    paragraphs: (element.paragraphs || []).map((p) => ({ ...p, fontSize: size })),
                  });
                }}
                className="w-full text-sm px-2 py-1 border border-border rounded mt-1"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase font-semibold text-muted-foreground">Bold</label>
              <button
                onClick={() => {
                  const isBold = element.paragraphs?.[0]?.bold;
                  onUpdate({ paragraphs: (element.paragraphs || []).map((p) => ({ ...p, bold: !isBold })) });
                }}
                className={`mt-1 w-full px-3 py-1 text-sm border rounded ${element.paragraphs?.[0]?.bold ? 'bg-primary text-white border-primary' : 'border-border'}`}
              >
                B
              </button>
            </div>
          </div>
          <div>
            <label className="text-[10px] uppercase font-semibold text-muted-foreground">Color</label>
            <input
              type="color"
              value={element.paragraphs?.[0]?.color || '#0f172a'}
              onChange={(e) => {
                onUpdate({ paragraphs: (element.paragraphs || []).map((p) => ({ ...p, color: e.target.value })) });
              }}
              className="w-full h-8 mt-1 cursor-pointer"
            />
          </div>
        </>
      )}

      {/* Image-specific */}
      {element.kind === 'image' && (
        <>
          <div>
            <label className="text-[10px] uppercase font-semibold text-muted-foreground">Image URL</label>
            <input
              type="text"
              value={element.url || ''}
              onChange={(e) => onUpdate({ url: e.target.value })}
              className="w-full text-xs px-2 py-1.5 border border-border rounded mt-1"
              placeholder="https://..."
            />
          </div>
          <div>
            <label className="text-[10px] uppercase font-semibold text-muted-foreground">Alt Text</label>
            <input
              type="text"
              value={element.altText || ''}
              onChange={(e) => onUpdate({ altText: e.target.value })}
              className="w-full text-sm px-2 py-1.5 border border-border rounded mt-1"
            />
          </div>
        </>
      )}

      {/* Shape-specific */}
      {element.kind === 'shape' && (
        <>
          <div>
            <label className="text-[10px] uppercase font-semibold text-muted-foreground">Fill Color</label>
            <input
              type="color"
              value={element.fillColor || '#0d9488'}
              onChange={(e) => onUpdate({ fillColor: e.target.value })}
              className="w-full h-8 mt-1 cursor-pointer"
            />
          </div>
        </>
      )}

      {/* Position - common */}
      <div className="border-t border-border pt-3">
        <label className="text-[10px] uppercase font-semibold text-muted-foreground block mb-1">Position (%)</label>
        <div className="grid grid-cols-2 gap-2">
          <NumInput label="X" value={element.x} onChange={(v) => onUpdate({ x: v })} />
          <NumInput label="Y" value={element.y} onChange={(v) => onUpdate({ y: v })} />
          <NumInput label="W" value={element.width} onChange={(v) => onUpdate({ width: v })} />
          <NumInput label="H" value={element.height} onChange={(v) => onUpdate({ height: v })} />
        </div>
      </div>

      {/* Z-order + delete */}
      <div className="flex gap-2 pt-2 border-t border-border">
        <button onClick={() => onReorder('up')} className="flex-1 flex items-center justify-center gap-1 text-xs px-2 py-1.5 bg-muted/50 hover:bg-muted rounded">
          <ArrowUp size={12} /> Forward
        </button>
        <button onClick={() => onReorder('down')} className="flex-1 flex items-center justify-center gap-1 text-xs px-2 py-1.5 bg-muted/50 hover:bg-muted rounded">
          <ArrowDown size={12} /> Back
        </button>
      </div>
      <button onClick={onDelete} className="w-full flex items-center justify-center gap-1 text-xs px-2 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded">
        <Trash2 size={12} /> Delete element
      </button>
    </div>
  );
}

function NumInput({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <label className="text-[10px] text-muted-foreground">{label}</label>
      <input
        type="number"
        value={Math.round(value * 100) / 100}
        step={0.5}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full text-xs px-2 py-1 border border-border rounded mt-0.5"
      />
    </div>
  );
}
