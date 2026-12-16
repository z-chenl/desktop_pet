import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Director } from '../src/pet/flat/motion.ts';
import { shoulder } from '../src/pet/flat/paint.ts';
import { locate, rubs, type Contact } from '../src/pet/flat/gestures.ts';
import { CatBehavior, durations } from '../src/pet/behavior.ts';
import type { Pose } from '../src/pet/contracts.ts';

function rig() {
  const d = new Director();
  const at = (ms: number, pose: Pose = 'idle', elapsed = ms) =>
    d.sample({ pose, time: ms + 500, elapsed, playing: false, liftDuration: 0 });
  for (let i = -500; i < 0; i += 10) at(i);
  return { at, d };
}

test('按下时锁定触点，脸颊的方向、耳朵、前爪、躯干和尾巴可区分', () => {
  const f = rig().at(0);
  assert.equal(locate(f, f.head.x, f.head.y - 14, true).zone, 'crown');
  assert.equal(locate(f, f.head.x + 24, f.head.y - 30, true).zone, 'ear');
  for (const dir of [-1, 1]) {
    const p = locate(f, f.head.x + dir * 22, f.head.y + 6, true);
    assert.equal(p.zone, 'cheek');
    assert.equal(p.side, dir);
  }
  assert.equal(locate(f, 126, 132, false).zone, 'back');
  assert.equal(locate(f, 151, 149, false).zone, 'flank');
  assert.equal(locate(f, 189, 139, false).zone, 'tail');
  for (const paw of f.arms) assert.equal(locate(f, paw.x, paw.y, false).zone, 'paw');
});

function touch(spot: Contact, hold: number) {
  const { d, at } = rig();
  d.touch(true, 500, spot);
  return Array.from({ length: hold / 10 + 151 }, (_, i) => {
    const t = i * 10;
    if (t === hold) d.touch(false, 500 + t);
    return t >= hold && rubs(spot) && t - hold < 1250 ? at(t, 'rub', t - hold) : at(t);
  });
}
test('短点、长按、持续靠脸只有一次闭眼，松开不重放', () => {
  for (const hold of [60, 1000, 1800]) {
    const frames = touch({ zone: 'cheek', side: -1 }, hold);
    assert.ok(frames[50]!.shut > 0.98 && frames[50]!.head.y < frames[0]!.head.y - 6);
    assert.ok(frames[hold / 10 + 110]!.pet < 0.01);
    let peak = false;
    for (let i = 1; i < frames.length; i++) {
      const a = frames[i - 1]!,
        b = frames[i]!;
      if (a.pet > b.pet) peak = true;
      if (peak) assert.ok(b.pet <= a.pet + 1e-8);
      assert.ok(Math.hypot(b.head.x - a.head.x, b.head.y - a.head.y) < 1.5);
    }
  }
  assert.ok(touch({ zone: 'cheek', side: 1 }, 1000)[50]!.tilt > 0.15);
  assert.ok(touch({ zone: 'cheek', side: -1 }, 1000)[50]!.tilt < -0.15);
});

test('身体触摸不走蹭手通道，拖拽取消抚摸', () => {
  for (const zone of ['back', 'flank', 'ear', 'tail', 'paw'] as const) {
    const f = touch({ zone, side: 1 }, 80);
    assert.ok(f.every((p) => p.pet === 0));
    assert.ok(f[30]!.ex > 0.6);
    if (zone === 'paw') assert.ok(f[30]!.arms[1]!.y < 150);
    if (zone === 'ear') assert.ok(f[30]!.ears[1]! > 0.8);
  }
  const { d, at } = rig();
  d.touch(true, 500);
  at(150);
  at(300);
  at(310, 'lift', 0);
  assert.equal(d.petting, false);
  assert.ok(at(490, 'lift', 180).pet < 0.15);
});

