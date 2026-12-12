import assert from 'node:assert/strict';
import test from 'node:test';
import {
  emptyTasks,
  leftMs,
  parseTasks,
  step,
  tick,
  type TaskAction,
  type Tasks,
  type Timer,
} from '../src/pet/tasks.ts';

const MIN = 60_000;
const BASE = 1_800_000_000_000;

function save(text: string, replace = false, confirm = false): TaskAction {
  return { type: 'note', text, replace, confirm };
}
function start(kind: 'focus' | 'remind', minutes = 1, linked = false, confirm = false): TaskAction {
  return { type: 'start', kind, minutes, linked, confirm };
}
function restart(state: Tasks): Tasks {
  const copy = parseTasks(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(copy, state);
  return copy;
}
function current(state: Tasks): Timer {
  assert.ok(state.timer);
  return state.timer;
}
type Command = Extract<TaskAction, { id: number }>['type'];
function command(state: Tasks, type: Command, now = BASE): Tasks {
  return step(state, { type, id: current(state).id }, now);
}
const blank = emptyTasks();
const written = step(blank, save('取快递'), BASE);
const linked = step(written, start('remind', 1, true), BASE);
const focus = step(written, start('focus'), BASE);
const paused = command(linked, 'pause', BASE + 123);
const expired = tick(linked, BASE + MIN);
const finished = tick(focus, BASE + MIN);
const rest = command(finished, 'rest', BASE + MIN);

test('单张便签保存、编辑、确认替换和清空，不保留历史', () => {
  const edited = step(written, save('  换行\n也可以  '), BASE);
  assert.equal(edited.note, '换行\n也可以');
  assert.throws(() => step(edited, save('新便签', true), BASE), /确认/);
  const other = step(edited, save('新便签', true, true), BASE);
  assert.deepEqual(restart(other), { ...blank, note: '新便签' });
  assert.deepEqual(restart(step(other, save(''), BASE)), blank);
  assert.equal(written.note, '取快递');
});

test('按 Unicode 码点限制 80 字，拒绝控制字符、孤立代理项和超长文本，报错不带内容', () => {
  const limit = '🐈'.repeat(80);
  assert.equal(restart(step(blank, save(limit), 0)).note, limit);
  for (const text of [
    limit + '字',
    '🐈'.repeat(81),
    '字'.repeat(81),
    '私密\0',
    '\u0085',
    '\t',
    '\r',
    '\ud800',
  ]) {
    assert.throws(
      () => step(blank, save(text), 0),
      (e: unknown) => e instanceof Error && !e.message.includes(text),
    );
    assert.throws(() => parseTasks({ ...blank, note: text }));
  }
});

test('仅提醒能关联已保存的便签，不能误绑空内容或专注', () => {
  assert.throws(() => step(blank, start('remind', 1, true), BASE));
  assert.throws(() => step(written, start('focus', 1, true), BASE));
  assert.equal(current(step(blank, start('remind'), BASE)).linked, false);
  assert.equal(current(linked).linked, true);
});

test('更正保留关联，替换或清空须确认，同时撤销运行中、暂停或待处理的关联提醒', () => {
  for (const state of [linked, paused, expired]) {
    const edited = step(state, save('改为去北门'), BASE + 1000);
    assert.equal(edited.note, '改为去北门');
    assert.deepEqual(current(restart(edited)), state.timer);
    for (const [text, replace] of [
      ['', false],
      ['  ', false],
      ['新事情', true],
    ] as const) {
      const before = structuredClone(edited);
      assert.throws(() => step(edited, save(text, replace), BASE + 1000), /确认/);
      assert.deepEqual(edited, before);
      const changed = step(edited, save(text, replace, true), BASE + 1000);
      assert.equal(changed.timer, null);
      assert.equal(changed.note, text.trim());
      assert.equal(tick(changed, BASE + MIN * 5), changed);
    }
  }
});

test('独立提醒、专注和休息不会被便签编辑、替换或清空取消', () => {
  for (const state of [step(written, start('remind'), BASE), focus, rest]) {
    for (const edit of [save('编辑'), save('另一件事', true, true), save('')]) {
      assert.deepEqual(step(state, edit, BASE + MIN - 1).timer, state.timer);
    }
    assert.equal(command(state, 'cancel').note, written.note);
  }
});

test('每种快捷时长及边界分钟都从操作时计时，拒绝非整数与越界输入', () => {
  for (const minutes of [1, 5, 10, 25, 30, 120]) {
    const t = current(step(blank, start('focus', minutes), 0));
    assert.equal(t.due, minutes * MIN);
    assert.equal(leftMs(t, 0), minutes * MIN);
    assert.equal(leftMs(t, minutes * MIN - 1), 1);
  }
  for (const minutes of [0, -1, 0.1, 2.5, 121, Infinity, NaN, '5', null, undefined]) {
    assert.throws(() => step(written, { ...start('remind'), minutes }, BASE));
  }
});

test('时间戳必须是安全的非负整数，错误时钟不产生不可保存的状态', () => {
  for (const now of [-1, NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => step(blank, start('focus'), now));
    assert.throws(() => tick(linked, now));
    assert.throws(() => leftMs(current(paused), now));
  }
});

test('专注、提醒和休息都可暂停，最后 1 ms 跨重启和休眠仍不流逝', () => {
  for (const state of [focus, linked, rest]) {
    const deadline = current(state).due!;
    const frozen = restart(command(state, 'pause', deadline - 1));
    const wake = deadline + 1000 * MIN;
    assert.equal(current(frozen).due, null);
    assert.equal(tick(frozen, wake), frozen);
    assert.equal(leftMs(current(frozen), wake), 1);
    const resumed = restart(command(frozen, 'resume', wake));
    assert.equal(current(resumed).due, wake + 1);
    assert.equal(current(resumed).remaining, null);
    assert.equal(current(resumed).id, current(state).id);
    assert.equal(tick(resumed, wake), resumed);
    assert.equal(current(tick(resumed, wake + 1)).phase, 'due');
  }
});

test('到期只产生一次状态变化，重复唤醒、重启和时间回拨不重新触发', () => {
  assert.equal(tick(blank, BASE), blank);
  assert.equal(tick(linked, BASE + MIN - 1), linked);
  assert.equal(current(linked).phase, 'running');
  assert.equal(leftMs(current(linked), BASE + MIN), 0);
  const recovered = tick(restart(linked), BASE + 1000 * MIN);
  assert.deepEqual(recovered, expired);
  assert.equal(tick(recovered, BASE + 1001 * MIN), recovered);
  const due = restart(recovered);
  assert.equal(tick(due, BASE), due);
  assert.equal(leftMs(current(due), BASE), 0);
  assert.equal(command(due, 'ack').note, written.note);
  assert.equal(command(due, 'ack').timer, null);
});

test('延后从操作时刻再计 5 分钟，可重复，关联不变，旧操作失效', () => {
  let state = expired;
  for (let i = 1; i <= 3; i++) {
    const now = BASE + i * 10 * MIN;
    const oldId = current(state).id;
    state = restart(command(state, 'later', now));
    assert.equal(current(state).kind, 'remind');
    assert.equal(current(state).minutes, 5);
    assert.equal(current(state).due, now + 5 * MIN);
    assert.equal(current(state).linked, true);
    assert.notEqual(current(state).id, oldId);
    state = tick(state, now + 5 * MIN);
    for (const type of ['cancel', 'ack', 'later']) {
      assert.throws(() => step(state, { type, id: oldId }, now + 5 * MIN), /已更改/);
    }
  }
});

test('专注到期不勾任务也不自动休息，手动开启 5 分钟休息后不循环', () => {
  assert.equal(current(finished).kind, 'focus');
  assert.equal(current(finished).phase, 'due');
  assert.equal(finished.note, written.note);
  assert.equal(current(rest).kind, 'break');
  assert.equal(current(rest).due, BASE + 6 * MIN);
  assert.notEqual(current(finished).id, current(rest).id);
  const done = tick(restart(rest), BASE + 6 * MIN);
  assert.throws(() => command(done, 'rest'));
  assert.throws(() => command(done, 'later'));
  assert.equal(command(done, 'ack').timer, null);
  assert.equal(command(done, 'ack').note, written.note);
});

test('覆盖已有计时均需确认，确认后换新编号，旧到期时间不影响新任务', () => {
  for (const state of [linked, paused, expired, rest]) {
    assert.throws(() => step(state, start('focus', 25), BASE + MIN), /确认/);
    const next = step(state, start('focus', 25, false, true), BASE + MIN);
    assert.notEqual(current(next).id, current(state).id);
    assert.equal(next.note, written.note);
    assert.equal(tick(next, BASE + 6 * MIN), next);
    assert.equal(current(next).linked, false);
  }
});

test('取消、清空和确认后保留编号序列，旧命令不能影响同一毫秒重开的计时', () => {
  for (const clean of [
    command(linked, 'cancel'),
    step(linked, save('', false, true), BASE),
    command(expired, 'ack'),
  ]) {
    assert.equal(clean.timer, null);
    assert.equal(tick(clean, BASE + MIN), clean);
    const fresh = step(restart(clean), start('focus', 10), BASE);
    assert.throws(() => step(fresh, { type: 'cancel', id: current(linked).id }, BASE), /已更改/);
    assert.equal(tick(fresh, BASE + MIN), fresh);
  }
});

test('过早确认、到期暂停、重复暂停和不合类型的操作全部拒绝', () => {
  for (const type of ['resume', 'ack', 'later', 'rest'] as const) {
    assert.throws(() => command(linked, type));
  }
  assert.throws(() => command(paused, 'pause'));
  assert.throws(() => command(linked, 'pause', BASE + MIN));
  assert.throws(() => command(expired, 'rest'));
  assert.throws(() => command(finished, 'later'));
  assert.throws(() => step(blank, { type: 'pause', id: 1 }, BASE));
});

test('IPC 只接收字段齐全、类型精确、无多余字段的普通对象', () => {
  const badActions = [
    null,
    1,
    false,
    [],
    {},
    Object.create(start('remind')),
    { type: 'custom' },
    { type: 'pause' },
    { type: 'pause', id: 0 },
    { type: 'cancel', id: 1, extra: true },
    { type: 'start', kind: 'focus' },
    { ...start('focus'), kind: 'break' },
    { ...start('focus'), linked: 1 },
    { ...start('focus'), confirm: 'true' },
    { ...save('文本'), text: {} },
    { ...save('文本'), replace: 1 },
    { ...save('文本'), confirm: undefined },
    {
      get type() {
        throw new Error('不可访问');
      },
    },
  ];
  for (const raw of badActions) assert.throws(() => step(linked, raw, BASE), /无效|未知/);
});

test('持久化读取只接受一致的计时状态组合，不接收额外数据或复用原始对象', () => {
  const raw = structuredClone(linked);
  const copy = parseTasks(raw);
  current(raw).minutes = 75;
  assert.equal(current(copy).minutes, 1);
  const invalid = [
    null,
    [],
    {},
    { note: '', timer: null },
    { ...blank, note: 123 },
    { ...blank, note: '   ' },
    { ...blank, nextId: 0 },
    { ...blank, nextId: 1.5 },
    { ...blank, history: [] },
    { ...linked, note: '' },
    { ...linked, nextId: current(linked).id },
  ];
  for (const input of invalid) assert.throws(() => parseTasks(input));
  for (const change of [
    { id: 0 },
    { id: 1.5 },
    { kind: 'other' },
    { kind: 'break', linked: false },
    { kind: 'focus' },
    { phase: 'unknown' },
    { phase: 'paused' },
    { phase: 'due' },
    { linked: 1 },
    { minutes: 0 },
    { minutes: 121 },
    { minutes: 1.5 },
    { remaining: 1 },
    { due: null },
    { due: NaN },
    { due: -1 },
    { due: Number.MAX_SAFE_INTEGER + 1 },
    { text: '多余字段' },
  ])
    assert.throws(() => parseTasks({ ...linked, timer: { ...current(linked), ...change } }));
  for (const remaining of [0, MIN + 1, 1.5, null, '10']) {
    assert.throws(() => parseTasks({ ...paused, timer: { ...current(paused), remaining } }));
  }
});
