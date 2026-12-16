import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CatBehavior } from '../src/pet/behavior.ts';
import { shoulder } from '../src/pet/flat/paint.ts';
import { Director } from '../src/pet/flat/motion.ts';
import type { Pose } from '../src/pet/contracts.ts';

function sequence() {
  const d = new Director();
  let time = 0;
  function sample(pose: Pose, elapsed: number, playing = false) {
    const f = d.sample({ time, elapsed, pose, playing, liftDuration: 0 });
    time += 10;
    return f;
  }
  function run(pose: Pose, ms: number, playing = false) {
    return Array.from({ length: ms / 10 }, (_, i) => sample(pose, i * 10, playing));
  }
  return { d, sample, run };
}

test('待机的眨眼、听声和尾尖各自有停顿，后脚不随呼吸滑动', () => {
  const frames = sequence().run('idle', 14500);
  const at = (ms: number) => frames[ms / 10]!;
  assert.ok(at(1820).ears[0]! > 0.7 && at(1820).ears[1] === 0);
  assert.ok(at(2530).shut === 1 && at(5970).shut === 0.5 && at(6600).shut === 1);
  assert.ok(at(930).tail.root > 0 && at(930).tail.tip === 0);
  assert.ok(at(1350).tail.tip > 0.9);
  assert.ok(frames.slice(750, 850).every((f) => Math.abs(f.tail.tip) < 0.01));
  for (const f of frames) assert.deepEqual(f.feet, at(0).feet);
});

test('四足错步，一侧后脚先动，支撑期间足尖相对桌面不动', () => {
  const frames = sequence().run('walk', 2140);
  const feet = (i: number) => [...frames[i]!.feet, ...frames[i]!.arms];
  const ground = [166, 166, 164, 164];
  const starts = [];
  for (let i = 71; i < 142; i++) {
    const prev = feet(i - 1);
    const p = feet(i);
    let planted = 0;
    for (const [k, point] of p.entries()) {
      const y = ground[k]!;
      if (Math.abs(point.y - y) < 1e-6) {
        planted++;
        if (Math.abs(prev[k]!.y - y) < 1e-6) assert.ok(Math.abs(point.x - prev[k]!.x) < 1e-6);
      } else if (prev[k]!.y >= y - 1e-6) starts.push(k);
    }
    assert.ok(planted >= 2);
  }
  assert.deepEqual(starts, [0, 2, 1, 3]);
});

test('理毛时低头舔爪、抬腕擦脸再回落，另一爪支撑', () => {
  const frames = sequence().run('groom', 4900);
  const heights = [1090, 2640, 3460, 3970].map((t) => {
    const f = frames[t / 10]!;
    assert.equal(f.arms[1]!.y, 164);
    return f.arms[0]!.y - f.head.y;
  });
  assert.deepEqual(
    heights.map((x) => (x > 15 ? 'lick' : x < 0 ? 'wipe' : 'other')),
    ['lick', 'wipe', 'lick', 'wipe'],
  );
  assert.ok(frames[109]!.head.y > frames[264]!.head.y + 5);
});

test('瞄准蓄力后才扑球，回爪先于肩部复位', () => {
  const { run } = sequence();
  const ready = run('idle', 800, true).at(-1)!;
  const p = run('pounce', 950, true);
  assert.ok(p[12]!.arms[0]!.y < ready.arms[0]!.y - 10 && p[12]!.head.y > ready.head.y + 6);
  assert.equal(p[12]!.reach, 0);
  assert.equal(p[34]!.reach, 1);
  assert.ok(p[57]!.arms[0]!.y < ready.arms[0]!.y - 8 && p[57]!.head.x < ready.head.x - 5);
});

test('光标不打断睡眠，触摸后先睁眼再伸展，输入可打断', () => {
  const brain = new CatBehavior(0);
  for (const t of [12500, 17400, 35400, 40300, 64300, 69200, 90200]) brain.advance(t);
  assert.equal(brain.pose, 'sleep');
  brain.activity(90300, 'look');
  assert.equal(brain.pose, 'sleep');
  brain.cue('pet', 92000);
  brain.activity(92800, 'look');
  assert.equal(brain.pose, 'wake');
  brain.advance(93200);
  assert.equal(brain.pose, 'stretch');
  brain.activity(93600);
  assert.equal(brain.pose, 'idle');
  const { run } = sequence();
  run('sleep', 2400);
  const wake = run('wake', 1200);
  const stretch = run('stretch', 1350);
  assert.ok(
    wake[0]!.shut > 0.98 &&
      wake[25]!.shut < 0.6 &&
      wake[25]!.asleep > 0.98 &&
      wake[117]!.shut < 0.1,
  );
  assert.ok(stretch[65]!.head.y > wake[117]!.head.y + 15);
  assert.ok(stretch[65]!.base.y < wake[117]!.base.y - 6);
  assert.ok(stretch.slice(0, 70).every((f) => f.grip < 0.05));
});

test('连续打断手势时仍保留上一段余量，收爪后回稳', () => {
  const { run, sample } = sequence();
  const last = run('groom', 1040).at(-1)!;
  const first = sample('idle', 0);
  const next = sample('lift', 0);
  assert.ok(Math.abs(first.head.y - last.head.y) < 1);
  assert.ok(Math.abs(next.arms[0]!.y - first.arms[0]!.y) < 2);
  assert.equal(run('idle', 750).at(-1)!.grooming, 0);
});

test('够远键时肩部主动前送，另一爪保持在鼠标上', () => {
  function reach(id: string) {
    const { d, run } = sequence();
    run('idle', 100);
    d.strike(100, id);
    return run('idle', 110).at(-1)!;
  }
  const near = reach('G'),
    far = reach('A');
  assert.ok(shoulder(far, 1).x > shoulder(near, 1).x + 5);
  assert.ok(shoulder(far, 1).y > shoulder(near, 1).y + 1);
  assert.deepEqual(far.arms[0], near.arms[0]);
  assert.deepEqual(far.feet, near.feet);
});

test('蹭手时只抬一只前爪，头部从一侧贴过再回落', () => {
  const frames = sequence().run('rub', 1250);
  for (const f of frames) assert.equal(f.arms[1]!.y, 164);
  assert.ok(frames[50]!.arms[0]!.y < 150);
  assert.ok(frames[50]!.tilt > frames[96]!.tilt + 0.12);
});
