// From the repository root: node --import tsx scripts/audit-motion-r2.mjs
// A deterministic drawing/kinematics comparison, not a browser FPS benchmark.
// The pinned r1 commit must be present in the local Git history.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const base = '329dcec438c79e4ab69f4d1ac1e7cf47c0ae1c97';
const hold = 1800;
const center = [46, 87, 56, 108]; // inclusive, original sprite coordinates
const hz = 60;
const small = 0.5;
const delta = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const legs = (rig) => [...rig.front, ...rig.rear];

function changes(a, b) {
  let pixels = 0,
    centerPixels = 0;
  for (let i = 0; i < a.data.length; i++) if (a.data[i] !== b.data[i]) pixels++;
  for (let y = center[1]; y <= center[3]; y++)
    for (let x = center[0]; x <= center[2]; x++) if (a.read(x, y) !== b.read(x, y)) centerPixels++;
  return { pixels, centerPixels };
}

// Use the same markers in both builds. Include rotation as travel at the
// edge of the head. The tail and eyes can move independently of these points.
function movement(a, b) {
  const points = (r) => [
    r.head,
    r.hip,
    r.chest,
    ...legs(r).flatMap((l) => [l.root, l.joint, l.paw]),
  ];
  const target = points(b);
  return Math.max(
    (38 * Math.abs(a.tilt - b.tilt) * Math.PI) / 180,
    ...points(a).map((p, i) => delta(p, target[i])),
  );
}

// Compare each fixed link over time. r1 has only a single joint between
// root and paw. Include the new wrist-to-paw offset in the total projection.
function lengthSample(rig) {
  return legs(rig).map((l) => {
    const end = l.wrist ?? l.ankle ?? l.paw;
    const upper = delta(l.root, l.joint),
      lower = delta(l.joint, end);
    return [upper, lower, upper + lower + delta(end, l.paw)];
  });
}

function spans(samples) {
  const span = (values) => Math.max(...values) - Math.min(...values);
  const max = (indices, k) => Math.max(...indices.map((i) => span(samples.map((s) => s[i][k]))));
  const limb = (indices) => ({
    upper: max(indices, 0),
    lower: max(indices, 1),
    toPaw: max(indices, 2),
  });
  return { front: limb([0, 1]), rear: limb([2, 3]) };
}

// Track the visible warm-pink pad colours in an aligned 15 × 13 crop.
// Unlike a raw whole-sprite delta this discounts a paw simply translating.
// Flag toggles are hints for inspecting a frame, not proof of a visual swap.
function suspension(frame) {
  const paws = ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'].map((name) => ({
    name,
    switches: 0,
    peakPink: 0,
    peakPinkStep: 0,
    peakSwitchStep: 0,
    peakMs: null,
  }));
  let prev;
  for (let i = 0; i <= 4 * hz; i++) {
    const ms = 400 + (1000 * i) / hz;
    const { rig, raster } = frame('lift', ms);
    const visible = legs(rig).map(({ paw, pad }) => {
      let count = 0;
      for (let y = -6; y <= 6; y++)
        for (let x = -7; x <= 7; x++)
          if ('pvfz'.includes(raster.read(paw.x + x, paw.y + y))) count++;
      return { count, pad };
    });
    visible.forEach(({ count, pad }, k) => {
      const p = paws[k];
      p.peakPink = Math.max(p.peakPink, count);
      if (!prev) return;
      const step = Math.abs(count - prev[k].count);
      if (step > p.peakPinkStep) {
        p.peakPinkStep = step;
        p.peakMs = ms;
      }
      if (pad !== prev[k].pad) {
        p.switches++;
        p.peakSwitchStep = Math.max(p.peakSwitchStep, step);
      }
    });
    prev = visible;
  }
  return paws;
}

// Pixel centres at the ball boundary count as contact; count actual
// penetration separately, including a collision with the body or other paw.
function overlaps(raster, ball) {
  const { x, y, radius } = ball;
  let inside = false,
    touch = false;
  for (let j = Math.ceil(y - radius); j <= y + radius; j++)
    for (let i = Math.ceil(x - radius); i <= x + radius; i++) {
      if (!raster.data[j * raster.size + i]) continue;
      const d = (x - i) ** 2 + (y - j) ** 2 - radius ** 2;
      if (d < -1e-8) inside = true;
      if (d <= 1e-8) touch = true;
    }
  return { inside, touch };
}

