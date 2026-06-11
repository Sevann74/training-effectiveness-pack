import { useProjectStore } from '@/store/useProjectStore';
import { SCREEN_TYPE_META } from '@/models/types';
import { ScreenEditor } from './editors/ScreenEditor';
import { FileText } from 'lucide-react';

export function Canvas() {
  const { project, selectedScreenId } = useProjectStore();

  if (!project) return null;

  const screen = project.screens.find((s) => s.id === selectedScreenId);

  if (!screen) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <FileText size={48} className="mx-auto mb-4 text-slate-300" />
          <p className="text-lg font-medium text-slate-900">Select a screen to edit</p>
          <p className="text-sm text-slate-500">Choose from the sidebar or add a new screen</p>
        </div>
      </div>
    );
  }

  const meta = SCREEN_TYPE_META.find((m) => m.type === screen.type);

  const isSlideScreen = screen.type === 'slide';

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className={`${isSlideScreen ? 'max-w-7xl' : 'max-w-3xl'} mx-auto p-8`}>
        {/* Screen Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-[11px] font-semibold text-slate-700 bg-slate-100 px-3 py-1 rounded-full uppercase tracking-wide">
              {meta?.label || screen.type}
            </span>
            <span className="text-xs text-slate-500">
              Screen {project.screens.findIndex((s) => s.id === screen.id) + 1} of {project.screens.length}
            </span>
          </div>
          <input
            type="text"
            value={screen.title}
            onChange={(e) => useProjectStore.getState().updateScreen(screen.id, { title: e.target.value })}
            className="text-3xl font-bold bg-transparent border-none outline-none w-full text-slate-900 placeholder:text-slate-400 focus:outline-none"
            placeholder="Screen title..."
          />
        </div>

        {/* Screen Editor */}
        <ScreenEditor screen={screen} />
      </div>
    </div>
  );
}
