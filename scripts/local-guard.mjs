import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const SPACE_DIR = path.join(ROOT_DIR, 'space');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const SPACE_GIT_DIR = path.join(DATA_DIR, 'space-git');
const BUNDLED_GIT_EXE = path.join(ROOT_DIR, 'bin', 'mingit', 'cmd', 'git.exe');
const GIT_EXE = fs.existsSync(BUNDLED_GIT_EXE) ? BUNDLED_GIT_EXE : 'git';
const SAG_MCP_FILE = path.join(DATA_DIR, 'sag-mcp.json');
const PORT = Number(process.env.WORKSTATION_GUARD_PORT || 3099);

let gitLock = Promise.resolve();
function withGitLock(fn) {
  const next = gitLock.then(fn, fn);
  gitLock = next.catch(() => {});
  return next;
}

async function runGit(args) {
  const { stdout, stderr } = await execFileAsync(
    GIT_EXE,
    ['--git-dir', SPACE_GIT_DIR, '--work-tree', SPACE_DIR, ...args],
    {
      cwd: SPACE_DIR,
      windowsHide: true,
      maxBuffer: 10 * 1024 * 1024,
    }
  );
  return { stdout: stdout.trim(), stderr: stderr.trim() };
}

async function createSnapshot(reason = 'manual snapshot') {
  return withGitLock(async () => {
    await runGit(['add', '-A']);
    const { stdout: status } = await runGit(['status', '--porcelain']);
    if (!status) {
      const { stdout: head } = await runGit(['rev-parse', '--short', 'HEAD']).catch(() => ({ stdout: '' }));
      return { ok: true, committed: false, hash: head, message: 'No changes to commit' };
    }
    const safeReason = String(reason || 'snapshot').replace(/[\r\n]+/g, ' ').slice(0, 120);
    const ts = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const msg = `snapshot: ${safeReason} (${ts})`;
    await runGit(['commit', '-m', msg]);
    const { stdout: hash } = await runGit(['rev-parse', '--short', 'HEAD']);
    return { ok: true, committed: true, hash, message: msg };
  });
}

async function getHistory(limit = 15) {
  return withGitLock(async () => {
    const safeLimit = Math.min(Math.max(Number(limit) || 15, 1), 50);
    const { stdout } = await runGit([
      'log',
      '-n',
      String(safeLimit),
      '--format=%h%x1f%ad%x1f%s',
      '--date=format:%Y-%m-%d %H:%M:%S',
    ]);
    if (!stdout) return [];
    return stdout.split(/\r?\n/).map((line) => {
      const [hash, date, message] = line.split('\x1f');
      return { hash, date, message };
    });
  });
}

async function rollbackTo(targetHash) {
  return withGitLock(async () => {
    await runGit(['add', '-A']);
    const { stdout: status } = await runGit(['status', '--porcelain']);
    if (status) {
      await runGit(['commit', '-m', 'snapshot: auto-backup before rollback']);
    }
    let target = targetHash ? String(targetHash).trim() : 'HEAD~1';
    if (target !== 'HEAD~1' && !/^[0-9a-f]{6,40}$/i.test(target)) {
      return { ok: false, error: 'Invalid commit hash format' };
    }
    try {
      await runGit(['rev-parse', '--verify', target]);
    } catch {
      return { ok: false, error: 'No target revision available for rollback (initial commit reached).' };
    }
    const { stdout: diffCheck } = await runGit(['diff', '--name-only', target, 'HEAD']);
    if (!diffCheck) {
      return { ok: true, committed: false, target, message: `Workspace already matches ${target}; no changes needed.` };
    }
    await runGit(['read-tree', '-u', '--reset', target]);
    const msg = `rollback: restored workspace to ${target}`;
    await runGit(['commit', '-m', msg]);
    const { stdout: newHash } = await runGit(['rev-parse', '--short', 'HEAD']);
    return { ok: true, committed: true, hash: newHash, target, message: msg };
  });
}

