import React, { useMemo, useState } from 'react';
import { Plus, Check, Calendar, X } from 'lucide-react';
import { PrioritySignal, ProjectBadge, StatusBadge } from './Badge';

export function BoardView({ tasks, projects, today, onCreateTask, onUpdateTask }) {
  const [groupBy, setGroupBy] = useState('priority');
  const [projectFilter, setProjectFilter] = useState('');
  const [draggedTask, setDraggedTask] = useState(null);
  const [dragOverKey, setDragOverKey] = useState(null);

  const [addingCol, setAddingCol] = useState(null);
  const [newTitle, setNewTitle] = useState('');
  const [editingTask, setEditingTask] = useState(null);

  const filteredTasks = useMemo(() => {
    return (tasks || []).filter((t) => {
      if (groupBy !== 'status' && t.done) return false;
      if (projectFilter && t.project !== projectFilter) return false;
      return true;
    });
  }, [tasks, groupBy, projectFilter]);

  const columns = useMemo(() => {
    if (groupBy === 'priority') {
      return [
        { key: 'high', label: 'High Priority', dot: 'bg-rose-500' },
        { key: 'medium', label: 'Medium Priority', dot: 'bg-amber-500' },
        { key: 'low', label: 'Low Priority', dot: 'bg-zinc-400' },
      ];
    }
    if (groupBy === 'status') {
      return [
        { key: 'todo', label: 'Todo', dot: 'bg-zinc-400' },
        { key: 'doing', label: 'Doing', dot: 'bg-indigo-500' },
        { key: 'blocked', label: 'Blocked', dot: 'bg-rose-500' },
        { key: 'done', label: 'Done', dot: 'bg-emerald-500' },
      ];
    }
    const set = new Set((projects || []).map((p) => p.name));
    filteredTasks.forEach((t) => {
      if (t.project) set.add(t.project);
    });
    const list = Array.from(set)
      .sort()
      .map((name) => ({ key: name, label: name, dot: 'bg-indigo-500' }));
    list.push({ key: '__unassigned__', label: 'Unassigned', dot: 'bg-zinc-400' });
    return list;
  }, [groupBy, projects, filteredTasks]);

  const matchesColumn = (task, colKey) => {
    if (groupBy === 'priority') return (task.priority || 'medium') === colKey;
    if (groupBy === 'status') return (task.done ? 'done' : task.status || 'todo') === colKey;
    if (colKey === '__unassigned__') return !task.project;
    return task.project === colKey;
  };

  const handleDrop = async (colKey) => {
    setDragOverKey(null);
    if (!draggedTask) return;
    const target = draggedTask;
    setDraggedTask(null);
    if (matchesColumn(target, colKey)) return;

    const patch = {};
    if (groupBy === 'priority') patch.priority = colKey;
    else if (groupBy === 'status') {
      patch.status = colKey;
      patch.done = colKey === 'done';
    } else {
      patch.project = colKey === '__unassigned__' ? '' : colKey;
    }
    await onUpdateTask(target, patch);
  };

  const handleQuickAdd = async (e, colKey) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await onCreateTask({
      title: newTitle.trim(),
      priority: groupBy === 'priority' ? colKey : 'medium',
      status: groupBy === 'status' ? colKey : 'todo',
      done: groupBy === 'status' && colKey === 'done',
      project: groupBy === 'project' ? (colKey === '__unassigned__' ? '' : colKey) : projectFilter,
      due: today,
    });
    setNewTitle('');
    setAddingCol(null);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-base font-semibold tracking-tight">Task Board</h1>
            <p className="text-xs text-zinc-400">Drag cards between columns or click to edit — syncs straight to Markdown</p>
          </div>
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-2.5 py-1 rounded-lg text-xs bg-white dark:bg-[#121316] border border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300"
          >
            <option value="">All projects</option>
            {(projects || []).map((p) => (
              <option key={p.name} value={p.name}>{p.name}</option>
            ))}
          </select>
        </div>

        <div className="inline-flex p-0.5 rounded-lg bg-zinc-100 dark:bg-white/[0.05]">
          {[
            ['priority', 'Priority'],
            ['project', 'Project'],
            ['status', 'Status'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setGroupBy(id)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition ${
                groupBy === id
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-4 items-start">
        {columns.map((col) => {
          const colItems = filteredTasks.filter((t) => matchesColumn(t, col.key));
          const isOver = dragOverKey === col.key;
          return (
            <div
              key={col.key}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverKey(col.key);
              }}
              onDragLeave={() => setDragOverKey(null)}
              onDrop={() => handleDrop(col.key)}
              className={`rounded-xl p-3 transition min-h-[240px] ${
                isOver
                  ? 'bg-indigo-500/[0.06] ring-1 ring-indigo-500/40'
                  : 'bg-zinc-50/80 dark:bg-[#101114] border border-zinc-200/60 dark:border-white/[0.06]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${col.dot}`} />
                  <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                    {col.label}
                  </span>
                  <span className="text-[11px] text-zinc-400 tabular-nums">{colItems.length}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAddingCol(addingCol === col.key ? null : col.key);
                    setNewTitle('');
                  }}
                  className="p-1 rounded-md text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-white/[0.06]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {addingCol === col.key && (
                <form onSubmit={(e) => handleQuickAdd(e, col.key)} className="mb-2.5 space-y-1.5">
                  <input
                    autoFocus
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Task title and Enter..."
                    className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 focus:outline-none"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button type="button" onClick={() => setAddingCol(null)} className="px-2 py-0.5 text-[11px] text-zinc-500">
                      Cancel
                    </button>
                    <button type="submit" className="px-2.5 py-0.5 rounded-md text-[11px] bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950">
                      Add
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {colItems.length === 0 ? (
                  <div className="py-8 text-center text-[11px] text-zinc-400">Drag here or click + to add</div>
                ) : (
                  colItems.map((t) => {
                    const isOverdue = !t.done && t.due && t.due < today;
                    return (
                      <div
                        key={t.id}
                        draggable
                        onDragStart={() => setDraggedTask(t)}
                        onDragEnd={() => {
                          setDraggedTask(null);
                          setDragOverKey(null);
                        }}
                        onClick={() => setEditingTask({ ...t })}
                        className="group rounded-lg bg-white dark:bg-[#16181d] p-3 wf-elevation-sm hover:ring-1 hover:ring-zinc-300 dark:hover:ring-zinc-700 transition cursor-grab active:cursor-grabbing"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`text-[13px] font-medium leading-snug ${
                              t.done ? 'line-through text-zinc-400' : 'text-zinc-800 dark:text-zinc-100'
                            }`}
                          >
                            {t.title}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateTask(t, { done: !t.done });
                            }}
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 transition ${
                              t.done
                                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-600 dark:text-emerald-400'
                                : 'border-zinc-300 dark:border-zinc-700 text-transparent hover:border-emerald-500 hover:text-emerald-500'
                            }`}
                          >
                            <Check className="w-2.5 h-2.5" />
                          </button>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <PrioritySignal priority={t.priority} />
                          <ProjectBadge project={t.project} />
                          {groupBy !== 'status' && <StatusBadge status={t.status} />}
                          {t.due && (
                            <span
                              className={`ml-auto inline-flex items-center gap-1 text-[11px] tabular-nums ${
                                isOverdue ? 'text-rose-500 font-medium' : 'text-zinc-400'
                              }`}
                            >
                              <Calendar className="w-3 h-3" />
                              {t.due.slice(5)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Modal */}
      {editingTask && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setEditingTask(null)}>
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#141519] wf-elevation-md p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Edit Task · {editingTask.page}</h3>
              <button type="button" onClick={() => setEditingTask(null)} className="text-zinc-400 hover:text-zinc-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-zinc-500 mb-1">Task Title</label>
                <input
                  type="text"
                  value={editingTask.title}
                  onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-500 mb-1">Priority</label>
                  <select
                    value={editingTask.priority}
                    onChange={(e) => setEditingTask({ ...editingTask, priority: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-500 mb-1">Status</label>
                  <select
                    value={editingTask.status}
                    onChange={(e) =>
                      setEditingTask({
                        ...editingTask,
                        status: e.target.value,
                        done: e.target.value === 'done',
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950"
                  >
                    <option value="todo">Todo</option>
                    <option value="doing">Doing</option>
                    <option value="blocked">Blocked</option>
                    <option value="done">Done</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-500 mb-1">Project</label>
                  <input
                    type="text"
                    value={editingTask.project || ''}
                    onChange={(e) => setEditingTask({ ...editingTask, project: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-zinc-500 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={editingTask.due || ''}
                    onChange={(e) => setEditingTask({ ...editingTask, due: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="px-3 py-1.5 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = tasks.find((x) => x.id === editingTask.id) || editingTask;
                  await onUpdateTask(target, {
                    title: editingTask.title,
                    priority: editingTask.priority,
                    status: editingTask.status,
                    done: editingTask.done,
                    project: editingTask.project,
                    due: editingTask.due,
                  });
                  setEditingTask(null);
                }}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
