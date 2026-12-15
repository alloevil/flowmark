import fs from 'node:fs';
import path from 'node:path';
import { LLM_CONFIG_FILE, SPACE_DIR, resolveSafeSpacePath } from './config.mjs';
import { createSnapshot } from './git.mjs';
import { sagSearch, sagMatch } from './sag.mjs';
import {
  ensureDailyFile,
  formatLocalDate,
  getAllTasks,
  getMondayOfWeek,
  getProjectsAndDocs,
  getWeekDetail,
  parseDailyDocument,
} from './markdown.mjs';

const DEFAULT_LLM_CONFIG = {
  providerPreset: 'deepseek',
  baseUrl: 'https://api.deepseek.com/v1',
  apiKey: '',
  model: 'deepseek-chat',
};

/**
 * Reads data/llm-config.json (also falls back to inspecting Library/Secrets.md if not yet migrated).
 */
export function loadLlmConfig() {
  if (fs.existsSync(LLM_CONFIG_FILE)) {
    const raw = fs.readFileSync(LLM_CONFIG_FILE, 'utf8').replace(/^\uFEFF/, '');
    return { ...DEFAULT_LLM_CONFIG, ...JSON.parse(raw) };
  }
  // Best-effort read from legacy Library/Secrets.md if user edited it earlier
  const legacySecrets = path.join(SPACE_DIR, 'Library', 'Secrets.md');
  if (fs.existsSync(legacySecrets)) {
    const txt = fs.readFileSync(legacySecrets, 'utf8');
    const keyM = /local\s+api_key\s*=\s*"([^"]+)"/.exec(txt);
    const urlM = /local\s+base_url\s*=\s*"([^"]+)"/.exec(txt);
    const modM = /local\s+model_name\s*=\s*"([^"]+)"/.exec(txt);
    if (keyM && keyM[1] !== 'REPLACE_WITH_YOUR_API_KEY') {
      return {
        providerPreset: 'custom',
        apiKey: keyM[1],
        baseUrl: urlM?.[1] || DEFAULT_LLM_CONFIG.baseUrl,
        model: modM?.[1] || DEFAULT_LLM_CONFIG.model,
      };
    }
  }
  return { ...DEFAULT_LLM_CONFIG };
}

export function saveLlmConfig(input) {
  const current = loadLlmConfig();
  const next = {
    providerPreset: input.providerPreset || current.providerPreset || 'custom',
    baseUrl: String(input.baseUrl || current.baseUrl || '').trim().replace(/\/+$/, ''),
    apiKey: input.apiKey === undefined || input.apiKey === '********' ? current.apiKey : String(input.apiKey).trim(),
    model: String(input.model || current.model || '').trim(),
  };
  fs.mkdirSync(path.dirname(LLM_CONFIG_FILE), { recursive: true });
  fs.writeFileSync(LLM_CONFIG_FILE, JSON.stringify(next, null, 2), 'utf8');
  return next;
}

export function getPublicLlmConfig() {
  const cfg = loadLlmConfig();
  return {
    providerPreset: cfg.providerPreset,
    baseUrl: cfg.baseUrl,
    model: cfg.model,
    hasApiKey: Boolean(cfg.apiKey && cfg.apiKey !== 'REPLACE_WITH_YOUR_API_KEY'),
    maskedKey: cfg.apiKey ? `${cfg.apiKey.slice(0, 4)}••••${cfg.apiKey.slice(-4)}` : '',
  };
}

function stripCodeFence(text) {
  const s = String(text || '').trim();
  const m = /^```[a-zA-Z0-9_-]*\r?\n([\s\S]*)\r?\n```$/.exec(s);
  return m ? m[1].trim() : s;
}

