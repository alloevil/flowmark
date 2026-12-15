import React from 'react';
import { Circle, CircleDot, AlertCircle, CheckCircle2 } from 'lucide-react';

/**
 * Linear-inspired 3-bar signal strength icon for priority (replaces loud emoji/capsule badges).
 */
export function PrioritySignal({ priority = 'medium', showLabel = false }) {
  const color =
    priority === 'high'
      ? 'text-rose-500'
      : priority === 'low'
        ? 'text-zinc-400 dark:text-zinc-500'
        : 'text-amber-500';
  const label = priority === 'high' ? 'High' : priority === 'low' ? 'Low' : 'Medium';
  const activeBars = priority === 'high' ? 3 : priority === 'medium' ? 2 : 1;

  return (
    <span className={`inline-flex items-center gap-1.5 text-[11.5px] font-medium ${color}`} title={`Priority: ${label}`}>
      <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <rect x="2" y="10" width="2.5" height="4" rx="0.75" opacity={activeBars >= 1 ? 1 : 0.25} />
        <rect x="6.75" y="6.5" width="2.5" height="7.5" rx="0.75" opacity={activeBars >= 2 ? 1 : 0.25} />
        <rect x="11.5" y="3" width="2.5" height="11" rx="0.75" opacity={activeBars >= 3 ? 1 : 0.25} />
      </svg>
      {showLabel && <span className="text-zinc-600 dark:text-zinc-300">{label}</span>}
    </span>
  );
}

export function PriorityBadge({ priority = 'medium' }) {
  return <PrioritySignal priority={priority} showLabel />;
}

export function StatusBadge({ status = 'todo' }) {
  const map = {
    todo: { label: 'Todo', icon: Circle, cls: 'text-zinc-500 dark:text-zinc-400' },
    doing: { label: 'Doing', icon: CircleDot, cls: 'text-indigo-500 dark:text-indigo-400' },
    blocked: { label: 'Blocked', icon: AlertCircle, cls: 'text-rose-500 dark:text-rose-400' },
    done: { label: 'Done', icon: CheckCircle2, cls: 'text-emerald-500 dark:text-emerald-400' },
  };
  const m = map[status] || map.todo;
  const Icon = m.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-[11.5px] font-medium ${m.cls}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{m.label}</span>
    </span>
  );
}

export function ProjectBadge({ project }) {
  if (!project) return null;
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium text-zinc-600 dark:text-zinc-300 bg-zinc-100/80 dark:bg-white/[0.06]">
      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500/80 shrink-0" />
      {project}
    </span>
  );
}
