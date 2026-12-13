// Offline synthetic button sequence. Pass an output directory to save the mobile review.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSync } from 'esbuild';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const fps = 30;
const source = buildSync({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
    export {Director} from './src/pet/flat/motion.ts';
    export {paint} from './src/pet/flat/paint.ts';`,
  },
  bundle: true,
  write: false,
  globalName: 'Pet',
}).outputFiles[0].text;

function mount() {
  const { Director, paint } = window.Pet;
  function canvas(w, h = w) {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    return el.getContext('2d', { willReadFrequently: true });
  }
  const png = (c) => c.canvas.toDataURL().split(',')[1];
  const sample = (d, time) =>
    d.sample({ time, elapsed: time, playing: false, pose: 'idle', sway: 0, liftDuration: 0 });
  // Test only the base layer so the optional direction strokes cannot hide
  // a covered or incorrectly illuminated button. Undo the mouse's shear.
  const reports = [];
  const strip = canvas(960, 320);
  strip.fillStyle = '#fffcf7';
  strip.fillRect(0, 0, 960, 320);
  for (const size of [180, 240, 300]) {
    const c = canvas(size);
    const ratio = size / 240;
    c.scale(ratio, ratio);
    for (const mask of [0, 1, 2, 3]) {
      const director = new Director();
      director.mouseButtons(mask, 0);
      let f;
      for (let time = 0; time <= 200; time += 10) f = sample(director, time);
      c.clearRect(0, 0, 240, 240);
      paint(c, f, false);
      const { data } = c.getImageData(0, 0, size, size);
      const sides = [0, 0];
      for (let i = 0; i < size * size; i++) {
        const dx = ((i % size) + 0.5) / ratio - f.mx;
        const dy = (Math.floor(i / size) + 0.5) / ratio - f.my;
        if (Math.abs(dx) > 14 || Math.abs(dy) > 11) continue;
        const p = i * 4;
        if (data[p] === 255 && data[p + 1] === 172 && data[p + 2] === 23 && data[p + 3] === 255)
          sides[+(dx + 0.27 * dy > 0)]++;
      }
      if (+!!sides[0] + 2 * !!sides[1] !== mask) throw Error(JSON.stringify({ size, mask, sides }));
      reports.push({ size, mask, sides });
      if (size === 240 && mask) {
        strip.save();
        strip.translate(320 * (mask - 1), 0);
        strip.beginPath();
        strip.rect(0, 0, 320, 320);
        strip.clip();
        strip.translate(160, 148);
        strip.scale(7.6, 7.6);
        strip.translate(-f.mx, -f.my);
        paint(strip, f);
        strip.restore();
        strip.fillStyle = '#573523';
        strip.font = 'bold 32px "Noto Sans CJK SC", sans-serif';
        strip.textAlign = 'center';
        strip.fillText(['', '左键', '右键', '同时按下'][mask], 160 + 320 * (mask - 1), 290);
      }
    }
  }

  const ctx = canvas(600, 740);
  const d = new Director();
  // The lower detail and status labels are for review only.
  const changes = new Map([
    [12, 1],
    [37, 0],
    [51, 2],
    [76, 0],
    [91, 3],
    [116, 2],
    [132, 0],
    [146, 1],
    [149, 0],
    [154, 1],
    [157, 0],
    [174, 2],
    [178, 0],
  ]);
  window.review = (i) => {
    const time = (i * 1000) / 30;
    d.gaze(-0.7 * Math.sin(i / 19), 0.32 + 0.23 * Math.cos(i / 13), time);
    if (changes.has(i)) d.mouseButtons(changes.get(i), time);
    const f = sample(d, time);
    ctx.fillStyle = '#fffcf7';
    ctx.fillRect(0, 0, 600, 740);
    ctx.save();
    ctx.translate(-27, -49);
    ctx.scale(2.6, 2.6);
    paint(ctx, f);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = '#f8eddf';
    ctx.beginPath();
    ctx.roundRect(24, 522, 552, 194, 35);
    ctx.fill();
    ctx.clip();
    ctx.beginPath();
    ctx.rect(24, 522, 262, 194);
    ctx.clip();
    ctx.translate(173, 629);
    ctx.scale(6.4, 6.4);
    ctx.translate(-f.mx, -f.my);
    paint(ctx, f);
    ctx.restore();
    ctx.font = 'bold 29px "Noto Sans CJK SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [x, label, active] of [
      [315, '左键', f.mouseLeft],
      [439, '右键', f.mouseRight],
    ]) {
      ctx.beginPath();
      ctx.roundRect(x, 582, 108, 74, 20);
      ctx.fillStyle = '#fffaf0';
      ctx.fill();
      ctx.globalAlpha = active;
      ctx.fillStyle = '#ffb431';
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#573523';
      ctx.fillText(label, x + 54, 618);
    }
    return png(ctx);
  };
  return { reports, strip: png(strip) };
}

const dir = mkdtempSync(join(tmpdir(), 'r10-buttons-'));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--disable-background-networking'],
});
try {
  const page = await browser.newPage({ offline: true, serviceWorkers: 'block' });
  await page.addScriptTag({ content: source });
  const { reports, strip } = await page.evaluate(mount);
  console.log(JSON.stringify(reports, null, 2));
  if (out) {
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, 'buttons.png'), strip, 'base64');
    for (let i = 0; i < fps * 7; i++) {
      const image = await page.evaluate((i) => window.review(i), i);
      writeFileSync(join(dir, i + '.png'), image, 'base64');
    }
    const encode = (name, args) =>
      execFileSync('ffmpeg', [
        '-v',
        'error',
        '-y',
        '-framerate',
        String(fps),
        '-i',
        join(dir, '%d.png'),
        ...args,
        join(out, name),
      ]);
    encode('buttons.mp4', [
      '-c:v',
      'libx264',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
    ]);
    encode('buttons.gif', [
      '-filter_complex',
      'scale=450:555:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
      '-loop',
      '0',
    ]);
  }
} finally {
  await browser.close();
  rmSync(dir, { recursive: true, force: true });
}
