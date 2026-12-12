import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import type { Pose } from '../src/pet/contracts.ts';
import { durations } from '../src/pet/behavior.ts';
import { renderCat, rgba } from '../src/pet/animation/paint.ts';
import { MotionPlayer } from '../src/pet/animation/transition.ts';
import { palette } from '../src/pet/animation/layers.ts';
import {
  contactMs,
  releaseMs,
  DragSway,
  type Frame,
  origin,
  sample,
  stageSize,
  toyAt,
} from '../src/pet/motion.ts';

function frame(pose: Pose, elapsed: number, liftDuration = 1800): Frame {
  return { pose, elapsed, time: elapsed, playing: pose === 'pounce', liftDuration };
}

test('分层文件可由母版重建，基准帧与 r3.3 透明精灵的每个 RGBA 字节一致', () => {
  const layers = execFileSync(process.execPath, [
    'docs/iterations/CAT-PIXEL/tabby.mjs',
    '--layers',
  ]);
  assert.ok(layers.equals(readFileSync('src/pet/animation/tabby.json')));
  const out = renderCat(frame('idle', 0));
  const pixels = new Uint8ClampedArray(stageSize * stageSize * 4);
  rgba(out, pixels);
  const hash = createHash('sha256');
  for (let i = 0; i < 128; i++) {
    const start = 4 * ((origin.y + i) * stageSize + origin.x);
    // Three fully transparent padding rows of the 128px master fall below the stage.
    hash.update(
      origin.y + i < stageSize ? pixels.subarray(start, start + 4 * 128) : Buffer.alloc(4 * 128),
    );
  }
  // 3ebc7f73 docs/iterations/CAT-PIXEL/sprite.png, uncompressed row-major RGBA.
  assert.equal(
    hash.digest('hex'),
    '020eb4e9aa7d256c4e73724368d1b331d4ab465ff7933477c5dbf877e4641059',
  );
});

test('肩肘带动单爪拍球，另一只前爪和后胯固定，球只在接触后弹起且不穿过身体', () => {
  const seated = sample(frame('idle', 0));
  const rest = toyAt(0);
  for (let t = 0; t <= durations.pounce; t += 10) {
    const f = frame('pounce', t);
    const { front, hip } = sample(f);
    assert.deepEqual(front[1].paw, seated.front[1].paw);
    assert.deepEqual(hip, seated.hip);
    const ball = toyAt(t);
    if (t <= releaseMs) assert.deepEqual(ball, rest);
    assert.ok(ball.x >= ball.radius);
    const raster = renderCat(f);
    const contact = [];
    for (let y = 0; y < stageSize; y++)
      for (let x = 0; x < stageSize; x++) {
        if (
          raster.data[y * stageSize + x] &&
          (x - ball.x) ** 2 + (y - ball.y) ** 2 <= ball.radius ** 2
        )
          contact.push([x, y]);
      }
    assert.deepEqual(
      contact,
      t >= contactMs && t <= releaseMs ? [[rest.x + rest.radius, rest.y]] : [],
      t + ' ms',
    );
  }
  assert.ok(sample(frame('pounce', 150)).front[0].paw.y < 90);
  assert.ok(toyAt(releaseMs + 145).y < rest.y - 15);
  assert.deepEqual(toyAt(durations.pounce), rest);
  assert.deepEqual(sample(frame('pounce', durations.pounce)).front[0].paw, seated.front[0].paw);
});

test('提起肩部领先，髋部滞后，四只爪独立下垂、交替翻掌和收伸', () => {
  const start = sample(frame('lift', 0));
  const lifted = sample(frame('lift', 480));
  assert.ok(lifted.hip.y - lifted.chest.y > start.hip.y - start.chest.y + 10);
  const palms = [0, 0, 0, 0].map(() => new Set<boolean>());
  const tracks: number[][] = [[], [], [], []];
  for (let t = 420; t < 3600; t += 30) {
    const { front, rear } = sample(frame('lift', t));
    [...front, ...rear].forEach(({ root, joint, paw, pad }, i) => {
      assert.ok(root.y < joint.y && joint.y < paw.y);
      palms[i]!.add(pad);
      tracks[i]!.push(Math.round(paw.y));
    });
  }
  for (const [i, ys] of tracks.entries()) {
    assert.equal(palms[i]!.size, 2);
    assert.ok(Math.max(...ys) - Math.min(...ys) >= 8);
  }
  assert.equal(new Set(tracks.map((track) => track.map((y) => y - track[0]!).join(','))).size, 4);
});

test('拖动时下半身反向滞后，摆动限幅，松手后衰减，不跨手势保留位置', () => {
  const spring = new DragSway();
  assert.equal(spring.sample('lift', 50, 150), 0);
  const lag = spring.sample('lift', 83, 170);
  assert.ok(lag < 0);
  const still = frame('lift', 520);
  const moved = sample({ ...still, sway: lag });
  const rest = sample(still);
  assert.deepEqual(moved.head, rest.head);
  assert.ok(moved.rear[1].paw.x - rest.rear[1].paw.x < moved.chest.x - rest.chest.x);
  assert.equal(spring.sample('lift', 113, -900), 4);
  assert.ok(Math.abs(spring.sample('land', 560, 0)) < 0.5);
  assert.equal(spring.sample('idle', 670, 0), 0);
  assert.equal(spring.sample('lift', 720, -900), 0);
});

