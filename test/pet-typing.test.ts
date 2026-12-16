import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaults } from '../src/pet/store.ts';
import { Attention } from '../src/pet/studio/attention.ts';
import { activityPulse, counterPulse, TypingSync } from '../src/pet/typing.ts';

test('窗口活动通知成对合并，空闲不重放，漏掉一侧通知后下一段仍有首拍', () => {
  const source = activityPulse();
  assert.equal(source.poll(), false);
  for (const start of [0, 550, 695, 850]) {
    source.notify(start);
    assert.equal(source.poll(), true);
    source.notify(start + 60);
    assert.equal(source.poll(), false);
  }
  source.notify(1200);
  source.notify(1201);
  assert.equal(source.poll(), true);
  assert.equal(source.poll(), false);
  source.notify(1450);
  assert.equal(source.poll(), true);
  source.notify(1999);
  assert.equal(source.poll(), true);
});

test('系统计数器从启用时取基准，每次检查最多一拍，溢出不回放', () => {
  let count = 0xfffffff0;
  const source = counterPulse(() => count);
  assert.equal(source.poll(), false);
  count += 6;
  assert.equal(source.poll(), true);
  count = 0;
  assert.equal(source.poll(), true);
  assert.equal(source.poll(), false);
});

test('面板与跨应用节拍共享限频，消息只含 tap', () => {
  const a = new Attention();
  assert.deepEqual(a.tap(10), { type: 'tap' });
  assert.equal(a.panelInput(25, 'keyDown'), undefined);
  assert.deepEqual(a.panelInput(110, 'keyDown'), { type: 'tap' });
  assert.equal(a.tap(130), undefined);
  assert.deepEqual(a.tap(210), { type: 'tap' });
});

test('鼠标开关不能开启打字，停用后不再读取，恢复丢弃停用期间的活动', () => {
  let count = 0,
    opens = 0,
    closes = 0,
    polls = 0;
  const sync = new TypingSync(() => {
    opens++;
    const source = counterPulse(() => {
      polls++;
      return count;
    });
    return { poll: source.poll, close: () => closes++ };
  });
  const off = { ...defaults().settings, mouseSync: true };
  const on = { ...off, mouseSync: false, typingSync: true };
  sync.configure(off, true);
  assert.equal(opens, 0);
  for (const [settings, ready] of [
    [off, true],
    [{ ...on, hidden: true }, true],
    [{ ...on, through: true }, true],
    [on, false],
  ] as const) {
    sync.configure(on, true);
    sync.configure(on, true);
    assert.equal(sync.poll(), false);
    count++;
    assert.equal(sync.poll(), true);
    sync.configure(settings, ready);
    const before = polls;
    count++;
    assert.equal(sync.poll(), false);
    assert.equal(polls, before);
    assert.equal(closes, opens);
  }
  assert.equal(opens, 4);
  sync.configure(on, true);
  sync.stop();
  sync.stop();
  assert.equal(closes, 5);
});

test('系统源失败后停止，显式关闭再打开可恢复', () => {
  const off = defaults().settings;
  const on = { ...off, typingSync: true };
  let attempt = 0;
  let closed = false;
  const sync = new TypingSync(() => {
    if (++attempt === 1) throw Error('unavailable');
    return {
      poll() {
        if (attempt === 2) throw Error('poll failed');
        return true;
      },
      close() {
        closed = true;
      },
    };
  });
  for (let i = 1; i <= 2; i++) {
    sync.configure(on, true);
    assert.equal(sync.poll(), false);
    assert.equal(sync.failed, true);
    sync.configure(on, true);
    assert.equal(attempt, i);
    sync.configure(off, true);
    assert.equal(sync.failed, false);
  }
  assert.equal(closed, true);
  sync.configure(on, true);
  assert.equal(sync.poll(), true);
});
