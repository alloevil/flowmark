import React, { useState } from 'react';
import { Search, FolderKanban, FileText, Upload, Plus, Loader2 } from 'lucide-react';
import { api } from '../api';
import { MarkdownPreview } from './MarkdownPreview';

export function KnowledgeView({ catalog, onRefreshCatalog, onNotify }) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchHits, setSearchHits] = useState(null);
  const [selectedProject, setSelectedProject] = useState(null);
  const [newProjName, setNewProjName] = useState('');
  const [showNewProj, setShowNewProj] = useState(false);
  const [uploading, setUploading] = useState(false);

  const runSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const res = await api.sagSearch(query.trim(), 'fast', 12);
      setSearchHits(res.results || []);
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSearching(false);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
      await api.uploadDoc(file.name, btoa(binary));
      onNotify(`Uploaded ${file.name} to Docs/ and refreshed index`, 'success');
      onRefreshCatalog();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newProjName.trim()) return;
    try {
      await api.createProject({ name: newProjName.trim() });
      setNewProjName('');
      setShowNewProj(false);
      onRefreshCatalog();
      onNotify('Project page created', 'success');
    } catch (err) {
      onNotify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#121316] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-semibold tracking-tight">SAG-Wiki Cross-Document Search</h1>
            <p className="text-xs text-zinc-400">Zero-vector search across Daily/ logs, Projects/, and Docs/ knowledge files</p>
          </div>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200/80 dark:border-white/[0.08] hover:bg-zinc-50 dark:hover:bg-white/[0.05] cursor-pointer">
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            Upload to Docs/
            <input type="file" onChange={handleUpload} className="hidden" />
          </label>
        </div>

        <form onSubmit={runSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search keywords or questions across logs, projects, and PDFs..."
              className="w-full pl-9 pr-3 py-2 rounded-lg text-[13px] bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] focus:outline-none focus:border-zinc-400"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-4 py-2 rounded-lg text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 disabled:opacity-50"
          >
            {searching ? 'Searching...' : 'Search'}
          </button>
        </form>

        {searchHits !== null && (
          <div className="space-y-2.5 pt-2">
            <div className="text-xs text-zinc-500">Matched {searchHits.length} source snippets</div>
            {searchHits.length === 0 ? (
              <div className="text-xs text-zinc-400 py-4 text-center">No matching passages found</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
                {searchHits.map((hit, i) => {
                  const rel = String(hit.path || '').replace(/^.*[/\\]space[/\\]/, '').replace(/\\/g, '/');
                  return (
                    <div
                      key={i}
                      className="rounded-lg border border-zinc-200/70 dark:border-white/[0.07] bg-zinc-50/70 dark:bg-white/[0.03] p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-medium text-indigo-600 dark:text-indigo-400 truncate">{rel}</span>
                        {hit.start_line && (
                          <span className="text-zinc-400 shrink-0 tabular-nums">
                            L{hit.start_line}{hit.end_line ? `-${hit.end_line}` : ''}
                          </span>
                        )}
                      </div>
                      {hit.heading && <div className="text-[11px] text-zinc-500 truncate">{hit.heading}</div>}
                      <pre className="text-xs text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap font-sans leading-relaxed line-clamp-5">
                        {hit.content}
                      </pre>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#121316] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-semibold flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-zinc-400" />
              Projects ({catalog?.projects?.length || 0})
            </h3>
            <button
              type="button"
              onClick={() => setShowNewProj(!showNewProj)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-zinc-200/80 dark:border-white/[0.08] hover:bg-zinc-50 dark:hover:bg-white/[0.05]"
            >
              <Plus className="w-3.5 h-3.5" /> New
            </button>
          </div>

          {showNewProj && (
            <form onSubmit={handleCreateProject} className="flex gap-2">
              <input
                type="text"
                value={newProjName}
                onChange={(e) => setNewProjName(e.target.value)}
                placeholder="Project name"
                className="flex-1 px-3 py-1.5 rounded-lg text-xs border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950"
              />
              <button type="submit" className="px-3 py-1.5 rounded-lg text-xs bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950">
                Create
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(catalog?.projects || []).map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => setSelectedProject(p)}
                className={`text-left p-3 rounded-lg border transition ${
                  selectedProject?.name === p.name
                    ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-50 dark:bg-white/[0.04]'
                    : 'border-zinc-200/70 dark:border-white/[0.07] hover:border-zinc-300 dark:hover:border-white/[0.15]'
                }`}
              >
                <div className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">{p.name}</div>
                <div className="mt-1 text-[11px] text-zinc-400">
                  Open {p.openCount} · Done {p.doneCount}
                </div>
              </button>
            ))}
          </div>

          {selectedProject && (
            <div className="mt-3 pt-3 border-t border-zinc-200/70 dark:border-white/[0.07]">
              <div className="text-[11px] font-mono text-zinc-400 mb-2">
                {selectedProject.relPath || `Projects/${selectedProject.name}.md`}
              </div>
              {selectedProject.content ? (
                <MarkdownPreview content={selectedProject.content} />
              ) : (
                <div className="text-xs text-zinc-400">This project exists via task tags only; no dedicated page yet.</div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#121316] p-4 space-y-3">
          <h3 className="text-[13px] font-semibold flex items-center gap-2">
            <FileText className="w-4 h-4 text-zinc-400" />
            Docs/ Knowledge Base ({catalog?.docs?.length || 0})
          </h3>
          {(catalog?.docs || []).length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-400 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-lg">
              Upload PDF, Word, PowerPoint, or Markdown files here
            </div>
          ) : (
            <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.06]">
              {catalog.docs.map((d) => (
                <div key={d.relPath} className="flex items-center justify-between py-2 text-xs">
                  <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">{d.name}</span>
                  <span className="text-zinc-400 shrink-0 tabular-nums">{d.mtime}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
