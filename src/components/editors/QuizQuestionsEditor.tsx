import type { QuizQuestion, QuizOption, QuizQuestionType } from '@/models/types';
import { Plus, Trash2, CheckCircle2, Circle, HelpCircle } from 'lucide-react';

interface Props {
  questions: QuizQuestion[];
  onChange: (questions: QuizQuestion[]) => void;
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function makeOption(text: string, isCorrect = false): QuizOption {
  return { id: uid('opt'), text, isCorrect };
}

function makeQuestion(type: QuizQuestionType): QuizQuestion {
  const base: QuizQuestion = {
    id: uid('q'),
    type,
    text: '',
    options:
      type === 'trueFalse'
        ? [makeOption('True', true), makeOption('False', false)]
        : [makeOption('Option 1', true), makeOption('Option 2', false)],
    feedbackCorrect: 'Correct!',
    feedbackIncorrect: 'Not quite. Review the material and try again.',
    points: 1,
    required: true,
  };
  return base;
}

export function QuizQuestionsEditor({ questions, onChange }: Props) {
  const update = (id: string, patch: Partial<QuizQuestion>) => {
    onChange(questions.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  };

  const addQuestion = (type: QuizQuestionType) => {
    onChange([...questions, makeQuestion(type)]);
  };

  const removeQuestion = (id: string) => {
    onChange(questions.filter((q) => q.id !== id));
  };

  const updateOption = (qId: string, optId: string, patch: Partial<QuizOption>) => {
    const q = questions.find((x) => x.id === qId);
    if (!q) return;
    const options = (q.options || []).map((o) => (o.id === optId ? { ...o, ...patch } : o));
    update(qId, { options });
  };

  const setCorrect = (qId: string, optId: string) => {
    const q = questions.find((x) => x.id === qId);
    if (!q) return;
    // Single-correct behaviour for multipleChoice / trueFalse
    const options = (q.options || []).map((o) => ({ ...o, isCorrect: o.id === optId }));
    update(qId, { options });
  };

  const addOption = (qId: string) => {
    const q = questions.find((x) => x.id === qId);
    if (!q) return;
    const options = [...(q.options || []), makeOption(`Option ${(q.options?.length || 0) + 1}`)];
    update(qId, { options });
  };

  const removeOption = (qId: string, optId: string) => {
    const q = questions.find((x) => x.id === qId);
    if (!q || !q.options) return;
    if (q.options.length <= 2) return;
    update(qId, { options: q.options.filter((o) => o.id !== optId) });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <HelpCircle size={16} className="text-primary" />
          <h3 className="text-sm font-semibold uppercase tracking-wide">Quiz Questions</h3>
          <span className="text-xs text-muted-foreground">({questions.length})</span>
        </div>
        <div className="flex gap-1.5">
          <button
            onClick={() => addQuestion('multipleChoice')}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
          >
            <Plus size={12} /> Multiple Choice
          </button>
          <button
            onClick={() => addQuestion('trueFalse')}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-border rounded-md hover:bg-muted/50 transition-colors"
          >
            <Plus size={12} /> True / False
          </button>
        </div>
      </div>

      {questions.length === 0 && (
        <div className="text-center py-8 text-sm text-muted-foreground border border-dashed border-border rounded-lg">
          No questions yet. Add one to get started.
        </div>
      )}

      {questions.map((q, qIdx) => (
        <div key={q.id} className="bg-white border border-border rounded-lg p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0">
                {qIdx + 1}
              </span>
              <span className="text-[10px] px-1.5 py-0.5 bg-muted text-muted-foreground rounded-full font-medium uppercase tracking-wide">
                {q.type === 'trueFalse' ? 'True / False' : 'Multiple Choice'}
              </span>
            </div>
            <button
              onClick={() => removeQuestion(q.id)}
              className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
              title="Delete question"
            >
              <Trash2 size={14} />
            </button>
          </div>

          <textarea
            value={q.text}
            onChange={(e) => update(q.id, { text: e.target.value })}
            placeholder="Question text..."
            rows={2}
            className="w-full text-sm px-3 py-2 border border-border rounded-md resize-y"
          />

          <div className="space-y-1.5">
            {(q.options || []).map((opt) => (
              <div key={opt.id} className="flex items-center gap-2">
                <button
                  onClick={() => setCorrect(q.id, opt.id)}
                  className={`flex-shrink-0 ${opt.isCorrect ? 'text-emerald-600' : 'text-slate-300 hover:text-slate-400'}`}
                  title="Mark as correct answer"
                >
                  {opt.isCorrect ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                </button>
                <input
                  type="text"
                  value={opt.text}
                  onChange={(e) => updateOption(q.id, opt.id, { text: e.target.value })}
                  disabled={q.type === 'trueFalse'}
                  className="flex-1 text-sm px-2.5 py-1.5 border border-border rounded-md disabled:bg-muted/40 disabled:text-muted-foreground"
                />
                {q.type !== 'trueFalse' && (q.options?.length || 0) > 2 && (
                  <button
                    onClick={() => removeOption(q.id, opt.id)}
                    className="p-1 text-muted-foreground hover:text-destructive transition-colors"
                    title="Remove option"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
            {q.type !== 'trueFalse' && (
              <button
                onClick={() => addOption(q.id)}
                className="flex items-center gap-1 text-xs font-medium text-primary hover:underline mt-1"
              >
                <Plus size={12} /> Add option
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 pt-1">
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">Feedback (Correct)</label>
              <input
                type="text"
                value={q.feedbackCorrect}
                onChange={(e) => update(q.id, { feedbackCorrect: e.target.value })}
                className="w-full text-sm px-2.5 py-1.5 border border-border rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">Feedback (Incorrect)</label>
              <input
                type="text"
                value={q.feedbackIncorrect}
                onChange={(e) => update(q.id, { feedbackIncorrect: e.target.value })}
                className="w-full text-sm px-2.5 py-1.5 border border-border rounded-md"
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
