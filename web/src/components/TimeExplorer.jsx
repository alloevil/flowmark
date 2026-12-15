import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Check,
  FileText,
  Sparkles,
  Search,
  ArrowUpRight,
  Layers,
  X,
} from 'lucide-react';
import { api } from '../api';
import { PrioritySignal, ProjectBadge } from './Badge';
import { MarkdownPreview } from './MarkdownPreview';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseYmdParts(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || '');
  if (!m) {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
  }
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function TimeExplorer({
  today,
  onOpenDaily,
  onToggleTask,
  onAskAiContext,
  onGenerateWeeklyReport,
  onOpenReport,
  onExpandFull,
  refreshSignal,
  compact = false,
}) {
  const todayParts = useMemo(() => parseYmdParts(today), [today]);
  const [viewYear, setViewYear] = useState(todayParts.year);
  const [viewMonth, setViewMonth] = useState(todayParts.month);
  const [mode, setMode] = useState('day'); // 'day' | 'week'
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedWeekStart, setSelectedWeekStart] = useState('');

  const [monthData, setMonthData] = useState(null);
  const [dayDetail, setDayDetail] = useState(null);
  const [weekDetail, setWeekDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [scopeQuery, setScopeQuery] = useState('');
  const [scopeHits, setScopeHits] = useState(null);
  const [showJumpInput, setShowJumpInput] = useState(false);

  useEffect(() => {
    api.getMonthOverview(viewYear, viewMonth)
      .then((res) => {
        setMonthData(res);
        if (!selectedWeekStart && res.weeks?.length > 0) {
          const matchingWeek = res.weeks.find((w) => today >= w.weekStart && today <= w.weekEnd);
          setSelectedWeekStart((matchingWeek || res.weeks[0]).weekStart);
        }
      })
      .catch(() => {});
  }, [viewYear, viewMonth, refreshSignal]);

  useEffect(() => {
    if (mode !== 'day' || !selectedDate) return;
    setLoadingDetail(true);
    api.getDayDetail(selectedDate)
      .then((res) => setDayDetail(res.detail))
      .finally(() => setLoadingDetail(false));
  }, [mode, selectedDate, refreshSignal]);

  useEffect(() => {
    if (mode !== 'week' || !selectedWeekStart) return;
    setLoadingDetail(true);
    api.getWeekDetail(selectedWeekStart)
      .then((res) => setWeekDetail(res.detail))
      .finally(() => setLoadingDetail(false));
  }, [mode, selectedWeekStart, refreshSignal]);

  useEffect(() => {
    setScopeHits(null);
  }, [mode, selectedDate, selectedWeekStart]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth - 1, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${viewYear}-${pad2(viewMonth)}-${pad2(d)}`);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta) => {
    const dt = new Date(viewYear, viewMonth - 1 + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth() + 1);
  };

  const jumpToDate = (ymd) => {
    if (!ymd) return;
    const p = parseYmdParts(ymd);
    setViewYear(p.year);
    setViewMonth(p.month);
    setSelectedDate(ymd);
    setMode('day');
    setShowJumpInput(false);
  };

  const runScopedSearch = async (e) => {
    e?.preventDefault();
    if (!scopeQuery.trim()) {
      setScopeHits(null);
      return;
    }
    const res = await api.searchTimeScoped({
      scope: mode,
      date: selectedDate,
      weekStart: selectedWeekStart,
      query: scopeQuery.trim(),
    });
    setScopeHits(res.hits || []);
  };

  const leftSelector = (
    <div className={compact ? 'space-y-3' : 'p-5 space-y-4 bg-zinc-50/50 dark:bg-white/[0.015]'}>
      {/* Month Controls */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="p-1 rounded-md hover:bg-zinc-200/60 dark:hover:bg-white/[0.08] text-zinc-500 transition"
            title="Previous month"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-[13px] font-semibold tabular-nums whitespace-nowrap px-1">
            {MONTHS[viewMonth - 1]} {viewYear}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="p-1 rounded-md hover:bg-zinc-200/60 dark:hover:bg-white/[0.08] text-zinc-500 transition"
            title="Next month"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => jumpToDate(today)}
            className="px-2 py-1 rounded-md text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-white/[0.07] transition whitespace-nowrap"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setShowJumpInput(!showJumpInput)}
            className="px-2 py-1 rounded-md text-[11px] font-medium text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-white/[0.07] transition whitespace-nowrap"
          >
            Jump
          </button>
        </div>
      </div>

      {showJumpInput && (
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => jumpToDate(e.target.value)}
            className="flex-1 px-2.5 py-1 rounded-md text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700"
          />
          <button type="button" onClick={() => setShowJumpInput(false)} className="p-1 text-zinc-400 hover:text-zinc-700">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {mode === 'day' ? (
        <div>
          <div className="grid grid-cols-7 gap-0.5 mb-1">
            {WEEKDAYS.map((w) => (
              <div key={w} className="text-center text-[11px] font-medium text-zinc-400 py-1">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {calendarCells.map((ymd, idx) => {
              if (!ymd) return <div key={`empty-${idx}`} className="h-8" />;
              const info = monthData?.days?.[ymd];
              const isSelected = ymd === selectedDate;
              const isToday = ymd === today;
              const hasLog = Boolean(info?.hasLog);
              const hasDue = (info?.dueCount || 0) > 0;
              return (
                <button
                  key={ymd}
                  type="button"
                  onClick={() => setSelectedDate(ymd)}
                  title={info?.preview ? `${ymd}: ${info.preview}` : ymd}
                  className={`relative h-8 rounded-lg flex flex-col items-center justify-center text-xs font-medium transition ${
                    isSelected
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                      : isToday
                        ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10'
                        : 'hover:bg-zinc-200/60 dark:hover:bg-white/[0.06] text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <span className="tabular-nums">{Number(ymd.slice(8, 10))}</span>
                  {(hasLog || hasDue) && (
                    <span
                      className={`absolute bottom-1 w-1 h-1 rounded-full ${
                        isSelected
                          ? 'bg-white dark:bg-zinc-950'
                          : hasLog
                            ? 'bg-emerald-500'
                            : 'bg-amber-500'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-1 max-h-[270px] overflow-y-auto pr-0.5">
          {(monthData?.weeks || []).map((w) => {
            const active = w.weekStart === selectedWeekStart;
            return (
              <button
                key={w.weekStart}
                type="button"
                onClick={() => setSelectedWeekStart(w.weekStart)}
                className={`w-full text-left px-3 py-2 rounded-lg transition ${
                  active
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'hover:bg-zinc-200/60 dark:hover:bg-white/[0.06] text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>{w.weekId}</span>
                  <span className={`text-[11px] tabular-nums ${active ? 'opacity-75' : 'text-zinc-400'}`}>
                    {w.weekStart.slice(5)} ~ {w.weekEnd.slice(5)}
                  </span>
                </div>
                <div className={`mt-0.5 flex items-center gap-2 text-[11px] ${active ? 'opacity-80' : 'text-zinc-400'}`}>
                  <span>{w.logDays}d logged</span>
                  <span>·</span>
                  <span>Done {w.doneCount}</span>
                  <span>·</span>
                  <span>Open {w.openCount}</span>
                  {w.hasReport && <span className="ml-auto text-emerald-500 font-medium">Reported</span>}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  const rightPreview = (
    <div className={compact ? 'pt-3 border-t border-zinc-200/70 dark:border-white/[0.07] space-y-3' : 'p-5 flex flex-col gap-4'}>
      {/* Scoped Search */}
      <form onSubmit={runScopedSearch} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={scopeQuery}
            onChange={(e) => {
              setScopeQuery(e.target.value);
              if (!e.target.value.trim()) setScopeHits(null);
            }}
            placeholder={
              mode === 'day'
                ? `Filter inside ${selectedDate}...`
                : `Filter inside ${weekDetail?.weekId || 'this week'}...`
            }
            className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-zinc-100/70 dark:bg-white/[0.04] border border-zinc-200/70 dark:border-white/[0.07] focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
          />
        </div>
        {scopeHits !== null && (
          <button
            type="button"
            onClick={() => {
              setScopeQuery('');
              setScopeHits(null);
            }}
            className="px-2 py-1 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            Clear
          </button>
        )}
      </form>

      {scopeHits !== null && (
        <div className="rounded-lg bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/[0.07] p-2.5 space-y-1.5">
          <div className="text-[11px] font-medium text-zinc-500">{scopeHits.length} matches</div>
          {scopeHits.length === 0 ? (
            <div className="text-xs text-zinc-400">No matches for "{scopeQuery}"</div>
          ) : (
            <div className="space-y-1 max-h-36 overflow-y-auto">
              {scopeHits.map((h, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onOpenDaily(h.date)}
                  className="w-full text-left px-2 py-1 rounded hover:bg-zinc-200/60 dark:hover:bg-white/[0.06] text-xs flex items-center justify-between gap-2"
                >
                  <span className="truncate text-zinc-700 dark:text-zinc-300">{h.line}</span>
                  <span className="text-[11px] text-zinc-400 shrink-0 tabular-nums">{h.date.slice(5)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {loadingDetail ? (
        <div className="py-8 text-center text-xs text-zinc-400">Loading...</div>
      ) : mode === 'day' && dayDetail ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tabular-nums">{dayDetail.date}</span>
                <span className="text-[11px] text-zinc-400">{dayDetail.weekId}</span>
              </div>
              <div className="text-[11px] text-zinc-400">
                {dayDetail.exists
                  ? `Notes ${dayDetail.brainDump.length} · Done ${dayDetail.completed.length} · Tasks ${dayDetail.tasks.length}`
                  : 'No log recorded yet'}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onAskAiContext({
                    scope: 'day',
                    date: dayDetail.date,
                    prompt: `Summarize the work logs and priority tasks for ${dayDetail.date}.`,
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.07] transition"
              >
                <Sparkles className="w-3 h-3 text-indigo-500" />
                Ask AI
              </button>
              <button
                type="button"
                onClick={() => onOpenDaily(dayDetail.date)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 hover:opacity-90 transition"
              >
                {dayDetail.exists ? 'Edit' : 'New'}
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {!dayDetail.exists && dayDetail.tasks.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-400 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl">
              No records for this date
            </div>
          ) : (
            <div className="space-y-2.5">
              {dayDetail.tasks.length > 0 && (
                <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.06] rounded-xl border border-zinc-200/70 dark:border-white/[0.07] overflow-hidden">
                  {dayDetail.tasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(t)}
                        className="flex items-center gap-2.5 min-w-0 text-left"
                      >
                        <span
                          className={`w-4 h-4 rounded-full flex items-center justify-center border shrink-0 transition ${
                            t.done
                              ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-600 dark:text-emerald-400'
                              : 'border-zinc-300 dark:border-zinc-600 hover:border-zinc-500'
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

              {!compact && dayDetail.exists && (
                <div className="rounded-xl border border-zinc-200/70 dark:border-white/[0.07] p-4 max-h-72 overflow-y-auto">
                  <MarkdownPreview content={dayDetail.rawContent} />
                </div>
              )}
            </div>
          )}
        </div>
      ) : mode === 'week' && weekDetail ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">{weekDetail.weekId} Overview</span>
                <span className="text-[11px] text-zinc-400 tabular-nums">
                  {weekDetail.weekStart.slice(5)} ~ {weekDetail.weekEnd.slice(5)}
                </span>
              </div>
              <div className="text-[11px] text-zinc-400">
                Completed {weekDetail.completedItems.length} · Open {weekDetail.openTasks.length}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onAskAiContext({
                    scope: 'week',
                    weekStart: weekDetail.weekStart,
                    prompt: `Summarize key outcomes and open follow-ups for ${weekDetail.weekId} (${weekDetail.weekStart} ~ ${weekDetail.weekEnd}).`,
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.07]"
              >
                <Sparkles className="w-3 h-3 text-indigo-500" />
                Ask Week
              </button>
              {weekDetail.report ? (
                <button
                  type="button"
                  onClick={() => onOpenReport(weekDetail.report.relPath)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <FileText className="w-3 h-3" />
                  Weekly Report
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onGenerateWeeklyReport(weekDetail.weekStart)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                >
                  Generate Report
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {weekDetail.dailyList.map((d, idx) => (
              <button
                key={d.date}
                type="button"
                onClick={() => {
                  setSelectedDate(d.date);
                  setMode('day');
                }}
                className={`py-1.5 px-1 rounded-lg border text-center transition ${
                  d.exists
                    ? 'border-emerald-500/30 bg-emerald-500/[0.05] hover:border-indigo-500'
                    : 'border-zinc-200/60 dark:border-white/[0.06] opacity-55 hover:opacity-100'
                }`}
              >
                <div className="text-[10px] text-zinc-400">{WEEKDAYS[idx]}</div>
                <div className="text-[11px] font-medium tabular-nums">{d.date.slice(8)}</div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-zinc-200/70 dark:border-white/[0.07] p-3">
              <div className="text-[11px] font-semibold text-zinc-500 mb-2">Completed ({weekDetail.completedItems.length})</div>
              {weekDetail.completedItems.length === 0 ? (
                <div className="text-xs text-zinc-400">No items yet</div>
              ) : (
                <ul className="space-y-1.5 max-h-40 overflow-y-auto">
                  {weekDetail.completedItems.map((c, idx) => (
                    <li key={idx} className="text-xs text-zinc-700 dark:text-zinc-300 flex gap-2">
                      <span className="text-[10px] text-zinc-400 tabular-nums shrink-0 mt-0.5">{c.date.slice(5)}</span>
                      <span>{c.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-zinc-200/70 dark:border-white/[0.07] p-3">
              <div className="text-[11px] font-semibold text-zinc-500 mb-2">Open Tasks ({weekDetail.openTasks.length})</div>
              {weekDetail.openTasks.length === 0 ? (
                <div className="text-xs text-zinc-400">All clear</div>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {weekDetail.openTasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onToggleTask(t)}
                      className="w-full flex items-center justify-between gap-2 text-xs text-left hover:text-indigo-500"
                    >
                      <span className="truncate text-zinc-700 dark:text-zinc-300">{t.title}</span>
                      <PrioritySignal priority={t.priority} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#121316] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-zinc-200/70 dark:border-white/[0.07]">
        <div className="flex items-center gap-2">
          <CalendarIcon className="w-4 h-4 text-zinc-400" />
          <span className="text-[13px] font-semibold">Time Capsule</span>
          {compact && onExpandFull && (
            <button
              type="button"
              onClick={onExpandFull}
              className="text-[11px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 inline-flex items-center gap-0.5 ml-1"
            >
              Expand <ArrowUpRight className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="inline-flex p-0.5 rounded-lg bg-zinc-100 dark:bg-white/[0.05]">
          <button
            type="button"
            onClick={() => setMode('day')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
              mode === 'day'
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
            }`}
          >
            Day
          </button>
          <button
            type="button"
            onClick={() => setMode('week')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
              mode === 'week'
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
            }`}
          >
            <Layers className="w-3 h-3" />
            Week
          </button>
        </div>
      </div>

      {compact ? (
        <div className="p-4 space-y-3">
          {leftSelector}
          {rightPreview}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-zinc-200/70 dark:border-white/[0.07]">
            {leftSelector}
          </div>
          <div className="lg:col-span-8">{rightPreview}</div>
        </div>
      )}
    </div>
  );
}
