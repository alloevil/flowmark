import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const ROOT_DIR = path.resolve(__dirname, '..');
export const SPACE_DIR = path.join(ROOT_DIR, 'space');
export const DATA_DIR = path.join(ROOT_DIR, 'data');
export const SPACE_GIT_DIR = path.join(DATA_DIR, 'space-git');
export const WEB_DIST_DIR = path.join(ROOT_DIR, 'web', 'dist');
const BUNDLED_GIT_EXE = path.join(ROOT_DIR, 'bin', 'mingit', 'cmd', 'git.exe');
export const GIT_EXE = fs.existsSync(BUNDLED_GIT_EXE) ? BUNDLED_GIT_EXE : 'git';
export const SAG_MCP_FILE = path.join(DATA_DIR, 'sag-mcp.json');
export const LLM_CONFIG_FILE = path.join(DATA_DIR, 'llm-config.json');
export const PORT = Number(process.env.WORKSTATION_PORT || 3000);

/**
 * Resolves a space-relative path and rejects any path escaping SPACE_DIR.
 * @param {string} relPath
 * @returns {string}
 */
export function resolveSafeSpacePath(relPath) {
  const cleaned = String(relPath || '').replace(/^[/\\]+/, '');
  const resolved = path.resolve(SPACE_DIR, cleaned);
  const spaceWithSep = SPACE_DIR.endsWith(path.sep) ? SPACE_DIR : SPACE_DIR + path.sep;
  if (resolved !== SPACE_DIR && !resolved.startsWith(spaceWithSep)) {
    throw new Error('Invalid path: outside workspace boundary');
  }
  return resolved;
}
