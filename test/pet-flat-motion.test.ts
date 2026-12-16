import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contactMs, releaseMs, stageSize, toyAt } from '../src/pet/animation/curves.ts';
import { hitDesk, keys } from '../src/pet/flat/desk.ts';
import { Director, score, type FlatFrame } from '../src/pet/flat/motion.ts';
import type { Frame, XY } from '../src/pet/motion.ts';

const frame = (director: Director, time: number, options: Partial<Frame> = {}) =>
  director.sample({
    time,
    elapsed: time,
    playing: false,
    liftDuration: 0,
    pose: 'idle',
    ...options,
  });
const distance = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
const atMouse = (f: FlatFrame) => hitDesk(f.arms[0]!.x, f.arms[0]!.y, f.mx, f.my) === 'mouse';

test('二维键位按猫朝向分工，落爪、键帽高亮与浮签在同一帧出现', () => {
  for (const key of keys) {
    const d = new Director();
    frame(d, 0);
    d.strike(0, key.id);
    const before = frame(d, 99);
    assert.equal(before.pressures.size, 0);
    assert.equal(before.tags.length, 0);
    const contact = frame(d, 100);
    const paw = contact.arms[key.x < 148 ? 0 : 1]!;
    assert.ok(distance(paw, key) < 152 * 0.015, key.id);
    assert.equal(hitDesk(paw.x, paw.y, contact.mx, contact.my), key.id);
    assert.equal(contact.pressures.get(key.id), 1);
    assert.deepEqual(
      contact.tags.map((t) => [t.key.id, t.age]),
      [[key.id, 0]],
    );
  }
});

test('便签失焦清掉当前和未落爪的键名，不影响菜单演示', () => {
  const d = new Director();
  frame(d, 0);
  d.strike(0, 'A');
  assert.deepEqual(
    frame(d, 100).tags.map((t) => t.key.id),
    ['A'],
  );
  d.strike(130, 'J');
  d.clearNoteStrikes(155);
  for (const t of [156, 230, 400, 800]) {
    const f = frame(d, t);
    assert.equal(f.tags.length, 0);
    assert.equal(f.pressures.size, 0);
  }
  d.demo(1000);
  frame(d, 1000);
  d.clearNoteStrikes(1050);
  assert.deepEqual(
    frame(d, 1100).tags.map((t) => t.key.id),
    ['A'],
  );
});

test('右爪敲键时左爪跟随鼠标，半侧倾的猫保持后脚支点', () => {
  const d = new Director();
  const idle = frame(d, 0);
  d.gaze(1, -0.5, 0);
  d.strike(0, 'A');
  for (let t = 10; t <= 300; t += 10) {
    if (t === 150) d.strike(t, 'S');
    const f = frame(d, t);
    assert.ok(atMouse(f));
    assert.deepEqual(f.feet, idle.feet);
    if (t === 250) {
      assert.ok(f.mx > idle.mx && f.my < idle.my);
      assert.ok(f.lean < idle.lean && f.lean > 0);
      assert.equal(f.pressures.get('S'), 1);
    }
  }
});

test('双爪可以同时落在不同键上，停键后先收爪、再握鼠标、最后放下另一爪', () => {
  const d = new Director();
  const idle = frame(d, 0);
  d.strike(0, 'J');
  d.strike(0, 'S');
  let curled = false;
  let returned = false;
  for (let t = 10; t <= 1600; t += 10) {
    const f = frame(d, t);
    const [left, right] = f.arms;
    assert.ok(left && right);
    if (t === 120) {
      assert.equal(hitDesk(left.x, left.y, f.mx, f.my), 'J');
      assert.equal(hitDesk(right.x, right.y, f.mx, f.my), 'S');
      assert.deepEqual([...f.pressures.keys()].sort(), ['J', 'S']);
    }
    if (t >= 300 && left.curl > 0.9 && right.curl > 0.9) curled = true;
    if (curled && atMouse(f) && right.curl > 0.9) returned = true;
    if (t <= 700) assert.ok(d.busy(t));
    if (t === 1600) {
      assert.ok(returned);
      assert.ok(atMouse(f));
      assert.ok(distance(right, idle.arms[1]!) < 1);
      assert.ok(distance(f.head, idle.head) < 3);
      assert.equal(f.tags.length, 0);
      assert.equal(f.pressures.size, 0);
      assert.equal(d.busy(t), false);
    }
  }
});

