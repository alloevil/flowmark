import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  PenLine,
  CalendarDays,
  Kanban,
  FolderSearch,
  FileBarChart2,
  ShieldCheck,
  KeyRound,
  Sun,
  Moon,
  Sparkles,
  Search,
  Camera,
  Check,
  Loader2,
  Plus,
  ArrowUpRight,
  CornerDownLeft,
} from 'lucide-react';
import { api } from './api';
import { PrioritySignal, ProjectBadge, StatusBadge } from './components/Badge';
import { TimeExplorer } from './components/TimeExplorer';
import { BoardView } from './components/BoardView';
import { TodayView } from './components/TodayView';
import { KnowledgeView } from './components/KnowledgeView';
import { ReportsView, GitHistoryView } from './components/ReportsAndGitView';
import { AiDrawer } from './components/AiDrawer';
import { SettingsModal } from './components/SettingsModal';
import { CommandPalette } from './components/CommandPalette';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'today', label: 'Daily Log', icon: PenLine },
  { id: 'timeline', label: 'Timeline', icon: CalendarDays },
  { id: 'board', label: 'Board', icon: Kanban },
  { id: 'knowledge', label: 'Knowledge', icon: FolderSearch },
  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
  { id: 'git', label: 'Snapshots', icon: ShieldCheck },
];

