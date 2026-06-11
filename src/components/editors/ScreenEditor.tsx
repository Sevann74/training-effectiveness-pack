import type { Screen, SlideCanvasBlockData } from '@/models/types';
import { useProjectStore } from '@/store/useProjectStore';
import { v4 as uuid } from 'uuid';
import { Plus, Trash2, GripVertical } from 'lucide-react';
import type { BlockType } from '@/models/types';
import { SlideCanvasEditor } from './SlideCanvasEditor';
import { AssetPicker } from '@/components/AssetPicker';
import { BackgroundEditor } from './BackgroundEditor';
import { GatingEditor } from './GatingEditor';
import { QuizQuestionsEditor } from './QuizQuestionsEditor';
import { CoverEditor } from './CoverEditor';

interface Props {
  screen: Screen;
}

// Block type options for the "Add Block" menu
const BLOCK_OPTIONS: { type: BlockType; label: string }[] = [
  { type: 'heading', label: 'Heading' },
  { type: 'paragraph', label: 'Paragraph' },
  { type: 'bulletList', label: 'Bullet List' },
  { type: 'numberedList', label: 'Numbered List' },
  { type: 'image', label: 'Image' },
  { type: 'callout', label: 'Callout' },
  { type: 'warning', label: 'Warning' },
  { type: 'note', label: 'Note' },
  { type: 'accordion', label: 'Accordion' },
  { type: 'tabs', label: 'Tabs' },
  { type: 'cards', label: 'Cards / Flip Cards' },
  { type: 'steps', label: 'Process Steps' },
  { type: 'table', label: 'Table' },
];

function getDefaultData(type: BlockType): Record<string, unknown> {
  switch (type) {
    case 'heading': return { level: 2, text: '' };
    case 'paragraph': return { text: '' };
    case 'bulletList': return { items: [''] };
    case 'numberedList': return { items: [''] };
    case 'image': return { url: '', altText: '', position: 'center' };
    case 'callout': return { variant: 'info', title: '', text: '' };
    case 'warning': return { variant: 'warning', title: 'Warning', text: '' };
    case 'note': return { variant: 'note', title: 'Note', text: '' };
    case 'accordion': return { items: [{ title: '', content: '' }] };
    case 'tabs': return { items: [{ label: 'Tab 1', content: '' }] };
    case 'cards': return { items: [{ front: '', back: '' }] };
    case 'steps': return { items: [{ title: '', description: '' }] };
    case 'table': return { headers: ['Column 1', 'Column 2'], rows: [['', '']] };
    default: return { text: '' };
  }
}

