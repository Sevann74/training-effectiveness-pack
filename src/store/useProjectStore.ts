import { create } from 'zustand';
import { v4 as uuid } from 'uuid';
import type {
  CourseProject,
  Screen,
  Block,
  ScreenType,
  Theme,
  QuizSettings,
  TrackingSettings,
} from '@/models/types';
import {
  DEFAULT_THEME,
  DEFAULT_QUIZ_SETTINGS,
  DEFAULT_TRACKING_SETTINGS,
} from '@/models/types';
import { saveProject } from '@/storage/db';
import { getDefaultBlocksForScreenType, getDefaultQuizQuestions, getDefaultTitle } from '@/data/screenTemplates';

export interface ScreenRuntimeState {
  completed: boolean;
  visited: boolean;
  interactionsRevealed: number;
  totalInteractions: number;
  videoWatched: boolean;
  quizScore?: number;
  quizPassed?: boolean;
}

interface ProjectState {
  // Current project
  project: CourseProject | null;
  selectedScreenId: string | null;
  isDirty: boolean;

  // UI state
  rightPanel: 'settings' | 'screen' | 'theme' | null;
  previewMode: boolean;

  // Runtime state (for preview/SCORM)
  runtimeState: Record<string, ScreenRuntimeState>;

  // Actions - Project
  createProject: (title: string) => void;
  loadProject: (project: CourseProject) => void;
  updateProjectMeta: (updates: Partial<Pick<CourseProject, 'title' | 'description' | 'version'>>) => void;
  save: () => Promise<void>;

  // Actions - Screens
  addScreen: (type: ScreenType, afterScreenId?: string) => string;
  deleteScreen: (screenId: string) => void;
  duplicateScreen: (screenId: string) => void;
  reorderScreens: (fromIndex: number, toIndex: number) => void;
  selectScreen: (screenId: string | null) => void;
  updateScreen: (screenId: string, updates: Partial<Screen>) => void;

  // Actions - Blocks
  addBlock: (screenId: string, block: Block) => void;
  updateBlock: (screenId: string, blockId: string, data: Record<string, unknown>) => void;
  deleteBlock: (screenId: string, blockId: string) => void;
  reorderBlocks: (screenId: string, fromIndex: number, toIndex: number) => void;

  // Actions - Theme
  updateTheme: (updates: Partial<Theme>) => void;

  // Actions - Settings
  updateQuizSettings: (updates: Partial<QuizSettings>) => void;
  updateTrackingSettings: (updates: Partial<TrackingSettings>) => void;

  // Actions - UI
  setRightPanel: (panel: 'settings' | 'screen' | 'theme' | null) => void;
  setPreviewMode: (on: boolean) => void;

  // Actions - Runtime
  updateRuntimeState: (screenId: string, updates: Partial<ScreenRuntimeState>) => void;
  resetRuntimeState: () => void;
  isScreenComplete: (screenId: string) => boolean;
}