test('同爪快速改向从原位置接续，未触及的旧键没有浮签或高亮', () => {
  const d = new Director();
  frame(d, 0);
  d.strike(0, 'A');
  const before = frame(d, 50);
  d.strike(50, 'D');
  assert.deepEqual(frame(d, 50).arms, before.arms);
  for (let t = 60; t <= 600; t += 10) {
    const f = frame(d, t);
    assert.ok(!f.pressures.has('A') && f.tags.every((tag) => tag.key.id !== 'A'));
    if (t === 150) assert.equal(f.pressures.get('D'), 1);
  }
});

test('匿名慢打单爪，快速连打双爪交替，停手回握，下一段从单爪开始', () => {
  const d = new Director();
  const beats = [0, 500, 1000, 1150, 1300, 1450, 1600, 1750, 1900, 2050, 2200, 2350, 4000];
  const paws: number[] = [];
  for (let t = 0; t <= 4250; t += 10) {
    if (beats.includes(t)) d.strike(t);
    const f = frame(d, t);
    assert.equal(f.tags.length, 0);
    if (t < 1100 || t > 3650) assert.ok(atMouse(f), String(t));
    if (beats.includes(t - 100)) {
      const cap = keys.find((k) => f.pressures.get(k.id) === 1);
      assert.ok(cap);
      const paw = cap.x < 148 ? 0 : 1;
      assert.ok(distance(f.arms[paw]!, cap) < 2);
      paws.push(paw);
    }
    if (t === 3900) {
      assert.equal(f.pressures.size, 0);
      assert.equal(d.busy(t), false);
    }
  }
  assert.deepEqual(paws, [1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]);
});

test('匿名节奏使爪子敲击且全程无字母，重置清空触摸和演示', () => {
  const d = new Director();
  frame(d, 0);
  let contacts = 0;
  for (let t = 10; t <= 1500; t += 10) {
    if (t <= 800 && t % 100 === 0) d.strike(t);
    const f = frame(d, t);
    assert.equal(f.tags.length, 0);
    if (f.pressures.size > 0) contacts++;
  }
  assert.ok(contacts > 0);
  d.demo(1550);
  frame(d, 1580);
  d.touch(true, 1580);
  d.reset();
  const count = d.strikes;
  for (const t of [1600, 1700, 2000, 6800]) {
    const f = frame(d, t);
    assert.equal(f.pressures.size, 0);
    assert.equal(f.tags.length, 0);
    assert.equal(d.strikes, count);
    assert.equal(f.pet, 0);
    assert.ok(atMouse(f));
  }
});

test('演示时突然提起，停止所有预定按键，取消中的前爪不会在空中继续按压', () => {
  const d = new Director();
  frame(d, 0);
  d.demo(0);
  const pending = frame(d, 15);
  assert.equal(d.strikes, 1);
  for (let t = 30; t <= 900; t += 10) {
    const f = frame(d, t, { pose: 'lift', elapsed: t - 30 });
    assert.equal(f.tags.length, 0);
    assert.equal(f.pressures.size, 0);
    if (t === 30) assert.deepEqual(f.arms, pending.arms);
    assert.ok(f.arms.every((a) => a.squish === 0));
    assert.equal(d.strikes, 1);
  }
});

