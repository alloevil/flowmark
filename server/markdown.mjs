import fs from 'node:fs';
import path from 'node:path';
import { SPACE_DIR, resolveSafeSpacePath } from './config.mjs';

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function formatLocalDate(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseYmd(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || '').trim());
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

export function addDaysYmd(ymd, delta) {
  const p = parseYmd(ymd);
  if (!p) return ymd;
  const dt = new Date(p.year, p.month - 1, p.day + delta);
  return formatLocalDate(dt);
}

export function getMondayOfWeek(ymd) {
  const p = parseYmd(ymd);
  if (!p) return ymd;
  const dt = new Date(p.year, p.month - 1, p.day);
  const wday = dt.getDay(); // 0=Sun..6=Sat
  const diff = wday === 0 ? -6 : 1 - wday;
  dt.setDate(dt.getDate() + diff);
  return formatLocalDate(dt);
}

export function getIsoWeekId(ymd) {
  const p = parseYmd(ymd);
  if (!p) return '';
  const dt = new Date(Date.UTC(p.year, p.month - 1, p.day));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt - yearStart) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${pad2(weekNo)}`;
}

function listMarkdownFiles(subDir) {
  const dir = path.join(SPACE_DIR, subDir);
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && e.name.endsWith('.md'))
    .map((e) => ({
      name: e.name,
      relPath: `${subDir}/${e.name}`,
      fullPath: path.join(dir, e.name),
    }));
}

function listAllContentFiles() {
  const results = [];
  for (const dir of ['Daily', 'Projects', 'Reports', 'Docs']) {
    const fullDir = path.join(SPACE_DIR, dir);
    if (!fs.existsSync(fullDir)) continue;
    const entries = fs.readdirSync(fullDir, { withFileTypes: true });
    for (const e of entries) {
      if (!e.isFile()) continue;
      const fullPath = path.join(fullDir, e.name);
      const st = fs.statSync(fullPath);
      results.push({
        folder: dir,
        name: e.name,
        relPath: `${dir}/${e.name}`,
        fullPath,
        size: st.size,
        mtime: formatLocalDate(st.mtime),
        mtimeFull: st.mtime.toISOString(),
      });
    }
  }
  return results;
}

/**
 * Parses a single Markdown task line `- [ ] ...` or `- [x] ...`.
 */
export function parseTaskLine(line, relPath, lineNumber) {
  const m = /^(\s*)-\s+\[([ xX])\]\s+(.*)$/.exec(line);
  if (!m) return null;
  const indent = m[1] || '';
  const done = m[2].toLowerCase() === 'x';
  const rawBody = m[3];

  const attrs = {};
  const attrRegex = /\[([a-zA-Z0-9_-]+):\s*([^\]]+)\]/g;
  let am;
  while ((am = attrRegex.exec(rawBody)) !== null) {
    attrs[am[1].toLowerCase()] = am[2].trim();
  }

  const tags = [];
  const tagRegex = /(?:^|\s)#([^\s\[\]#]+)/g;
  let tm;
  while ((tm = tagRegex.exec(rawBody)) !== null) {
    tags.push(tm[1]);
  }

  const cleanTitle = rawBody
    .replace(/\s*\[[a-zA-Z0-9_-]+:\s*[^\]]+\]/g, '')
    .replace(/(?:^|\s)#[^\s\[\]#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const project = attrs.project || tags[0] || '';
  const priority = ['high', 'medium', 'low'].includes(attrs.priority) ? attrs.priority : 'medium';
  let status = ['todo', 'doing', 'blocked', 'done'].includes(attrs.status)
    ? attrs.status
    : done
      ? 'done'
      : 'todo';
  if (done) status = 'done';

  return {
    id: `${relPath}:${lineNumber}`,
    page: relPath,
    lineNumber,
    indent,
    rawLine: line,
    title: cleanTitle || rawBody.trim(),
    done,
    priority,
    status,
    project,
    due: attrs.due || '',
    tags,
  };
}

/**
 * Formats structured task properties back into canonical Markdown task syntax.
 */
export function formatTaskLine(task) {
  const indent = task.indent || '';
  const check = task.done ? 'x' : ' ';
  const title = String(task.title || 'New task').trim();
  const project = String(task.project || '').trim();
  const priority = ['high', 'medium', 'low'].includes(task.priority) ? task.priority : 'medium';
  const status = task.done
    ? 'done'
    : ['todo', 'doing', 'blocked'].includes(task.status)
      ? task.status
      : 'todo';
  const due = String(task.due || '').trim();

  const parts = [`${indent}- [${check}] ${title}`];
  if (project) parts.push(`#${project}`);
  parts.push(`[priority: ${priority}]`);
  parts.push(`[status: ${status}]`);
  if (project) parts.push(`[project: ${project}]`);
  if (due) parts.push(`[due: ${due}]`);
  return parts.join(' ');
}

