// Node 24, Playwright, Chromium, FFmpeg with libx264. Run from the project root:
// CHROMIUM=/usr/bin/chromium node scripts/record-tabby-2d.mjs /tmp/tabby-review
// Offline replay of the actual Canvas 2D painter. No window capture or reference media.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const { chromium } = createRequire(import.meta.url)('playwright');
const output = resolve(process.argv[2] ?? 'tabby-2d-review');
const fps = 60;
const duration = 9.85;
const count = Math.round(duration * fps);
const studyCount = 7 * 30;
const stills = [1.17, 3.53, 5].map((t) => Math.round(t * fps));

function mount({ count, stills, glances }) {
  const { replay, paint, icon, Director } = window.Tabby;
  const frames = replay();
  if (frames.length !== count) throw new Error('Expected ' + count + ' replay frames');

  function surface(width, height = width) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d', { willReadFrequently: true });
  }
  const image = (ctx) => ctx.canvas.toDataURL('image/png').split(',')[1];
  const portrait = surface(256);
  portrait.scale(256 / 240, 256 / 240);
  icon(portrait);
  const ctx = surface(720);
  const detail = surface(300 * glances.length, 258);
  const strip = surface(432 * stills.length, 432);
  const sizes = surface(900, 1440);
  sizes.imageSmoothingQuality = 'high';
  strip.imageSmoothingQuality = 'high';
  const arrow = new Path2D('M0 0 L0.45 12 L3.4 9.2 L5.6 13.3 L7.4 12.4 L5.2 8.4 L9.3 8.1 Z');

  // A separate pose check. Keep the real drawing and gesture durations,
  // but skip the long idle wait before sleep.
  const study = new Director();
  const poses = [
    [0, 'idle'],
    [500, 'rub'],
    [1750, 'idle'],
    [2100, 'lift'],
    [3600, 'land'],
    [4150, 'idle'],
    [4600, 'sleep'],
    [6100, 'idle'],
  ];
  const sample = surface(432);
  window.gesture = (i) => {
    const time = (i * 1000) / 30;
    const [start, pose] = poses.findLast(([at]) => at <= time);
    const frame = study.sample({
      time,
      pose,
      elapsed: time - start,
      playing: false,
      liftDuration: pose === 'land' ? 1500 : 0,
      sway: 2.1 * Math.sin((time - 2100) / 220),
    });
    sample.save();
    sample.fillStyle = '#fffefb';
    sample.fillRect(0, 0, 432, 432);
    sample.scale(432 / 240, 432 / 240);
    paint(sample, frame);
    sample.restore();
    return image(sample);
  };

  window.take = (i) => {
    const { frame, cursor } = frames[i];
    ctx.clearRect(0, 0, 720, 720);
    ctx.save();
    ctx.scale(3, 3);
    paint(ctx, frame);
    ctx.restore();
    const index = stills.indexOf(i);
    // Composite the transparent artwork onto each background before
    // adding the solid review backing for video and individual stills.
    if (index >= 0) {
      // Native CSS sizes on light and dark surfaces, without the simulated cursor.
      let row = 0;
      for (const color of ['#fffefb', '#293248']) {
        for (const size of [180, 240, 300]) {
          const x = index * 300;
          sizes.fillStyle = color;
          sizes.fillRect(x, row, 300, size);
          sizes.drawImage(ctx.canvas, x + (300 - size) / 2, row, size, size);
          row += size;
        }
      }
    }
    // A white backing is only added to the review footage. Keep the icon transparent.
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#fffefb';
    ctx.fillRect(0, 0, 720, 720);
    ctx.restore();

    const files = {};
    // Crop the very same frames, before the review pointer is added.
    const glance = glances.indexOf(i);
    if (glance >= 0) {
      const x = Math.round(frame.head.x * 3) - 150;
      const y = Math.round(frame.head.y * 3) - 138;
      detail.drawImage(ctx.canvas, x, y, 300, 258, glance * 300, 0, 300, 258);
      if (glance === glances.length - 1) files['expressions.png'] = image(detail);
    }
    if (index >= 0) {
      strip.drawImage(ctx.canvas, index * 432, 0, 432, 432);
      files['pose-' + 'abc'[index] + '.png'] = image(ctx);
      if (index === stills.length - 1) {
        files['poses.png'] = image(strip);
        files['sizes.png'] = image(sizes);
      }
    }
    if (cursor.alpha > 0) {
      ctx.save();
      ctx.scale(3, 3);
      ctx.translate(cursor.x, cursor.y);
      ctx.globalAlpha = cursor.alpha;
      ctx.lineJoin = 'round';
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#352e2a';
      ctx.lineWidth = 0.88;
      ctx.fill(arrow);
      ctx.stroke(arrow);
      ctx.restore();
    }
    return { png: image(ctx), files };
  };
  return image(portrait);
}

async function record(dir) {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
        export { Director } from './src/pet/flat/motion.ts';
        export { replay } from './src/pet/flat/replay.ts';
        export { paint, icon } from './src/pet/flat/paint.ts';
      `,
    },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'Tabby',
    target: 'es2022',
  });
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM ?? (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    headless: true,
    args: ['--disable-background-networking'],
  });
  try {
    const page = await browser.newPage({ offline: true, serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const portrait = await page.evaluate(mount, {
      count,
      stills,
      glances: [0.45, 5, 9.25].map((t) => Math.round(t * fps)),
    });
    writeFileSync(join(output, 'icon.png'), portrait, 'base64');
    const studyDir = join(dir, 'study');
    mkdirSync(studyDir);
    for (let i = 0; i < studyCount; i++) {
      const data = await page.evaluate((n) => window.gesture(n), i);
      writeFileSync(join(studyDir, i + '.png'), data, 'base64');
    }
    for (let i = 0; i < count; i++) {
      const { png, files } = await page.evaluate((n) => window.take(n), i);
      if (errors.length) throw new Error(errors.join('\n'));
      for (const [file, data] of Object.entries(files)) {
        writeFileSync(join(output, file), data, 'base64');
      }
      writeFileSync(join(dir, i + '.png'), png, 'base64');
      if ((i + 1) % 120 === 0 || i + 1 === count) console.log('Rendered', i + 1, '/', count);
    }
  } finally {
    await browser.close();
  }
}

function encode(dir, file, rate, first, options) {
  execFileSync('ffmpeg', [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-framerate',
    String(rate),
    '-start_number',
    String(first),
    '-i',
    join(dir, '%d.png'),
    '-an',
    ...options,
    join(output, file),
  ]);
}

mkdirSync(output, { recursive: true });
const dir = mkdtempSync(join(tmpdir(), 'tabby-2d-'));
try {
  await record(dir);
  const h264 = ['-c:v', 'libx264', '-crf', '15', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
  encode(dir, 'tabby.mp4', fps, 0, h264);
  // Play each rendered frame from [3.10s, 7.60s) exactly once at half speed.
  encode(dir, 'slow.mp4', fps / 2, Math.round(3.1 * fps), [
    '-frames:v',
    String(Math.round((7.6 - 3.1) * fps)),
    ...h264,
  ]);
  encode(join(dir, 'study'), 'gestures.gif', 30, 0, [
    '-filter_complex',
    'split[a][b];[a]palettegen=reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
    '-loop',
    '0',
  ]);
  encode(dir, 'tabby.gif', fps, 0, [
    '-filter_complex',
    'fps=30:round=up,scale=432:432:flags=lanczos,split[a][b];[a]palettegen=reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
    '-loop',
    '0',
    // 296 GIF frames, the last one begins at 9.83 s.
    '-final_delay',
    '2',
  ]);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
