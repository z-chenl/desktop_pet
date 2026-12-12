// Offline silhouette audit. Run from the repository root and redirect stdout to JSON.
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const { chromium } = createRequire(import.meta.url)('playwright');
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
      export { durations } from './src/pet/behavior.ts';
      export { Director } from './src/pet/flat/motion.ts';
      export { replay } from './src/pet/flat/replay.ts';
      export { paint, shoulder } from './src/pet/flat/paint.ts';
      export { keys } from './src/pet/flat/desk.ts';`,
  },
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'Cat',
});

function audit() {
  const { durations, Director, replay, paint, shoulder, keys } = window.Cat;
  const size = 240,
    radius = 3,
    alpha = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  // Erode with a disk, then flood-fill from the chest. A thin line or a pair
  // of diagonal pixels must not be enough to connect a paw to the torso.
  const disk = [];
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++) {
      if (x * x + y * y <= radius * radius) disk.push(y * size + x);
    }
  }
  const queue = new Int32Array(size * size);
  const mask = new Uint8Array(queue.length);
  const pixel = ({ x, y }) =>
    x >= 0 && y >= 0 && x < size && y < size ? Math.floor(y) * size + Math.floor(x) : -1;
  function flood(chest) {
    const data = ctx.getImageData(0, 0, size, size).data;
    mask.fill(0);
    let end = 0;
    function visit(k) {
      if (mask[k]) return;
      mask[k] = 1;
      const x = k % size;
      if (x < radius || x >= size - radius || k < size * radius || k >= size * (size - radius))
        return;
      for (const offset of disk) {
        if (data[(k + offset) * 4 + 3] < alpha) return;
      }
      mask[k] = 2;
      queue[end++] = k;
    }
    visit(pixel(chest));
    for (let i = 0; i < end; i++) {
      const k = queue[i];
      visit(k - 1);
      visit(k + 1);
      visit(k - size);
      visit(k + size);
    }
  }

  const groups = {},
    poses = {},
    failures = [];
  let tested = 0,
    failed = 0;
  function inspect(group, f, key) {
    ctx.clearRect(0, 0, size, size);
    paint(ctx, { ...f, desk: 0 }, false);
    const left = shoulder(f, 0),
      right = shoulder(f, 1);
    flood({ x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 });
    const probes = {
      head: f.head,
      leftShoulder: left,
      rightShoulder: right,
      leftPaw: f.arms[0],
      rightPaw: f.arms[1],
      leftFoot: f.feet[0],
      rightFoot: f.feet[1],
    };
    const missing = Object.keys(probes).filter((name) => mask[pixel(probes[name])] !== 2);
    tested++;
    groups[group] = (groups[group] ?? 0) + 1;
    poses[f.pose] = (poses[f.pose] ?? 0) + 1;
    if (missing.length) {
      failed++;
      if (failures.length < 10) failures.push({ group, key, pose: f.pose, ms: f.time, missing });
    }
  }

  for (const { frame } of replay()) inspect('replay', frame);
  const d = new Director();
  let time = 0,
    liftDuration = 0;
  function run(group, pose, ms = durations[pose], key) {
    if (!(ms > 0)) throw new Error('Missing duration for ' + pose);
    if (pose === 'lift') liftDuration = ms;
    for (let elapsed = 0; elapsed < ms; elapsed += 20) {
      const frame = d.sample({
        time,
        elapsed,
        pose,
        playing: pose === 'pounce',
        sway: 5 * Math.sin(time / 135),
        liftDuration: pose === 'land' ? liftDuration : 0,
      });
      inspect(group, frame, key);
      time += 20;
    }
  }
  // Use one continuous clock so each transition inherits the actual previous pose.
  for (const [pose, ms] of [
    ['idle', 400],
    ['groom'],
    ['sleep', 1600],
    ['wake'],
    ['stretch'],
    ['rub'],
    ['sulk'],
    ['focus', 600],
    ['peek'],
    ['walk'],
    ['offer'],
    ['pounce'],
    ['lift', 1200],
    ['land'],
    ['idle', 400],
  ])
    run('actions', pose, ms);
  for (const [pose, ms] of [
    ['groom', 760],
    ['walk', 940],
    ['offer', 640],
    ['pounce', 360],
  ]) {
    run('interrupted', pose, ms);
    run('interrupted', 'lift', 440);
    run('interrupted', 'land');
  }
  d.demo(time);
  run('interrupted', 'idle', 2000);
  run('interrupted', 'lift', 180);
  run('interrupted', 'land');
  for (const { id } of keys) {
    d.strike(time, id);
    run('keys', 'idle', 400, id);
  }
  run('keys', 'idle', 1000);
  return { size, radius, alpha, groups, poses, keys: keys.length, tested, failed, failures };
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--disable-background-networking'],
});
try {
  const page = await browser.newPage({ offline: true, serviceWorkers: 'block' });
  await page.addScriptTag({ content: outputFiles[0].text });
  const result = await page.evaluate(audit);
  console.log(JSON.stringify(result, null, 2));
  if (result.failed) process.exitCode = 1;
} finally {
  await browser.close();
}