test('悬空时后脚自然垂落，松手瞬间接续摆动，触地压低后回稳', () => {
  const d = new Director();
  const idle = frame(d, 0);
  for (let t = 10; t < 610; t += 10) frame(d, t, { pose: 'lift', sway: 2 });
  const up = frame(d, 610, { pose: 'lift', sway: 2 });
  assert.ok(up.feet.every((foot) => foot.y > up.base.y));
  assert.ok(up.head.y < idle.head.y && up.desk === 0);
  const land = (elapsed: number) =>
    frame(d, 610 + elapsed, { pose: 'land', elapsed, liftDuration: 610, sway: 2 });
  const release = land(0);
  assert.deepEqual(release.arms, up.arms);
  assert.deepEqual(release.feet, up.feet);
  assert.deepEqual(release.head, up.head);
  for (let t = 10; t <= 550; t += 10) {
    const f = land(t);
    if (t === 220) assert.ok(f.squash > 0.9);
    if (t === 550) {
      assert.equal(f.squash, 0);
      assert.equal(f.lift, 0);
      assert.equal(f.desk, 1);
      assert.deepEqual(f.feet, idle.feet);
    }
  }
});

test('毛球启动前左爪伸到球边，右爪支撑，键鼠退场', () => {
  const d = new Director();
  for (let t = 0; t <= 500; t += 10) frame(d, t, { playing: true });
  const toy = toyAt(0);
  const scale = 240 / stageSize;
  const center = { x: toy.x * scale, y: toy.y * scale };
  for (let e = 0; e <= releaseMs; e += 10) {
    const f = frame(d, 510 + e, { pose: 'pounce', playing: true, elapsed: e });
    if (e >= contactMs) {
      assert.ok(distance(f.arms[0]!, center) <= toy.radius * scale + 8);
      assert.ok(f.arms[1]!.x > f.base.x && f.arms[1]!.y >= f.base.y - 5);
      assert.equal(f.desk, 0);
    }
  }
});
test('内置键鼠演示在 30 和 60 帧下每次高亮都有对应的爪、键和浮签，结束后回稳', () => {
  for (const fps of [30, 60]) {
    const d = new Director();
    const seen: string[] = [];
    let previous = new Set<string>();
    d.demo(0);
    for (let i = 0; i <= fps * 5; i++) {
      const f = frame(d, (i * 1000) / fps);
      for (const id of f.pressures.keys()) {
        if (previous.has(id)) continue;
        const tag = f.tags.find((t) => t.key.id === id && t.age <= 1000 / fps);
        assert.ok(tag);
        assert.ok(f.arms.some((p) => hitDesk(p.x, p.y, f.mx, f.my) === id));
        seen.push(id);
      }
      previous = new Set(f.pressures.keys());
    }
    assert.deepEqual(
      seen,
      score.map(([, id]) => id),
    );
    assert.equal(d.strikes, score.length);
    assert.equal(d.busy(5000), false);
  }
});

test('理毛、行走或递纸条中途被打断，姿势从上一帧连续过渡', () => {
  for (const pose of ['groom', 'walk', 'offer'] as const) {
    const d = new Director();
    for (let t = 0; t < 760; t += 10) frame(d, t, { pose });
    const before = frame(d, 760, { pose });
    const after = frame(d, 760, { elapsed: 0 });
    assert.deepEqual(after.head, before.head);
    assert.deepEqual(after.arms, before.arms);
    assert.deepEqual(after.feet, before.feet);
    for (let t = 770; t < 1400; t += 10) frame(d, t);
    const idle = frame(d, 1400);
    assert.ok(atMouse(idle));
    assert.equal(idle.grooming, 0);
    assert.equal(idle.step, 0);
  }
});

test('左爪回握后的鼠标闪色不催落右爪，右爪按原来的节奏放下', () => {
  const d = new Director();
  frame(d, 0);
  d.strike(0, 'J');
  d.strike(0, 'S');
  for (let t = 10; t <= 840; t += 10) frame(d, t);
  d.click(840);
  const click = frame(d, 900);
  assert.ok(atMouse(click));
  assert.ok(click.click > 0.99);
  assert.ok(click.arms[1]!.curl > 0.9);
  for (let t = 910; t <= 1100; t += 10) frame(d, t);
  assert.ok(frame(d, 1110).arms[1]!.curl < 0.05);
});

