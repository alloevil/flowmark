import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import {
  PORT,
  ROOT_DIR,
  SPACE_DIR,
  WEB_DIST_DIR,
  resolveSafeSpacePath,
} from './config.mjs';
import {
  createSnapshot,
  getCommitDiff,
  getGitStatusSummary,
  getHistory,
  rollbackTo,
} from './git.mjs';
import { isSagReachable, sagMatch, sagSearch } from './sag.mjs';
import {
  appendDailyCapture,
  createTaskInDaily,
  ensureDailyFile,
  formatLocalDate,
  getAllTasks,
  getDayDetail,
  getMonthOverview,
  getProjectsAndDocs,
  getWeekDetail,
  parseDailyDocument,
  searchTimeScoped,
  updateTaskInFile,
} from './markdown.mjs';
import {
  assistantChat,
  generateDailyReview,
  generateWeeklyReport,
  getPublicLlmConfig,
  organizeDailyLog,
  saveLlmConfig,
  testLlmConnection,
} from './llm.mjs';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function readJsonBody(req, maxBytes = 10 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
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
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function triggerSagIndexRefresh() {
  const sagCmd = path.join(ROOT_DIR, 'tools', 'sag-cli', 'node_modules', '.bin', 'sag.cmd');
  if (!fs.existsSync(sagCmd)) return;
  execFile(
    'cmd.exe',
    ['/c', sagCmd, 'add', SPACE_DIR, '--types', 'md,txt,html,pdf,docx,pptx,xlsx', '--json'],
    { windowsHide: true },
    () => {}
  );
}

function serveStatic(reqPath, res) {
  const safePath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  let target = path.resolve(WEB_DIST_DIR, safePath);
  const distPrefix = WEB_DIST_DIR.endsWith(path.sep) ? WEB_DIST_DIR : WEB_DIST_DIR + path.sep;
  if (!target.startsWith(distPrefix) && target !== WEB_DIST_DIR) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    target = path.join(WEB_DIST_DIR, 'index.html');
  }
  if (!fs.existsSync(target)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Frontend not built yet. Run npm run build inside web/.');
    return;
  }
  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
}