/**
 * Parses all tasks across Daily/ and Projects/.
 */
export function getAllTasks() {
  const files = [...listMarkdownFiles('Daily'), ...listMarkdownFiles('Projects')];
  const tasks = [];
  for (const f of files) {
    const content = fs.readFileSync(f.fullPath, 'utf8');
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const parsed = parseTaskLine(lines[i], f.relPath, i + 1);
      if (parsed) tasks.push(parsed);
    }
  }
  return tasks;
}

/**
 * Updates a task line inside its source Markdown file.
 */
export function updateTaskInFile({ page, lineNumber, oldRawLine, patch }) {
  const fullPath = resolveSafeSpacePath(page);
  if (!fs.existsSync(fullPath)) throw new Error(`File not found: ${page}`);
  const content = fs.readFileSync(fullPath, 'utf8');
  const lines = content.split(/\r?\n/);

  let targetIdx = (Number(lineNumber) || 1) - 1;
  if (oldRawLine && lines[targetIdx] !== oldRawLine) {
    const found = lines.findIndex((l) => l === oldRawLine);
    if (found === -1) throw new Error('Task line changed on disk; please refresh and retry.');
    targetIdx = found;
  }

  const existing = parseTaskLine(lines[targetIdx], page, targetIdx + 1);
  if (!existing) throw new Error('Target line is not a valid task');

  const merged = { ...existing, ...patch };
  if (patch.done !== undefined) {
    merged.done = Boolean(patch.done);
    if (merged.done) merged.status = 'done';
    else if (merged.status === 'done') merged.status = 'todo';
  } else if (patch.status !== undefined) {
    merged.done = patch.status === 'done';
  }

  lines[targetIdx] = formatTaskLine(merged);
  fs.writeFileSync(fullPath, lines.join('\n'), 'utf8');
  return parseTaskLine(lines[targetIdx], page, targetIdx + 1);
}

/**
 * Ensures Daily/YYYY-MM-DD.md exists with clean canonical sections.
 */
export function ensureDailyFile(dateStr) {
  if (!parseYmd(dateStr)) throw new Error(`Invalid date format: ${dateStr}`);
  const relPath = `Daily/${dateStr}.md`;
  const fullPath = resolveSafeSpacePath(relPath);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    const skeleton = [
      '---',
      'tags: journal',
      `date: "${dateStr}"`,
      '---',
      `# ${dateStr} Daily Log`,
      '',
      '## Quick Capture',
      '',
      '## Completed Today',
      '',
      '## Up Next',
      '',
      '## Daily Review & Sources',
      '',
      '<details>',
      '<summary>Raw Capture Archive (preserved automatically after AI organization)</summary>',
      '',
      '</details>',
      '',
    ].join('\n');
    fs.writeFileSync(fullPath, skeleton, 'utf8');
  }
  return { relPath, fullPath };
}

/**
 * Appends a task under `## 🎯 接下来待办` in Daily/<date>.md.
 */
