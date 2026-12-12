import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layer } from '../src/pet/animation/layers.ts';
import { Raster } from '../src/pet/animation/raster.ts';
import { drawTail, tailChain } from '../src/pet/animation/tail.ts';
import { origin, sample, stageSize, type Rig, type XY } from '../src/pet/motion.ts';

function draw(rig: Rig) {
  const out = new Raster(stageSize, origin.x, origin.y);
  drawTail(out, rig, tailChain(rig));
  return out;
}

const idle = sample({ pose: 'idle', time: 0, elapsed: 0, playing: false, liftDuration: 0 });
const length = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);

test('尾巴静止时完整复现母版，跨过旧版切层点时保持同一套纹理', () => {
  const out = new Raster();
  drawTail(out, idle);
  assert.ok(Buffer.from(out.data).equals(layer('tail').data));

  // The original 0.025 threshold swapped the whole tail. A tiny change
  // in suspension should only move a few pixels of the same artwork.
  const near = (hang: number) => draw({ ...idle, hang, tailDrop: hang }).data;
  const before = near(0.02499);
  const after = near(0.02501);
  const changes = after.reduce((n, v, i) => n + Number(v !== before[i]), 0);
  assert.ok(changes < 10);
});

test('七段尾骨长度固定，提放与左右惯性下保留环纹、高光及画布边距', () => {
  const rest = tailChain(idle);
  assert.equal(rest.length, 8);
  for (const pose of ['lift', 'land'] as const)
    for (const sway of [-4, 4]) {
      for (let elapsed = 0; elapsed <= 550; elapsed += 10) {
        const rig = sample({
          pose,
          elapsed,
          time: elapsed + 740,
          liftDuration: 1800,
          playing: false,
          sway,
        });
        const chain = tailChain(rig);
        for (let i = 1; i < chain.length; i++) {
          const reference = length(rest[i - 1]!, rest[i]!);
          assert.ok(Math.abs(length(chain[i - 1]!, chain[i]!) - reference) < 1e-8);
        }
        const { data, size } = draw(rig);
        for (const key of 'hltr') assert.ok(data.includes(key.charCodeAt(0)), key);
        for (let i = 0; i < size; i++) {
          assert.ok(!data[i] && !data[size * (size - 1) + i]);
          assert.ok(!data[i * size] && !data[(i + 1) * size - 1]);
        }
      }
    }
});

test('落地时尾尖比后胯晚收回，收势结束后恢复同一时刻的待机尾姿', () => {
  const land = (elapsed: number) =>
    sample({ pose: 'land', elapsed, time: 0, playing: false, liftDuration: 1800 });
  const contact = land(230);
  assert.ok(contact.hang < 0.01);
  assert.ok(length(tailChain(contact).at(-1)!, tailChain(idle).at(-1)!) > 5);
  assert.deepEqual(tailChain(land(550)), tailChain(idle));
});