async function handleApi(method, url, req, res) {
  const p = url.pathname;

  // Health & status
  if (method === 'GET' && (p === '/api/health' || p === '/health')) {
    const [git, sagReachable] = await Promise.all([getGitStatusSummary(), isSagReachable()]);
    return sendJson(res, 200, {
      ok: true,
      today: formatLocalDate(),
      spaceDir: SPACE_DIR,
      git,
      sag: { reachable: sagReachable },
      llm: getPublicLlmConfig(),
    });
  }

  // Tasks
  if (method === 'GET' && p === '/api/tasks') {
    const tasks = getAllTasks();
    return sendJson(res, 200, { ok: true, tasks, today: formatLocalDate() });
  }
  if (method === 'POST' && p === '/api/tasks/create') {
    const body = await readJsonBody(req);
    if (!body.title || !String(body.title).trim()) {
      return sendJson(res, 400, { ok: false, error: 'Task title cannot be empty.' });
    }
    const targetDate = body.date || formatLocalDate();
    const task = createTaskInDaily(targetDate, body);
    return sendJson(res, 200, { ok: true, task });
  }
  if (method === 'PATCH' && p === '/api/tasks/update') {
    const body = await readJsonBody(req);
    const updated = updateTaskInFile(body);
    return sendJson(res, 200, { ok: true, task: updated });
  }

  // Daily logs & generic markdown file I/O
  if (method === 'GET' && p === '/api/daily') {
    const dateStr = url.searchParams.get('date') || formatLocalDate();
    return sendJson(res, 200, { ok: true, daily: parseDailyDocument(dateStr) });
  }
  if (method === 'POST' && p === '/api/daily/ensure') {
    const body = await readJsonBody(req);
    const dateStr = body.date || formatLocalDate();
    ensureDailyFile(dateStr);
    return sendJson(res, 200, { ok: true, daily: parseDailyDocument(dateStr) });
  }
  if (method === 'POST' && p === '/api/daily/capture') {
    const body = await readJsonBody(req);
    if (!body.text || !String(body.text).trim()) {
      return sendJson(res, 400, { ok: false, error: 'Capture text cannot be empty.' });
    }
    const dateStr = body.date || formatLocalDate();
    const now = new Date();
    const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const resCapture = appendDailyCapture(dateStr, body.text, hm);
    return sendJson(res, 200, { ok: true, ...resCapture, daily: parseDailyDocument(dateStr) });
  }
  if (method === 'GET' && p === '/api/file') {
    const rel = url.searchParams.get('path');
    const full = resolveSafeSpacePath(rel);
    if (!fs.existsSync(full)) return sendJson(res, 404, { ok: false, error: 'File not found.' });
    return sendJson(res, 200, { ok: true, path: rel, content: fs.readFileSync(full, 'utf8') });
  }
  if (method === 'PUT' && p === '/api/file') {
    const body = await readJsonBody(req);
    const full = resolveSafeSpacePath(body.path);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, String(body.content ?? ''), 'utf8');
    return sendJson(res, 200, { ok: true, path: body.path });
  }

  // Timeline (Option B: Month / Day / Week / Time-Scoped Search)
  if (method === 'GET' && p === '/api/timeline/month') {
    const now = new Date();
    const year = Number(url.searchParams.get('year')) || now.getFullYear();
    const month = Number(url.searchParams.get('month')) || now.getMonth() + 1;
    return sendJson(res, 200, { ok: true, ...getMonthOverview(year, month) });
  }
  if (method === 'GET' && p === '/api/timeline/day') {
    const dateStr = url.searchParams.get('date') || formatLocalDate();
    return sendJson(res, 200, { ok: true, detail: getDayDetail(dateStr) });
  }
  if (method === 'GET' && p === '/api/timeline/week') {
    const weekStart = url.searchParams.get('weekStart') || formatLocalDate();
    return sendJson(res, 200, { ok: true, detail: getWeekDetail(weekStart) });
  }
  if (method === 'POST' && p === '/api/timeline/search') {
    const body = await readJsonBody(req);
    const hits = searchTimeScoped(body);
    return sendJson(res, 200, { ok: true, hits });
  }

  // Projects, Docs, Reports
  if (method === 'GET' && p === '/api/workspace/catalog') {
    return sendJson(res, 200, { ok: true, ...getProjectsAndDocs() });
  }
  if (method === 'POST' && p === '/api/projects/create') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim().replace(/[\\/:*?"<>|]/g, '-');
    if (!name) return sendJson(res, 400, { ok: false, error: 'Project name cannot be empty.' });
    const rel = `Projects/${name}.md`;
    const full = resolveSafeSpacePath(rel);
    if (!fs.existsSync(full)) {
      fs.mkdirSync(path.dirname(full), { recursive: true });
      const content = [
        '---',
        'tags: project',
        'status: active',
        '---',
        `# ${name}`,
        '',
        `> Summary: ${body.description || 'Record project context, milestones, and key decisions here.'}`,
        '',
        '## Key Decisions & Progress',
        '',
      ].join('\n');
      fs.writeFileSync(full, content, 'utf8');
    }
    return sendJson(res, 200, { ok: true, relPath: rel, name });
  }
  if (method === 'POST' && p === '/api/docs/upload') {
    const body = await readJsonBody(req, 25 * 1024 * 1024);
    const fileName = path.basename(String(body.name || '').trim());
    if (!fileName || !body.base64) {
      return sendJson(res, 400, { ok: false, error: 'Missing file name or content.' });
    }
    const rel = `Docs/${fileName}`;
    const full = resolveSafeSpacePath(rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, Buffer.from(body.base64, 'base64'));
    triggerSagIndexRefresh();
    return sendJson(res, 200, { ok: true, relPath: rel, name: fileName });
  }

  // SAG-Wiki Search & Match
  if (method === 'POST' && (p === '/api/sag/search' || p === '/sag/search')) {
    const body = await readJsonBody(req);
    if (!body.query) return sendJson(res, 400, { ok: false, error: 'query is required' });
    const data = await sagSearch(body.query, body.mode, body.limit);
    return sendJson(res, 200, { ok: true, ...data });
  }
  if (method === 'POST' && (p === '/api/sag/match' || p === '/sag/match')) {
    const body = await readJsonBody(req);
    if (!body.pattern) return sendJson(res, 400, { ok: false, error: 'pattern is required' });
    const result = await sagMatch(body.pattern, body);
    return sendJson(res, 200, { ok: true, result });
  }

  // Git Guard
  if (method === 'GET' && (p === '/api/git/history' || p === '/history')) {
    const limit = url.searchParams.get('limit') || 20;
    const commits = await getHistory(limit);
    return sendJson(res, 200, { ok: true, commits });
  }
  if (method === 'GET' && p === '/api/git/diff') {
    const hash = url.searchParams.get('hash');
    const diff = await getCommitDiff(hash);
    return sendJson(res, 200, { ok: true, diff });
  }
  if (method === 'POST' && (p === '/api/git/snapshot' || p === '/snapshot')) {
    const body = await readJsonBody(req);
    const result = await createSnapshot(body.reason || 'manual snapshot');
    return sendJson(res, 200, result);
  }
  if (method === 'POST' && (p === '/api/git/rollback' || p === '/rollback')) {
    const body = await readJsonBody(req);
    const result = await rollbackTo(body.hash);
    return sendJson(res, result.ok ? 200 : 400, result);
  }

  // LLM Settings & AI Workflows
  if (method === 'GET' && p === '/api/settings/llm') {
    return sendJson(res, 200, { ok: true, config: getPublicLlmConfig() });
  }
  if (method === 'PUT' && p === '/api/settings/llm') {
    const body = await readJsonBody(req);
    saveLlmConfig(body);
    return sendJson(res, 200, { ok: true, config: getPublicLlmConfig() });
  }
  if (method === 'POST' && p === '/api/settings/llm/test') {
    const body = await readJsonBody(req);
    if (body && (body.baseUrl || body.model || body.apiKey)) {
      saveLlmConfig(body);
    }
    const result = await testLlmConnection();
    return sendJson(res, 200, result);
  }
  if (method === 'POST' && p === '/api/ai/organize') {
    const body = await readJsonBody(req);
    const dateStr = body.date || formatLocalDate();
    const result = await organizeDailyLog(dateStr);
    return sendJson(res, 200, { ok: true, ...result, daily: parseDailyDocument(dateStr) });
  }
  if (method === 'POST' && p === '/api/ai/review') {
    const body = await readJsonBody(req);
    const dateStr = body.date || formatLocalDate();
    const result = await generateDailyReview(dateStr);
    return sendJson(res, 200, { ok: true, ...result, daily: parseDailyDocument(dateStr) });
  }
  if (method === 'POST' && p === '/api/ai/weekly-report') {
    const body = await readJsonBody(req);
    const result = await generateWeeklyReport(body.weekStart);
    return sendJson(res, 200, { ok: true, ...result });
  }
  if (method === 'POST' && p === '/api/ai/chat') {
    const body = await readJsonBody(req);
    const result = await assistantChat({
      messages: body.messages || [],
      context: body.context || {},
    });
    return sendJson(res, 200, { ok: true, ...result });
  }

  return sendJson(res, 404, { ok: false, error: `Unknown API route: ${p}` });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const isApiPath =
    url.pathname.startsWith('/api/') ||
    ['/health', '/snapshot', '/rollback', '/history', '/sag/search', '/sag/match'].includes(url.pathname);

  if (isApiPath) {
    try {
      await handleApi(req.method || 'GET', url, req, res);
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err?.message || String(err) });
    }
    return;
  }

  serveStatic(url.pathname, res);
});

const timer = setInterval(() => {
  createSnapshot('periodic safety snapshot').catch(() => {});
}, 10 * 60 * 1000);
timer.unref();

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[flowmark] running on http://127.0.0.1:${PORT} (space: ${SPACE_DIR})`);
});
