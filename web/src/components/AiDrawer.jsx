import React, { useEffect, useRef, useState } from 'react';
import { X, Sparkles, Send, Loader2, Search, Settings, AlertCircle } from 'lucide-react';
import { api } from '../api';
import { MarkdownPreview } from './MarkdownPreview';

export function AiDrawer({ open, onClose, context, initialPrompt, onOpenSettings, onClearInitialPrompt }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hi! I am your FlowMark AI Assistant. I answer with your active day/week context and automatically call **SAG-Wiki** to cite past logs, projects, and `Docs/` files.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    if (open && initialPrompt) {
      sendMessage(initialPrompt);
      onClearInitialPrompt?.();
    }
  }, [open, initialPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (textToSend) => {
    const text = (textToSend ?? input).trim();
    if (!text || loading) return;
    if (!textToSend) setInput('');

    const nextHistory = [...messages, { role: 'user', content: text }];
    setMessages(nextHistory);
    setLoading(true);
    try {
      const apiMsgs = nextHistory
        .filter((m, idx) => idx > 0 || m.role === 'user')
        .map((m) => ({ role: m.role, content: m.content }));
      const res = await api.aiChat(apiMsgs, context);
      setMessages([
        ...nextHistory,
        {
          role: 'assistant',
          content: res.content || '(Empty response)',
          toolTrace: res.toolTrace || [],
        },
      ]);
    } catch (err) {
      setMessages([
        ...nextHistory,
        {
          role: 'assistant',
          content: err.message,
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-40 w-full sm:w-[420px] border-l border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0e0f12] wf-elevation-md flex flex-col">
      <div className="px-4 py-3 border-b border-zinc-200/70 dark:border-white/[0.07] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400 dark:text-indigo-600" />
          </div>
          <div>
            <div className="text-[13px] font-semibold">AI Assistant</div>
            <div className="text-[11px] text-zinc-400">
              {context?.scope === 'week'
                ? `Week context · ${context.weekStart}`
                : context?.date
                  ? `Day context · ${context.date}`
                  : 'Workspace + SAG-Wiki'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenSettings}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
            title="Configure LLM API Key"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="px-4 py-2 border-b border-zinc-200/60 dark:border-white/[0.06] flex gap-1.5 overflow-x-auto">
        {[
          'Summarize recent progress',
          'Search FlowMarkSetup history',
          'Suggest tomorrow top priorities',
        ].map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => sendMessage(q)}
            className="px-2.5 py-1 rounded-md text-[11px] bg-zinc-100/80 dark:bg-white/[0.05] hover:bg-zinc-200/70 dark:hover:bg-white/[0.1] text-zinc-600 dark:text-zinc-300 whitespace-nowrap transition"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            {Array.isArray(m.toolTrace) && m.toolTrace.length > 0 && (
              <div className="mb-1 flex flex-wrap gap-1">
                {m.toolTrace.map((tt, ti) => (
                  <span
                    key={ti}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                  >
                    <Search className="w-2.5 h-2.5" />
                    Searched {tt.name}
                  </span>
                ))}
              </div>
            )}
            <div
              className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                m.role === 'user'
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : m.isError
                    ? 'bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-start gap-2'
                    : 'bg-zinc-100/80 dark:bg-white/[0.05] text-zinc-800 dark:text-zinc-200'
              }`}
            >
              {m.isError ? (
                <>
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{m.content}</span>
                </>
              ) : m.role === 'user' ? (
                m.content
              ) : (
                <MarkdownPreview content={m.content} />
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Searching &amp; thinking...
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="p-3 border-t border-zinc-200/70 dark:border-white/[0.07] flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask questions, search docs, or plan next steps..."
          className="flex-1 px-3 py-2 rounded-lg text-xs bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] focus:outline-none focus:border-zinc-400"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-3 py-2 rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 hover:opacity-90 disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
