import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CatBehavior } from '../src/pet/behavior.ts';
import { dynamics, keyboard, keyTravel, type StudioInput } from '../src/pet/studio/choreography.ts';
import { createDesk } from '../src/pet/studio/desk.ts';
import { Director } from '../src/pet/studio/director.ts';

const desk = createDesk();
const now = (time: number) => ({
  pose: 'idle' as const,
  elapsed: time,
  liftDuration: 0,
  time,
  sway: 0,
  playing: false,
});
const idle: StudioInput = {
  time: 1000,
  sleep: 0,
  mouse: 1,
  pet: 0,
  gazeX: 0,
  gazeY: 0,
  click: 0,
  strokes: [],
};
test('3D 键盘 55 枚独立键帽，爪尖到达后才下压并亮起，最终复位', () => {
  assert.equal(new Set(desk.keys.map((k) => k.id)).size, 55);
  for (const key of desk.keys) {
    const stroke = [{ id: key.id, at: 0 }];
    const before = keyboard(desk.keys, stroke, 89);
    assert.equal(before.pressures.size, 0);
    assert.equal(before.tags.length, 0);
    const contact = keyboard(desk.keys, stroke, 121);
    const paw = key.x < 0.18 ? contact.left : contact.right;
    assert.ok(paw);
    assert.equal(paw.amount, 1);
    assert.equal(paw.x, key.x);
    assert.equal(paw.z, key.z);
    assert.equal(paw.y, key.y + 0.177 - keyTravel);
    assert.equal(contact.pressures.get(key.id), 1);
    assert.equal(contact.tags[0]?.key, key);
    const released = keyboard(desk.keys, stroke, 660);
    assert.deepEqual(released, keyboard(desk.keys, [], 0));
  }
});

test('移动视线和前爪分开，鼠标模式先收爪再敲键，停止后回到鼠标', () => {
  const dir = new Director();
  dir.gaze(1, -1, 10);
  const first = dir.sample(now(10));
  assert.ok(first.gazeX > 0 && first.gazeX < 1 && first.gazeY < 0);
  assert.equal(first.mouse, 1);
  dir.strike(233, 'J');
  assert.equal(dir.sample(now(233)).mouse, 1);
  const middle = dir.sample(now(276)).mouse;
  assert.ok(middle > 0 && middle < 1);
  assert.equal(dir.sample(now(323)).mouse, 0);
  for (let i = 0; i < 15; i++) dir.sample(now(940 + i * 60));
  assert.ok(dir.sample(now(1850)).mouse > 0.99);
});

test('应用面板事件只有匿名节拍，没有浮签；隐藏或重置清除动作', () => {
  const dir = new Director();
  for (let j = 0; j < 12; j++) dir.strike(j * 100);
  const f = dir.sample(now(1215));
  assert.ok(f.strokes.length > 0 && f.strokes.every((s) => s.anonymous));
  const keys = keyboard(desk.keys, f.strokes, 1215);
  assert.equal(keys.tags.length, 0);
  assert.equal(keys.pressures.size, 1);
  dir.touch(true, 1220);
  dir.reset();
  const r = dir.sample(now(1230));
  assert.equal(r.pet, 0);
  assert.equal(r.strokes.length, 0);
  assert.equal(r.click, 0);
});

test('内置示范自动收尾，拖动或专注互动时中断，不在后台积压按键', () => {
  const dir = new Director();
  dir.demo(0);
  for (let t = 0; t < 3300; t += 33) dir.sample(now(t));
  assert.equal(dir.strikes, 15);
  assert.equal(dir.sample(now(3900)).strokes.length, 0);
  dir.demo(4000);
  dir.sample(now(4000));
  dir.sample({ ...now(4140), pose: 'lift' });
  dir.sample(now(5010));
  assert.equal(dir.strikes, 16);
});

test('拖动松手不跳帧，肩与尾部先后收势；打盹时前爪离开鼠标', () => {
  for (const elapsed of [0, 18, 75, 191, 377, 920, 4700]) {
    const f = { ...idle, sway: 3 };
    const a = dynamics({ ...f, pose: 'lift', elapsed });
    const b = dynamics({ ...f, pose: 'land', elapsed: 0, liftDuration: elapsed });
    assert.deepEqual(a, b);
    assert.deepEqual(
      dynamics({ ...f, pose: 'land', elapsed: 550, liftDuration: elapsed }),
      dynamics(f),
    );
  }
  const front = dynamics({ ...idle, pose: 'lift', elapsed: 110 });
  assert.ok(front.up > front.loose);
  const asleep = dynamics({ ...idle, sleep: 1 });
  assert.equal(asleep.mouse, 0);
  assert.equal(asleep.shut, 1);
  assert.ok(asleep.chin < dynamics(idle).chin - 1.4);
});

test('没有输入时自然入睡，实际输入唤醒，计时提醒和提起不会被打断', () => {
  const cat = new CatBehavior(0);
  for (const t of [12500, 17400, 35400, 40300, 64300, 69200, 90200]) cat.advance(t);
  assert.equal(cat.pose, 'sleep');
  cat.activity(91000);
  assert.equal(cat.pose, 'idle');
  cat.cue('alarm', 91100);
  cat.activity(91160);
  assert.equal(cat.pose, 'offer');
  cat.cue('lift', 91200);
  cat.activity(91350);
  assert.equal(cat.pose, 'lift');
});