// Exercise actual interrupted poses, including the transition between skins.
// Each frame can be consumed after rendering, so flood-fill its own buffer.
function interrupted(MotionPlayer, DragSway, renderCat, size, land) {
  const starts = {
    idle: [700],
    sleep: [260, 800, 1800],
    pounce: [88, 162, 352, 536, 790],
    walk: [152, 777, 1840, 2810],
  };
  const holds = [0, 7, 23, 47, 95, 160, 280, 670, 1800];
  const stack = new Uint32Array(size * size);
  function inspect(image, { chest, hip }, counts) {
    const { data } = image;
    counts.frames++;
    for (let i = 0; i < size; i++) {
      if (data[i] || data[data.length - 1 - i] || data[size * i] || data[size * i + size - 1]) {
        counts.edge++;
        break;
      }
    }
    core: for (let y = Math.ceil(chest.y); y <= hip.y; y++) {
      const x = chest.x + ((hip.x - chest.x) * (y - chest.y)) / (hip.y - chest.y);
      for (let dx = -4; dx <= 4; dx++)
        if (image.read(x + dx, y) === '.') {
          counts.centralGap++;
          break core;
        }
    }
    let filled = false;
    for (let i = 0; i < data.length; i++)
      if (data[i]) {
        if (filled) {
          counts.disconnected++;
          break;
        }
        filled = true;
        stack[0] = i;
        data[i] = 0;
        let n = 1;
        while (n) {
          const j = stack[--n];
          for (let row = j - size; row <= j + size; row += size)
            for (let q = row - 1; q <= row + 1; q++)
              if (data[q]) {
                stack[n++] = q;
                data[q] = 0;
              }
        }
      }
    if (!filled) counts.empty++;
  }
  const rates = [];
  const probes = [];
  for (const [from, times] of Object.entries(starts))
    for (const start of times) {
      const player = new MotionPlayer();
      const pose = (name, elapsed, offset) => {
        const f = {
          pose: name,
          elapsed,
          time: 12345 + start + offset,
          playing: name === 'pounce',
          liftDuration: 0,
          sway: 0,
        };
        return renderCat(f, player.next(f));
      };
      pose(from, start, -16.6);
      probes.push({ from, start, ...changes(pose('lift', 0, 0), pose('lift', 1, 1)) });
    }
  for (const fps of [30, 60]) {
    const counts = { fps, paths: 0, frames: 0, disconnected: 0, centralGap: 0, edge: 0, empty: 0 };
    const dt = 1000 / fps;
    for (const [from, times] of Object.entries(starts))
      for (const start of times)
        for (const held of holds) {
          const player = new MotionPlayer(),
            sway = new DragSway();
          counts.paths++;
          function draw(pose, elapsed, ms) {
            const time = 12345 + start + ms;
            const dx = Math.round(38 * Math.sin(ms * 0.015));
            const f = {
              pose,
              elapsed,
              time,
              playing: pose === 'pounce',
              liftDuration: pose === 'land' ? held : 0,
              sway: sway.sample(pose, time, dx),
            };
            const rig = player.next(f);
            const raster = renderCat(f, rig);
            inspect(raster, rig, counts);
          }
          draw(from, start, -dt);
          draw('lift', 0, 0);
          for (let i = 1; i * dt < held; i++) draw('lift', i * dt, i * dt);
          for (let i = 0; i * dt < land; i++) draw('land', i * dt, held + i * dt);
          draw('idle', 0, held + land);
        }
    rates.push(counts);
  }
  return { holds, rates, lift0to1ms: probes };
}

