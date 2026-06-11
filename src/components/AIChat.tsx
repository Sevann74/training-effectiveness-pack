import { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  X,
  Send,
  Check,
  Trash2,
  Settings as SettingsIcon,
  KeyRound,
  AlertCircle,
  Loader2,
  Image as ImageIcon,
  FileEdit,
  ListTree,
  Wand2,
} from 'lucide-react';
import { useAIStore } from '@/store/useAIStore';
import { useProjectStore } from '@/store/useProjectStore';
import { sendUserMessage, acceptSuggestion, rejectSuggestion } from '@/services/ai/agent';

const QUICK_PROMPTS = [
  { icon: FileEdit, label: 'Condense the current screen', prompt: 'Read the currently selected screen and condense the longest text block while preserving all meaning.' },
  { icon: ListTree, label: 'Make this screen more digestible', prompt: 'Restructure dense paragraphs on the currently selected screen into bullets, callouts, or an accordion — without adding new content.' },
  { icon: ImageIcon, label: 'Generate a hero image for this screen', prompt: 'Generate an editorial illustration that visually supports the currently selected screen and set it as the background.' },
  { icon: Wand2, label: 'Suggest light improvements course-wide', prompt: 'Scan all screens. Propose a small number of high-impact light edits (condensing, tone) without adding new content. Wait for me to accept each.' },
];

