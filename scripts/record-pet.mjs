// Run from the project root with Node 24, Playwright, Chromium and ffmpeg on PATH.
// CHROMIUM=/path/to/chromium node scripts/record-pet.mjs /tmp/orange-cat
// DEMO_PREVIEW=1 captures only stills. Optional DEMO_GATE names a checkpoint executable.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';

const require = createRequire(resolve('package.json'));
const { build } = require('vite');
const vue = require('@vitejs/plugin-vue').default;
const { chromium } = require('playwright');
const dir = resolve(process.argv[2] ?? 'demo');
const preview = process.env.DEMO_PREVIEW === '1';
const fps = 30;
const size = 800;
const seconds = 40;
const strikes = new Set([1.3 * fps, 3.1 * fps]);
function checkpoint() {
  if (process.env.DEMO_GATE) execFileSync(process.env.DEMO_GATE, [], { stdio: 'inherit' });
}

checkpoint();
mkdirSync(dir, { recursive: true });
const entry = resolve('pet-showcase-virtual.js');
const bundle = await build({
  configFile: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  publicDir: false,
  cacheDir: join(dir, '.vite'),
  plugins: [
    vue(),
    {
      name: 'pet-showcase',
      resolveId(id) {
        if (id === entry) return id;
      },
      load(id) {
        if (id === entry)
          return `
          import { createApp, nextTick } from 'vue';
          import Surface from '/src/pet/Surface.vue';
          window.mount = () => createApp(Surface).mount('#pet');
          window.flushView = nextTick;
        `;
      },
    },
  ],
  build: {
    write: false,
    lib: { entry, name: 'PetShowcase', formats: ['iife'] },
  },
});
const files = [bundle].flat().flatMap((part) => part.output);
const script = files.find((item) => item.type === 'chunk').code;
const css = files.find((item) => item.fileName.endsWith('.css')).source;

// Presentation only. The 160-pixel pet surface lands on a 4x integer grid.
// Hide text, never the toy, the paper or the cat. The desk shadow belongs to the stage.
const scene = `<!doctype html>
<meta charset="utf-8">
<style>
${css}
html,body { margin:0; overflow:hidden; }
#pet { position:absolute; width:320px; height:320px; left:80px; top:24px; transform-origin:0 0; }
#pet .speech,#pet .stow,#pet .paper b { display:none!important; }
#desk { position:absolute; inset:0; pointer-events:none; }
#shadow { position:absolute; left:144px; top:592px; width:484px; height:60px; }
#ball-shadow { position:absolute; top:624px; width:96px; height:16px; }
</style>
<svg id="desk" width="800" height="800" viewBox="0 0 200 200" shape-rendering="crispEdges">
  <rect width="200" height="200" fill="#e1f0e6"/>
  <path fill="#f0f6e9" d="M0 0H37V120H0ZM43 0H105V120H43ZM111 0H173V120H111Z"/>
  <path fill="#e1f0e6" d="M0 30H175V36H0Z"/>
  <path fill="#c8dfd3" d="M0 119H200V129H0Z"/>
  <path fill="#fff7df" d="M0 120H200V126H0Z"/>
  <path fill="#ffe9cd" d="M0 129H200V200H0Z"/>
  <path fill="#ffefd8" d="M0 129H37L0 163ZM43 129H105L28 200H0V169ZM111 129H173L96 200H34Z"/>
  <path fill="#f8d9b6" d="M0 130H200V131H0ZM0 185H200V186H0ZM0 147H12V148H0ZM18 147H23V148H18ZM171 142H196V143H171ZM14 173H40V174H14ZM152 166H175V167H152ZM178 166H182V167H178Z"/>
  <path fill="#fff6dc" d="M0 184H200V185H0Z"/>
  <path fill="#efcba8" d="M0 186H200V200H0Z"/>
  <path fill="#e5bb9b" d="M0 188H200V191H0Z"/>
</svg>
<svg id="shadow" viewBox="0 0 121 15" shape-rendering="crispEdges">
  <path fill="#b66448" opacity=".16" d="M0 6H5V4H16V2H30V1H90V2H106V4H116V6H121V9H116V11H105V13H86V14H27V13H15V11H5V9H0Z"/>
  <path fill="#a75f4d" opacity=".18" d="M7 6H18V4H32V3H81V4H93V6H102V9H93V10H78V12H25V11H15V9H7Z"/>
</svg>
<svg id="ball-shadow" viewBox="0 0 24 4" shape-rendering="crispEdges">
  <path fill="#ac6849" d="M0 1H4V0H20V1H24V3H20V4H4V3H0Z"/>
</svg>
<div id="pet"></div>`;