const SAG_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'sag_search',
      description: 'Search local work logs, projects, and Docs/ (including PDF/Word) using SAG-Wiki.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search keywords or question' },
          limit: { type: 'integer', description: 'Max snippets (default 6)' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'sag_match',
      description: 'Exact substring or regex grep across workspace files via SAG-Wiki.',
      parameters: {
        type: 'object',
        properties: {
          pattern: { type: 'string', description: 'Literal text or regex' },
        },
        required: ['pattern'],
      },
    },
  },
];

async function executeSagTool(name, rawArgs) {
  let args = {};
  try {
    args = typeof rawArgs === 'string' ? JSON.parse(rawArgs) : rawArgs || {};
  } catch {
    args = {};
  }
  if (name === 'sag_search') {
    const res = await sagSearch(args.query || '', 'fast', args.limit || 6);
    return JSON.stringify(res.results || []);
  }
  if (name === 'sag_match') {
    const res = await sagMatch(args.pattern || '', { limit: 20 });
    return JSON.stringify(res?.structuredContent?.results || res?.content || []);
  }
  return JSON.stringify({ error: `Unknown tool: ${name}` });
}

/**
 * Calls an OpenAI-compatible Chat Completions endpoint with optional SAG-Wiki tool loop.
 */
export async function callLlmChat({ messages, systemPrompt, enableTools = true, temperature = 0.2 }) {
  const cfg = loadLlmConfig();
  if (!cfg.apiKey || cfg.apiKey === 'REPLACE_WITH_YOUR_API_KEY') {
    throw new Error('LLM API key is not configured yet. Open Model & Keys (bottom-left) to add one.');
  }
  if (!cfg.baseUrl || !cfg.model) {
    throw new Error('Model Base URL or Model name is incomplete.');
  }

  const endpoint = `${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const convo = [];
  if (systemPrompt) convo.push({ role: 'system', content: systemPrompt });
  convo.push(...messages);

  const toolTrace = [];
  for (let round = 0; round < 4; round++) {
    const payload = {
      model: cfg.model,
      messages: convo,
      temperature,
    };
    if (enableTools && round < 3) {
      payload.tools = SAG_TOOLS;
      payload.tool_choice = 'auto';
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    const text = await res.text();
    if (!res.ok) {
      throw new Error(`LLM API returned error (${res.status}): ${text.slice(0, 300)}`);
    }
    const data = JSON.parse(text);
    const choice = data?.choices?.[0]?.message;
    if (!choice) throw new Error('LLM returned no valid message content.');

    if (Array.isArray(choice.tool_calls) && choice.tool_calls.length > 0) {
      convo.push(choice);
      for (const tc of choice.tool_calls) {
        let toolOut = '';
        try {
          toolOut = await executeSagTool(tc.function?.name, tc.function?.arguments);
        } catch (e) {
          toolOut = JSON.stringify({ error: e.message });
        }
        toolTrace.push({ name: tc.function?.name, arguments: tc.function?.arguments });
        convo.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: toolOut,
        });
      }
      continue;
    }

    return { content: choice.content || '', toolTrace };
  }

  throw new Error('Exceeded maximum AI tool call rounds.');
}

/**
 * Tests LLM connectivity with a lightweight 1-turn request.
 */
export async function testLlmConnection() {
  const result = await callLlmChat({
    messages: [{ role: 'user', content: 'Reply with OK only.' }],
    enableTools: false,
    temperature: 0,
  });
  return { ok: true, reply: result.content.trim() };
}

/**
 * Organizes a Daily log directly (with before/after Git snapshots).
 */
export async function organizeDailyLog(dateStr) {
  const { relPath, fullPath } = ensureDailyFile(dateStr);
  const originalText = fs.readFileSync(fullPath, 'utf8');
  const { projects } = getProjectsAndDocs();
  const projectList = projects.map((p) => p.name).join(', ') || '(no existing projects yet)';

  const beforeSnap = await createSnapshot(`before AI organize ${relPath}`);

  const prompt = `Organize the daily work log below (Date: ${dateStr}, File: ${relPath}).
Existing project names (reuse when applicable): ${projectList}

Rules:
1. Inspect "## Quick Capture" (or any existing quick notes) and current sections:
   - Summarize finished work cleanly under \`## Completed Today\` (preserve existing completed items).
   - Break down next actions under \`## Up Next\` using canonical task syntax:
     \`- [ ] Task description #ProjectName [priority: high|medium|low] [status: todo|doing|blocked] [project: ProjectName] [due: YYYY-MM-DD]\`
     (Default due date to ${dateStr} if unspecified; if notes say an open task is now done, mark it \`- [x] ... [status: done]\` and reflect it in Completed Today.)
   - Append the raw captured text into the bottom \`<details>\` archive block with a timestamp, and clear \`## Quick Capture\` for new notes.
2. If historical projects, issues, or Docs/ files are mentioned, call \`sag_search\` for context and add a nested citation line \`  - Source: ...\`.
3. Preserve the leading YAML Frontmatter (tags: journal, date: "${dateStr}").
4. Write in English unless the source notes are clearly in another language (keep section headers in English).
5. Output ONLY the full updated Markdown file without wrapping it in a \`\`\`markdown code fence.

Original document:
---
${originalText}`;

  const llmRes = await callLlmChat({
    messages: [{ role: 'user', content: prompt }],
    enableTools: true,
  });

  const updated = stripCodeFence(llmRes.content);
  if (!updated || updated.length < 20) {
    throw new Error('AI returned unexpected empty output; original file preserved.');
  }

  fs.writeFileSync(fullPath, updated + '\n', 'utf8');
  const afterSnap = await createSnapshot(`after AI organize ${relPath}`);

  return {
    relPath,
    updated,
    beforeHash: beforeSnap.hash,
    afterHash: afterSnap.hash,
    toolTrace: llmRes.toolTrace,
  };
}

