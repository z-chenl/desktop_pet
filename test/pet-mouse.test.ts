import assert from 'node:assert/strict';
import test from 'node:test';
import { MouseSync, sampledButtons } from '../src/pet/mouse.ts';
import { defaults } from '../src/pet/store.ts';

test('状态源保留快按、同按和独立松开，长按不重复，启动时不追认按下', () => {
  let held = 1;
  let pressed = 1;
  const signals: number[] = [];
  const source = sampledButtons(
    () => ({ held, pressed }),
    (m) => signals.push(m),
  );
  function tick(mask: number, down = 0) {
    held = mask;
    pressed = down;
    source.poll();
  }
  tick(1);
  assert.deepEqual(signals, []);
  tick(0);
  signals.length = 0;
  tick(1, 1);
  tick(1);
  tick(3, 2);
  tick(2);
  tick(2, 1); // short left tap during a right hold
  tick(2, 2); // right released and re-pressed in one tick
  tick(0);
  tick(0, 1);
  tick(0, 2);
  assert.deepEqual(signals, [1, 3, 2, 3, 2, 0, 2, 0, 1, 0, 2, 0]);
});

test('默认不开启，只传两位变化，隐藏、穿透、锁屏和退出都清空并关闭来源', () => {
  const events: number[] = [];
  const settings = defaults().settings;
  let starts = 0,
    stops = 0,
    ticks = 0;
  let mask = 0;
  const sync = new MouseSync(
    (v) => events.push(v),
    (emit) => {
      starts++;
      return {
        poll() {
          ticks++;
          emit(mask);
        },
        close() {
          stops++;
        },
      };
    },
  );
  sync.configure(settings, true);
  sync.poll();
  assert.equal(starts, 0);
  assert.equal(ticks, 0);
  settings.mouseSync = true;
  for (const pause of ['hidden', 'through', 'lock', 'disable', 'quit']) {
    sync.configure(settings, true);
    sync.configure(settings, true);
    mask = 4;
    sync.poll();
    mask = 5;
    sync.poll();
    sync.poll();
    mask = 3;
    sync.poll();
    assert.equal(sync.active, true);
    if (pause === 'quit') sync.stop();
    else
      sync.configure(
        {
          ...settings,
          hidden: pause === 'hidden',
          through: pause === 'through',
          mouseSync: pause !== 'disable',
        },
        pause !== 'lock',
      );
    sync.poll();
    assert.equal(sync.active, false);
    assert.deepEqual(events.splice(0), [1, 3, 0]);
  }
  assert.equal(starts, 5);
  assert.equal(stops, 5);
  assert.equal(ticks, 20);
});

test('来源缺失或运行错误时停用，不重复请求，关掉再开启可恢复', () => {
  const events: number[] = [];
  let starts = 0;
  const sync = new MouseSync(
    (v) => events.push(v),
    (emit) => {
      if (++starts === 1) throw Error('unavailable');
      return {
        poll() {
          emit(2);
          if (starts === 2) throw Error('read');
        },
        close() {},
      };
    },
  );
  const off = defaults().settings;
  const on = { ...off, mouseSync: true };
  sync.configure(on, true);
  sync.configure(on, true);
  assert.equal(sync.failed, true);
  assert.equal(starts, 1);
  sync.configure(off, true);
  sync.configure(on, true);
  sync.poll();
  assert.equal(sync.active, false);
  assert.equal(sync.failed, true);
  assert.deepEqual(events, [2, 0]);
  sync.configure(off, true);
  sync.configure(on, true);
  sync.poll();
  assert.equal(sync.active, true);
  assert.equal(sync.failed, false);
  assert.deepEqual(events, [2, 0, 2]);
});
