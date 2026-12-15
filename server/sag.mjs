import fs from 'node:fs';
import { SAG_MCP_FILE } from './config.mjs';

export function loadSagMcpConfig() {
  if (!fs.existsSync(SAG_MCP_FILE)) {
    throw new Error('data/sag-mcp.json is missing. Run scripts/start-workstation.ps1 first to initialize SAG-Wiki.');
  }
  const text = fs.readFileSync(SAG_MCP_FILE, 'utf8').replace(/^\uFEFF/, '');
  const raw = JSON.parse(text);
  const entry = raw?.mcpServers?.['sag-wiki'];
  if (!entry?.url || !entry?.headers?.Authorization) {
    throw new Error('data/sag-mcp.json is missing url or Authorization header.');
  }
  return entry;
}

function parseMcpResponseBody(text, contentType = '') {
  if (contentType.includes('text/event-stream') || text.trimStart().startsWith('data:')) {
    const lines = text.split(/\r?\n/);
    const dataLines = lines.filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim());
    for (let i = dataLines.length - 1; i >= 0; i--) {
      if (dataLines[i] && dataLines[i] !== '[DONE]') {
        return JSON.parse(dataLines[i]);
      }
    }
    throw new Error(`Failed to parse MCP SSE response: ${text.slice(0, 200)}`);
  }
  return JSON.parse(text);
}

/**
 * Calls a Streamable HTTP MCP tool exposed by local SAG-Wiki service.
 */
export async function callSagMcpTool(toolName, args) {
  const cfg = loadSagMcpConfig();
  const baseHeaders = {
    Authorization: cfg.headers.Authorization,
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };

  const initRes = await fetch(cfg.url, {
    method: 'POST',
    headers: baseHeaders,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'workstation-server', version: '1.0.0' },
      },
    }),
  });
  if (!initRes.ok) {
    const errText = await initRes.text();
    throw new Error(`SAG MCP initialize failed (${initRes.status}): ${errText}`);
  }
  const sessionId = initRes.headers.get('mcp-session-id');
  const callHeaders = sessionId ? { ...baseHeaders, 'Mcp-Session-Id': sessionId } : baseHeaders;

  const callRes = await fetch(cfg.url, {
    method: 'POST',
    headers: callHeaders,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: toolName,
        arguments: args,
      },
    }),
  });
  const callText = await callRes.text();
  if (!callRes.ok) {
    throw new Error(`SAG MCP tools/call failed (${callRes.status}): ${callText}`);
  }
  const rpc = parseMcpResponseBody(callText, callRes.headers.get('content-type') || '');
  if (rpc.error) {
    throw new Error(rpc.error.message || JSON.stringify(rpc.error));
  }
  return rpc.result;
}

/**
 * Searches indexed workspace notes & Docs/ using SAG-Wiki (defaults to fast mode, falls back from deep if JEV not configured).
 */
export async function sagSearch(query, mode = 'fast', limit = 10, paths = []) {
  const requestedMode = mode === 'deep' ? 'deep' : 'fast';
  const args = {
    query: String(query || '').slice(0, 2000),
    mode: requestedMode,
    limit: Math.min(Math.max(Number(limit) || 10, 1), 50),
  };
  if (Array.isArray(paths) && paths.length > 0) args.paths = paths;

  let result = await callSagMcpTool('search', args);
  let fallbackToFast = false;
  if (result?.isError && requestedMode === 'deep') {
    result = await callSagMcpTool('search', { ...args, mode: 'fast' });
    fallbackToFast = true;
  }
  const textParts = Array.isArray(result?.content)
    ? result.content.filter((c) => typeof c?.text === 'string').map((c) => c.text)
    : [];
  const rawText = textParts.join('\n');
  let parsed = null;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = null;
  }
  return {
    results: Array.isArray(parsed?.results) ? parsed.results : [],
    raw: rawText,
    fallbackToFast,
  };
}

export async function sagMatch(pattern, options = {}) {
  return callSagMcpTool('match', {
    pattern: String(pattern || '').slice(0, 2000),
    mode: options.mode === 'regex' ? 'regex' : 'fixed',
    ignore_case: options.ignore_case !== false,
    limit: Math.min(Math.max(Number(options.limit) || 30, 1), 200),
  });
}

export async function isSagReachable() {
  try {
    const cfg = loadSagMcpConfig();
    const ping = await fetch(cfg.url, { method: 'GET' });
    return ping.status > 0;
  } catch {
    return false;
  }
}
