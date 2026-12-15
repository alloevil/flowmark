import React, { useEffect, useState } from 'react';
import { Search, Calendar, Sparkles, ArrowRight, X } from 'lucide-react';
import { api } from '../api';

export function CommandPalette({ open, onClose, onNavigate, onOpenDaily, onOpenAi }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setQ('');
      setHits([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !q.trim() || /^\d{4}-\d{2}-\d{2}$/.test(q.trim())) {
      setHits([]);
      return;
    }
    const id = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.sagSearch(q.trim(), 'fast', 6);
        setHits(res.results || []);
      } catch {
        setHits([]);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(id);
  }, [q, open]);

  if (!open) return null;

  const trimmed = q.trim();
  const isDate = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-start justify-center pt-[12vh] p-4" onClick={onClose}>
      <div
        className="w-full max-w-xl rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
          <Search className="w-4 h-4 text-zinc-400" />
          <input
            autoFocus
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Type a date (2026-12-10), view name, or search via SAG-Wiki..."
            className="flex-1 bg-transparent text-sm focus:outline-none"
          />
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-zinc-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-2 max-h-80 overflow-y-auto space-y-1">
          {isDate && (
            <button
              type="button"
              onClick={() => {
                onOpenDaily(trimmed);
                onClose();
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-medium"
            >
              <span className="inline-flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                Open Daily Log: {trimmed}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          {!trimmed && (
            <div className="space-y-1">
              {[
                ['Overview', 'overview'],
                ['Daily Log', 'today'],
                ['Time Capsule (Day / Week)', 'timeline'],
                ['Task Board', 'board'],
                ['Projects & Docs (SAG-Wiki)', 'knowledge'],
                ['Weekly Reports', 'reports'],
                ['Snapshots (Git Guard)', 'git'],
              ].map(([label, view]) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => {
                    onNavigate(view);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
                >
                  <span>Go to: {label}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  onOpenAi();
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs hover:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  Open AI Assistant Drawer
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {loading && <div className="px-3 py-4 text-xs text-zinc-400 text-center">Searching SAG-Wiki...</div>}

          {hits.map((h, i) => {
            const rel = String(h.path || '').replace(/^.*[/\\]space[/\\]/, '').replace(/\\/g, '/');
            return (
              <button
                key={i}
                type="button"
                onClick={() => {
                  const dm = /^Daily\/(\d{4}-\d{2}-\d{2})\.md$/.exec(rel);
                  if (dm) onOpenDaily(dm[1]);
                  else onNavigate('knowledge');
                  onClose();
                }}
                className="w-full text-left px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 space-y-0.5"
              >
                <div className="flex items-center justify-between text-[11px] text-indigo-600 dark:text-indigo-400 font-mono">
                  <span>{rel}</span>
                  {h.start_line && <span className="text-zinc-400">L{h.start_line}</span>}
                </div>
                <div className="text-xs text-zinc-700 dark:text-zinc-300 line-clamp-2">{h.content}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
