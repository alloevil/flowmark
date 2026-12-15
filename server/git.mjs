import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { GIT_EXE, DATA_DIR, SPACE_DIR, SPACE_GIT_DIR } from './config.mjs';

const execFileAsync = promisify(execFile);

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

/**
 * Initializes the isolated workspace snapshot repository under data/space-git if absent.
 */
async function ensureSpaceGitRepo() {
  fs.mkdirSync(SPACE_DIR, { recursive: true });
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(SPACE_GIT_DIR)) return;
  await runGit(['init', '-b', 'main']);
  await runGit(['config', 'user.name', 'FlowMark Guard']);
  await runGit(['config', 'user.email', 'guard@localhost']);
  await runGit(['add', '-A']);
  const { stdout: status } = await runGit(['status', '--porcelain']);
  if (status) {
    await runGit(['commit', '-m', 'init: workspace safety baseline']);
  }
}

/**
 * Stages all changes in space/ and creates a Git commit if dirty.
 */
export async function createSnapshot(reason = 'manual snapshot') {
  return withGitLock(async () => {
    await ensureSpaceGitRepo();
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

/**
 * Returns recent Git commits from space/.
 */
export async function getHistory(limit = 20) {
  return withGitLock(async () => {
    await ensureSpaceGitRepo();
    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 60);
    const { stdout } = await runGit([
      'log',
      '-n',
      String(safeLimit),
      '--format=%h%x1f%ad%x1f%s',
      '--date=format:%Y-%m-%d %H:%M:%S',
    ]).catch(() => ({ stdout: '' }));
    if (!stdout) return [];
    return stdout.split(/\r?\n/).map((line) => {
      const [hash, date, message] = line.split('\x1f');
      return { hash, date, message };
    });
  });
}

/**
 * Returns a short stat + unified diff for a specific commit hash.
 */
export async function getCommitDiff(hash) {
  return withGitLock(async () => {
    await ensureSpaceGitRepo();
    const cleanHash = String(hash || '').trim();
    if (!/^[0-9a-f]{6,40}$/i.test(cleanHash)) {
      throw new Error('Invalid commit hash');
    }
    const { stdout } = await runGit(['show', '--stat', '--patch', '--unified=3', cleanHash]);
    return stdout;
  });
}

/**
 * Returns dirty file count and recent commit list.
 */
export async function getGitStatusSummary() {
  const commits = await getHistory(5);
  const { stdout: status } = await withGitLock(async () => {
    await ensureSpaceGitRepo();
    return runGit(['status', '--porcelain']);
  });
  return {
    dirtyCount: status ? status.split(/\r?\n/).length : 0,
    recentCommits: commits,
  };
}

/**
 * Non-destructive rollback: backs up dirty files, restores tracked tree to target, and commits forward.
 */
export async function rollbackTo(targetHash) {
  return withGitLock(async () => {
    await ensureSpaceGitRepo();
    await runGit(['add', '-A']);
    const { stdout: status } = await runGit(['status', '--porcelain']);
    if (status) {
      await runGit(['commit', '-m', 'snapshot: auto-backup before rollback']);
    }
    const target = targetHash ? String(targetHash).trim() : 'HEAD~1';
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
