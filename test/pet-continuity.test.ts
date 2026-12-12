import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderCat } from '../src/pet/animation/paint.ts';
import { MotionPlayer } from '../src/pet/animation/transition.ts';
import { durations } from '../src/pet/behavior.ts';
import { sample, type Frame, type XY, type Rig } from '../src/pet/motion.ts';

function frame(pose: 'pounce' | 'lift' | 'land', ms: number, sway = 0, held = 1800): Frame {
  return { pose, elapsed: ms, time: ms, playing: pose === 'pounce', liftDuration: held, sway };
}
const legs = (r: Rig) => [...r.front, ...r.rear];
const distance = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
const rest = sample(frame('lift', 0));

function centralDelta(a: ReturnType<typeof renderCat>, b: ReturnType<typeof renderCat>) {
  // Original 11×22 patch between the front legs. Both r1 frames were fully
  // connected, despite 199 of these 242 pixels changing on the rebound.
  let changed = 0;
  for (let y = 87; y <= 108; y++)
    for (let x = 46; x <= 56; x++) if (a.read(x, y) !== b.read(x, y)) changed++;
  return changed;
}
test('拍球起手和落地回弹时，爪位微动不会切换整片胸腹和前腿', () => {
  for (const [pose, ms] of [
    ['pounce', 13],
    ['land', 332],
    ['land', 375],
    ['land', 443],
  ] as const) {
    const a = renderCat(frame(pose, ms - 1));
    const b = renderCat(frame(pose, ms));
    const changed = b.data.reduce((n, p, i) => n + Number(p !== a.data[i]), 0);
    assert.ok(changed < 200, pose + ' changed ' + changed + ' pixels');
    assert.ok(centralDelta(a, b) < 8, pose);
  }
  // Early rebound still translates the ribcage by more than one pixel per
  // frame. Allow up to half the patch to change then, one eighth at rest.
  let previous = frame('land', 300);
  let prev = renderCat(previous);
  for (let i = 1; i <= 15; i++) {
    const current = frame('land', 300 + (i * 1000) / 60);
    const next = renderCat(current);
    const shift = distance(sample(previous).chest, sample(current).chest);
    assert.ok(centralDelta(prev, next) < 242 / (shift > 0.5 ? 2 : 8), 'rebound frame ' + i);
    prev = next;
    previous = current;
  }
});

test('拍球、提起与落地的肢骨等长，左右肘膝不翻向，腕部独立转动', () => {
  const links = legs(rest).map(({ root, joint, wrist, paw }) => {
    assert.ok(wrist);
    return [distance(root, joint), distance(joint, wrist), distance(wrist, paw)] as const;
  });
  const rolled = new Set<number>();
  for (const [pose, ms] of [
    ['pounce', durations.pounce],
    ['lift', 3600],
    ['land', durations.land],
  ] as const) {
    for (let t = 0; t <= ms; t += 10) {
      const sway = 4 * Math.sin(t / 110);
      const rig = sample(frame(pose, t, sway));
      legs(rig).forEach(({ root, joint, wrist, paw }, i) => {
        const label = pose + ' ' + t + ' ms, leg ' + i;
        assert.ok(wrist, label);
        const [upper, lower, foot] = links[i]!;
        assert.ok(Math.abs(distance(root, joint) - upper) < 1e-6, label);
        assert.ok(Math.abs(distance(joint, wrist) - lower) < 1e-6, label);
        assert.ok(Math.abs(distance(wrist, paw) - foot) < 1e-6, label);
        const cross =
          (joint.x - root.x) * (wrist.y - root.y) - (joint.y - root.y) * (wrist.x - root.x);
        assert.ok((i % 2 === 0 ? -cross : cross) > 0, label);
        if (pose === 'lift' && Math.abs(paw.x - wrist.x) > 2) rolled.add(i);
      });
    }
  }
  assert.equal(rolled.size, 4);
});

test('挥爪前胸腔先移向支撑侧，后爪先于前爪落定且回弹不滑步', () => {
  const load = sample(frame('pounce', 40));
  assert.ok(load.chest.x > rest.chest.x + 0.5);
  assert.deepEqual(
    load.front.map((l) => l.paw),
    rest.front.map((l) => l.paw),
  );
  const raised = sample(frame('pounce', 150));
  assert.ok(raised.chest.x > load.chest.x);
  assert.ok(raised.front[0].root.y < rest.front[0].root.y);
  assert.ok(raised.front[0].paw.y < rest.front[0].paw.y - 10);
  for (const held of [510, 1080, 1800, 2600]) {
    const catchPose = sample(frame('land', 125, 3, held));
    assert.deepEqual(
      catchPose.rear.map((l) => l.paw),
      rest.rear.map((l) => l.paw),
    );
    for (const [i, l] of catchPose.front.entries()) assert.ok(l.paw.y < rest.front[i]!.paw.y - 2);
    for (let t = 200; t <= durations.land; t += 10) {
      const landing = sample(frame('land', t, 3, held));
      assert.deepEqual(
        legs(landing).map((l) => l.paw),
        legs(rest).map((l) => l.paw),
      );
    }
  }
});

