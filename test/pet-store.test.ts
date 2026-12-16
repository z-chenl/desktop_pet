import assert from 'node:assert/strict';
import {
  chmodSync,
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { clearState, defaults, patchSettings, readState, saveState } from '../src/pet/store.ts';
import { step, tick } from '../src/pet/tasks.ts';

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'pet-store-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test('first launch is read-only, and default objects are independent', (t) => {
  const dir = join(fixture(t), 'new');
  const initial = readState(dir);
  assert.deepEqual(initial, { data: defaults(), warning: '' });
  initial.data.settings.hidden = true;
  initial.data.tasks.note = '示例';
  assert.equal(defaults().settings.hidden, false);
  assert.equal(defaults().tasks.note, '');
  clearState(dir);
  assert.equal(existsSync(dir), false);
});

test('patch only known settings without changing the input or invoking accessors', () => {
  const settings = defaults().settings;
  const changes = {
    size: 'small',
    through: true,
    quiet: true,
    roam: true,
    hidden: true,
    onTop: false,
    mouseSync: true,
    typingSync: true,
  };
  assert.deepEqual(patchSettings(settings, changes), changes);
  assert.deepEqual(settings, defaults().settings);
  for (const invalid of [
    false,
    null,
    [],
    new Date(),
    { size: 'tiny' },
    { quiet: 1 },
    { through: 'true' },
    { onTop: null },
    { mouseSync: 'true' },
    { typingSync: 1 },
    { hidden: true, file: 'unknown' },
    JSON.parse('{"__proto__":{}}'),
    Object.create({ hidden: true }),
    { [Symbol()]: false },
    {
      get quiet() {
        throw new Error('unexpected getter');
      },
    },
  ]) {
    assert.throws(() => patchSettings(settings, invalid), /桌宠数据无效/);
  }
});

test('restart preserves a paused linked reminder, signed coordinates and settings; due is durable', (t) => {
  const dir = join(fixture(t), 'pet');
  const state = defaults();
  state.position = { x: -1500, y: 122 };
  state.settings = patchSettings(state.settings, { size: 'large', quiet: true, onTop: false });
  state.tasks.note = '合成便签\n🧶';
  state.tasks = step(
    state.tasks,
    { type: 'start', kind: 'remind', minutes: 5, linked: true, confirm: false },
    0,
  );
  state.tasks = step(state.tasks, { type: 'pause', id: 1 }, 2500);
  saveState(dir, state);
  const restored = readState(dir);
  assert.deepEqual(restored, { data: state, warning: '' });
  assert.equal(tick(restored.data.tasks, 900000).timer?.remaining, 297500);
  state.tasks = step(restored.data.tasks, { type: 'resume', id: 1 }, 900000);
  saveState(dir, state);
  state.tasks = tick(readState(dir).data.tasks, 1197500);
  saveState(dir, state);
  const due = readState(dir).data.tasks;
  assert.equal(due.timer?.phase, 'due');
  assert.equal(tick(due, 2000000), due);
  assert.deepEqual(readdirSync(dir), ['state.json']);
  if (process.platform !== 'win32') assert.equal(statSync(join(dir, 'state.json')).mode & 0o077, 0);
});

test('atomic replacement leaves previous inode intact, interrupted writes do not replace committed data', (t) => {
  const dir = fixture(t);
  const file = join(dir, 'state.json');
  const previous = join(dir, 'unrelated-copy');
  const temp = join(dir, 'state.json.tmp');
  const state = defaults();
  state.tasks.note = '旧的内容';
  saveState(dir, state);
  linkSync(file, previous);
  state.tasks.note = '新的内容';
  saveState(dir, state);
  assert.equal(JSON.parse(readFileSync(previous, 'utf8')).tasks.note, '旧的内容');
  writeFileSync(temp, '{"tasks":');
  assert.deepEqual(readState(dir).data, state);
  assert.equal(existsSync(temp), false);
  mkdirSync(temp);
  const next = defaults();
  assert.throws(() => saveState(dir, next), /无法保存/);
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).tasks.note, state.tasks.note);
});