/**
 * Generates an end-of-day review into Daily/<date>.md with Git snapshots.
 */
export async function generateDailyReview(dateStr) {
  const { relPath, fullPath } = ensureDailyFile(dateStr);
  const currentText = fs.readFileSync(fullPath, 'utf8');
  const openTasks = getAllTasks()
    .filter((t) => !t.done)
    .slice(0, 40)
    .map((t) => `- [${t.priority}] ${t.title} (project: ${t.project || 'none'}, due: ${t.due || 'none'}, source: ${t.page})`)
    .join('\n');

  const beforeSnap = await createSnapshot(`before AI daily review ${relPath}`);

  const prompt = `Generate a concise end-of-day review from today's log (${dateStr}) and open backlog, returning the complete updated Markdown file (update ONLY \`## Daily Review & Sources\`, leaving all other sections untouched).

Required sections inside the review:
- **Key Progress Today**: Up to 3 factual bullets grounded strictly in recorded entries.
- **Risks & Overdue Alerts**: Flag any overdue tasks (due < ${dateStr}) or blockers.
- **Top 3 Priorities Tomorrow**: Recommend the 3 highest-impact next tasks with their source file path.

Do not wrap the output in outer code fences.

Today's log:
---
${currentText}

Open tasks across workspace:
${openTasks}`;

  const llmRes = await callLlmChat({
    messages: [{ role: 'user', content: prompt }],
    enableTools: true,
  });

  const updated = stripCodeFence(llmRes.content);
  if (!updated || updated.length < 20) {
    throw new Error('AI generated an empty daily review.');
  }

  fs.writeFileSync(fullPath, updated + '\n', 'utf8');
  const afterSnap = await createSnapshot(`after AI daily review ${relPath}`);

  return {
    relPath,
    updated,
    beforeHash: beforeSnap.hash,
    afterHash: afterSnap.hash,
  };
}

/**
 * Generates a weekly report into Reports/Weekly-<weekStart>.md.
 */
