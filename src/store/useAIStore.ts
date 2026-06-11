import { create } from 'zustand';
import { v4 as uuid } from 'uuid';

export type AIMode = 'suggest' | 'auto';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  // For assistant messages with tool calls
  toolCalls?: Array<{ id: string; name: string; args: Record<string, unknown> }>;
  // For tool result messages
  toolCallId?: string;
  // UI state
  pending?: boolean;
  error?: boolean;
  createdAt: number;
}

// A proposed change the AI wants to make. In Suggest mode the user must accept it.
export interface AISuggestion {
  id: string;
  tool: string;
  description: string; // human readable summary
  args: Record<string, unknown>;
  status: 'pending' | 'accepted' | 'rejected' | 'applied' | 'failed';
  errorMessage?: string;
  createdAt: number;
}

export interface AISettings {
  apiKey: string;
  model: string;          // gpt-4o, gpt-4o-mini etc.
  imageModel: string;     // dall-e-3
  imageSize: '1024x1024' | '1792x1024' | '1024x1792';
  imageQuality: 'standard' | 'hd';
}

interface AIState {
  // Settings
  settings: AISettings;
  updateSettings: (updates: Partial<AISettings>) => void;

  // UI
  open: boolean;
  setOpen: (v: boolean) => void;
  mode: AIMode;
  setMode: (m: AIMode) => void;

  // Conversation
  messages: ChatMessage[];
  isThinking: boolean;
  setThinking: (v: boolean) => void;
  addMessage: (m: Omit<ChatMessage, 'id' | 'createdAt'>) => string;
  updateMessage: (id: string, updates: Partial<ChatMessage>) => void;
  clearChat: () => void;

  // Suggestions (Suggest mode)
  suggestions: AISuggestion[];
  addSuggestion: (s: Omit<AISuggestion, 'id' | 'createdAt' | 'status'>) => string;
  updateSuggestion: (id: string, updates: Partial<AISuggestion>) => void;
  clearSuggestions: () => void;
}

const SETTINGS_KEY = 'authoring-tool:ai-settings';

function loadSettings(): AISettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...defaultSettings, ...JSON.parse(raw) };
  } catch {}
  return defaultSettings;
}

const defaultSettings: AISettings = {
  apiKey: '',
  model: 'gpt-4o-mini',
  imageModel: 'gpt-image-1',
  imageSize: '1792x1024',
  imageQuality: 'standard',
};

function persistSettings(s: AISettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {}
}

export const useAIStore = create<AIState>((set, get) => ({
  settings: loadSettings(),
  updateSettings: (updates) => {
    const next = { ...get().settings, ...updates };
    persistSettings(next);
    set({ settings: next });
  },

  open: false,
  setOpen: (v) => set({ open: v }),
  mode: 'suggest',
  setMode: (m) => set({ mode: m }),

  messages: [],
  isThinking: false,
  setThinking: (v) => set({ isThinking: v }),
  addMessage: (m) => {
    const id = uuid();
    set((s) => ({ messages: [...s.messages, { ...m, id, createdAt: Date.now() }] }));
    return id;
  },
  updateMessage: (id, updates) =>
    set((s) => ({ messages: s.messages.map((msg) => (msg.id === id ? { ...msg, ...updates } : msg)) })),
  clearChat: () => set({ messages: [], suggestions: [] }),

  suggestions: [],
  addSuggestion: (s) => {
    const id = uuid();
    set((state) => ({
      suggestions: [...state.suggestions, { ...s, id, status: 'pending', createdAt: Date.now() }],
    }));
    return id;
  },
  updateSuggestion: (id, updates) =>
    set((state) => ({
      suggestions: state.suggestions.map((sg) => (sg.id === id ? { ...sg, ...updates } : sg)),
    })),
  clearSuggestions: () => set({ suggestions: [] }),
}));
