import React, { useEffect, useState } from 'react';
import { X, CheckCircle2, AlertCircle, Loader2, KeyRound } from 'lucide-react';
import { api } from '../api';

const PRESETS = {
  deepseek: { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  openai: { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  qwen: { label: 'Qwen (DashScope)', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  gemini: { label: 'Gemini (OpenAI Compat)', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash' },
  ollama: { label: 'Ollama (Local)', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:14b' },
};

export function SettingsModal({ open, onClose, onSaved }) {
  const [preset, setPreset] = useState('deepseek');
  const [baseUrl, setBaseUrl] = useState('https://api.deepseek.com/v1');
  const [model, setModel] = useState('deepseek-chat');
  const [apiKey, setApiKey] = useState('');
  const [maskedKey, setMaskedKey] = useState('');
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  useEffect(() => {
    if (!open) return;
    setStatusMsg(null);
    api.getLlmSettings().then((res) => {
      const c = res.config;
      setPreset(c.providerPreset || 'deepseek');
      setBaseUrl(c.baseUrl || PRESETS.deepseek.baseUrl);
      setModel(c.model || PRESETS.deepseek.model);
      setMaskedKey(c.hasApiKey ? c.maskedKey : '');
      setApiKey('');
    }).catch(() => {});
  }, [open]);

  if (!open) return null;

  const choosePreset = (key) => {
    setPreset(key);
    if (PRESETS[key]) {
      setBaseUrl(PRESETS[key].baseUrl);
      setModel(PRESETS[key].model);
    }
  };

  const handleSaveAndTest = async (e) => {
    e.preventDefault();
    setTesting(true);
    setStatusMsg(null);
    try {
      const payload = {
        providerPreset: preset,
        baseUrl,
        model,
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
      };
      await api.saveLlmSettings(payload);
      const testRes = await api.testLlmSettings(payload);
      setStatusMsg({ ok: true, text: `Connected! Model reply: ${testRes.reply}` });
      onSaved?.();
    } catch (err) {
      setStatusMsg({ ok: false, text: err.message });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-indigo-500" />
            <h3 className="text-sm font-bold">LLM Configuration (OpenAI-Compatible)</h3>
          </div>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-zinc-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {Object.entries(PRESETS).map(([k, info]) => (
            <button
              key={k}
              type="button"
              onClick={() => choosePreset(k)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                preset === k
                  ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                  : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800'
              }`}
            >
              {info.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSaveAndTest} className="space-y-3 text-xs">
          <div>
            <label className="block text-zinc-500 mb-1">Base URL</label>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono"
            />
          </div>
          <div>
            <label className="block text-zinc-500 mb-1">Model Name</label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono"
            />
          </div>
          <div>
            <label className="block text-zinc-500 mb-1">
              API Key {maskedKey && <span className="text-emerald-600 ml-1">(Saved: {maskedKey}; leave blank to keep)</span>}
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={maskedKey ? 'Paste a new key to replace' : 'sk-...'}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono"
            />
          </div>

          {statusMsg && (
            <div
              className={`p-3 rounded-xl flex items-start gap-2 text-xs ${
                statusMsg.ok
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                  : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20'
              }`}
            >
              {statusMsg.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{statusMsg.text}</span>
            </div>
          )}

          <p className="text-[11px] text-zinc-400">
            Keys are stored locally in `data/llm-config.json` and excluded from `space/` and Git.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700">
              Close
            </button>
            <button
              type="submit"
              disabled={testing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save &amp; Test Connection
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