export async function generateWeeklyReport(weekStartInput) {
  const weekStart = getMondayOfWeek(weekStartInput || formatLocalDate());
  const detail = getWeekDetail(weekStart);

  const chunks = [];
  for (const d of detail.dailyList) {
    if (d.exists) {
      const doc = parseDailyDocument(d.date);
      chunks.push(`=== ${d.relPath} (${d.date}) ===\n${doc.rawContent}`);
    }
  }
  if (chunks.length === 0) {
    throw new Error(`No daily logs found for ${detail.weekStart} ~ ${detail.weekEnd}.`);
  }

  const openLines = detail.openTasks.map(
    (t) => `- ${t.title} [project: ${t.project || 'none'}] [due: ${t.due || 'none'}] (source: ${t.page})`
  );

  const reportRel = `Reports/Weekly-${detail.weekStart}.md`;
  const reportFull = resolveSafeSpacePath(reportRel);
  const beforeSnap = await createSnapshot(`before AI weekly report ${reportRel}`);

  const prompt = `Generate a factual, citation-backed English weekly report from the daily logs and open tasks below for ${detail.weekStart} ~ ${detail.weekEnd} (${detail.weekId}). Call \`sag_search\` whenever project documents or background context need verification.

Requirements:
1. Output raw Markdown only (no outer \`\`\`markdown fence), starting with \`# Weekly Report (${detail.weekStart} ~ ${detail.weekEnd} · ${detail.weekId})\`.
2. Include these sections:
   - \`## Key Outcomes\` (grouped by project, citing files like \`Daily/2026-12-10.md\` or \`Docs/...\`)
   - \`## Open & Blocked\`
   - \`## Next Week Priorities\`
3. Never invent unrecorded metrics, progress, or dates.

Daily logs from this week:
${chunks.join('\n\n')}

Unclosed tasks:
${openLines.join('\n')}`;

  const llmRes = await callLlmChat({
    messages: [{ role: 'user', content: prompt }],
    enableTools: true,
  });

  const reportText = stripCodeFence(llmRes.content);
  fs.mkdirSync(path.dirname(reportFull), { recursive: true });
  fs.writeFileSync(reportFull, reportText + '\n', 'utf8');
  const afterSnap = await createSnapshot(`after AI weekly report ${reportRel}`);

  return {
    relPath: reportRel,
    content: reportText,
    beforeHash: beforeSnap.hash,
    afterHash: afterSnap.hash,
    toolTrace: llmRes.toolTrace,
  };
}

/**
 * Context-aware AI assistant chat with optional selected day/week context + SAG-Wiki tools.
 */
export async function assistantChat({ messages, context }) {
  let ctxBlock = '';
  if (context?.scope === 'week' && context.weekStart) {
    const wd = getWeekDetail(context.weekStart);
    ctxBlock = `\nActive UI scope [Week View]: ${wd.weekStart} ~ ${wd.weekEnd} (${wd.weekId}).\nCompleted items this week:\n${wd.completedItems.map((c) => `- (${c.date}) ${c.text}`).join('\n')}\nOpen tasks this week:\n${wd.openTasks.map((t) => `- ${t.title} [${t.priority}/${t.project || 'none'}/${t.due || 'none'}]`).join('\n')}`;
  } else if (context?.date) {
    const dd = parseDailyDocument(context.date);
    ctxBlock = `\nActive UI scope [Day View]: ${context.date}.\nDaily log content:\n${dd.rawContent || '(No log recorded for this date yet)'}`;
  }

  const systemPrompt = `You are FlowMark's personal work management AI assistant.
Workspace data lives in plain Markdown files under space/: daily logs in Daily/YYYY-MM-DD.md, project pages in Projects/, external reference files (PDF/Word/PPT/Markdown) in Docs/, and weekly reports in Reports/.
Whenever the user asks about past work progress, project context, or Docs/ content, proactively call sag_search or sag_match to retrieve ground truth with file paths and line citations. Respond clearly, concisely, and strictly from facts (match the user's question language, defaulting to English).${ctxBlock}`;

  return callLlmChat({
    messages,
    systemPrompt,
    enableTools: true,
  });
}