export function ScreenEditor({ screen }: Props) {
  const { addBlock, updateBlock, deleteBlock } = useProjectStore();

  // Slide-type screens get a dedicated faithful canvas editor (no block chrome)
  if (screen.type === 'slide') {
    const canvasBlock = screen.blocks.find((b) => b.type === 'slideCanvas');
    if (canvasBlock) {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Speaker Notes</label>
            <textarea
              value={screen.notes || ''}
              onChange={(e) => useProjectStore.getState().updateScreen(screen.id, { notes: e.target.value })}
              rows={2}
              className="w-full text-sm px-3 py-2 border border-border rounded-md resize-none bg-muted/30"
              placeholder="Notes for this screen (not shown to learner)..."
            />
          </div>
          <SlideCanvasEditor
            data={canvasBlock.data as unknown as SlideCanvasBlockData}
            onUpdate={(d) => updateBlock(screen.id, canvasBlock.id, d as unknown as Record<string, unknown>)}
          />
        </div>
      );
    }
  }

  const handleAddBlock = (type: BlockType) => {
    addBlock(screen.id, {
      id: uuid(),
      type,
      data: getDefaultData(type),
    });
  };

  return (
    <div className="space-y-4">
      {/* Background Editor */}
      <BackgroundEditor
        background={screen.background}
        onChange={(bg) => useProjectStore.getState().updateScreen(screen.id, { background: bg })}
        isTitleScreen={screen.type === 'title'}
      />

      {/* Cover/Hero Editor (title screens only) */}
      {screen.type === 'title' && (
        <CoverEditor
          cover={screen.cover}
          onChange={(cover) => useProjectStore.getState().updateScreen(screen.id, { cover })}
        />
      )}

      {/* Gating Editor */}
      <GatingEditor
        gating={screen.gating}
        onChange={(gating) => useProjectStore.getState().updateScreen(screen.id, { gating })}
        screenType={screen.type}
      />

      {/* Notes field */}
      <div>
        <label className="block text-xs font-medium text-muted-foreground mb-1">Speaker Notes / Instructions</label>
        <textarea
          value={screen.notes || ''}
          onChange={(e) => useProjectStore.getState().updateScreen(screen.id, { notes: e.target.value })}
          rows={2}
          className="w-full text-sm px-3 py-2 border border-border rounded-md resize-none bg-muted/30 placeholder:text-muted-foreground"
          placeholder="Notes for this screen (not shown to learner)..."
        />
      </div>

      {/* Quiz Questions Editor (only for quiz screens) */}
      {(screen.type === 'finalQuiz' || screen.type === 'knowledgeCheck') && (
        <QuizQuestionsEditor
          questions={screen.quizQuestions || []}
          onChange={(quizQuestions) => useProjectStore.getState().updateScreen(screen.id, { quizQuestions })}
        />
      )}

      {/* Blocks */}
      {screen.blocks.map((block) => (
        <div key={block.id} className="bg-white border border-border rounded-lg shadow-sm">
          <div className="flex items-center justify-between px-3 py-2 border-b border-border/50 bg-muted/30 rounded-t-lg">
            <div className="flex items-center gap-2">
              <GripVertical size={14} className="text-muted-foreground/50 cursor-grab" />
              <span className="text-xs font-medium text-muted-foreground uppercase">{block.type}</span>
            </div>
            <button
              onClick={() => deleteBlock(screen.id, block.id)}
              className="p-1 hover:bg-destructive/10 rounded"
            >
              <Trash2 size={14} className="text-destructive/60" />
            </button>
          </div>
          <div className="p-4">
            <BlockEditor
              screenId={screen.id}
              blockId={block.id}
              type={block.type}
              data={block.data}
              onUpdate={(data) => updateBlock(screen.id, block.id, data)}
            />
          </div>
        </div>
      ))}

      {/* Add Block */}
      <div className="border-2 border-dashed border-border rounded-lg p-4">
        <div className="flex flex-wrap gap-2 justify-center">
          {BLOCK_OPTIONS.map((opt) => (
            <button
              key={opt.type}
              onClick={() => handleAddBlock(opt.type)}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-muted/50 hover:bg-muted rounded-md transition-colors"
            >
              <Plus size={12} />
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// --- Individual Block Editors ---

interface BlockEditorProps {
  screenId: string;
  blockId: string;
  type: BlockType;
  data: Record<string, unknown>;
  onUpdate: (data: Record<string, unknown>) => void;
}

function BlockEditor({ type, data, onUpdate }: BlockEditorProps) {
  switch (type) {
    case 'heading':
      return (
        <div className="space-y-2">
          <select
            value={(data.level as number) || 2}
            onChange={(e) => onUpdate({ level: Number(e.target.value) })}
            className="text-xs px-2 py-1 border border-border rounded"
          >
            <option value={1}>H1</option>
            <option value={2}>H2</option>
            <option value={3}>H3</option>
          </select>
          <input
            type="text"
            value={(data.text as string) || ''}
            onChange={(e) => onUpdate({ text: e.target.value })}
            className="w-full text-lg font-bold px-2 py-1 border border-border rounded-md"
            placeholder="Heading text..."
          />
        </div>
      );

    case 'paragraph':
      return (
        <textarea
          value={(data.text as string) || ''}
          onChange={(e) => onUpdate({ text: e.target.value })}
          rows={4}
          className="w-full text-sm px-3 py-2 border border-border rounded-md resize-y"
          placeholder="Enter paragraph text..."
        />
      );

    case 'bulletList':
    case 'numberedList':
      return <ListEditor items={(data.items as string[]) || ['']} onUpdate={(items) => onUpdate({ items })} ordered={type === 'numberedList'} />;

    case 'image':
      return (
        <div className="space-y-3">
          <AssetPicker
            value={(data.assetId as string) || (data.url as string) || ''}
            onChange={(assetId) => onUpdate({ assetId, url: undefined })}
            onUrlChange={(url) => onUpdate({ url, assetId: undefined })}
            label="Image"
            accept="image/*"
            showUrlOption={true}
          />
          <input
            type="text"
            value={(data.altText as string) || ''}
            onChange={(e) => onUpdate({ altText: e.target.value })}
            className="w-full text-sm px-3 py-2 border border-border rounded-md"
            placeholder="Alt text (required for accessibility)"
          />
          <input
            type="text"
            value={(data.caption as string) || ''}
            onChange={(e) => onUpdate({ caption: e.target.value })}
            className="w-full text-sm px-3 py-2 border border-border rounded-md"
            placeholder="Caption (optional)"
          />
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Width</label>
            <select
              value={(data.width as string) || 'normal'}
              onChange={(e) => onUpdate({ width: e.target.value })}
              className="w-full text-sm px-2 py-1.5 border border-border rounded-md"
            >
              <option value="narrow">Narrow (50%)</option>
              <option value="normal">Normal (70%)</option>
              <option value="wide">Wide (90%)</option>
              <option value="full-bleed">Full Bleed (100%)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Alignment</label>
            <select
              value={(data.align as string) || 'center'}
              onChange={(e) => onUpdate({ align: e.target.value })}
              className="w-full text-sm px-2 py-1.5 border border-border rounded-md"
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Padding (px)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={(data.padding as number) || 0}
              onChange={(e) => onUpdate({ padding: Number(e.target.value) })}
              className="w-full text-sm px-2 py-1.5 border border-border rounded-md"
            />
          </div>
        </div>
      );

    case 'video':
      return (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Embed Code (YouTube, Vimeo, etc.)</label>
            <textarea
              value={(data.embedCode as string) || (data.text as string) || ''}
              onChange={(e) => onUpdate({ embedCode: e.target.value, text: undefined, url: undefined, assetId: undefined })}
              rows={4}
              className="w-full text-xs font-mono px-3 py-2 border border-border rounded-md resize-y"
              placeholder='Paste the full <iframe ...></iframe> embed code here'
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Or Video URL / Uploaded File</label>
            <AssetPicker
              value={(data.assetId as string) || (data.url as string) || ''}
              onChange={(assetId) => onUpdate({ assetId, url: undefined, embedCode: undefined })}
              onUrlChange={(url) => onUpdate({ url, assetId: undefined, embedCode: undefined })}
              label="Video"
              accept="video/*"
              showUrlOption={true}
            />
          </div>
          <input
            type="text"
            value={(data.altText as string) || ''}
            onChange={(e) => onUpdate({ altText: e.target.value })}
            className="w-full text-sm px-3 py-2 border border-border rounded-md"
            placeholder="Caption / description (optional)"
          />
        </div>
      );

    case 'callout':
    case 'warning':
    case 'note':
      return (
        <div className="space-y-2">
          <div className="flex gap-2">
            <select
              value={(data.variant as string) || 'info'}
              onChange={(e) => onUpdate({ variant: e.target.value })}
              className="text-xs px-2 py-1 border border-border rounded"
            >
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="note">Note</option>
              <option value="tip">Tip</option>
              <option value="important">Important</option>
            </select>
            <input
              type="text"
              value={(data.title as string) || ''}
              onChange={(e) => onUpdate({ title: e.target.value })}
              className="flex-1 text-sm px-2 py-1 border border-border rounded-md font-medium"
              placeholder="Title (optional)"
            />
          </div>
          <textarea
            value={(data.text as string) || ''}
            onChange={(e) => onUpdate({ text: e.target.value })}
            rows={3}
            className="w-full text-sm px-3 py-2 border border-border rounded-md resize-y"
            placeholder="Callout content..."
          />
        </div>
      );

    case 'accordion':
    case 'tabs':
      return <KeyValueListEditor items={(data.items as { title?: string; label?: string; content: string }[]) || []} onUpdate={(items) => onUpdate({ items })} keyLabel={type === 'tabs' ? 'Label' : 'Title'} keyField={type === 'tabs' ? 'label' : 'title'} />;

    case 'cards':
      return <CardEditor items={(data.items as { front: string; back: string }[]) || []} onUpdate={(items) => onUpdate({ items })} />;

    case 'steps':
      return <StepsEditor items={(data.items as { title: string; description: string }[]) || []} onUpdate={(items) => onUpdate({ items })} />;

    case 'table':
      return (
        <div className="text-xs text-muted-foreground italic">
          Table editor coming soon. Use JSON export to edit table data.
        </div>
      );

    default:
      return (
        <textarea
          value={(data.text as string) || ''}
          onChange={(e) => onUpdate({ text: e.target.value })}
          rows={3}
          className="w-full text-sm px-3 py-2 border border-border rounded-md resize-y"
          placeholder="Content..."
        />
      );
  }
}

// --- Reusable Sub-Editors ---

function ListEditor({ items, onUpdate, ordered }: { items: string[]; onUpdate: (items: string[]) => void; ordered: boolean }) {
  const updateItem = (idx: number, value: string) => {
    const newItems = [...items];
    newItems[idx] = value;
    onUpdate(newItems);
  };
  const addItem = () => onUpdate([...items, '']);
  const removeItem = (idx: number) => onUpdate(items.filter((_, i) => i !== idx));

  return (
    <div className="space-y-1">
      {items.map((item, idx) => (
        <div key={idx} className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground w-5 text-right">{ordered ? `${idx + 1}.` : '•'}</span>
          <input
            type="text"
            value={item}
            onChange={(e) => updateItem(idx, e.target.value)}
            className="flex-1 text-sm px-2 py-1 border border-border rounded"
            placeholder="List item..."
          />
          {items.length > 1 && (
            <button onClick={() => removeItem(idx)} className="p-1 hover:bg-destructive/10 rounded">
              <Trash2 size={12} className="text-destructive/60" />
            </button>
          )}
        </div>
      ))}
      <button onClick={addItem} className="text-xs text-primary hover:underline flex items-center gap-1 mt-1">
        <Plus size={12} /> Add item
      </button>
    </div>
  );
}

function KeyValueListEditor({ items, onUpdate, keyLabel, keyField }: {
  items: Record<string, string>[];
  onUpdate: (items: Record<string, string>[]) => void;
  keyLabel: string;
  keyField: string;
}) {
  const updateItem = (idx: number, field: string, value: string) => {
    const newItems = [...items];
    newItems[idx] = { ...newItems[idx], [field]: value };
    onUpdate(newItems);
  };
  const addItem = () => onUpdate([...items, { [keyField]: '', content: '' }]);
  const removeItem = (idx: number) => onUpdate(items.filter((_, i) => i !== idx));

  return (
    <div className="space-y-3">
      {items.map((item, idx) => (
        <div key={idx} className="border border-border rounded-md p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-muted-foreground font-medium">{keyLabel} {idx + 1}</span>
            {items.length > 1 && (
              <button onClick={() => removeItem(idx)} className="p-1 hover:bg-destructive/10 rounded">
                <Trash2 size={12} className="text-destructive/60" />
              </button>
            )}
          </div>
          <input
            type="text"
            value={item[keyField] || ''}
            onChange={(e) => updateItem(idx, keyField, e.target.value)}
            className="w-full text-sm px-2 py-1 border border-border rounded font-medium"
            placeholder={`${keyLabel}...`}
          />
          <textarea
            value={item.content || ''}
            onChange={(e) => updateItem(idx, 'content', e.target.value)}
            rows={3}
            className="w-full text-sm px-2 py-1 border border-border rounded resize-y"
            placeholder="Content..."
          />
        </div>
      ))}
      <button onClick={addItem} className="text-xs text-primary hover:underline flex items-center gap-1">
        <Plus size={12} /> Add {keyLabel.toLowerCase()}
      </button>
    </div>
  );
}

function CardEditor({ items, onUpdate }: { items: { front: string; back: string }[]; onUpdate: (items: { front: string; back: string }[]) => void }) {
  const updateItem = (idx: number, field: 'front' | 'back', value: string) => {
    const newItems = [...items];
    newItems[idx] = { ...newItems[idx], [field]: value };
    onUpdate(newItems);
  };
  const addItem = () => onUpdate([...items, { front: '', back: '' }]);
  const removeItem = (idx: number) => onUpdate(items.filter((_, i) => i !== idx));

  return (
    <div className="space-y-3">
      {items.map((item, idx) => (
        <div key={idx} className="border border-border rounded-md p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-muted-foreground font-medium">Card {idx + 1}</span>
            {items.length > 1 && (
              <button onClick={() => removeItem(idx)} className="p-1 hover:bg-destructive/10 rounded">
                <Trash2 size={12} className="text-destructive/60" />
              </button>
            )}
          </div>
          <input
            type="text"
            value={item.front}
            onChange={(e) => updateItem(idx, 'front', e.target.value)}
            className="w-full text-sm px-2 py-1 border border-border rounded"
            placeholder="Front (term, title, question)..."
          />
          <textarea
            value={item.back}
            onChange={(e) => updateItem(idx, 'back', e.target.value)}
            rows={2}
            className="w-full text-sm px-2 py-1 border border-border rounded resize-y"
            placeholder="Back (definition, details, answer)..."
          />
        </div>
      ))}
      <button onClick={addItem} className="text-xs text-primary hover:underline flex items-center gap-1">
        <Plus size={12} /> Add card
      </button>
    </div>
  );
}

function StepsEditor({ items, onUpdate }: { items: { title: string; description: string }[]; onUpdate: (items: { title: string; description: string }[]) => void }) {
  const updateItem = (idx: number, field: 'title' | 'description', value: string) => {
    const newItems = [...items];
    newItems[idx] = { ...newItems[idx], [field]: value };
    onUpdate(newItems);
  };
  const addItem = () => onUpdate([...items, { title: '', description: '' }]);
  const removeItem = (idx: number) => onUpdate(items.filter((_, i) => i !== idx));

  return (
    <div className="space-y-3">
      {items.map((item, idx) => (
        <div key={idx} className="flex gap-3 items-start">
          <div className="w-7 h-7 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0 mt-1">
            {idx + 1}
          </div>
          <div className="flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={item.title}
                onChange={(e) => updateItem(idx, 'title', e.target.value)}
                className="flex-1 text-sm px-2 py-1 border border-border rounded font-medium"
                placeholder="Step title..."
              />
              {items.length > 1 && (
                <button onClick={() => removeItem(idx)} className="p-1 hover:bg-destructive/10 rounded">
                  <Trash2 size={12} className="text-destructive/60" />
                </button>
              )}
            </div>
            <textarea
              value={item.description}
              onChange={(e) => updateItem(idx, 'description', e.target.value)}
              rows={2}
              className="w-full text-sm px-2 py-1 border border-border rounded resize-y"
              placeholder="Step description..."
            />
          </div>
        </div>
      ))}
      <button onClick={addItem} className="text-xs text-primary hover:underline flex items-center gap-1 ml-10">
        <Plus size={12} /> Add step
      </button>
    </div>
  );
}
