/** Absolute times and paused durations are integer milliseconds. No clock or storage access here. */
export type Timer = {
  id: number;
  kind: 'focus' | 'remind' | 'break';
  due: number | null;
  remaining: number | null;
  minutes: number;
  linked: boolean;
  phase: 'running' | 'paused' | 'due';
};

export type Tasks = { note: string; timer: Timer | null; nextId: number };

export type TaskAction =
  | { type: 'note'; text: string; replace: boolean; confirm: boolean }
  | { type: 'start'; kind: 'focus' | 'remind'; minutes: number; linked: boolean; confirm: boolean }
  | { type: 'pause' | 'resume' | 'cancel' | 'ack' | 'later' | 'rest'; id: number };

const MINUTE = 60_000;

export function emptyTasks(): Tasks {
  return { note: '', timer: null, nextId: 1 };
}

function check(ok: unknown, message = '便签或计时数据无效。'): asserts ok {
  if (!ok) throw new Error(message);
}

function positive(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0;
}

function checkTime(now: number) {
  check(
    Number.isSafeInteger(now) && now >= 0 && now <= Number.MAX_SAFE_INTEGER - 120 * MINUTE,
    '时间无效。',
  );
}

// Both IPC and JSON must supply plain data with exactly the declared fields.
function record(raw: unknown): asserts raw is Record<string, unknown> {
  check(raw !== null && typeof raw === 'object' && !Array.isArray(raw));
  const proto = Object.getPrototypeOf(raw);
  check(proto === Object.prototype || proto === null);
  for (const key of Reflect.ownKeys(raw)) {
    const field = Object.getOwnPropertyDescriptor(raw, key);
    check(typeof key === 'string' && field?.enumerable && 'value' in field);
  }
}

function fields(raw: Record<string, unknown>, ...keys: string[]) {
  check(Object.keys(raw).length === keys.length && keys.every((key) => Object.hasOwn(raw, key)));
}

function noteText(raw: unknown): string {
  check(
    typeof raw === 'string' && !/[\p{Cc}\p{Cs}]/u.test(raw.replaceAll('\n', '')),
    '便签含无效字符。',
  );
  const text = raw.trim();
  check(text.length <= 160 && [...text].length <= 80, '便签最多 80 字。');
  return text;
}

function checkMinutes(value: unknown): asserts value is number {
  check(positive(value) && value <= 120, '请填写 1 至 120 的整数分钟。');
}

export function parseTasks(raw: unknown): Tasks {
  record(raw);
  fields(raw, 'note', 'timer', 'nextId');
  const { note, timer, nextId } = raw;
  check(note === noteText(note) && positive(nextId));
  if (timer === null) return { note, timer, nextId };

  record(timer);
  fields(timer, 'id', 'kind', 'minutes', 'linked', 'phase', 'due', 'remaining');
  const { id, kind, minutes, linked, phase, due, remaining } = timer;
  check(positive(id) && id + 1 === nextId);
  check(kind === 'focus' || kind === 'remind' || kind === 'break');
  checkMinutes(minutes);
  check(kind !== 'break' || minutes === 5);
  check(typeof linked === 'boolean' && (!linked || (kind === 'remind' && note !== '')));
  check(phase === 'running' || phase === 'paused' || phase === 'due');
  check(due === null || positive(due));
  check(remaining === null || (positive(remaining) && remaining <= minutes * MINUTE));
  check((phase === 'running') === (due !== null));
  check((phase === 'paused') === (remaining !== null));
  return { note, nextId, timer: { id, kind, minutes, linked, phase, due, remaining } };
}

function parseAction(raw: unknown): TaskAction {
  record(raw);
  const { type } = raw;
  switch (type) {
    case 'note': {
      fields(raw, 'type', 'text', 'replace', 'confirm');
      const { text, replace, confirm } = raw;
      check(typeof replace === 'boolean' && typeof confirm === 'boolean');
      return { type, text: noteText(text), replace, confirm };
    }
    case 'start': {
      fields(raw, 'type', 'kind', 'minutes', 'linked', 'confirm');
      const { kind, minutes, linked, confirm } = raw;
      check(kind === 'focus' || kind === 'remind');
      checkMinutes(minutes);
      check(typeof linked === 'boolean' && typeof confirm === 'boolean');
      return { type, kind, minutes, linked, confirm };
    }
    case 'pause':
    case 'resume':
    case 'cancel':
    case 'ack':
    case 'later':
    case 'rest':
      fields(raw, 'type', 'id');
      check(positive(raw.id));
      return { type, id: raw.id };
    default:
      throw new Error('未知的计时操作。');
  }
}

export function leftMs(timer: Timer, now: number): number {
  checkTime(now);
  if (timer.phase === 'paused') return timer.remaining!;
  if (timer.phase === 'due') return 0;
  return Math.min(timer.minutes * MINUTE, Math.max(0, timer.due! - now));
}

/** A single durable transition, including overdue timers recovered on restart.
 * The caller saves the new state before showing any notification. */
export function tick(tasks: Tasks, now: number): Tasks {
  checkTime(now);
  const t = tasks.timer;
  if (!t || t.phase !== 'running' || t.due! > now) return tasks;
  return { ...tasks, timer: { ...t, due: null, phase: 'due' } };
}

function begin(
  tasks: Tasks,
  now: number,
  kind: Timer['kind'],
  minutes: number,
  linked: boolean,
): Tasks {
  check(!linked || (kind === 'remind' && tasks.note !== ''), '请先保存要提醒的便签。');
  // Keep the sequence even after cancel or completion. Delayed commands must never target a successor.
  const id = tasks.nextId;
  check(Number.isSafeInteger(id + 1));
  return {
    note: tasks.note,
    nextId: id + 1,
    timer: {
      id,
      kind,
      minutes,
      linked,
      due: now + minutes * MINUTE,
      remaining: null,
      phase: 'running',
    },
  };
}

export function step(tasks: Tasks, action: unknown, now: number): Tasks {
  const a = parseAction(action);
  const state = tick(tasks, now);
  const t = state.timer;

  if (a.type === 'note') {
    const cancelLinked = t?.linked && (a.replace || !a.text);
    if (cancelLinked) check(a.confirm, '请确认取消关联提醒。');
    if (a.replace && state.note) check(a.confirm, '请确认替换便签。');
    return { ...state, note: a.text, timer: cancelLinked ? null : t };
  }
  if (a.type === 'start') {
    check(!t || a.confirm, '请确认替换当前计时。');
    return begin(state, now, a.kind, a.minutes, a.linked);
  }

  check(t && t.id === a.id, '计时已更改，请刷新。');
  switch (a.type) {
    case 'pause':
      check(t.phase === 'running', '当前不能暂停。');
      return { ...state, timer: { ...t, phase: 'paused', due: null, remaining: leftMs(t, now) } };
    case 'resume':
      check(t.phase === 'paused', '当前不能继续。');
      return {
        ...state,
        timer: { ...t, phase: 'running', due: now + t.remaining!, remaining: null },
      };
    case 'ack':
      check(t.phase === 'due', '计时尚未结束。');
      return { ...state, timer: null };
    case 'cancel':
      return { ...state, timer: null };
    case 'later':
      check(t.phase === 'due' && t.kind === 'remind', '当前没有可延后的提醒。');
      return begin(state, now, 'remind', 5, t.linked);
    case 'rest':
      check(t.phase === 'due' && t.kind === 'focus', '专注结束后才能休息。');
      return begin(state, now, 'break', 5, false);
  }
}