export function createTaskInDaily(dateStr, taskInput) {
  const { relPath, fullPath } = ensureDailyFile(dateStr);
  const content = fs.readFileSync(fullPath, 'utf8');
  const lines = content.split(/\r?\n/);

  const newTaskLine = formatTaskLine({
    done: Boolean(taskInput.done),
    title: taskInput.title,
    project: taskInput.project || '',
    priority: taskInput.priority || 'medium',
    status: taskInput.status || 'todo',
    due: taskInput.due || dateStr,
  });

  const headingIdx = lines.findIndex((l) => /^##\s+(?:Up Next|.*接下来待办)/i.test(l));
  if (headingIdx !== -1) {
    let insertAt = headingIdx + 1;
    while (insertAt < lines.length && !/^##\s+/.test(lines[insertAt]) && !/^<details>/i.test(lines[insertAt])) {
      insertAt++;
    }
    while (insertAt > headingIdx + 1 && lines[insertAt - 1].trim() === '') {
      insertAt--;
    }
    lines.splice(insertAt, 0, newTaskLine);
  } else {
    lines.push('', '## Up Next', newTaskLine);
  }

  fs.writeFileSync(fullPath, lines.join('\n'), 'utf8');
  return parseTaskLine(newTaskLine, relPath, headingIdx !== -1 ? headingIdx + 2 : lines.length);
}

/**
 * Appends a quick brain-dump entry into `## 📝 随手记（原始流水账）` of Daily/<date>.md.
 */
export function appendDailyCapture(dateStr, text, timeStr) {
  const { relPath, fullPath } = ensureDailyFile(dateStr);
  const content = fs.readFileSync(fullPath, 'utf8');
  const lines = content.split(/\r?\n/);
  const stamp = timeStr ? `[${timeStr}] ` : '';
  const entryLine = `- ${stamp}${String(text || '').trim()}`;

  const headingIdx = lines.findIndex((l) => /^##\s+(?:Quick Capture|.*随手记)/i.test(l));
  if (headingIdx !== -1) {
    let insertAt = headingIdx + 1;
    while (insertAt < lines.length && !/^##\s+/.test(lines[insertAt])) {
      insertAt++;
    }
    // Remove placeholder empty bullet "- " if present
    if (insertAt > headingIdx + 1 && /^-\s*$/.test(lines[insertAt - 1])) {
      lines.splice(insertAt - 1, 1);
      insertAt--;
    }
    while (insertAt > headingIdx + 1 && lines[insertAt - 1].trim() === '') {
      insertAt--;
    }
    lines.splice(insertAt, 0, entryLine);
  } else {
    lines.push('', '## Quick Capture', entryLine);
  }

  fs.writeFileSync(fullPath, lines.join('\n'), 'utf8');
  return { relPath, content: lines.join('\n'), entryLine };
}

/**
 * Parses sections of a Daily Markdown log cleanly for UI display.
 */
export function parseDailyDocument(dateStr) {
  const relPath = `Daily/${dateStr}.md`;
  const fullPath = resolveSafeSpacePath(relPath);
  if (!fs.existsSync(fullPath)) {
    return {
      date: dateStr,
      exists: false,
      relPath,
      rawContent: '',
      brainDump: [],
      completed: [],
      tasks: [],
      review: '',
      archive: '',
    };
  }

  const rawContent = fs.readFileSync(fullPath, 'utf8');
  const lines = rawContent.split(/\r?\n/);
  let currentSection = '';
  const brainDump = [];
  const completed = [];
  const tasks = [];
  const reviewLines = [];
  const archiveLines = [];
  let inDetails = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\$\{widgets\.button/.test(line.trim())) continue;
    if (/^<details>/i.test(line.trim())) {
      inDetails = true;
      continue;
    }
    if (/^<\/details>/i.test(line.trim())) {
      inDetails = false;
      continue;
    }
    if (inDetails) {
      if (!/^<summary>/i.test(line.trim())) archiveLines.push(line);
      continue;
    }

    if (/^##\s+(?:Quick Capture|.*随手记)/i.test(line)) {
      currentSection = 'dump';
      continue;
    }
    if (/^##\s+(?:Completed Today|.*今日已完成)/i.test(line)) {
      currentSection = 'completed';
      continue;
    }
    if (/^##\s+(?:Up Next|.*接下来待办)/i.test(line)) {
      currentSection = 'tasks';
      continue;
    }
    if (/^##\s+(?:Daily Review|.*复盘)/i.test(line)) {
      currentSection = 'review';
      continue;
    }
    if (/^##\s+/.test(line)) {
      currentSection = 'other';
      continue;
    }

    const parsedTask = parseTaskLine(line, relPath, i + 1);
    if (parsedTask) {
      tasks.push(parsedTask);
      if (parsedTask.done && currentSection === 'completed') {
        completed.push(parsedTask.title);
      }
      continue;
    }

    if (currentSection === 'dump' && line.trim() && !/^-\s*$/.test(line.trim())) {
      brainDump.push(line.replace(/^\s*-\s+/, '').trim());
    } else if (currentSection === 'completed' && line.trim()) {
      completed.push(line.replace(/^\s*-\s+/, '').trim());
    } else if (currentSection === 'review') {
      reviewLines.push(line);
    }
  }

  return {
    date: dateStr,
    exists: true,
    relPath,
    rawContent,
    brainDump,
    completed,
    tasks,
    review: reviewLines.join('\n').trim(),
    archive: archiveLines.join('\n').trim(),
  };
}

/**
 * Returns full month calendar + overlapping weeks summary for Option B Time Explorer.
 */
export function getMonthOverview(year, month) {
  const y = Number(year);
  const m = Number(month);
  const daysInMonth = new Date(y, m, 0).getDate();
  const allTasks = getAllTasks();
  const reportFiles = listMarkdownFiles('Reports').filter((f) => f.name !== 'README.md');

  const days = {};
  const weekStarts = new Set();

  for (let d = 1; d <= daysInMonth; d++) {
    const ymd = `${y}-${pad2(m)}-${pad2(d)}`;
    weekStarts.add(getMondayOfWeek(ymd));
    const doc = parseDailyDocument(ymd);
    const dueToday = allTasks.filter((t) => t.due === ymd);
    const dayTasks = doc.tasks.length > 0 ? doc.tasks : [];
    const doneCount = dayTasks.filter((t) => t.done).length;
    const openCount = dayTasks.filter((t) => !t.done).length;
    const preview = doc.brainDump[0] || doc.completed[0] || (dayTasks[0]?.title || '');

    days[ymd] = {
      date: ymd,
      hasLog: doc.exists,
      dumpCount: doc.brainDump.length,
      completedCount: doc.completed.length,
      doneCount,
      openCount,
      dueCount: dueToday.filter((t) => !t.done).length,
      hasReview: Boolean(doc.review),
      preview: preview.slice(0, 80),
    };
  }

  const weeks = Array.from(weekStarts)
    .sort()
    .reverse()
    .map((weekStart) => {
      const weekEnd = addDaysYmd(weekStart, 6);
      const weekId = getIsoWeekId(weekStart);
      let logDays = 0;
      let doneCount = 0;
      let openCount = 0;
      let dumpCount = 0;
      for (let i = 0; i < 7; i++) {
        const cur = addDaysYmd(weekStart, i);
        const doc = parseDailyDocument(cur);
        if (doc.exists) {
          logDays++;
          dumpCount += doc.brainDump.length;
          doneCount += Math.max(doc.completed.length, doc.tasks.filter((t) => t.done).length);
          openCount += doc.tasks.filter((t) => !t.done).length;
        }
      }
      const matchingReport = reportFiles.find(
        (r) => r.name === `Weekly-${weekStart}.md` || r.name === `Weekly-${weekId}.md`
      );
      return {
        weekStart,
        weekEnd,
        weekId,
        logDays,
        doneCount,
        openCount,
        dumpCount,
        hasReport: Boolean(matchingReport),
        reportPath: matchingReport?.relPath || null,
      };
    });

  return { year: y, month: m, daysInMonth, days, weeks };
}

/**
 * Returns full day detail including logs, due tasks, and files modified on that date.
 */
export function getDayDetail(dateStr) {
  const doc = parseDailyDocument(dateStr);
  const allTasks = getAllTasks();
  const dueTasks = allTasks.filter((t) => t.due === dateStr && t.page !== doc.relPath);
  const modifiedFiles = listAllContentFiles().filter(
    (f) => f.mtime === dateStr && f.relPath !== doc.relPath
  );
  return {
    ...doc,
    weekStart: getMondayOfWeek(dateStr),
    weekId: getIsoWeekId(dateStr),
    dueTasks,
    modifiedFiles,
  };
}

/**
 * Aggregates Mon..Sun of a week for Option B live preview.
 */
export function getWeekDetail(weekStartInput) {
  const weekStart = getMondayOfWeek(weekStartInput);
  const weekEnd = addDaysYmd(weekStart, 6);
  const weekId = getIsoWeekId(weekStart);
  const allTasks = getAllTasks();
  const allFiles = listAllContentFiles();

  const dailyList = [];
  const completedItems = [];
  const openTasks = [];
  const brainDumps = [];

  for (let i = 0; i < 7; i++) {
    const cur = addDaysYmd(weekStart, i);
    const doc = parseDailyDocument(cur);
    dailyList.push({
      date: cur,
      exists: doc.exists,
      relPath: doc.relPath,
      dumpCount: doc.brainDump.length,
      completedCount: doc.completed.length,
      openTaskCount: doc.tasks.filter((t) => !t.done).length,
      doneTaskCount: doc.tasks.filter((t) => t.done).length,
      preview: doc.brainDump[0] || doc.completed[0] || doc.tasks[0]?.title || '',
    });

    for (const c of doc.completed) {
      completedItems.push({ text: c, date: cur, page: doc.relPath });
    }
    for (const d of doc.brainDump) {
      brainDumps.push({ text: d, date: cur, page: doc.relPath });
    }
    for (const t of doc.tasks) {
      if (!t.done) openTasks.push(t);
    }
  }

  // Also include project tasks due within this week
  for (const t of allTasks) {
    if (!t.done && t.due >= weekStart && t.due <= weekEnd && !openTasks.some((x) => x.id === t.id)) {
      openTasks.push(t);
    }
    if (t.done && t.due >= weekStart && t.due <= weekEnd && !t.page.startsWith('Daily/')) {
      completedItems.push({ text: t.title, date: t.due, page: t.page });
    }
  }

  const modifiedFiles = allFiles.filter(
    (f) => f.mtime >= weekStart && f.mtime <= weekEnd && f.folder !== 'Daily'
  );
  const report = allFiles.find(
    (f) =>
      f.folder === 'Reports' &&
      (f.name === `Weekly-${weekStart}.md` || f.name === `Weekly-${weekId}.md`)
  );

  return {
    weekStart,
    weekEnd,
    weekId,
    dailyList,
    completedItems,
    openTasks,
    brainDumps,
    modifiedFiles,
    report: report || null,
  };
}

/**
 * Deterministic time-scoped keyword search within a specific day or week.
 */
export function searchTimeScoped({ scope, date, weekStart, query }) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  const targets = [];

  if (scope === 'day' && date) {
    const p = resolveSafeSpacePath(`Daily/${date}.md`);
    if (fs.existsSync(p)) targets.push({ relPath: `Daily/${date}.md`, fullPath: p, date });
  } else {
    const ws = getMondayOfWeek(weekStart || date || formatLocalDate());
    for (let i = 0; i < 7; i++) {
      const cur = addDaysYmd(ws, i);
      const rel = `Daily/${cur}.md`;
      const p = resolveSafeSpacePath(rel);
      if (fs.existsSync(p)) targets.push({ relPath: rel, fullPath: p, date: cur });
    }
  }

  const hits = [];
  for (const item of targets) {
    const lines = fs.readFileSync(item.fullPath, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const lower = lines[i].toLowerCase();
      if (terms.every((term) => lower.includes(term))) {
        hits.push({
          date: item.date,
          page: item.relPath,
          lineNumber: i + 1,
          line: lines[i].trim(),
        });
      }
    }
  }
  return hits;
}

