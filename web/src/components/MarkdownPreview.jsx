import React from 'react';
import { Check } from 'lucide-react';

/**
 * Clean editorial Markdown block renderer without emojis or heavy box borders.
 */
export function MarkdownPreview({ content }) {
  const lines = String(content || '')
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '')
    .split(/\r?\n/)
    .filter((l) => !/^\$\{(widgets|wm|query)/.test(l.trim()));

  const elements = [];
  let inCode = false;
  let codeLines = [];

  const renderInline = (text) => {
    const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[\[[^\]]+\]\])/g);
    return parts.map((p, idx) => {
      if (p.startsWith('`') && p.endsWith('`')) {
        return (
          <code
            key={idx}
            className="px-1.5 py-0.5 mx-0.5 rounded text-[12px] font-mono bg-zinc-100 dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-200"
          >
            {p.slice(1, -1)}
          </code>
        );
      }
      if (p.startsWith('**') && p.endsWith('**')) {
        return <strong key={idx} className="font-semibold text-zinc-900 dark:text-zinc-100">{p.slice(2, -2)}</strong>;
      }
      if (p.startsWith('[[') && p.endsWith(']]')) {
        const inner = p.slice(2, -2).split('|').pop();
        return (
          <span key={idx} className="text-indigo-600 dark:text-indigo-400 underline decoration-indigo-500/30 underline-offset-2">
            {inner}
          </span>
        );
      }
      return p;
    });
  };

  lines.forEach((line, i) => {
    if (line.trim().startsWith('```')) {
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        inCode = false;
        elements.push(
          <pre
            key={`code-${i}`}
            className="my-2.5 p-3 rounded-lg bg-zinc-950 text-zinc-100 text-xs font-mono overflow-x-auto border border-zinc-800"
          >
            {codeLines.join('\n')}
          </pre>
        );
      }
      return;
    }
    if (inCode) {
      codeLines.push(line);
      return;
    }

    if (/^#\s+/.test(line)) {
      elements.push(
        <h1 key={i} className="text-base font-semibold tracking-tight mt-2 mb-2 text-zinc-900 dark:text-zinc-100">
          {renderInline(line.replace(/^#\s+/, ''))}
        </h1>
      );
    } else if (/^##\s+/.test(line)) {
      elements.push(
        <h2 key={i} className="text-[13px] font-semibold mt-4 mb-1.5 text-zinc-800 dark:text-zinc-200 pb-1 border-b border-zinc-200/70 dark:border-white/[0.07]">
          {renderInline(line.replace(/^##\s+/, ''))}
        </h2>
      );
    } else if (/^###\s+/.test(line)) {
      elements.push(
        <h3 key={i} className="text-xs font-semibold mt-3 mb-1 text-zinc-600 dark:text-zinc-400">
          {renderInline(line.replace(/^###\s+/, ''))}
        </h3>
      );
    } else if (/^>\s+/.test(line)) {
      elements.push(
        <blockquote key={i} className="my-2 pl-3 border-l-2 border-zinc-300 dark:border-zinc-700 text-xs text-zinc-500 dark:text-zinc-400">
          {renderInline(line.replace(/^>\s+/, ''))}
        </blockquote>
      );
    } else if (/^\s*-\s+\[([ xX])\]\s+/.test(line)) {
      const done = /^\s*-\s+\[[xX]\]/.test(line);
      const body = line
        .replace(/^\s*-\s+\[[ xX]\]\s+/, '')
        .replace(/\s*\[[a-zA-Z0-9_-]+:\s*[^\]]+\]/g, '');
      elements.push(
        <div key={i} className="flex items-start gap-2.5 my-1 text-[13px]">
          <span
            className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center border shrink-0 ${
              done
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-600 dark:text-emerald-400'
                : 'border-zinc-300 dark:border-zinc-700'
            }`}
          >
            {done && <Check className="w-2.5 h-2.5" />}
          </span>
          <span className={done ? 'line-through text-zinc-400 dark:text-zinc-500' : 'text-zinc-700 dark:text-zinc-300'}>
            {renderInline(body)}
          </span>
        </div>
      );
    } else if (/^\s*[-*]\s+/.test(line)) {
      elements.push(
        <div key={i} className="flex items-start gap-2.5 my-1 text-[13px] text-zinc-700 dark:text-zinc-300">
          <span className="mt-2 w-1 h-1 rounded-full bg-zinc-400 dark:bg-zinc-600 shrink-0" />
          <span>{renderInline(line.replace(/^\s*[-*]\s+/, ''))}</span>
        </div>
      );
    } else if (line.trim() === '') {
      elements.push(<div key={i} className="h-1" />);
    } else if (!/^<\/?(details|summary)>/i.test(line.trim())) {
      elements.push(
        <p key={i} className="text-[13px] leading-relaxed text-zinc-700 dark:text-zinc-300 my-1">
          {renderInline(line)}
        </p>
      );
    }
  });

  return <div className="space-y-0.5">{elements}</div>;
}
