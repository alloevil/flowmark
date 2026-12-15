import React, { useEffect, useState } from 'react';
import { FileText, Sparkles, History, RotateCcw, Camera, Loader2 } from 'lucide-react';
import { api } from '../api';
import { MarkdownPreview } from './MarkdownPreview';

export function ReportsView({ catalog, today, onRefreshAll, onNotify, onOpenSettings, selectedPath }) {
  const reports = catalog?.reports || [];
  const [activePath, setActivePath] = useState(selectedPath || reports[0]?.relPath || '');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (selectedPath) setActivePath(selectedPath);
    else if (!activePath && reports[0]?.relPath) setActivePath(reports[0].relPath);
  }, [selectedPath, reports]);

  const currentReport = reports.find((r) => r.relPath === activePath) || reports[0];

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await api.aiWeeklyReport(today);
      await onRefreshAll();
      setActivePath(res.relPath);
      onNotify(`Weekly report generated: ${res.relPath}`, 'success');
    } catch (err) {
      onNotify(err.message, 'error');
      if (String(err.message).includes('API Key') || String(err.message).includes('API key')) onOpenSettings();
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold tracking-tight">Weekly Reports</h1>
          <p className="text-xs text-zinc-400">Compiled from daily Markdown logs and SAG-Wiki evidence</p>
        </div>
        <button
          type="button"
          disabled={generating}
          onClick={handleGenerate}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 disabled:opacity-50"
        >
          {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-indigo-400 dark:text-indigo-600" />}
          Generate Weekly Report
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-4 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#121316] p-2 space-y-1">
          {reports.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-400">No weekly reports archived yet</div>
          ) : (
            reports.map((r) => (
              <button
                key={r.relPath}
                type="button"
                onClick={() => setActivePath(r.relPath)}
                className={`w-full text-left px-3 py-2 rounded-lg transition flex items-center justify-between gap-2 text-xs ${
                  currentReport?.relPath === r.relPath
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 font-medium'
                    : 'hover:bg-zinc-100 dark:hover:bg-white/[0.05] text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  {r.name.replace(/\.md$/, '')}
                </span>
                <span className="text-[11px] opacity-60 tabular-nums shrink-0">{r.mtime}</span>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-8 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#121316] p-5 min-h-[360px]">
          {currentReport ? (
            <MarkdownPreview content={currentReport.content} />
          ) : (
            <div className="py-16 text-center text-xs text-zinc-400">Select or generate a weekly report to preview it here</div>
          )}
        </div>
      </div>
    </div>
  );
}

export function GitHistoryView({ onRefreshAll, onNotify }) {
  const [commits, setCommits] = useState([]);
  const [selectedHash, setSelectedHash] = useState('');
  const [diffText, setDiffText] = useState('');
  const [busy, setBusy] = useState(false);

  const loadHistory = async () => {
    const res = await api.getGitHistory(25);
    const list = res.commits || [];
    setCommits(list);
    if (list[0] && !selectedHash) setSelectedHash(list[0].hash);
  };

  useEffect(() => {
    loadHistory().catch((e) => onNotify(e.message, 'error'));
  }, []);

  useEffect(() => {
    if (!selectedHash) return;
    api.getGitDiff(selectedHash)
      .then((res) => setDiffText(res.diff || ''))
      .catch(() => setDiffText(''));
  }, [selectedHash]);

  const handleSnapshot = async () => {
    setBusy(true);
    try {
      const res = await api.snapshot('manual ui checkpoint');
      await loadHistory();
      onRefreshAll();
      onNotify(res.committed ? `Snapshot committed (${res.hash})` : 'No unsaved changes in workspace', 'info');
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRollback = async (hash) => {
    if (!window.confirm(`Restore workspace non-destructively to ${hash}?`)) return;
    setBusy(true);
    try {
      const res = await api.rollback(hash);
      await loadHistory();
      onRefreshAll();
      onNotify(res.message || 'Restored and backed up safely', 'success');
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold tracking-tight">Snapshot Protection (Git Guard)</h1>
          <p className="text-xs text-zinc-400">Automatic snapshots in data/space-git before and after AI edits</p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleSnapshot}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
        >
          <Camera className="w-3.5 h-3.5" />
          Create Snapshot
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#121316] p-2 space-y-1 max-h-[540px] overflow-y-auto">
          {commits.map((c, idx) => (
            <div
              key={c.hash}
              onClick={() => setSelectedHash(c.hash)}
              className={`p-2.5 rounded-lg cursor-pointer transition ${
                selectedHash === c.hash
                  ? 'bg-zinc-100 dark:bg-white/[0.07]'
                  : 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">{c.hash}</span>
                <span className="text-[11px] text-zinc-400 tabular-nums">{c.date}</span>
              </div>
              <div className="text-xs text-zinc-800 dark:text-zinc-200 mt-1 line-clamp-2">{c.message}</div>
              {idx > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRollback(c.hash);
                  }}
                  className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-zinc-200/80 dark:border-white/[0.08] hover:border-rose-500/40 hover:text-rose-500 text-zinc-500"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restore this snapshot
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="lg:col-span-7 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-950 text-zinc-200 p-4 font-mono text-[11px] max-h-[540px] overflow-auto">
          <div className="flex items-center gap-2 text-zinc-400 mb-3 pb-2 border-b border-zinc-800">
            <History className="w-3.5 h-3.5" />
            Diff details: {selectedHash || '-'}
          </div>
          <pre className="whitespace-pre-wrap leading-relaxed">{diffText || 'Select any snapshot on the left to inspect its diff.'}</pre>
        </div>
      </div>
    </div>
  );
}
