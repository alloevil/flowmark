import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Send,
  Check,
  Code2,
  Eye,
  Save,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { api } from '../api';
import { PrioritySignal, ProjectBadge } from './Badge';
import { MarkdownPreview } from './MarkdownPreview';

function shiftDate(ymd, delta) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || '');
  if (!m) return ymd;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function TodayView({
  date,
  onChangeDate,
  onRefreshAll,
  onToggleTask,
  onNotify,
  onOpenSettings,
}) {
  const [daily, setDaily] = useState(null);
  const [captureText, setCaptureText] = useState('');
  const [rawMode, setRawMode] = useState(false);
  const [rawDraft, setRawDraft] = useState('');
  const [busyAction, setBusyAction] = useState('');

  const loadDay = async () => {
    const res = await api.getDaily(date);
    setDaily(res.daily);
    setRawDraft(res.daily?.rawContent || '');
  };

  useEffect(() => {
    loadDay().catch((e) => onNotify(e.message, 'error'));
  }, [date]);

  const handleCapture = async (e) => {
    e.preventDefault();
    if (!captureText.trim()) return;
    setBusyAction('capture');
    try {
      const res = await api.captureDaily(date, captureText.trim());
      setDaily(res.daily);
      setRawDraft(res.daily.rawContent);
      setCaptureText('');
      onNotify('Saved to Quick Capture', 'success');
      onRefreshAll();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleSaveRaw = async () => {
    if (!daily?.relPath) return;
    setBusyAction('save');
    try {
      await api.ensureDaily(date);
      await api.saveFile(daily.relPath, rawDraft);
      await loadDay();
      onRefreshAll();
      onNotify('Saved Markdown file', 'success');
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleAiOrganize = async () => {
    setBusyAction('organize');
    try {
      const res = await api.aiOrganize(date);
      setDaily(res.daily);
      setRawDraft(res.daily.rawContent);
      onRefreshAll();
      onNotify(`Organized with AI (${res.afterHash || 'ok'})`, 'success');
    } catch (err) {
      onNotify(err.message, 'error');
      if (String(err.message).includes('API Key') || String(err.message).includes('API key')) onOpenSettings();
    } finally {
      setBusyAction('');
    }
  };

  const handleAiReview = async () => {
    setBusyAction('review');
    try {
      const res = await api.aiReview(date);
      setDaily(res.daily);
      setRawDraft(res.daily.rawContent);
      onRefreshAll();
      onNotify(`Daily review saved (${res.afterHash || 'ok'})`, 'success');
    } catch (err) {
      onNotify(err.message, 'error');
      if (String(err.message).includes('API Key') || String(err.message).includes('API key')) onOpenSettings();
    } finally {
      setBusyAction('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeDate(shiftDate(date, -1))}
            className="p-1.5 rounded-lg border border-zinc-200/80 dark:border-white/[0.08] hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <h1 className="text-base font-semibold tabular-nums px-1">{date} Daily Log</h1>
          <button
            type="button"
            onClick={() => onChangeDate(shiftDate(date, 1))}
            className="p-1.5 rounded-lg border border-zinc-200/80 dark:border-white/[0.08] hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRawMode(!rawMode)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200/80 dark:border-white/[0.08] hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
          >
            {rawMode ? <Eye className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
            {rawMode ? 'Preview' : 'Edit Markdown'}
          </button>
          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={handleAiReview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200/80 dark:border-white/[0.08] hover:bg-zinc-100 dark:hover:bg-white/[0.06] disabled:opacity-50"
          >
            {busyAction === 'review' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BarChart3 className="w-3.5 h-3.5 text-zinc-500" />}
            Daily Review
          </button>
          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={handleAiOrganize}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 hover:opacity-90 disabled:opacity-50"
          >
            {busyAction === 'organize' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-indigo-400 dark:text-indigo-600" />}
            Organize with AI
          </button>
        </div>
      </div>

      {/* Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          <form
            onSubmit={handleCapture}
            className="rounded-xl bg-white dark:bg-[#121316] wf-elevation-sm p-3 flex items-center gap-2"
          >
            <input
              type="text"
              value={captureText}
              onChange={(e) => setCaptureText(e.target.value)}
              placeholder="Capture what you finished or need to follow up on..."
              className="flex-1 px-2 py-1 text-[13px] bg-transparent focus:outline-none"
            />
            <button
              type="submit"
              disabled={busyAction === 'capture' || !captureText.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 disabled:opacity-40"
            >
              <Send className="w-3 h-3" />
              Capture
            </button>
          </form>

          {rawMode ? (
            <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#121316] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-zinc-400">{daily?.relPath}</span>
                <button
                  type="button"
                  onClick={handleSaveRaw}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
              <textarea
                value={rawDraft}
                onChange={(e) => setRawDraft(e.target.value)}
                rows={18}
                className="w-full p-3 rounded-lg font-mono text-xs leading-relaxed bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-white/[0.08] focus:outline-none"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#121316] p-5 min-h-[380px]">
              {daily?.exists ? (
                <MarkdownPreview content={daily.rawContent} />
              ) : (
                <div className="py-16 text-center text-xs text-zinc-400">
                  No log for {date} yet. Capture a quick note above to create it automatically.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#121316] p-4 space-y-2.5">
            <div className="text-xs font-semibold text-zinc-500">Quick Captures ({daily?.brainDump?.length || 0})</div>
            {(daily?.brainDump || []).length === 0 ? (
              <div className="text-xs text-zinc-400 py-1">No unorganized notes</div>
            ) : (
              <ul className="space-y-1.5">
                {daily.brainDump.map((line, i) => (
                  <li key={i} className="text-xs px-3 py-2 rounded-lg bg-zinc-50 dark:bg-white/[0.03] text-zinc-700 dark:text-zinc-300">
                    {line}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#121316] p-4 space-y-2.5">
            <div className="text-xs font-semibold text-zinc-500">Day Tasks ({daily?.tasks?.length || 0})</div>
            {(daily?.tasks || []).length === 0 ? (
              <div className="text-xs text-zinc-400 py-1">No tasks extracted yet</div>
            ) : (
              <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.06]">
                {daily.tasks.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-2 py-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await onToggleTask(t);
                        await loadDay();
                      }}
                      className="flex items-center gap-2.5 text-left min-w-0"
                    >
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          t.done
                            ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-600 dark:text-emerald-400'
                            : 'border-zinc-300 dark:border-zinc-600'
                        }`}
                      >
                        {t.done && <Check className="w-2.5 h-2.5" />}
                      </span>
                      <span className={`text-xs truncate ${t.done ? 'line-through text-zinc-400' : 'text-zinc-800 dark:text-zinc-200'}`}>
                        {t.title}
                      </span>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <ProjectBadge project={t.project} />
                      <PrioritySignal priority={t.priority} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