test('invalid data is quarantined byte-for-byte, clear removes only pet-owned copies', (t) => {
  const dir = fixture(t);
  const file = join(dir, 'state.json');
  const state = defaults();
  const unrelated = [
    'orange-cat-lab.sqlite',
    'state.json.bak',
    'state.json.corrupt-notes',
    'state.json.tmp.txt',
  ];
  for (const name of unrelated) writeFileSync(join(dir, name), 'keep');
  const corrupt = [
    'private-not-json',
    Buffer.from([0xff, 0xfe]),
    ' '.repeat(32 * 1024),
    JSON.stringify({ ...state, settings: { hidden: true } }),
    JSON.stringify({ ...state, position: { x: 0, y: 0.5 } }),
    JSON.stringify({ ...state, position: { x: 2 ** 32, y: 0 } }),
    JSON.stringify({ ...state, tasks: { ...state.tasks, note: '猫'.repeat(81) } }),
    JSON.stringify({ ...state, tasks: { ...state.tasks, timer: {} } }),
    JSON.stringify({ ...state, extra: 'private' }),
  ];
  const seen = new Set<string>();
  for (const raw of corrupt) {
    writeFileSync(file, raw);
    const result = readState(dir);
    assert.deepEqual(result.data, defaults());
    assert.match(result.warning, /损坏/);
    assert.doesNotMatch(result.warning, /private/);
    assert.equal(existsSync(file), false);
    const backup = readdirSync(dir).find(
      (name) =>
        name.startsWith('state.json.corrupt-') && !unrelated.includes(name) && !seen.has(name),
    );
    assert.ok(backup);
    seen.add(backup);
    assert.deepEqual(readFileSync(join(dir, backup)), Buffer.from(raw));
  }
  saveState(dir, state);
  writeFileSync(join(dir, 'state.json.tmp'), 'partial');
  clearState(dir);
  clearState(dir);
  assert.deepEqual(readdirSync(dir).sort(), unrelated.sort());
  for (const name of unrelated) assert.equal(readFileSync(join(dir, name), 'utf8'), 'keep');
});

test('I/O failures are distinct from invalid JSON and disclose neither local paths nor notes', (t) => {
  const dir = join(fixture(t), 'private-path');
  mkdirSync(join(dir, 'state.json'), { recursive: true });
  const state = defaults();
  state.tasks.note = 'private-note';
  for (const operation of [
    () => readState(dir),
    () => saveState(dir, state),
    () => clearState(dir),
  ]) {
    assert.throws(operation, (error: Error) => {
      assert.match(error.message, /无法/);
      assert.doesNotMatch(error.message, /private/);
      return true;
    });
  }
  assert.deepEqual(readdirSync(dir), ['state.json']);
});

test('redirecting the pet directory cannot read, overwrite or clear another store', (t) => {
  const root = fixture(t);
  const dir = join(root, 'redirect');
  const target = join(root, 'lab');
  mkdirSync(target);
  const file = join(target, 'state.json');
  writeFileSync(file, 'keep');
  symlinkSync(target, dir, 'junction');
  assert.throws(() => readState(dir), /无法读取/);
  assert.throws(() => saveState(dir, defaults()), /无法保存/);
  assert.throws(() => clearState(dir), /无法完全清除/);
  assert.equal(readFileSync(file, 'utf8'), 'keep');
});

test(
  'permission errors leave the previous file in place',
  { skip: process.platform === 'win32' || process.getuid?.() === 0 },
  (t) => {
    const dir = fixture(t);
    const file = join(dir, 'state.json');
    saveState(dir, defaults());
    try {
      chmodSync(file, 0o000);
      assert.throws(() => readState(dir), /无法读取/);
      chmodSync(file, 0o600);
      chmodSync(dir, 0o500);
      assert.throws(() => saveState(dir, defaults()), /无法保存/);
      assert.throws(() => clearState(dir), /无法完全清除/);
      chmodSync(dir, 0o000);
      assert.throws(() => readState(dir), /无法读取/);
    } finally {
      chmodSync(dir, 0o700);
      chmodSync(file, 0o600);
    }
    assert.deepEqual(readdirSync(dir), ['state.json']);
    assert.deepEqual(readState(dir), { data: defaults(), warning: '' });
  },
);

test('旧版偏好原样载入，不默默开启跨应用按钮同步，重启保留显式选择', (t) => {
  const dir = fixture(t);
  const old = defaults();
  old.tasks.note = '旧便签';
  old.settings.size = 'large';
  const { mouseSync, ...settings } = old.settings;
  assert.equal(mouseSync, false);
  writeFileSync(join(dir, 'state.json'), JSON.stringify({ ...old, settings }));
  assert.deepEqual(readState(dir), { data: old, warning: '' });
  old.settings.mouseSync = true;
  saveState(dir, old);
  assert.deepEqual(readState(dir), { data: old, warning: '' });
});

test('r9 和 r10 设置升级时打字同步默认关闭，不影响鼠标、便签或落点', (t) => {
  const dir = fixture(t);
  const data = defaults();
  data.tasks.note = '旧版测试';
  data.position = { x: -200, y: 360 };
  const { mouseSync, typingSync, ...legacy } = data.settings;
  assert.equal(typingSync, false);
  const saveOld = (settings: object) =>
    writeFileSync(join(dir, 'state.json'), JSON.stringify({ ...data, settings }));
  saveOld(legacy);
  assert.deepEqual(readState(dir), { data, warning: '' });
  data.settings.mouseSync = !mouseSync;
  saveOld({ ...legacy, mouseSync: true });
  assert.deepEqual(readState(dir), { data, warning: '' });
  data.settings = patchSettings(data.settings, { typingSync: true, mouseSync: false });
  saveState(dir, data);
  assert.deepEqual(readState(dir), { data, warning: '' });
  const { quiet, ...invalid } = data.settings;
  saveOld(invalid);
  assert.ok(readState(dir).warning);
});
