import { useProjectStore } from '@/store/useProjectStore';
import { SCREEN_TYPE_META } from '@/models/types';
import type { ScreenType } from '@/models/types';
import {
  Plus,
  GripVertical,
  Trash2,
  Copy,
  Type,
  FileText,
  Image,
  Play,
  ChevronsUpDown,
  Columns,
  Layers,
  ListOrdered,
  Clock,
  MousePointerClick,
  Target,
  CheckSquare,
  MessageSquare,
  GitBranch,
  HelpCircle,
  ClipboardCheck,
  BookOpen,
  Award,
  LayoutGrid,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';

const ICON_MAP: Record<string, LucideIcon> = {
  Type, FileText, Image, Play, ChevronsUpDown, Columns, Layers,
  ListOrdered, Clock, MousePointerClick, Target, CheckSquare,
  MessageSquare, GitBranch, HelpCircle, ClipboardCheck, BookOpen, Award,
  LayoutGrid,
};

export function Sidebar() {
  const { project, selectedScreenId, selectScreen, addScreen, deleteScreen, duplicateScreen } = useProjectStore();
  const [showAddMenu, setShowAddMenu] = useState(false);

  if (!project) return null;

  const handleAdd = (type: ScreenType) => {
    addScreen(type, selectedScreenId ?? undefined);
    setShowAddMenu(false);
  };

  return (
    <div className="w-72 modern-sidebar flex flex-col h-full">
      {/* Header */}
      <div className="p-5 border-b border-slate-100">
        <h2 className="text-base font-semibold text-slate-900 truncate">{project.title}</h2>
        <p className="text-xs text-slate-500 mt-0.5">{project.screens.length} screens</p>
      </div>

      {/* Screen List */}
      <div className="flex-1 overflow-y-auto">
        {project.screens.map((screen, idx) => {
          const meta = SCREEN_TYPE_META.find((m) => m.type === screen.type);
          const IconComp = (meta && ICON_MAP[meta.icon]) || FileText;
          const isSelected = screen.id === selectedScreenId;

          return (
            <div
              key={screen.id}
              onClick={() => selectScreen(screen.id)}
              className={`
                flex items-center gap-3 px-4 py-3 cursor-pointer group transition-all
                ${isSelected ? 'bg-slate-50 border-l-4 border-l-slate-900' : 'hover:bg-slate-50/50 border-l-4 border-l-transparent'}
              `}
            >
              <GripVertical size={14} className="text-slate-300 flex-shrink-0 cursor-grab opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="flex-shrink-0">
                <IconComp size={16} className={isSelected ? 'text-slate-900' : 'text-slate-400'} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate text-slate-900">{screen.title}</div>
                <div className="text-[10px] text-slate-500">{idx + 1}. {meta?.label}</div>
              </div>
              <div className="hidden group-hover:flex items-center gap-0.5">
                <button
                  onClick={(e) => { e.stopPropagation(); duplicateScreen(screen.id); }}
                  className="p-1.5 hover:bg-slate-100 rounded-md transition-colors"
                  title="Duplicate"
                >
                  <Copy size={12} className="text-slate-500" />
                </button>
                {project.screens.length > 1 && (
                  <button
                    onClick={(e) => { e.stopPropagation(); deleteScreen(screen.id); }}
                    className="p-1.5 hover:bg-red-50 rounded-md transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={12} className="text-red-500" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Screen Button */}
      <div className="p-4 border-t border-slate-100 relative">
        <button
          onClick={() => setShowAddMenu(!showAddMenu)}
          className="btn-modern-primary w-full text-sm"
        >
          <Plus size={16} />
          Add Screen
        </button>

        {/* Add Screen Menu */}
        {showAddMenu && (
          <div className="absolute bottom-full left-4 right-4 mb-2 modern-card shadow-2xl max-h-80 overflow-y-auto z-50">
            {['layout', 'interaction', 'assessment', 'navigation'].map((category) => (
              <div key={category}>
                <div className="px-4 py-2 text-[10px] font-semibold text-slate-500 uppercase tracking-wider bg-slate-50">
                  {category}
                </div>
                {SCREEN_TYPE_META.filter((m) => m.category === category).map((meta) => {
                  const IconComp = ICON_MAP[meta.icon] || FileText;
                  return (
                    <button
                      key={meta.type}
                      onClick={() => handleAdd(meta.type)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-50 transition-colors text-left"
                    >
                      <IconComp size={14} className="text-slate-500 flex-shrink-0" />
                      <div>
                        <div className="text-sm font-medium text-slate-900">{meta.label}</div>
                        <div className="text-[11px] text-slate-500 leading-tight">{meta.description}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
