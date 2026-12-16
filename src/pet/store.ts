import { randomUUID } from 'node:crypto';
import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import type { SavedState, Settings } from './contracts.ts';
import { emptyTasks, parseTasks } from './tasks.ts';

const FILE = 'state.json';
const TEMP = 'state.json.tmp';
const QUARANTINE = /^state\.json\.corrupt-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const MAX_BYTES = 16 * 1024;

export function defaults(): SavedState {
  return {
    tasks: emptyTasks(),
    settings: {
      size: 'medium',
      onTop: true,
      mouseSync: false,
      typingSync: false,
      through: false,
      quiet: false,
      roam: false,
      hidden: false,
    },
    position: null,
  };
}

function check(value: unknown): asserts value {
  if (!value) throw new Error('桌宠数据无效。');
}

// Reject accessors, extra fields and non-data objects at the IPC and disk boundaries.
function record(raw: unknown, keys?: string[]): asserts raw is Record<string, unknown> {
  check(raw && typeof raw === 'object' && !Array.isArray(raw));
  const prototype = Object.getPrototypeOf(raw);
  check(prototype === null || prototype === Object.prototype);
  const fields = Reflect.ownKeys(raw);
  if (keys) check(fields.length === keys.length && keys.every((k) => Object.hasOwn(raw, k)));
  for (const key of fields) {
    const field = Object.getOwnPropertyDescriptor(raw, key);
    check(typeof key === 'string' && field?.enumerable && 'value' in field);
  }
}

export function patchSettings(previous: Settings, patch: unknown): Settings {
  record(patch);
  const next = { ...previous };
  for (const [key, value] of Object.entries(patch)) {
    if (key === 'size') {
      check(value === 'small' || value === 'medium' || value === 'large');
      next.size = value;
    } else {
      check(
        key === 'onTop' ||
          key === 'mouseSync' ||
          key === 'typingSync' ||
          key === 'through' ||
          key === 'quiet' ||
          key === 'roam' ||
          key === 'hidden',
      );
      check(typeof value === 'boolean');
      next[key] = value;
    }
  }
  return next;
}

function coordinate(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= -2147483648 && n <= 2147483647;
}

function parseState(raw: unknown): SavedState {
  record(raw, ['tasks', 'settings', 'position']);
  const base = defaults().settings;
  // Only the two opt-ins introduced in r10 and r11 may be missing.
  const saved = raw.settings;
  record(saved);
  const fields = Object.keys(base).filter(
    (k) => (k !== 'mouseSync' && k !== 'typingSync') || Object.hasOwn(saved, k),
  );
  record(saved, fields);
  const settings = patchSettings(base, saved);
  const tasks = parseTasks(raw.tasks);
  const p = raw.position;
  if (p === null) return { settings, tasks, position: null };
  record(p, ['x', 'y']);
  check(coordinate(p.x) && coordinate(p.y));
  return { settings, tasks, position: { x: p.x, y: p.y } };
}

// Never follow a redirected pet directory or a link to data from another application.
function directoryExists(dir: string): boolean {
  const stat = lstatSync(dir, { throwIfNoEntry: false });
  if (!stat) return false;
  check(stat.isDirectory());
  return true;
}

function regularFile(file: string) {
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (stat) check(stat.isFile());
  return stat;
}

export function readState(dir: string): { data: SavedState; warning: string } {
  try {
    const initial = { data: defaults(), warning: '' };
    if (!directoryExists(dir)) return initial;
    const file = join(dir, FILE);
    const temp = join(dir, TEMP);
    // Single writer. A crash before rename leaves an uncommitted, possibly partial copy.
    if (regularFile(temp)) unlinkSync(temp);
    const stat = regularFile(file);
    if (!stat) return initial;
    // Keep actual read failures out of the corruption recovery path.
    const bytes = stat.size <= MAX_BYTES ? readFileSync(file) : null;
    try {
      check(bytes);
      const json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      return { data: parseState(JSON.parse(json)), warning: '' };
    } catch {
      renameSync(file, join(dir, FILE + '.corrupt-' + randomUUID()));
      return { data: defaults(), warning: '桌宠数据损坏，已保留原文件并恢复默认设置。' };
    }
  } catch {
    throw new Error('无法读取或保留桌宠数据，请检查目录和权限。');
  }
}

export function saveState(dir: string, data: SavedState): void {
  try {
    const json = JSON.stringify(parseState(data));
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    check(directoryExists(dir));
    const file = join(dir, FILE);
    const temp = join(dir, TEMP);
    regularFile(file);
    if (regularFile(temp)) unlinkSync(temp);
    try {
      writeFileSync(temp, json, { flag: 'wx', mode: 0o600, flush: true });
      renameSync(temp, file);
    } catch {
      if (regularFile(temp)) unlinkSync(temp);
      throw new Error();
    }
  } catch {
    throw new Error('无法保存桌宠数据，请检查磁盘空间和目录权限。');
  }
}

export function clearState(dir: string): void {
  try {
    if (!directoryExists(dir)) return;
    // Keep the active copy until all stale copies have been removed.
    const names = readdirSync(dir).filter((name) => QUARANTINE.test(name));
    for (const name of [...names, TEMP, FILE]) {
      const file = join(dir, name);
      if (regularFile(file)) unlinkSync(file);
    }
  } catch {
    throw new Error('无法完全清除桌宠数据，请检查目录和权限。');
  }
}
