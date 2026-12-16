import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Attention } from '../src/pet/studio/attention.ts';

const box = { x: -720, y: 250, width: 240, height: 240 };
const eyes = { x: -600, y: 330 };

test('注视仅发送归一化粗略方向，支持负屏幕坐标和缩放', () => {
  const input = new Attention();
  assert.deepEqual(input.gaze(0, eyes, box), { type: 'gaze', x: 0, y: 0 });
  const towardsRight = input.gaze(50, { x: -360, y: 90 }, box);
  assert.ok(towardsRight && towardsRight.x > 0 && towardsRight.y < 0);
  assert.deepEqual(Object.keys(towardsRight).sort(), ['type', 'x', 'y']);
  const bigger = { x: 0, y: 0, width: 300, height: 300 };
  assert.equal(input.gaze(100, { x: 450, y: -200 }, bigger), undefined);
  assert.deepEqual(input.gaze(150, { x: -4000, y: 3400 }, bigger), {
    type: 'gaze',
    x: -1,
    y: 1,
  });
  const edge = { ...box, x: 1664 };
  const far = input.gaze(200, { x: 0, y: 500 }, edge);
  const mid = input.gaze(250, { x: 960, y: 500 }, edge);
  assert.ok(far && mid && mid.x - far.x > 0.1);
});

test('静止和微抖不重复上报，连续移动最多每秒 30 次，停止后可重置', () => {
  const input = new Attention();
  assert.ok(input.gaze(0, eyes, box));
  assert.equal(input.gaze(38, { x: eyes.x + 1, y: eyes.y }, box), undefined);
  assert.equal(input.gaze(100, eyes, box), undefined);
  input.reset();
  let sent = 0;
  for (let i = 0; i < 1000; i += 16) {
    if (input.gaze(i, { x: eyes.x + i - 500, y: eyes.y }, box)) sent++;
  }
  assert.ok(sent >= 24 && sent <= 30);
  assert.ok(input.gaze(9000, eyes, box));
  assert.equal(input.due(9016), false);
  input.reset();
  assert.ok(input.gaze(9016, eyes, box));
});

test('面板匿名敲击限频且不影响视线计时，拒绝未列入键盘的输入', () => {
  const input = new Attention();
  assert.equal(input.panelInput(0, 'keyUp'), undefined);
  assert.deepEqual(input.panelInput(0), { type: 'tap' });
  assert.ok(input.gaze(0, eyes, box));
  assert.equal(input.panelInput(96), undefined);
  assert.deepEqual(input.panelInput(100), { type: 'tap' });
  assert.equal(input.panelInput(101, 'char'), undefined);
  input.reset();
  assert.deepEqual(input.panelInput(110), { type: 'tap' });
});

test('便签键名只允许单个画面键位，匿名节拍永远不携带上次的键名', () => {
  const input = new Attention();
  assert.deepEqual(input.panelInput(0, 'A'), { type: 'noteStrike', id: 'A' });
  assert.deepEqual(input.panelInput(70, 'J'), { type: 'noteStrike', id: 'J' });
  for (const value of ['KeyA', 'AB', '__proto__', 'toString', 3, null, ['A'], { id: 'A' }])
    assert.equal(input.panelInput(300, value), undefined);
  assert.deepEqual(input.tap(400), { type: 'tap' });
});