test('坐稳时后脚分列在身体两侧，支撑爪落在内侧并留出脚背', () => {
  const d = new Director();
  for (const [round, playing] of [false, true, false].entries()) {
    const start = round * 1100;
    for (let i = 0; i <= 1000; i += 10) {
      const f = frame(d, start + i, { playing });
      if (i < 850) continue;
      const [left, right] = f.feet;
      assert.ok(left && right);
      assert.ok(left.x < f.base.x && right.x > f.base.x);
      assert.ok(Math.abs(left.y - right.y) < 0.1);
      assert.ok(f.arms[1]!.x < right.x - 19);
      if (playing) assert.ok(f.arms[0]!.x > left.x + 19);
    }
  }
});

test('鼠标左右键分别保持、重叠按下、独立松开，按住时不重复触发高帧率', () => {
  const d = new Director();
  const idle = frame(d, 0);
  d.mouseButtons(1, 10);
  assert.ok(d.busy(10));
  const left = frame(d, 60);
  assert.deepEqual([left.mouseLeft, left.mouseRight], [1, 0]);
  assert.ok(left.arms[0]!.x < idle.arms[0]!.x && left.arms[0]!.y > idle.arms[0]!.y);
  assert.ok(atMouse(left));
  d.mouseButtons(1, 990);
  assert.equal(frame(d, 1000).mouseLeft, 1);
  assert.equal(d.busy(1000), false);
  d.mouseButtons(3, 1010);
  const both = frame(d, 1070);
  assert.deepEqual([both.mouseLeft, both.mouseRight, both.click], [1, 1, 1]);
  d.mouseButtons(2, 1080);
  const releasing = frame(d, 1120);
  assert.ok(releasing.mouseLeft > 0 && releasing.mouseLeft < 1);
  assert.equal(releasing.mouseRight, 1);
  const right = frame(d, 1180);
  assert.deepEqual([right.mouseLeft, right.mouseRight], [0, 1]);
  assert.ok(right.arms[0]!.x > idle.arms[0]!.x && right.arms[0]!.y > idle.arms[0]!.y);
  assert.ok(atMouse(right));
  d.mouseButtons(0, 1190);
  assert.equal(frame(d, 1300).click, 0);
});

test('帧间短按、同键连点与右键演示都可见，取消和重置清空左右键', () => {
  const d = new Director();
  d.mouseButtons(2, 0);
  d.mouseButtons(0, 1);
  assert.equal(frame(d, 55).mouseRight, 1);
  d.mouseButtons(2, 70);
  d.mouseButtons(0, 75);
  assert.ok(frame(d, 80).mouseRight < 0.5);
  assert.equal(frame(d, 125).mouseRight, 1);
  assert.equal(frame(d, 255).click, 0);
  d.click(260, 'right');
  const demo = frame(d, 310);
  assert.deepEqual([demo.mouseLeft, demo.mouseRight], [0, 1]);
  d.mouseButtons(3, 320);
  d.clearMouse();
  assert.equal(frame(d, 390).click, 0);
  d.mouseButtons(3, 400);
  d.reset();
  assert.equal(frame(d, 450).click, 0);
});

test('鼠标按压不抢占键盘动作、演示或睡眠', () => {
  const d = new Director();
  d.demo(0);
  for (let t = 0; t <= 3600; t += 10) {
    d.mouseButtons(Math.floor(t / 160) % 4, t);
    const f = frame(d, t);
    if (t === 1430) assert.equal(f.pressures.get('L'), 1);
  }
  assert.equal(d.strikes, score.length);
  d.mouseButtons(1, 3700);
  frame(d, 3700, { pose: 'sleep', elapsed: 0 });
  d.mouseButtons(2, 4000);
  const asleep = frame(d, 4200, { pose: 'sleep', elapsed: 500 });
  assert.equal(asleep.pose, 'sleep');
  assert.ok(asleep.asleep > 0);
});