test('四只肉垫在 60 Hz 悬空画面中逐渐展开和收回，避免整块闪入', () => {
  // Measure actual rendered pad coverage, not a flag in the rig. Follow the
  // centre of each paw to exclude ordinary movement through the frame.
  const tracks = legs(rest).map(() => [] as number[]);
  for (let i = 0; i <= 240; i++) {
    const f = frame('lift', 400 + (i * 1000) / 60);
    const rig = sample(f);
    const image = renderCat(f, rig);
    legs(rig).forEach(({ paw }, k) => {
      let pink = 0;
      for (let y = -6; y <= 6; y++)
        for (let x = -7; x <= 7; x++) if ('pvfz'.includes(image.read(paw.x + x, paw.y + y))) pink++;
      tracks[k]!.push(pink);
    });
  }
  for (const [i, track] of tracks.entries()) {
    const peak = Math.max(...track);
    assert.ok(peak >= 15 && Math.min(...track) === 0, 'visible pad ' + i);
    for (let k = 1; k < track.length; k++) {
      const step = Math.abs(track[k]! - track[k - 1]!);
      assert.ok(step < peak / 2, 'pad ' + i + ' frame ' + k + ' step ' + step);
    }
  }
});

test('身体摆动时胸腔至髋部之间的中央毛色始终覆盖，不出现透明裂缝', () => {
  for (const [pose, duration] of [
    ['pounce', durations.pounce],
    ['lift', 680],
    ['land', durations.land],
  ] as const) {
    for (let i = 0; i <= 30; i++) {
      const t = (i * duration) / 30;
      const f = frame(pose, t, 4 * Math.sin(t / 110));
      const r = sample(f);
      const image = renderCat(f, r);
      const { chest, hip } = r;
      // Unlike a whole-animal connectivity check, this also detects narrow
      // holes that leave the outside edges attached.
      for (let y = Math.ceil(chest.y); y <= hip.y; y++) {
        const x = chest.x + ((hip.x - chest.x) * (y - chest.y)) / (hip.y - chest.y);
        for (let dx = -4; dx <= 4; dx++)
          assert.notEqual(image.read(x + dx, y), '.', pose + ' frame ' + i);
      }
    }
  }
});

test('走路、睡觉、拍球或招手途中被提起，最初一毫秒不整片替换毛色', () => {
  for (const [pose, start] of [
    ['walk', 152],
    ['sleep', 1800],
    ['pounce', 162],
    ['offer', 865],
  ] as const) {
    const player = new MotionPlayer();
    const time = 12345 + start;
    const initial: Frame = {
      pose,
      elapsed: start,
      time: time - 16.6,
      playing: pose === 'pounce',
      liftDuration: 0,
    };
    const last = player.next(initial);
    const pickup = (ms: number) => ({ ...frame('lift', ms, 0, 0), time: time + ms });
    const first = player.next(pickup(0));
    assert.deepEqual(first, last);
    const before = renderCat(pickup(0), first);
    const next = renderCat(pickup(1), player.next(pickup(1)));
    const changed = next.data.reduce((sum, p, i) => sum + Number(p !== before.data[i]), 0);
    assert.ok(changed < 32, pose + ' changed ' + changed + ' pixels');
    assert.ok(centralDelta(before, next) < 8, pose);
    const held = pickup(220);
    assert.deepEqual(player.next(held), sample(held));
  }
});

test('过渡中短抓后松手，继承当前关节和花纹，落地不残留过渡层', () => {
  for (const pose of ['walk', 'sleep', 'pounce'] as const)
    for (const held of [7, 23, 67, 115, 155, 226]) {
      const player = new MotionPlayer();
      const time = 3400;
      player.next({
        pose,
        time: time - 17,
        elapsed: pose === 'sleep' ? 1200 : 170,
        playing: pose === 'pounce',
        liftDuration: 0,
      });
      const start = { ...frame('lift', 0, 0, 0), time };
      player.next(start);
      const grab = { ...start, elapsed: held, time: time + held, sway: 2 };
      const drop = { ...frame('land', 0, 2, held), time: grab.time };
      const a = renderCat(grab, player.next(grab));
      const b = renderCat(drop, player.next(drop));
      assert.deepEqual(b.data, a.data, pose + ' released at ' + held + 'ms');
      const end = { ...drop, elapsed: durations.land, time: drop.time + durations.land };
      player.next({ ...drop, elapsed: 235, time: drop.time + 235 });
      const done = player.next(end);
      assert.equal(done.handoff, undefined);
      assert.deepEqual(renderCat(end, done).data, renderCat({ ...end, pose: 'idle' }).data);
    }
});