function createDefaultScreen(type: ScreenType, title: string): Screen {
  return {
    id: uuid(),
    title,
    type,
    blocks: getDefaultBlocksForScreenType(type),
    branchingRules: [],
    completionRequired: true,
    quizQuestions: getDefaultQuizQuestions(type),
  };
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  project: null,
  selectedScreenId: null,
  isDirty: false,
  rightPanel: null,
  previewMode: false,
  runtimeState: {},

  // --- Project Actions ---

  createProject: (title: string) => {
    const project: CourseProject = {
      id: uuid(),
      title,
      description: '',
      version: '1.0',
      theme: { ...DEFAULT_THEME, id: uuid() },
      assets: [],
      screens: [createDefaultScreen('title', 'Welcome')],
      quizSettings: { ...DEFAULT_QUIZ_SETTINGS },
      trackingSettings: { ...DEFAULT_TRACKING_SETTINGS },
      sourceMap: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    set({ project, selectedScreenId: project.screens[0].id, isDirty: true, rightPanel: 'screen' });
  },

  loadProject: (project: CourseProject) => {
    set({
      project,
      selectedScreenId: project.screens[0]?.id ?? null,
      isDirty: false,
      rightPanel: project.screens[0] ? 'screen' : null,
    });
  },

  updateProjectMeta: (updates) => {
    const { project } = get();
    if (!project) return;
    set({ project: { ...project, ...updates }, isDirty: true });
  },

  save: async () => {
    const { project } = get();
    if (!project) return;
    await saveProject(project);
    set({ isDirty: false });
  },

  // --- Screen Actions ---

  addScreen: (type: ScreenType, afterScreenId?: string) => {
    const { project } = get();
    if (!project) return '';
    const screen = createDefaultScreen(type, getDefaultTitle(type));
    const screens = [...project.screens];

    if (afterScreenId) {
      const idx = screens.findIndex((s) => s.id === afterScreenId);
      screens.splice(idx + 1, 0, screen);
    } else {
      screens.push(screen);
    }

    set({ project: { ...project, screens }, selectedScreenId: screen.id, isDirty: true, rightPanel: 'screen' });
    return screen.id;
  },

  deleteScreen: (screenId: string) => {
    const { project, selectedScreenId } = get();
    if (!project) return;
    const screens = project.screens.filter((s) => s.id !== screenId);
    const newSelected = selectedScreenId === screenId
      ? screens[0]?.id ?? null
      : selectedScreenId;
    set({ project: { ...project, screens }, selectedScreenId: newSelected, isDirty: true });
  },

  duplicateScreen: (screenId: string) => {
    const { project } = get();
    if (!project) return;
    const source = project.screens.find((s) => s.id === screenId);
    if (!source) return;
    const copy: Screen = {
      ...JSON.parse(JSON.stringify(source)),
      id: uuid(),
      title: `${source.title} (Copy)`,
    };
    // Re-id blocks
    copy.blocks = copy.blocks.map((b: Block) => ({ ...b, id: uuid() }));
    const idx = project.screens.findIndex((s) => s.id === screenId);
    const screens = [...project.screens];
    screens.splice(idx + 1, 0, copy);
    set({ project: { ...project, screens }, selectedScreenId: copy.id, isDirty: true });
  },

  reorderScreens: (fromIndex: number, toIndex: number) => {
    const { project } = get();
    if (!project) return;
    const screens = [...project.screens];
    const [moved] = screens.splice(fromIndex, 1);
    screens.splice(toIndex, 0, moved);
    set({ project: { ...project, screens }, isDirty: true });
  },

  selectScreen: (screenId: string | null) => {
    set({ selectedScreenId: screenId, rightPanel: screenId ? 'screen' : null });
  },

  updateScreen: (screenId: string, updates: Partial<Screen>) => {
    const { project } = get();
    if (!project) return;
    const screens = project.screens.map((s) =>
      s.id === screenId ? { ...s, ...updates } : s
    );
    set({ project: { ...project, screens }, isDirty: true });
  },

  // --- Block Actions ---

  addBlock: (screenId: string, block: Block) => {
    const { project } = get();
    if (!project) return;
    const screens = project.screens.map((s) =>
      s.id === screenId ? { ...s, blocks: [...s.blocks, block] } : s
    );
    set({ project: { ...project, screens }, isDirty: true });
  },

  updateBlock: (screenId: string, blockId: string, data: Record<string, unknown>) => {
    const { project } = get();
    if (!project) return;
    const screens = project.screens.map((s) =>
      s.id === screenId
        ? {
            ...s,
            blocks: s.blocks.map((b) =>
              b.id === blockId ? { ...b, data: { ...b.data, ...data } } : b
            ),
          }
        : s
    );
    set({ project: { ...project, screens }, isDirty: true });
  },

  deleteBlock: (screenId: string, blockId: string) => {
    const { project } = get();
    if (!project) return;
    const screens = project.screens.map((s) =>
      s.id === screenId
        ? { ...s, blocks: s.blocks.filter((b) => b.id !== blockId) }
        : s
    );
    set({ project: { ...project, screens }, isDirty: true });
  },

  reorderBlocks: (screenId: string, fromIndex: number, toIndex: number) => {
    const { project } = get();
    if (!project) return;
    const screens = project.screens.map((s) => {
      if (s.id !== screenId) return s;
      const blocks = [...s.blocks];
      const [moved] = blocks.splice(fromIndex, 1);
      blocks.splice(toIndex, 0, moved);
      return { ...s, blocks };
    });
    set({ project: { ...project, screens }, isDirty: true });
  },

  // --- Theme ---

  updateTheme: (updates: Partial<Theme>) => {
    const { project } = get();
    if (!project) return;
    set({ project: { ...project, theme: { ...project.theme, ...updates } }, isDirty: true });
  },

  // --- Settings ---

  updateQuizSettings: (updates: Partial<QuizSettings>) => {
    const { project } = get();
    if (!project) return;
    set({ project: { ...project, quizSettings: { ...project.quizSettings, ...updates } }, isDirty: true });
  },

  updateTrackingSettings: (updates: Partial<TrackingSettings>) => {
    const { project } = get();
    if (!project) return;
    set({ project: { ...project, trackingSettings: { ...project.trackingSettings, ...updates } }, isDirty: true });
  },

  // --- UI ---

  setRightPanel: (panel) => set({ rightPanel: panel }),
  setPreviewMode: (on) => {
    if (on) {
      // Reset runtime state when entering preview
      set({ previewMode: on, runtimeState: {} });
    } else {
      set({ previewMode: on });
    }
  },

  // --- Runtime State ---

  updateRuntimeState: (screenId, updates) => {
    set((state) => {
      const existing = state.runtimeState[screenId] || {
        completed: false,
        visited: false,
        interactionsRevealed: 0,
        totalInteractions: 0,
        videoWatched: false,
      };
      return {
        runtimeState: {
          ...state.runtimeState,
          [screenId]: {
            ...existing,
            ...updates,
          },
        },
      };
    });
  },

  resetRuntimeState: () => set({ runtimeState: {} }),

  isScreenComplete: (screenId) => {
    const { project, runtimeState } = get();
    if (!project) return false;

    const screen = project.screens.find((s) => s.id === screenId);
    if (!screen || !screen.gating?.enabled) return true;

    const runtime = runtimeState[screenId];
    if (!runtime) return false;

    const gating = screen.gating;
    switch (gating.type) {
      case 'all-revealed':
        return runtime.interactionsRevealed >= runtime.totalInteractions && runtime.totalInteractions > 0;
      case 'all-clicked':
      case 'interaction-complete':
        return runtime.completed;
      case 'video-watched':
        return runtime.videoWatched;
      case 'quiz-passed':
        return runtime.quizPassed || false;
      default:
        return true;
    }
  },
}));

