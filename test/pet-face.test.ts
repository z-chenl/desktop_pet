import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Pose } from '../src/pet/contracts.ts';
import { paintFace } from '../src/pet/animation/face.ts';
import { layer } from '../src/pet/animation/layers.ts';
import type { Raster } from '../src/pet/animation/raster.ts';
import { contactMs } from '../src/pet/motion.ts';

function head(pose: Pose, ms: number, playing = false) {
  const out = layer('head');
  paintFace(out, pose, ms, ms, playing);
  return out;
}

function region(out: Raster, x: number, y: number, w: number, h: number) {
  let pixels = '';
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) pixels += out.read(x + i, y + j);
  }
  return pixels;
}

test('闲置保留母版，左右耳单独摆动后回位', () => {
  const original = layer('head');
  for (const ms of [0, 700, 1500, 2500, 4300]) {
    assert.deepEqual(head('idle', ms).data, original.data);
  }
  const left = head('idle', 1880);
  const right = head('idle', 3750);
  const ear = (out: Raster, x: number) => region(out, x, 0, 40, 30);
  assert.notEqual(ear(left, 0), ear(original, 0));
  assert.equal(ear(left, 40), ear(original, 40));
  assert.equal(ear(right, 0), ear(original, 0));
  assert.notEqual(ear(right, 40), ear(original, 40));
  assert.deepEqual(layer('head').data, original.data);
});

test('眨眼与睡醒分帧开合，开心眯眼和熟睡的眼睑弧度不同', () => {
  const eyes = (out: Raster) => [region(out, 20, 33, 13, 13), region(out, 45, 36, 13, 13)];
  const open = eyes(head('idle', 0));
  const closed = eyes(head('sleep', 850));
  assert.doesNotMatch(closed.join(''), /[Wgyj]/);
  assert.deepEqual(eyes(head('idle', 1150)), closed);
  assert.notDeepEqual(eyes(head('idle', 1070)), closed);
  assert.notDeepEqual(eyes(head('idle', 1070)), open);
  assert.notDeepEqual(eyes(head('rub', 600)), closed);
  assert.deepEqual(eyes(head('wake', 550)), [open[0], closed[1]]);
  assert.deepEqual(eyes(head('wake', 1100)), open);
});

test('毛球弹起时双眼高光随之上移，恢复时仍有橘色虹膜', () => {
  const waiting = head('idle', 0, true);
  const contact = head('pounce', contactMs, true);
  const airborne = head('pounce', contactMs + 145, true);
  for (const [x, y] of [
    [20, 33],
    [45, 36],
  ] as const) {
    const eye = (out: Raster) => region(out, x, y, 13, 13);
    assert.equal(eye(contact), eye(waiting));
    assert.ok(eye(waiting).indexOf('W') > eye(layer('head')).indexOf('W'));
    assert.ok(eye(airborne).indexOf('W') < eye(contact).indexOf('W'));
    assert.equal(eye(head('pounce', 940, true)), eye(waiting));
    assert.match(eye(waiting), /[gyj]/);
  }
});

test('理毛有三次伸舌和收回，表情不移动两侧各三根胡须', () => {
  for (const ms of [760, 1330, 1900]) {
    assert.equal(head('groom', ms).read(38, 60), 'v');
    assert.equal(head('groom', ms + 230).read(38, 60), layer('head').read(38, 60));
  }
  const poses: Pose[] = [
    'groom',
    'rub',
    'stretch',
    'sleep',
    'wake',
    'sulk',
    'lift',
    'land',
    'pounce',
    'offer',
    'focus',
    'peek',
    'walk',
  ];
  for (const pose of poses) {
    const out = head(pose, 400);
    for (const x of [5, 74]) {
      const tips = region(out, x, 40, 1, 21);
      assert.equal(tips, region(layer('head'), x, 40, 1, 21), pose);
      assert.equal(tips.match(/b/g)?.length, 3, pose);
    }
  }
});