export function AIChat() {
  const { open, setOpen, messages, isThinking, mode, setMode, suggestions, clearChat, settings } = useAIStore();
  const project = useProjectStore((s) => s.project);
  const selectedScreenId = useProjectStore((s) => s.selectedScreenId);
  const [input, setInput] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && !settings.apiKey) setShowSettings(true);
  }, [open, settings.apiKey]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, suggestions.length, isThinking]);

  if (!open) return null;

  const pendingSuggestions = suggestions.filter((s) => s.status === 'pending');
  const selectedScreen = project?.screens.find((s) => s.id === selectedScreenId);

  const handleSend = (text?: string) => {
    const t = (text ?? input).trim();
    if (!t || isThinking) return;
    setInput('');
    const ctx = selectedScreen
      ? `\n\n(Context: the currently selected screen in the editor is id="${selectedScreen.id}", title="${selectedScreen.title}", type="${selectedScreen.type}".)`
      : '';
    void sendUserMessage(t + ctx);
  };

  return (
    <div className="fixed inset-y-0 right-0 z-40 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl flex flex-col">
      {/* Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100 flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center">
            <Sparkles size={16} className="text-white" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900 leading-tight">AI Assistant</div>
            <div className="text-[11px] text-slate-500 leading-tight">Content polish · images · restructure</div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowSettings((v) => !v)}
            className={`p-2 rounded-lg hover:bg-slate-100 transition-colors ${showSettings ? 'bg-slate-100' : ''}`}
            title="AI settings"
          >
            <SettingsIcon size={16} className="text-slate-600" />
          </button>
          <button
            onClick={() => clearChat()}
            className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
            title="Clear chat"
          >
            <Trash2 size={16} className="text-slate-600" />
          </button>
          <button
            onClick={() => setOpen(false)}
            className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
            title="Close"
          >
            <X size={16} className="text-slate-600" />
          </button>
        </div>
      </div>

      {/* Mode toggle */}
      <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Mode</div>
        <div className="flex bg-slate-100 rounded-lg p-0.5">
          <button
            onClick={() => setMode('suggest')}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
              mode === 'suggest' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Suggest
          </button>
          <button
            onClick={() => setMode('auto')}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
              mode === 'auto' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Auto-apply
          </button>
        </div>
      </div>

      {/* Settings panel */}
      {showSettings && <SettingsPanel onClose={() => setShowSettings(false)} />}

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-slate-50">
        {messages.length === 0 && pendingSuggestions.length === 0 && !showSettings && (
          <div className="space-y-3">
            <div className="bg-white rounded-xl p-4 border border-slate-200">
              <div className="text-sm text-slate-700 leading-relaxed">
                I help refine your existing course — <strong>I won't invent new content</strong>. I can condense, rephrase, restructure into digestible blocks, and generate illustrative images.
              </div>
            </div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1">Quick actions</div>
            <div className="space-y-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q.label}
                  onClick={() => handleSend(q.prompt)}
                  disabled={!settings.apiKey || isThinking}
                  className="w-full flex items-center gap-3 px-3 py-2.5 bg-white rounded-lg border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all text-left disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <q.icon size={16} className="text-violet-600 flex-shrink-0" />
                  <span className="text-sm text-slate-700">{q.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => {
          if (m.role === 'tool') return null; // hide raw tool outputs
          if (m.role === 'user') {
            return (
              <div key={m.id} className="flex justify-end">
                <div className="max-w-[85%] px-3.5 py-2 rounded-2xl bg-slate-900 text-white text-sm whitespace-pre-wrap">
                  {m.content}
                </div>
              </div>
            );
          }
          // assistant
          const hidden = !m.content && m.toolCalls && m.toolCalls.length > 0;
          if (hidden) {
            return (
              <div key={m.id} className="text-[11px] text-slate-500 italic px-1">
                Working on {m.toolCalls!.length} action{m.toolCalls!.length > 1 ? 's' : ''}…
              </div>
            );
          }
          return (
            <div key={m.id} className="flex">
              <div className={`max-w-[90%] px-3.5 py-2 rounded-2xl text-sm whitespace-pre-wrap border ${
                m.error ? 'bg-red-50 border-red-200 text-red-700' : 'bg-white border-slate-200 text-slate-800'
              }`}>
                {m.error && <AlertCircle size={14} className="inline-block mr-1.5 -mt-0.5" />}
                {m.content}
              </div>
            </div>
          );
        })}

        {/* Pending suggestion cards */}
        {pendingSuggestions.map((s) => (
          <SuggestionCard key={s.id} suggestion={s} />
        ))}

        {isThinking && (
          <div className="flex items-center gap-2 text-slate-500 text-sm px-1">
            <Loader2 size={14} className="animate-spin" />
            Thinking…
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-slate-100 px-3 py-3 flex-shrink-0 bg-white">
        {!settings.apiKey && (
          <div className="mb-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 flex items-center gap-2">
            <KeyRound size={14} />
            Add your OpenAI API key in settings to start.
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={selectedScreen ? `Ask about “${selectedScreen.title}”…` : 'Ask me to refine your course…'}
            rows={2}
            className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-400"
            disabled={isThinking}
          />
          <button
            onClick={() => handleSend()}
            disabled={isThinking || !input.trim() || !settings.apiKey}
            className="p-2.5 rounded-lg bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title="Send"
          >
            <Send size={16} />
          </button>
        </div>
        <div className="mt-1.5 text-[10px] text-slate-400 text-center">
          {mode === 'suggest' ? 'Changes need your approval before applying.' : 'Changes apply immediately.'}
        </div>
      </div>
    </div>
  );
}

function SuggestionCard({ suggestion }: { suggestion: ReturnType<typeof useAIStore.getState>['suggestions'][number] }) {
  const [busy, setBusy] = useState(false);
  const args = suggestion.args as any;

  const onAccept = async () => {
    setBusy(true);
    try { await acceptSuggestion(suggestion.id); } finally { setBusy(false); }
  };

  return (
    <div className="bg-white border border-violet-200 rounded-xl shadow-sm overflow-hidden">
      <div className="px-3 py-2 bg-violet-50 border-b border-violet-200 flex items-center gap-2">
        <Sparkles size={13} className="text-violet-600" />
        <span className="text-[11px] font-bold uppercase tracking-wider text-violet-700">Suggested change</span>
      </div>
      <div className="px-3 py-3 space-y-2">
        <div className="text-sm text-slate-800">{suggestion.description}</div>

        {/* Lightweight diff/preview */}
        {suggestion.tool === 'rewrite_block_text' && (
          <div className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-700 whitespace-pre-wrap leading-relaxed">
            {args.newText}
          </div>
        )}
        {suggestion.tool === 'restructure_paragraph_to_blocks' && (
          <div className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-700 space-y-1.5">
            {(args.newBlocks as any[]).map((b, i) => (
              <div key={i} className="flex gap-2">
                <span className="text-[10px] font-bold uppercase text-violet-600 mt-0.5 flex-shrink-0">{b.type}</span>
                <span className="leading-relaxed">
                  {b.text || (b.items && b.items.join(' · ')) || (b.accordionItems && b.accordionItems.map((a: any) => a.title).join(' · '))}
                </span>
              </div>
            ))}
          </div>
        )}
        {suggestion.tool === 'generate_image_for_screen' && (
          <div className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-700 leading-relaxed">
            <div><span className="font-semibold">Prompt:</span> {args.prompt}</div>
            <div className="mt-1"><span className="font-semibold">Placement:</span> {args.placement}</div>
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <button
            onClick={onAccept}
            disabled={busy}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50"
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
            Accept
          </button>
          <button
            onClick={() => rejectSuggestion(suggestion.id)}
            disabled={busy}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <X size={13} />
            Reject
          </button>
        </div>
      </div>
    </div>
  );
}

function SettingsPanel({ onClose }: { onClose: () => void }) {
  const { settings, updateSettings } = useAIStore();
  const [key, setKey] = useState(settings.apiKey);

  return (
    <div className="border-b border-slate-100 bg-slate-50 px-4 py-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">OpenAI Settings</div>
        <button onClick={onClose} className="text-xs text-slate-500 hover:text-slate-700">Done</button>
      </div>

      <div>
        <label className="text-[11px] font-semibold text-slate-700 block mb-1">API Key</label>
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          onBlur={() => updateSettings({ apiKey: key })}
          placeholder="sk-..."
          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-400"
        />
        <div className="text-[10px] text-slate-500 mt-1">Stored locally in this browser only. Calls go directly from your machine to OpenAI.</div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[11px] font-semibold text-slate-700 block mb-1">Chat model</label>
          <select
            value={settings.model}
            onChange={(e) => updateSettings({ model: e.target.value })}
            className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
          >
            <option value="gpt-4o-mini">gpt-4o-mini (fast/cheap)</option>
            <option value="gpt-4o">gpt-4o (best quality)</option>
            <option value="gpt-4.1-mini">gpt-4.1-mini</option>
            <option value="gpt-4.1">gpt-4.1</option>
          </select>
        </div>
        <div>
          <label className="text-[11px] font-semibold text-slate-700 block mb-1">Image size</label>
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

      <div>
        <label className="text-[11px] font-semibold text-slate-700 block mb-1">Image model</label>
        <select
          value={settings.imageModel}
          onChange={(e) => updateSettings({ imageModel: e.target.value })}
          className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
        >
          <option value="gpt-image-1">gpt-image-1 (recommended)</option>
          <option value="dall-e-3">dall-e-3</option>
        </select>
        <div className="text-[10px] text-slate-500 mt-1">If image generation fails with "model does not exist", switch models here. gpt-image-1 needs a verified org.</div>
      </div>
    </div>
  );
}