function loadSagMcpConfig() {
  if (!fs.existsSync(SAG_MCP_FILE)) {
    throw new Error('data/sag-mcp.json is missing. Run scripts/start-workstation.ps1 first.');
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

async function callSagMcpTool(toolName, args) {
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
        clientInfo: { name: 'workstation-guard', version: '1.0.0' },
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

async function sagSearch(query, mode = 'fast', limit = 8) {
  const requestedMode = mode === 'deep' ? 'deep' : 'fast';
  let result = await callSagMcpTool('search', {
    query: String(query || '').slice(0, 2000),
    mode: requestedMode,
    limit: Math.min(Math.max(Number(limit) || 8, 1), 50),
  });
  let fallbackToFast = false;
  if (result?.isError && requestedMode === 'deep') {
    result = await callSagMcpTool('search', {
      query: String(query || '').slice(0, 2000),
      mode: 'fast',
      limit: Math.min(Math.max(Number(limit) || 8, 1), 50),
    });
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

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) reject(new Error('Request body too large'));
    });
    req.on('end', () => {
      if (!body.trim()) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (e) {
        reject(new Error(`Invalid JSON body: ${e.message}`));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const payload = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(payload);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  try {
    if (req.method === 'GET' && url.pathname === '/health') {
      const history = await getHistory(5);
      const { stdout: status } = await withGitLock(() => runGit(['status', '--porcelain']));
      let sagReachable = false;
      try {
        const cfg = loadSagMcpConfig();
        const ping = await fetch(cfg.url, { method: 'GET' });
        sagReachable = ping.status > 0;
      } catch {
        sagReachable = false;
      }
      return sendJson(res, 200, {
        ok: true,
        spaceDir: SPACE_DIR,
        git: {
          dirtyCount: status ? status.split(/\r?\n/).length : 0,
          recentCommits: history,
        },
        sag: { reachable: sagReachable },
      });
    }

    if (req.method === 'GET' && url.pathname === '/history') {
      const limit = url.searchParams.get('limit') || 15;
      const commits = await getHistory(limit);
      return sendJson(res, 200, { ok: true, commits });
    }

    if (req.method === 'POST' && url.pathname === '/snapshot') {
      const body = await readJsonBody(req);
      const result = await createSnapshot(body.reason || 'silverbullet action');
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST' && url.pathname === '/rollback') {
      const body = await readJsonBody(req);
      const result = await rollbackTo(body.hash);
      return sendJson(res, result.ok ? 200 : 400, result);
    }

    if (req.method === 'POST' && url.pathname === '/sag/search') {
      const body = await readJsonBody(req);
      if (!body.query) return sendJson(res, 400, { ok: false, error: 'query is required' });
      const data = await sagSearch(body.query, body.mode, body.limit);
      return sendJson(res, 200, { ok: true, ...data });
    }

    if (req.method === 'POST' && url.pathname === '/sag/match') {
      const body = await readJsonBody(req);
      if (!body.pattern) return sendJson(res, 400, { ok: false, error: 'pattern is required' });
      const result = await callSagMcpTool('match', {
        pattern: String(body.pattern).slice(0, 2000),
        mode: body.mode === 'regex' ? 'regex' : 'fixed',
        ignore_case: body.ignore_case !== false,
        limit: Math.min(Math.max(Number(body.limit) || 20, 1), 100),
      });
      return sendJson(res, 200, { ok: true, result });
    }

    return sendJson(res, 404, { ok: false, error: 'Not found' });
  } catch (err) {
    return sendJson(res, 500, { ok: false, error: err?.message || String(err) });
  }
});

// Periodic 10-minute background safety snapshot if working tree has unsaved changes
const timer = setInterval(() => {
  createSnapshot('periodic safety snapshot').catch(() => {});
}, 10 * 60 * 1000);
timer.unref();

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[local-guard] listening on http://127.0.0.1:${PORT} (space: ${SPACE_DIR})`);
});