test('整段理毛中肘关节不翻折、另一爪着地，舌头只在靠近嘴时出现', () => {
  const { at } = rig();
  let last = 0,
    lastWrist = 0,
    tongues = 0,
    lick = false;
  for (let i = 0; i <= durations.groom * 0.06; i++) {
    const ms = (i * 1000) / 60,
      f = at(ms, 'groom'),
      s = shoulder(f, 0);
    const dx = f.elbow.x - s.x,
      dy = f.elbow.y - s.y;
    const angle = Math.atan2(-dx, dy);
    assert.ok(Math.hypot(dx, dy) > 10);
    if (i > 0) {
      assert.ok(Math.abs(angle - last) < 0.18);
      assert.ok(Math.abs(f.wristAngle - lastWrist) < 0.22);
    }
    last = angle;
    lastWrist = f.wristAngle;
    assert.equal(f.arms[1]!.y, 164);
    if (f.tongue > 0.2) {
      if (!lick) tongues++;
      assert.ok(Math.hypot(f.arms[0]!.x - f.head.x, f.arms[0]!.y - f.head.y - 14) < 18);
    }
    lick = f.tongue > 0.2;
  }
  assert.equal(tongues, 4);
});

test('指针经过不打断理毛，实际输入可打断，熟睡时下巴有支撑且稳定', () => {
  const b = new CatBehavior(0);
  b.advance(12500);
  b.activity(14400, 'look');
  assert.equal(b.pose, 'groom');
  b.activity(14700);
  assert.equal(b.pose, 'idle');
  const { at } = rig();
  for (let t = 0; t < 4800; t += 20) {
    const f = at(t, 'sleep');
    if (t > 2000) {
      assert.ok(Math.abs(f.head.y + 27 - f.arms[0]!.y) < 4);
      assert.ok(Math.abs(f.head.x - 107) < 0.05);
      assert.equal(f.shut, 1);
    }
  }
});

test('擦脸途中收到敲击时肘部保持支撑，另一爪敲键不提前折腕', () => {
  for (const key of ['A', 'K', 'N', 'L', 'ArrowLeft']) {
    for (const start of [640, 1090, 2720, 2880, 3970, 4480]) {
      const { d, at } = rig();
      let last = 0;
      for (let j = -20; j < 18; j++) {
        const ms = (j * 1000) / 60;
        if (!j) d.strike(500 + start, key);
        const f = at(start + ms, j < 0 ? 'groom' : 'idle', j < 0 ? start + ms : ms);
        const s = shoulder(f, 0),
          dx = f.elbow.x - s.x,
          dy = f.elbow.y - s.y;
        const angle = Math.atan2(-dx, dy);
        if (j >= 0) {
          assert.ok(Math.hypot(dx, dy) > 10);
          assert.ok(Math.abs(angle - last) < Math.PI / 6);
        }
        if (j === 6) assert.ok(f.pressures.has(key));
        last = angle;
      }
    }
  }
});

test('理毛全程前臂的方向范围有界，肘在腕和肩的下方', () => {
  // Smooth consecutive frames alone still permit a slow full revolution.
  for (const hz of [24, 60, 120]) {
    const { at } = rig();
    const angles: number[] = [];
    for (let i = 0; i < (durations.groom * hz) / 1000; i++) {
      const f = at((i * 1000) / hz, 'groom');
      if (!f.fold) continue;
      const paw = f.arms[0]!;
      assert.ok(f.elbow.y >= paw.y);
      assert.ok(f.elbow.y > shoulder(f, 0).y + 10);
      const angle = Math.atan2(paw.x - f.elbow.x, f.elbow.y - paw.y);
      assert.ok(Math.abs(f.wristAngle - angle) < 1e-6);
      angles.push(angle);
    }
    assert.ok(angles.length > 3 * hz);
    assert.ok(Math.max(...angles) - Math.min(...angles) < (70 * Math.PI) / 180);
  }
});

test('趴睡先落爪再低头，起身抬头前保持两个独立支点', () => {
  const { at } = rig();
  const settled = new Set<string>();
  for (let ms = 0; ms < 3600; ms += 10) {
    const f = ms < 2300 ? at(ms, 'sleep') : at(ms, 'wake', ms - 2300);
    const left = f.arms[0]!,
      right = f.arms[1]!;
    assert.ok(right.x - left.x >= 16);
    if (f.asleep >= 0.55) {
      assert.ok(right.x - left.x >= 21);
      assert.ok(left.y >= 163 && right.y >= 163);
      settled.add([left.x, left.y, right.x, right.y].join(','));
    }
  }
  assert.equal(settled.size, 1);
});