async function audit(root, withInterruptions = false) {
  const load = (path) => import(pathToFileURL(join(root, 'src/pet', path)).href);
  const { sample, toyAt, contactMs, releaseMs, DragSway, stageSize } = await load('motion.ts');
  const { renderCat } = await load('animation/paint.ts');
  const { durations } = await load('behavior.ts');

  function frame(pose, ms, liftDuration = hold, time = ms, sway = 0) {
    const f = { pose, elapsed: ms, time, playing: pose === 'pounce', liftDuration, sway };
    const rig = sample(f);
    return { ms, rig, raster: renderCat(f, rig) };
  }
  function pair(prev, next) {
    const old = legs(prev.rig);
    return {
      endMs: next.ms,
      maxMarkerStep: movement(prev.rig, next.rig),
      maxPawStep: Math.max(...legs(next.rig).map((l, i) => delta(old[i].paw, l.paw))),
      ...changes(prev.raster, next.raster),
    };
  }

  const ball = {
    expectedMs: [contactMs, releaseMs],
    contactSamples: 0,
    misses: 0,
    outsideWindow: 0,
    penetrations: 0,
    supportDrift: 0,
  };
  const support = frame('pounce', 0).rig.front[1].paw;
  function action(pose, duration) {
    const lengths = [];
    let prev, peakSlowCenter, peakFastCenter, peakSlowWhole;
    let smallSteps = 0,
      largeSteps = 0;
    // Sample at display cadence without rounding to a millisecond grid.
    for (let k = 0; k <= Math.ceil((duration * hz) / 1000); k++) {
      const cur = frame(pose, Math.min(duration, (1000 * k) / hz));
      if (prev) {
        const p = pair(prev, cur);
        if (p.maxMarkerStep <= small) {
          smallSteps++;
          if (!peakSlowCenter || p.centerPixels > peakSlowCenter.centerPixels) peakSlowCenter = p;
          if (!peakSlowWhole || p.pixels > peakSlowWhole.pixels) peakSlowWhole = p;
        } else {
          largeSteps++;
          if (!peakFastCenter || p.centerPixels > peakFastCenter.centerPixels) peakFastCenter = p;
        }
      }
      prev = cur;
    }

    // The old 0.52px switch flickered three times within a single rebound.
    // Revisit those exact times even if the new rig has no such switch.
    const transitions =
      pose === 'land' ? [332, 375, 443] : pose === 'pounce' ? [13, 755] : [23, 25, 92];
    const probes = [];
    let peakCenter1ms;
    prev = undefined;
    for (let ms = 0; ms <= duration; ms++) {
      const cur = frame(pose, ms);
      lengths.push(lengthSample(cur.rig));
      if (prev) {
        const p = pair(prev, cur);
        if (transitions.includes(ms)) probes.push(p);
        if (!peakCenter1ms || p.centerPixels > peakCenter1ms.centerPixels) peakCenter1ms = p;
      }
      if (pose === 'pounce') {
        const { inside, touch } = overlaps(cur.raster, toyAt(ms));
        const expected = ms >= contactMs && ms <= releaseMs;
        if (touch) ball.contactSamples++;
        if (touch && !expected) ball.outsideWindow++;
        if (!touch && expected) ball.misses++;
        if (inside) ball.penetrations++;
        ball.supportDrift = Math.max(ball.supportDrift, delta(cur.rig.front[1].paw, support));
      }
      prev = cur;
    }
    return {
      duration,
      probes,
      peakCenter1ms,
      playback: { smallSteps, largeSteps, peakSlowCenter, peakSlowWhole, peakFastCenter },
      lengthRangePx: spans(lengths),
    };
  }
  const actions = {
    pounce: action('pounce', durations.pounce),
    lift: action('lift', hold),
    land: action('land', durations.land),
  };
  const handoff = { samples: 0, changed: 0, maxPixels: 0 };
  for (let held = 0; held <= 2000; held += 9) {
    const time = held + 766;
    const sway = 4 * Math.sin(held / 110);
    const before = frame('lift', held, 0, time, sway);
    const after = frame('land', 0, held, time, sway);
    const { pixels } = changes(before.raster, after.raster);
    handoff.samples++;
    if (pixels > 0) handoff.changed++;
    handoff.maxPixels = Math.max(handoff.maxPixels, pixels);
  }
  const result = { actions, ball, handoff, pads400to4400: suspension(frame) };
  if (withInterruptions) {
    const { MotionPlayer } = await load('animation/transition.ts');
    result.interrupted = interrupted(MotionPlayer, DragSway, renderCat, stageSize, durations.land);
  }
  return result;
}

const tmp = mkdtempSync(join(tmpdir(), 'pet-r2-audit-'));
try {
  const input = execFileSync('git', ['archive', base, 'src/pet', 'package.json']);
  execFileSync('tar', ['-xf', '-', '-C', tmp], { input });
  const report = {
    base,
    center,
    hz,
    smallMarkerStepPx: small,
    holdMs: hold,
    r1: await audit(tmp),
    worktree: await audit(process.cwd(), true),
  };
  console.log(
    JSON.stringify(
      report,
      (_k, v) => {
        if (typeof v !== 'number') return v;
        if (!Number.isFinite(v)) throw new Error('Non-finite motion measurement');
        return Number(v.toFixed(5));
      },
      2,
    ),
  );
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