// Emulate the host clock and preload events, never assign a pose or access the app's files.
// Compress only dwell times. Let the component request all of its own animation samples.
async function prepare() {
  let now = 0,
    nextId = 1;
  const pending = new Map();
  Object.defineProperty(performance, 'now', { value: () => now });
  Date.now = () => 1700000000000 + Math.round(now);
  window.setTimeout = (callback, delay) => {
    const id = nextId++;
    pending.set(id, { at: now + Math.max(1, delay), callback });
    return id;
  };
  window.clearTimeout = (id) => pending.delete(id);
  // Keep gesture refreshes on the same deterministic clock as idle timers.
  window.requestAnimationFrame = (callback) => window.setTimeout(() => callback(now), 1000 / 60);
  window.cancelAnimationFrame = window.clearTimeout;
  function advance(duration) {
    const target = now + duration;
    for (;;) {
      const next = [...pending].sort(([, a], [, b]) => a.at - b.at)[0];
      if (!next || next[1].at > target) break;
      pending.delete(next[0]);
      now = next[1].at;
      next[1].callback();
    }
    now = target;
  }
  let emit;
  window.pet = {
    subscribe(handler) {
      emit = handler;
      return () => {};
    },
    intent() {},
  };
  window.mount();
  const surface = (timer = null) =>
    emit({
      type: 'surface',
      state: {
        timer,
        hasNote: false,
        locked: false,
        settings: {
          size: 'large',
          onTop: true,
          through: false,
          quiet: false,
          roam: true,
          hidden: false,
        },
      },
    });
  const cue = (cue) => () => emit({ type: 'cue', cue });
  const click = (selector) => () => document.querySelector(selector).click();
  const timer = {
    kind: 'focus',
    phase: 'running',
    minutes: 1,
    id: 1,
    linked: false,
    remaining: null,
    due: null,
  };
  surface();
  // Jump only across idle delays. All motion and hold times run at the application's rate.
  const events = [
    [650, cue('play')],
    [4500, click('.stow')],
    [5100, cue('lift')],
    [8500, cue('land')],
    [9950, cue('pet')],
    [11700, cue('pet')],
    [12500, cue('pet')],
    [13300, cue('pet')],
    [15100, () => advance(11500)],
    [18900, () => advance(17500)],
    [23600, () => advance(23200)],
    [27300, () => advance(20300)],
    [30000, cue('pet')],
    [33000, () => surface({ ...timer, due: Date.now() + 60000 })],
    [34500, cue('pet')],
    [
      36500,
      () => {
        advance(56500);
        surface({ ...timer, phase: 'due' });
        cue('alarm')();
      },
    ],
    [38600, () => surface()],
  ];
  const host = document.querySelector('#pet');
  const shadow = document.querySelector('#shadow');
  const ballShadow = document.querySelector('#ball-shadow');
  let previous = 0;
  Object.defineProperty(window, 'screenX', { get: () => host.getBoundingClientRect().left / 2 });
  window.render = async (t) => {
    while (events.length && events[0][0] <= t) {
      const [at, action] = events.shift();
      advance(at - previous);
      action();
      await window.flushView();
      previous = at;
    }
    advance(t - previous);
    previous = t;
    await window.flushView();

    // Simulate the window being picked up and moved by the user. The canvas
    // itself is never translated, scaled or reposed relative to the window.
    const progress = Math.max(0, Math.min(1, (t - 5100) / 3400));
    const height = Math.min(1, progress * 6, (1 - progress) * 6);
    const x = Math.round(54 * Math.sin(2 * Math.PI * progress) * height);
    const y = -Math.round(32 * height * (2 - height));
    host.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(2)';
    shadow.style.opacity = 1 - height * 0.8;
    shadow.style.transform = 'translateX(' + x + 'px) scale(' + (1 - height * 0.3) + ')';
    const ball = host.querySelector('.ball')?.getBoundingClientRect();
    ballShadow.style.opacity = ball ? 0.22 - (632 - ball.bottom) * 0.002 : 0;
    if (ball) ballShadow.style.left = Math.round(ball.left) + 'px';
    if (document.body.innerText.trim()) throw new Error('Unexpected text on stage');
    const canvas = host.querySelector('.cat canvas');
    const box = canvas.getBoundingClientRect();
    if (canvas.width !== 160 || canvas.height !== 160 || box.width !== 640 || box.height !== 640)
      throw new Error('Expected the live 160 × 160 sprite at 4×');
    // During a drag the transparent window top can leave the stage. No opaque
    // row may leave it. The other edges stay fully inside the viewport.
    if (box.top < 0) {
      const clipped = canvas.getContext('2d').getImageData(0, 0, 160, Math.ceil(-box.top / 4)).data;
      for (let i = 3; i < clipped.length; i += 4)
        if (clipped[i]) throw new Error('Cropped ears at ' + t + 'ms');
    }
    return host.querySelector('.cat').dataset.pose;
  };
}

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM || undefined,
});
let encoder;
try {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
    deviceScaleFactor: 1,
  });
  const failures = [];
  page.on('pageerror', (e) => failures.push(e.message));
  await page.route('**/*', (route) => route.abort());
  await page.setContent(scene);
  await page.addScriptTag({ content: script });
  if (failures.length) throw new Error(failures.join(' '));
  await page.evaluate(prepare);
  const cdp = await page.context().newCDPSession(page);
  const poses = new Set();
  const manifest = [];
  let last = '';
  const stills = new Set(
    [
      0, 1, 1.5, 1.67, 1.8, 2, 3.5, 5.3, 5.8, 6.3, 7.1, 8.3, 8.6, 8.8, 10.4, 13.7, 16.6, 20.2, 25,
      29, 30.7, 31.9, 34, 35, 37.2, 39.9,
    ].map((t) => Math.round(t * fps)),
  );
  const movie = join(dir, 'Orange-Cat-motion.mp4');
  const gifFrames = [];
  if (!preview) {
    encoder = spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'warning',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps),
        '-vcodec',
        'png',
        '-i',
        '-',
        '-an',
        '-c:v',
        'libx264',
        '-threads',
        '3',
        '-preset',
        'medium',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        movie + '.tmp.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    );
  }
  for (let frame = 0; frame < seconds * fps; frame++) {
    if (frame % (fps * 3) === 0) {
      checkpoint();
      console.log('Recording', frame / fps, 's');
    }
    if (preview && !stills.has(frame) && !strikes.has(frame)) continue;
    let pose = await page.evaluate((t) => window.render(t), (frame * 1000) / fps);
    if (strikes.has(frame)) {
      const ball = await page.locator('.ball').boundingBox();
      if (!ball) throw new Error('Toy absent at frame ' + frame);
      await page.mouse.click(ball.x + ball.width / 2, ball.y + ball.height / 2);
      await page.mouse.move(0, 0);
      pose = await page.locator('.cat').getAttribute('data-pose');
      if (pose !== 'pounce') throw new Error('Toy did not accept pointer input');
    }
    if (failures.length) throw new Error(failures.join('\n'));
    if (pose !== last) {
      poses.add(pose);
      last = pose;
      manifest.push({ frame, seconds: +(frame / fps).toFixed(3), pose });
    }
    const png = Buffer.from(
      (
        await cdp.send('Page.captureScreenshot', {
          format: 'png',
          fromSurface: true,
          optimizeForSpeed: true,
        })
      ).data,
      'base64',
    );
    if (encoder && !encoder.stdin.write(png)) await once(encoder.stdin, 'drain');
    if (encoder && frame < fps * 10 && frame % 2 === 0) gifFrames.push(png);
    if (stills.has(frame))
      writeFileSync(join(dir, 'still-' + String(frame).padStart(4, '0') + '.png'), png);
    if (frame === 0) writeFileSync(join(dir, 'cover.png'), png);
  }
  if (encoder) {
    const closed = once(encoder, 'close');
    encoder.stdin.end();
    if ((await closed)[0] !== 0) throw new Error('Encoding failed');
    encoder = null;
  }
  checkpoint();
  console.table(manifest);
  if (!preview) {
    for (const name of [
      'idle',
      'sleep',
      'wake',
      'stretch',
      'rub',
      'sulk',
      'lift',
      'land',
      'pounce',
      'groom',
      'walk',
      'focus',
      'peek',
      'offer',
    ]) {
      if (!poses.has(name)) throw new Error('Missing pose: ' + name);
    }
    writeFileSync(join(dir, 'poses.json'), JSON.stringify(manifest, null, 2));
    renameSync(movie + '.tmp.mp4', movie);
    // Use the original PNG frames for the 2× phone preview to preserve palette colours.
    const gif = join(dir, 'preview.gif');
    execFileSync(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps / 2),
        '-vcodec',
        'png',
        '-i',
        '-',
        '-filter_complex',
        'scale=400:400:flags=neighbor,split[one][two];[one]palettegen=max_colors=128[pal];[two][pal]paletteuse=dither=none',
        '-loop',
        '0',
        gif + '.tmp.gif',
      ],
      { input: Buffer.concat(gifFrames) },
    );
    renameSync(gif + '.tmp.gif', gif);
  }
} finally {
  encoder?.kill();
  await browser.close();
}