export function getProjectsAndDocs() {
  const allTasks = getAllTasks();
  const projectFiles = listMarkdownFiles('Projects');
  const docFiles = listAllContentFiles().filter((f) => f.folder === 'Docs' && f.name !== 'README.md');
  const reportFiles = listMarkdownFiles('Reports')
    .filter((f) => f.name !== 'README.md')
    .map((f) => {
      const st = fs.statSync(f.fullPath);
      return { ...f, mtime: formatLocalDate(st.mtime), content: fs.readFileSync(f.fullPath, 'utf8') };
    })
    .sort((a, b) => (a.name < b.name ? 1 : -1));

  const projectNames = new Set();
  for (const pf of projectFiles) {
    projectNames.add(pf.name.replace(/\.md$/, ''));
  }
  for (const t of allTasks) {
    if (t.project) projectNames.add(t.project);
  }

  const projects = Array.from(projectNames)
    .sort()
    .map((name) => {
      const file = projectFiles.find((pf) => pf.name === `${name}.md`);
      const projTasks = allTasks.filter((t) => t.project === name);
      return {
        name,
        relPath: file ? file.relPath : null,
        hasPage: Boolean(file),
        content: file ? fs.readFileSync(file.fullPath, 'utf8') : '',
        openCount: projTasks.filter((t) => !t.done).length,
        doneCount: projTasks.filter((t) => t.done).length,
      };
    });

  return { projects, docs: docFiles, reports: reportFiles };
}
