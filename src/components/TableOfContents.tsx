import { useProjectStore } from '@/store/useProjectStore';
import type { Screen, Theme } from '@/models/types';
import { X, CheckCircle2, Circle, Lock, BookOpen, Award, MessageSquare, FileText, ListChecks } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentIdx: number;
  onSelectScreen: (idx: number) => void;
  theme: Theme;
}

const SCREEN_TYPE_ICONS: Record<string, React.ElementType> = {
  title: BookOpen,
  knowledgeCheck: ListChecks,
  finalQuiz: Award,
  summary: Award,
  acknowledgment: Award,
  reflection: MessageSquare,
  scenario: MessageSquare,
};

function getScreenIcon(type: string): React.ElementType {
  return SCREEN_TYPE_ICONS[type] || FileText;
}

export function TableOfContents({ isOpen, onClose, currentIdx, onSelectScreen, theme }: Props) {
  const { project, runtimeState } = useProjectStore();
  if (!project) return null;

  const screens = project.screens;
  const completedCount = screens.filter((s) => runtimeState[s.id]?.visited).length;
  const overallProgress = (completedCount / screens.length) * 100;

  // Group consecutive screens by sections (title screens or first occurrence start a new section)
  type Section = { title: string; screens: { screen: Screen; index: number }[] };
  const sections: Section[] = [];
  let current: Section | null = null;
  screens.forEach((screen, index) => {
    if (screen.type === 'title' || index === 0) {
      current = { title: screen.title || 'Section', screens: [] };
      sections.push(current);
    }
    if (!current) {
      current = { title: 'Course', screens: [] };
      sections.push(current);
    }
    current.screens.push({ screen, index });
  });

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-40 transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-0 bottom-0 w-80 bg-white shadow-2xl z-50 flex flex-col transition-transform duration-300 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex-shrink-0">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-slate-900">Course Contents</h2>
            <button
              onClick={onClose}
              className="p-1 hover:bg-slate-100 rounded-md text-slate-500"
              aria-label="Close table of contents"
            >
              <X size={18} />
            </button>
          </div>
          {/* Overall Progress */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium">
                {completedCount} of {screens.length} viewed
              </span>
              <span>{Math.round(overallProgress)}%</span>
            </div>
            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full transition-all duration-500"
                style={{ width: `${overallProgress}%`, backgroundColor: theme.primaryColor }}
              />
            </div>
          </div>
        </div>

        {/* Screen List */}
        <div className="flex-1 overflow-y-auto py-2">
          {sections.map((section, sIdx) => (
            <div key={sIdx} className="mb-3">
              {sections.length > 1 && (
                <div className="px-6 py-2 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">
                  {section.title}
                </div>
              )}
              <ul>
                {section.screens.map(({ screen, index }) => {
                  const runtime = runtimeState[screen.id];
                  const isVisited = !!runtime?.visited;
                  const isCurrent = index === currentIdx;
                  const isGated = !!screen.gating?.enabled;
                  const isComplete = isGated
                    ? !!runtime?.completed || (runtime?.interactionsRevealed === runtime?.totalInteractions && (runtime?.totalInteractions || 0) > 0)
                    : isVisited;
                  const Icon = getScreenIcon(screen.type);

                  return (
                    <li key={screen.id}>
                      <button
                        onClick={() => {
                          onSelectScreen(index);
                          onClose();
                        }}
                        className={`w-full flex items-start gap-3 px-6 py-2.5 text-left transition-colors group ${
                          isCurrent ? 'bg-slate-50' : 'hover:bg-slate-50/50'
                        }`}
                        style={isCurrent ? { borderLeft: `3px solid ${theme.primaryColor}`, paddingLeft: 21 } : {}}
                      >
                        {/* Status icon */}
                        <div className="flex-shrink-0 mt-0.5">
                          {isComplete ? (
                            <CheckCircle2 size={16} style={{ color: theme.primaryColor }} />
                          ) : isGated && !isComplete && isVisited ? (
                            <Lock size={16} className="text-amber-500" />
                          ) : (
                            <Circle size={16} className="text-slate-300" />
                          )}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <Icon size={11} className="text-slate-400 flex-shrink-0" />
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              {screen.type.replace(/([A-Z])/g, ' $1').trim()}
                            </span>
                          </div>
                          <div
                            className={`text-sm leading-snug ${
                              isCurrent ? 'font-semibold' : 'font-medium'
                            }`}
                            style={isCurrent ? { color: theme.primaryColor } : { color: '#1e293b' }}
                          >
                            {screen.title || 'Untitled'}
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex-shrink-0">
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Your progress is automatically saved. Resume anytime from where you left off.
          </p>
        </div>
      </aside>
    </>
  );
}