test('长短拖放均从释放帧连续过渡，后爪先支撑，肩颈压低后复位', () => {
  for (const held of [0, 23, 120, 221, 310, 476, 887, 1150, 2000, 4555]) {
    const grab = frame('lift', held);
    const release = { ...frame('land', 0, held), time: held };
    assert.ok(Buffer.from(renderCat(grab).data).equals(renderCat(release).data), String(held));
  }
  const early = sample(frame('land', 130));
  assert.ok(early.rear[0].paw.y > early.front[0].paw.y);
  assert.ok(sample(frame('land', 220)).head.y > 48);
  const now = durations.land;
  const after = renderCat(frame('land', now));
  assert.ok(Buffer.from(after.data).equals(renderCat(frame('idle', now)).data));
});

test('理毛时舌尖三次接触白爪，睡醒姿势连续，伸腰时肩胛下沉、前爪前探', () => {
  for (const t of [760, 1330, 1900]) {
    const f = frame('groom', t);
    const { paw } = sample(f).front[1];
    const r = renderCat(f);
    assert.match(r.read(paw.x + 4, paw.y - 6), /[vfp]/);
    assert.equal(r.read(paw.x + 4, paw.y - 5), 'b');
  }
  const sleep = frame('sleep', 1700);
  assert.ok(
    Buffer.from(renderCat(sleep).data).equals(
      renderCat({ ...frame('wake', 0), time: sleep.time }).data,
    ),
  );
  const stretch = sample(frame('stretch', 700));
  assert.ok(stretch.chest.y > 80 && stretch.front[0].paw.x < 20);
});

test('所有动作在透明窗口内保持连通，不裁切耳尖、爪子或尾巴，沿用同一色板', () => {
  const spans = { ...durations, idle: 4300, lift: 4100, sleep: 2200, focus: 2000 } satisfies Record<
    Pose,
    number
  >;
  const colors = new Set(Object.keys(palette).map((key) => key.charCodeAt(0)));
  for (const pose of Object.keys(spans) as Pose[]) {
    for (let t = 0; t <= spans[pose]; t += 67) {
      const { data, size } = renderCat({ ...frame(pose, t), time: t + 1542, sway: t % 2 ? 4 : -4 });
      const first = data.findIndex(Boolean);
      const label = pose + ' ' + t + ' ms';
      assert.notEqual(first, -1, label);
      // Flood from an opaque pixel along the eight grid neighbours. This
      // catches detached whisker tips as well as gaps at the wrists.
      const stack = [first];
      while (stack.length) {
        const i = stack.pop()!;
        if (!data[i]) continue;
        assert.ok(colors.has(data[i]!), label);
        assert.ok(i % size > 0 && i % size < size - 1 && i >= size && i < size * (size - 1), label);
        data[i] = 0;
        stack.push(
          i - 1,
          i + 1,
          i - size,
          i + size,
          i - size - 1,
          i - size + 1,
          i + size - 1,
          i + size + 1,
        );
      }
      assert.ok(!data.some(Boolean), label);
    }
  }
});

test('走动分四拍，着地的脚不会随着变化中的重心横滑', () => {
  const paws = (t: number) => {
    const rig = sample(frame('walk', t));
    return [...rig.front, ...rig.rear].map((leg) => leg.paw);
  };
  const raised = new Set<number>();
  for (let t = 350; t < 3500; t += 20) {
    const old = paws(t - 20);
    const current = paws(t);
    for (const [i, paw] of current.entries()) {
      const ground = i < 2 ? 110 : 106;
      if (paw.y < ground - 3) raised.add(i);
      if (paw.y === ground && old[i]!.y === ground) assert.equal(paw.x, old[i]!.x);
    }
    assert.ok(current.some((paw, i) => paw.y === (i < 2 ? 110 : 106)));
  }
  assert.equal(raised.size, 4);
});

test('睡觉时被提起、理毛时被摸、招手时被提起，关节从当前姿态过渡', () => {
  for (const [before, after] of [
    ['sleep', 'lift'],
    ['groom', 'rub'],
    ['offer', 'lift'],
  ] as const) {
    const player = new MotionPlayer();
    const first = player.next(frame(before, 900));
    const next = (ms: number) => ({ ...frame(after, ms), time: 920 + ms });
    assert.deepEqual(player.next(next(0)), first);
    const mid = player.next(next(65));
    assert.notDeepEqual(mid, first);
    assert.notDeepEqual(mid, sample(next(65)));
    assert.deepEqual(player.next(next(240)), sample(next(240)));
  }
});