export default function App() {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('wf-theme');
    return saved ? saved === 'dark' : true;
  });
  const [view, setView] = useState('overview');
  const [health, setHealth] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [catalog, setCatalog] = useState({ projects: [], docs: [], reports: [] });
  const [activeDate, setActiveDate] = useState('');
  const [activeReportPath, setActiveReportPath] = useState('');
  const [refreshSignal, setRefreshSignal] = useState(0);

  const [quickInput, setQuickInput] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);
  const [agendaTab, setAgendaTab] = useState('open'); // 'open' | 'focus' | 'done'
  const [newTaskInline, setNewTaskInline] = useState('');
  const [showNewTask, setShowNewTask] = useState(false);

  const [aiOpen, setAiOpen] = useState(false);
  const [aiContext, setAiContext] = useState({});
  const [aiInitialPrompt, setAiInitialPrompt] = useState('');

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('wf-theme', dark ? 'dark' : 'light');
  }, [dark]);

  const notify = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const refreshAll = useCallback(async () => {
    const [h, tRes, cat] = await Promise.all([
      api.health(),
      api.getTasks(),
      api.getCatalog(),
    ]);
    setHealth(h);
    setTasks(tRes.tasks || []);
    setCatalog(cat);
    setActiveDate((prev) => prev || h.today);
    setRefreshSignal((n) => n + 1);
  }, []);

  useEffect(() => {
    refreshAll().catch((e) => notify(e.message, 'error'));
  }, [refreshAll, notify]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAiOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const today = health?.today || activeDate || new Date().toISOString().slice(0, 10);

  const stats = useMemo(() => {
    const open = tasks.filter((t) => !t.done);
    const done = tasks.filter((t) => t.done);
    const overdue = open.filter((t) => t.due && t.due < today);
    const doing = open.filter((t) => t.status === 'doing');
    const focus = open.filter((t) => (t.due && t.due <= today) || t.priority === 'high');
    return { open, done, overdue, doing, focus };
  }, [tasks, today]);

  const visibleAgendaTasks = useMemo(() => {
    if (agendaTab === 'done') return stats.done;
    if (agendaTab === 'focus') return stats.focus;
    return stats.open;
  }, [agendaTab, stats]);

  const handleUpdateTask = async (task, patch) => {
    try {
      await api.updateTask({
        page: task.page,
        lineNumber: task.lineNumber,
        oldRawLine: task.rawLine,
        patch,
      });
      await refreshAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCreateTask = async (payload) => {
    try {
      await api.createTask({ ...payload, date: today });
      await refreshAll();
      notify('Task added to today’s log', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleQuickCapture = async (andOrganize = false) => {
    if (!quickInput.trim() && !andOrganize) return;
    setQuickBusy(true);
    try {
      if (quickInput.trim()) {
        await api.captureDaily(today, quickInput.trim());
        setQuickInput('');
      }
      if (andOrganize) {
        const res = await api.aiOrganize(today);
        notify(`Organized with AI (snapshot ${res.afterHash || 'ok'})`, 'success');
      } else {
        notify('Saved to today’s Quick Capture', 'success');
      }
      await refreshAll();
    } catch (err) {
      notify(err.message, 'error');
      if (String(err.message).includes('API Key') || String(err.message).includes('API key')) setSettingsOpen(true);
    } finally {
      setQuickBusy(false);
    }
  };

  const openDailyDate = (d) => {
    setActiveDate(d);
    setView('today');
  };

  const openAiWithContext = (ctx) => {
    setAiContext(ctx);
    setAiInitialPrompt(ctx.prompt || '');
    setAiOpen(true);
  };

  return (
    <div className="min-h-screen flex bg-white dark:bg-[#0b0c0e] text-zinc-900 dark:text-zinc-100">
      {/* Left Fixed Sidebar */}
      <aside className="hidden md:flex sticky top-0 h-screen w-56 shrink-0 flex-col border-r border-zinc-200/70 dark:border-white/[0.07] bg-[#f8f9fb] dark:bg-[#101114]">
        {/* Brand */}
        <div className="px-4 h-13 flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center font-semibold text-xs">
            F
          </div>
          <span className="text-[13px] font-semibold tracking-tight">FlowMark</span>
          <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-white/[0.07] text-zinc-500 dark:text-zinc-400">
            Local
          </span>
        </div>

        {/* Search Trigger */}
        <div className="px-3 mb-3">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-zinc-500 bg-white dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.07] hover:border-zinc-300 dark:hover:border-white/[0.14] transition"
          >
            <span className="inline-flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5" />
              Search &amp; jump
            </span>
            <kbd className="text-[10px] px-1.5 py-0.5 rounded text-zinc-400 bg-zinc-100 dark:bg-white/[0.06] whitespace-nowrap">
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-2.5 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition ${
                  active
                    ? 'bg-zinc-200/75 text-zinc-950 dark:bg-white/[0.09] dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/40 dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0 stroke-[1.75]" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Bottom Controls */}
        <div className="p-2.5 border-t border-zinc-200/70 dark:border-white/[0.07] space-y-0.5">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/40 dark:hover:bg-white/[0.04]"
          >
            <span className="inline-flex items-center gap-2">
              <KeyRound className="w-3.5 h-3.5" />
              Model &amp; Keys
            </span>
            <span
              className={`w-1.5 h-1.5 rounded-full ${health?.llm?.hasApiKey ? 'bg-emerald-500' : 'bg-amber-500'}`}
              title={health?.llm?.hasApiKey ? 'Configured' : 'Not configured'}
            />
          </button>

          <button
            type="button"
            onClick={() => setDark(!dark)}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/40 dark:hover:bg-white/[0.04]"
          >
            {dark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {dark ? 'Light Mode' : 'Dark Mode'}
          </button>

          <div className="px-2.5 pt-2 flex items-center justify-between text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${health?.sag?.reachable ? 'bg-emerald-500' : 'bg-rose-500'}`} />
              SAG {health?.sag?.reachable ? 'Ready' : 'Offline'}
            </span>
            <span>Git Guard</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-13 px-6 border-b border-zinc-200/70 dark:border-white/[0.07] bg-white/85 dark:bg-[#0b0c0e]/85 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-[13px]">
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {NAV_ITEMS.find((n) => n.id === view)?.label}
            </span>
            <span className="text-zinc-300 dark:text-zinc-700">/</span>
            <span className="text-xs text-zinc-400 tabular-nums">{today}</span>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={view}
              onChange={(e) => setView(e.target.value)}
              className="md:hidden px-2 py-1 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
            >
              {NAV_ITEMS.map((n) => (
                <option key={n.id} value={n.id}>{n.label}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={async () => {
                const res = await api.snapshot('topbar checkpoint');
                await refreshAll();
                notify(res.committed ? `Snapshot committed (${res.hash})` : 'No uncommitted changes', 'info');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition"
            >
              <Camera className="w-3.5 h-3.5 text-zinc-400" />
              <span className="hidden sm:inline">Snapshot</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAiContext({ scope: 'day', date: today });
                setAiOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 hover:opacity-90 transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-400 dark:text-indigo-600" />
              AI Assistant
            </button>
          </div>
        </header>

        {/* Workspace Canvas */}
        <main className="flex-1 px-6 py-6 max-w-[1260px] w-full mx-auto space-y-6">
          {view === 'overview' && (
            <>
              {/* Architectural Header + Inline Telemetry */}
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                    Today’s Overview
                  </h1>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                      Focus <strong className="text-zinc-900 dark:text-zinc-100 font-medium">{stats.focus.length}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className={`w-1.5 h-1.5 rounded-full ${stats.overdue.length > 0 ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                      Overdue <strong className="text-zinc-900 dark:text-zinc-100 font-medium">{stats.overdue.length}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      Open <strong className="text-zinc-900 dark:text-zinc-100 font-medium">{stats.open.length}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Done <strong className="text-zinc-900 dark:text-zinc-100 font-medium">{stats.done.length}</strong>
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openDailyDate(today)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition"
                >
                  Open full daily log <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Raycast-style Unified Capture Composer */}
              <div className="rounded-xl bg-white dark:bg-[#121316] wf-elevation-sm overflow-hidden">
                <textarea
                  rows={2}
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      handleQuickCapture(true);
                    } else if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleQuickCapture(false);
                    }
                  }}
                  placeholder="Capture what you finished or what's next... (Enter saves to today, Ctrl+Enter captures & organizes with AI)"
                  className="w-full px-4 pt-3.5 pb-2 text-[13.5px] leading-relaxed bg-transparent resize-none focus:outline-none placeholder:text-zinc-400"
                />
                <div className="px-3.5 py-2 border-t border-zinc-200/60 dark:border-white/[0.06] bg-zinc-50/60 dark:bg-white/[0.015] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-400">
                    Saved directly to <span className="font-mono">Daily/{today}.md</span> · Protected by isolated Git snapshots
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={quickBusy || !quickInput.trim()}
                      onClick={() => handleQuickCapture(false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-white/[0.07] disabled:opacity-40 transition"
                    >
                      <CornerDownLeft className="w-3 h-3" />
                      Capture
                    </button>
                    <button
                      type="button"
                      disabled={quickBusy}
                      onClick={() => handleQuickCapture(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 hover:opacity-90 disabled:opacity-50 transition"
                    >
                      {quickBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3 text-indigo-400 dark:text-indigo-600" />}
                      Organize with AI
                    </button>
                  </div>
                </div>
              </div>

              {/* Sunsama-style 2-Column Main Split: Agenda (Left) + Time Capsule (Right) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left: Clean Linear Task Agenda */}
                <div className="lg:col-span-7 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#121316] overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-zinc-200/70 dark:border-white/[0.07]">
                    <div className="inline-flex p-0.5 rounded-lg bg-zinc-100 dark:bg-white/[0.05]">
                      {[
                        ['open', `Open (${stats.open.length})`],
                        ['focus', `Focus (${stats.focus.length})`],
                        ['done', `Done (${stats.done.length})`],
                      ].map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setAgendaTab(id)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                            agendaTab === id
                              ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                              : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowNewTask(!showNewTask)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      New task
                    </button>
                  </div>

                  {showNewTask && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!newTaskInline.trim()) return;
                        await handleCreateTask({ title: newTaskInline.trim(), priority: 'medium', due: today });
                        setNewTaskInline('');
                        setShowNewTask(false);
                      }}
                      className="px-4 py-2.5 border-b border-zinc-200/60 dark:border-white/[0.06] bg-zinc-50/70 dark:bg-white/[0.02] flex gap-2"
                    >
                      <input
                        autoFocus
                        type="text"
                        value={newTaskInline}
                        onChange={(e) => setNewTaskInline(e.target.value)}
                        placeholder="Task title and press Enter..."
                        className="flex-1 px-2.5 py-1 rounded-md text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 focus:outline-none"
                      />
                      <button type="submit" className="px-3 py-1 rounded-md text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950">
                        Add
                      </button>
                    </form>
                  )}

                  {visibleAgendaTasks.length === 0 ? (
                    <div className="py-12 text-center text-xs text-zinc-400">No tasks in this list</div>
                  ) : (
                    <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.06]">
                      {visibleAgendaTasks.map((t) => {
                        const isOver = !t.done && t.due && t.due < today;
                        return (
                          <div
                            key={t.id}
                            className="group flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-zinc-50/80 dark:hover:bg-white/[0.02] transition"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => handleUpdateTask(t, { done: !t.done })}
                                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition ${
                                  t.done
                                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-600 dark:text-emerald-400'
                                    : 'border-zinc-300 dark:border-zinc-600 hover:border-zinc-500'
                                }`}
                              >
                                {t.done && <Check className="w-2.5 h-2.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => openDailyDate(t.page.replace(/^Daily\/|\.md$/g, '') || today)}
                                className={`text-[13px] text-left truncate hover:text-indigo-600 dark:hover:text-indigo-400 ${
                                  t.done ? 'line-through text-zinc-400' : 'text-zinc-800 dark:text-zinc-200'
                                }`}
                              >
                                {t.title}
                              </button>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <ProjectBadge project={t.project} />
                              <StatusBadge status={t.status} />
                              <PrioritySignal priority={t.priority} />
                              {t.due && (
                                <span className={`text-[11px] tabular-nums ${isOver ? 'text-rose-500 font-medium' : 'text-zinc-400'}`}>
                                  {t.due.slice(5)}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Right: Compact Time Capsule */}
                <div className="lg:col-span-5">
                  <TimeExplorer
                    compact
                    today={today}
                    refreshSignal={refreshSignal}
                    onOpenDaily={openDailyDate}
                    onToggleTask={(t) => handleUpdateTask(t, { done: !t.done })}
                    onAskAiContext={openAiWithContext}
                    onExpandFull={() => setView('timeline')}
                    onGenerateWeeklyReport={async (ws) => {
                      try {
                        const res = await api.aiWeeklyReport(ws);
                        await refreshAll();
                        setActiveReportPath(res.relPath);
                        setView('reports');
                        notify(`Weekly report saved: ${res.relPath}`, 'success');
                      } catch (err) {
                        notify(err.message, 'error');
                        if (String(err.message).includes('API Key') || String(err.message).includes('API key')) setSettingsOpen(true);
                      }
                    }}
                    onOpenReport={(relPath) => {
                      setActiveReportPath(relPath);
                      setView('reports');
                    }}
                  />
                </div>
              </div>
            </>
          )}

          {view === 'today' && (
            <TodayView
              date={activeDate || today}
              onChangeDate={setActiveDate}
              onRefreshAll={refreshAll}
              onToggleTask={(t) => handleUpdateTask(t, { done: !t.done })}
              onNotify={notify}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {view === 'timeline' && (
            <TimeExplorer
              today={today}
              refreshSignal={refreshSignal}
              onOpenDaily={openDailyDate}
              onToggleTask={(t) => handleUpdateTask(t, { done: !t.done })}
              onAskAiContext={openAiWithContext}
              onGenerateWeeklyReport={async (ws) => {
                try {
                  const res = await api.aiWeeklyReport(ws);
                  await refreshAll();
                  setActiveReportPath(res.relPath);
                  setView('reports');
                  notify(`Weekly report saved: ${res.relPath}`, 'success');
                } catch (err) {
                  notify(err.message, 'error');
                  if (String(err.message).includes('API Key') || String(err.message).includes('API key')) setSettingsOpen(true);
                }
              }}
              onOpenReport={(relPath) => {
                setActiveReportPath(relPath);
                setView('reports');
              }}
            />
          )}

          {view === 'board' && (
            <BoardView
              tasks={tasks}
              projects={catalog.projects}
              today={today}
              onCreateTask={handleCreateTask}
              onUpdateTask={handleUpdateTask}
            />
          )}

          {view === 'knowledge' && (
            <KnowledgeView
              catalog={catalog}
              onRefreshCatalog={refreshAll}
              onNotify={notify}
            />
          )}

          {view === 'reports' && (
            <ReportsView
              catalog={catalog}
              today={today}
              selectedPath={activeReportPath}
              onRefreshAll={refreshAll}
              onNotify={notify}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {view === 'git' && (
            <GitHistoryView onRefreshAll={refreshAll} onNotify={notify} />
          )}
        </main>
      </div>

      <AiDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        context={aiContext}
        initialPrompt={aiInitialPrompt}
        onClearInitialPrompt={() => setAiInitialPrompt('')}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={refreshAll}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={setView}
        onOpenDaily={openDailyDate}
        onOpenAi={() => setAiOpen(true)}
      />

      {/* Minimal Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium wf-elevation-md ${
              t.type === 'error'
                ? 'bg-rose-600 text-white'
                : t.type === 'success'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
