// Node 24 + Playwright + Chromium + FFmpeg with libx264.
// From the repo root: CHROMIUM=/usr/bin/chromium node scripts/record-tabby-3d.mjs /tmp/tabby
// Replays synthetic actions against the desktop renderer at a fixed timestep.
// No live input, window capture, reference media or network assets.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const { chromium } = createRequire(import.meta.url)('playwright');
const output = resolve(process.argv[2] ?? 'tabby-review');
const size = 600;
const fps = 30;
const length = 12 * fps;
const strokes = [...'AJFKSLDJKASLFJD'].map((id, i) => ({ id, at: 3720 + i * 160 }));
const clamp = (n) => Math.min(1, Math.max(0, n));
const ramp = (n) => clamp(n) ** 2 * (3 - 2 * clamp(n));

// The open, central parts of the face are kept clear of the pointer.
const path = [
  [0, 0.76, 0.32],
  [590, 0.87, 0.44],
  [1060, 0.77, 0.09],
  [1870, 0.095, 0.075],
  [2310, 0.065, 0.37],
  [2780, 0.09, 0.076],
  [3370, 0.84, 0.105],
  [3690, 0.87, 0.48],
  [6160, 0.78, 0.1],
  [6500, 0.44, 0.17],
  [6890, 0.56, 0.182],
  [7330, 0.43, 0.17],
  [7700, 0.555, 0.181],
  [8050, 0.44, 0.17],
  [8380, 0.55, 0.186],
  [8760, 0.82, 0.085],
  [10830, 0.89, 0.32],
  [11600, 0.76, 0.32],
];
function frame(time) {
  const smooth = (a, b) => ramp((time - a) / (b - a));
  const pulse = (a, b, c, d) => smooth(a, b) - smooth(c, d);
  let [start, x, y] = path[0];
  for (const [at, u, v] of path.slice(1)) {
    const f = smooth(start, at);
    x += f * (u - x);
    y += f * (v - y);
    start = at;
    if (at > time) break;
  }
  const mouse = 1 - pulse(3340, 3720, 10900, 11760);
  const click = pulse(520, 570, 670, 775) + pulse(2190, 2260, 2310, 2400);
  const pet = pulse(6420, 6670, 8330, 8700);
  const sleep = pulse(8910, 9670, 10700, 11280);
  const typing = pulse(3420, 3880, 5970, 6290);
  const pointer = 1 - pulse(3510, 3730, 6050, 6330) - pulse(8480, 8770, 10800, 11300);
  const tracking = pointer * (1 - pet) * (1 - typing);
  return {
    x,
    y,
    pointer,
    input: {
      time,
      mouse,
      pet,
      sleep,
      click,
      gazeX: tracking * Math.tanh((x - 0.5 + mouse * 0.09) * 3.2),
      gazeY: tracking * Math.tanh((y - 0.28) * 5.7) + typing * 0.9,
      strokes: strokes.filter(({ at }) => time >= at && time - at < 800),
    },
  };
}

function mount(width) {
  const canvas = document.createElement('canvas');
  const composite = document.createElement('canvas');
  canvas.width = canvas.height = composite.width = composite.height = width;
  const studio = window.Tabby.createStudio(canvas);
  const ctx = composite.getContext('2d', { alpha: false, willReadFrequently: true });
  const cursor = new Path2D('M0 0 L2 23 L7 17 L12 26 L16 24 L11 15 L20 15 Z');
  window.take = ({ x, y, pointer, input }) => {
    studio.draw(input);
    ctx.fillStyle = '#fffefb';
    ctx.fillRect(0, 0, width, width);
    ctx.drawImage(canvas, 0, 0);
    const image = () => composite.toDataURL('image/png').split(',')[1];
    const cover = input.time === 0 ? image() : null;
    if (pointer) {
      ctx.save();
      ctx.globalAlpha = pointer;
      ctx.translate(x * width, y * width);
      const scale = (width / 600) * (1 - 0.18 * input.click);
      ctx.scale(scale, scale);
      ctx.shadowColor = 'rgba(64,43,24,0.27)';
      ctx.shadowOffsetY = 1.5;
      ctx.shadowBlur = 3;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fff';
      ctx.stroke(cursor);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#39302b';
      ctx.fill(cursor);
      ctx.restore();
    }
    return { image: image(), cover };
  };
  window.release = () => studio.dispose();
}

async function record(dir) {
  const bundle = await build({
    entryPoints: ['src/pet/studio/view.ts'],
    bundle: true,
    write: false,
    platform: 'browser',
    format: 'iife',
    globalName: 'Tabby',
    target: 'es2022',
  });
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM ?? (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--disable-background-networking',
    ],
  });
  try {
    const page = await browser.newPage({ offline: true, serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text());
    });
    await page.route('**/*', (route) => route.abort());
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    await page.evaluate(mount, size);
    for (let i = 0; i < length; i++) {
      const { image, cover } = await page.evaluate(
        (step) => window.take(step),
        frame((1000 * i) / fps),
      );
      if (errors.length) throw new Error(errors.join('\n'));
      if (cover) writeFileSync(join(output, 'hero.png'), Buffer.from(cover, 'base64'));
      writeFileSync(join(dir, i + '.png'), Buffer.from(image, 'base64'));
      if ((i + 1) % 60 === 0) console.log('Rendered', i + 1, '/', length);
    }
    await page.evaluate(() => window.release());
  } finally {
    await browser.close();
  }
}
function encode(dir, file, options) {
  execFileSync('ffmpeg', [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-framerate',
    String(fps),
    '-i',
    join(dir, '%d.png'),
    '-an',
    ...options,
    join(output, file),
  ]);
}

mkdirSync(output, { recursive: true });
const dir = mkdtempSync(join(tmpdir(), 'tabby-frames-'));
try {
  await record(dir);
  encode(dir, 'studio.mp4', [
    '-c:v',
    'libx264',
    '-crf',
    '15',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
  ]);
  encode(dir, 'studio.gif', [
    '-filter_complex',
    'fps=25,scale=400:-1:flags=lanczos,split[a][b];[a]palettegen=reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
    '-loop',
    '0',
  ]);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
