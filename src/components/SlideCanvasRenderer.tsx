import { useRef, useState, useEffect, useLayoutEffect } from 'react';
import type { SlideCanvasBlockData, SlideCanvasElement } from '@/models/types';

interface Props {
  data: SlideCanvasBlockData;
  /** Called when the user clicks an element. Authoring tool uses this to open an inline editor. */
  onElementClick?: (elementId: string) => void;
  /** ID of the currently-selected element (highlighted with a ring) */
  selectedElementId?: string;
  /** Called when text is edited in place. */
  onTextChange?: (elementId: string, newText: string) => void;
  /** When true, double-click enters text edit mode */
  editable?: boolean;
}

const REFERENCE_HEIGHT = 720; // virtual slide height we use to scale font sizes (matches a 1280x720 slide)

export function SlideCanvasRenderer({ data, onElementClick, selectedElementId, onTextChange, editable }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  // The slide is rendered at a fixed virtual size and we scale via transform/CSS
  // Compute scale based on container width so font sizes scale correctly.
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const referenceWidth = data.aspectRatio === '4:3' ? (REFERENCE_HEIGHT * 4) / 3 : (REFERENCE_HEIGHT * 16) / 9;
      setScale(w / referenceWidth);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [data.aspectRatio]);

  const sortedElements = [...(data.elements || [])].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
  const aspectPaddingTop = data.aspectRatio === '4:3' ? '75%' : '56.25%';

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden rounded-lg shadow-md ring-1 ring-slate-200"
      style={{ paddingTop: aspectPaddingTop, backgroundColor: data.backgroundColor || '#ffffff' }}
    >
      <div className="absolute inset-0">
        {sortedElements.map((el) => (
          <SlideElement
            key={el.id}
            element={el}
            scale={scale}
            selected={selectedElementId === el.id}
            editable={!!editable}
            onClick={onElementClick}
            onTextChange={onTextChange}
          />
        ))}
      </div>
    </div>
  );
}

function SlideElement({
  element,
  scale,
  selected,
  editable,
  onClick,
  onTextChange,
}: {
  element: SlideCanvasElement;
  scale: number;
  selected: boolean;
  editable: boolean;
  onClick?: (id: string) => void;
  onTextChange?: (id: string, newText: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState('');

  useEffect(() => {
    if (editing) setDraftText(element.text || '');
  }, [editing, element.text]);

  const style: React.CSSProperties = {
    position: 'absolute',
    left: `${element.x}%`,
    top: `${element.y}%`,
    width: `${element.width}%`,
    height: `${element.height}%`,
    zIndex: element.zIndex ?? 0,
    cursor: onClick ? 'pointer' : 'default',
    outline: selected ? '2px solid #3b82f6' : 'none',
    outlineOffset: selected ? '2px' : 0,
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!editing) onClick?.(element.id);
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    if (!editable) return;
    if (element.kind !== 'text' && element.kind !== 'shape') return;
    e.stopPropagation();
    setEditing(true);
  };

  const commitEdit = () => {
    setEditing(false);
    if (onTextChange && draftText !== element.text) {
      onTextChange(element.id, draftText);
    }
  };

  if (element.kind === 'image') {
    return (
      <div style={style} onClick={handleClick} className="hover:ring-2 hover:ring-blue-300 transition-all">
        {element.url ? (
          <img
            src={element.url}
            alt={element.altText || ''}
            className="w-full h-full object-contain"
            draggable={false}
          />
        ) : (
          <div className="w-full h-full bg-slate-100 flex items-center justify-center text-xs text-slate-400">
            [image]
          </div>
        )}
      </div>
    );
  }

  if (element.kind === 'shape') {
    return (
      <div
        style={{
          ...style,
          backgroundColor: element.fillColor || 'transparent',
          borderRadius: element.shapeType === 'roundRect' ? '12px' : element.shapeType === 'ellipse' ? '50%' : '0',
        }}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        className="hover:ring-2 hover:ring-blue-300 transition-all"
      >
        {element.text && !editing && (
          <div className="w-full h-full flex items-center justify-center px-2 text-center">
            <ParagraphText element={element} scale={scale} />
          </div>
        )}
        {editing && (
          <textarea
            autoFocus
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => { if (e.key === 'Escape') { setEditing(false); } if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) commitEdit(); }}
            className="w-full h-full bg-white/95 p-1 text-center resize-none outline-none border-2 border-blue-500 rounded"
            style={{ fontSize: 14 * scale }}
          />
        )}
      </div>
    );
  }

  // Text element
  return (
    <div
      style={style}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      className="hover:ring-2 hover:ring-blue-300 transition-all"
    >
      {editing ? (
        <textarea
          autoFocus
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={(e) => { if (e.key === 'Escape') { setEditing(false); } if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) commitEdit(); }}
          className="w-full h-full bg-white/95 p-1 resize-none outline-none border-2 border-blue-500 rounded"
          style={{ fontSize: 14 * scale, fontFamily: element.fontFamily || 'inherit' }}
        />
      ) : (
        <ParagraphText element={element} scale={scale} />
      )}
    </div>
  );
}

function ParagraphText({ element, scale }: { element: SlideCanvasElement; scale: number }) {
  const paragraphs = element.paragraphs && element.paragraphs.length > 0
    ? element.paragraphs
    : [{ text: element.text || '', bold: false, fontSize: 14, bullet: false, numbered: false, level: 0 }];

  return (
    <div
      className="w-full h-full overflow-hidden"
      style={{ fontFamily: element.fontFamily || 'inherit', lineHeight: 1.2 }}
    >
      {paragraphs.map((p, i) => {
        const fs = (p.fontSize || 14) * scale;
        const indent = (p.level || 0) * 14 * scale;
        return (
          <div
            key={i}
            style={{
              fontWeight: p.bold ? 700 : 400,
              fontSize: `${fs}px`,
              paddingLeft: indent,
              color: p.color || '#0f172a',
              textAlign: p.align || 'left',
              display: 'flex',
              gap: 4,
            }}
          >
            {p.bullet && <span style={{ flexShrink: 0 }}>•</span>}
            {p.numbered && <span style={{ flexShrink: 0 }}>{i + 1}.</span>}
            <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', flex: 1 }}>{p.text}</span>
          </div>
        );
      })}
    </div>
  );
}
