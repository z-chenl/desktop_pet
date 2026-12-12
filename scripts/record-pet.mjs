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
const size = 720;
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

// Presentation-only scenery. Capture the actual Surface at 2x display scale.
// Keep the timer icon, ball and heart. Hide copy and the text-only stow control.
const scene = `<!doctype html>
<meta charset="utf-8">
<style>
${css}
html,body { margin:0; overflow:hidden; }
#pet { position:absolute; width:278px; height:252px; left:82px; top:72px; transform-origin:0 0; }
#pet .speech,#pet .stow,#pet .paper b { display:none!important; }
#pet .ball,#pet .paper { filter:drop-shadow(1px 3px 1px #7e493734); }
#pet .cat { filter:drop-shadow(0 3px 1px #8f57251f); }
#shadow {position:absolute; width:470px; height:66px; left:138px; top:511px;
background:radial-gradient(ellipse closest-side, #98522c63, #b5653847 66%, transparent);}
#room {position:absolute; inset:0; }
</style>
<svg id="room" viewBox="0 0 720 720" width="720" height="720">
<defs>
  <linearGradient id="sky" x2="0" y2="1">
    <stop stop-color="#9fd5d5"/><stop offset=".6" stop-color="#e3efcf"/><stop offset="1" stop-color="#fff4d5"/>
  </linearGradient>
  <linearGradient id="desk" x2="0" y2="1">
    <stop stop-color="#eab68a"/><stop offset=".38" stop-color="#f7d2a1"/><stop offset="1" stop-color="#ffdeb2"/>
  </linearGradient>
  <linearGradient id="paint">
    <stop stop-color="#f9b67b"/><stop offset=".53" stop-color="#f49877"/><stop offset="1" stop-color="#c27463"/>
  </linearGradient>
  <linearGradient id="leaf" x1="0" y1="0" x2="1" y2=".8">
    <stop stop-color="#9ebf78"/><stop offset="1" stop-color="#548a73"/>
  </linearGradient>
  <linearGradient id="trim" x1="0" y1="0" x2="0" y2="1">
    <stop stop-color="#fff9ed"/><stop offset=".23" stop-color="#fff3d3"/><stop offset=".26" stop-color="#e8bf91"/><stop offset="1" stop-color="#ffe0ad"/>
  </linearGradient>
  <radialGradient id="sun"><stop stop-color="#fffee4"/><stop offset="1" stop-color="#fff5ae" stop-opacity="0"/></radialGradient>
  <filter id="far" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7"/></filter>
  <filter id="near" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.4"/></filter>
  <path id="sprig" d="M0 0 C-13-33 -69-84 -112-61 C-102-21 -65 18 0 0" fill="url(#leaf)"/>
</defs>
<rect width="720" height="720" fill="url(#sky)"/>
<g filter="url(#far)">
 <g fill="#fffdf0" opacity=".82">
  <path d="M-43 133C-24 91 16 86 65 99Q100 34 156 64Q177 75 185 103Q232 92 281 137Z"/>
  <path d="M447 154Q499 118 535 129Q555 82 611 92Q665 95 675 126Q748 112 782 161Z"/>
 </g>
 <path d="M-35 130Q17 116 35 169Q103 136 122 186Q178 171 198 230Q317 173 398 255Q435 226 491 235Q498 196 548 194Q567 134 649 157Q702 103 774 123V387H-40" fill="#c1d896"/>
 <path d="M-64 198Q12 149 66 221Q150 202 176 294Q239 248 329 284Q421 250 493 286Q505 215 591 223Q630 162 677 192Q710 177 762 197V378H-64" fill="#99c596"/>
 <g fill="#fffdca" opacity=".8">
  <circle cx="211" cy="233" r="12"/><circle cx="583" cy="180" r="19"/><circle cx="551" cy="132" r="8"/>
  <circle cx="64" cy="194" r="22"/><circle cx="134" cy="245" r="14"/><circle cx="691" cy="236" r="26"/>
 </g>
</g>
<g filter="url(#near)">
 <path d="M96-20H129V353H96ZM601-20H633V353H601Z" fill="#dfc99d"/>
 <path d="M103-20H128V353H103ZM600-20H625V353H600Z" fill="#fff6da"/>
 <path d="M128-20V332M600-20V332" stroke="#fffef3" stroke-width="6"/>
 <rect x="-12" y="309" width="750" height="68" fill="url(#trim)"/>
 <path d="M-8 368H732" stroke="#cb966e" stroke-width="9"/>
</g>
<rect y="370" width="720" height="350" fill="url(#desk)"/>
<g fill="none" stroke="#b57e52" opacity=".20" stroke-linecap="round">
 <path stroke-width="2" d="M0 448H720M0 571H720"/>
 <path stroke-width="3" d="M18 482Q29 486 128 484M81 492L166 491M534 526Q641 522 694 524M486 641L550 642M9 613Q88 619 227 613M93 626L187 625M313 687H442"/>
</g>
<g filter="url(#far)" fill="#ffefbe" opacity=".62">
 <path d="M186 365H601L202 746H-238Z"/><path d="M631 365H793L446 727H262Z"/>
</g>
<g filter="url(#near)">
 <ellipse cx="55" cy="437" rx="127" ry="16" fill="#a36448" opacity=".25"/>
 <g transform="translate(-60 380) rotate(5)">
  <rect width="204" height="48" rx="8" fill="#669586"/>
  <path d="M8 8H195V40H8Z" fill="#ffecc6"/>
  <path d="M12 16H186M12 26H183" stroke="#e6c195" stroke-width="2"/>
  <path d="M127 18H149V57L137 50L127 57Z" fill="#e48e64"/>
 </g>
 <g transform="translate(-60 357) rotate(-4)">
  <rect width="187" height="35" rx="7" fill="#d99269"/>
  <rect y="7" width="177" height="21" rx="4" fill="#ffefd6"/>
 </g>
 <g transform="translate(675 322)">
  <ellipse cy="118" rx="89" ry="15" fill="#a36448" opacity=".24"/>
  <path d="M-5 19Q-7-128 41-195M-5 9Q-19-79-73-104M-6-8Q10-60 57-85" stroke="#6a8c65" stroke-width="8" fill="none"/>
  <use href="#sprig" transform="translate(4 -91) rotate(37) scale(.92)"/>
  <use href="#sprig" transform="translate(-21 -58) rotate(-15) scale(.84)"/>
  <use href="#sprig" transform="translate(24 -49) scale(-.88 .88) rotate(9)"/>
  <use href="#sprig" transform="translate(27 -163) scale(-.99 .99) rotate(20)"/>
  <use href="#sprig" transform="translate(-8 -7) rotate(-26) scale(.67)"/>
  <path d="M-68 8L-53 99Q-51 121 0 121Q55 121 56 96L71 8Z" fill="url(#paint)"/>
  <rect x="-76" y="-5" width="154" height="32" rx="12" fill="#e59369"/>
  <path d="M-65 3H-4" stroke="#fdbd8c" stroke-width="6" stroke-linecap="round"/>
  <path d="M-50 45L-45 84" stroke="#ffcf9f" opacity=".72" stroke-width="9" stroke-linecap="round"/>
 </g>
</g>
<circle cx="163" cy="45" r="264" fill="url(#sun)" opacity=".71"/>
<g fill="#fffdeb" id="dust"></g>
<g filter="url(#far)">
 <use href="#sprig" transform="translate(-31 740) scale(-1.5 1.5) rotate(-13)"/>
 <use href="#sprig" transform="translate(-10 741) scale(-1.5 1.5) rotate(36)"/>
 <use href="#sprig" transform="translate(747 773) scale(1.62 1.46) rotate(3)"/>
</g>
</svg>
<div id="shadow"></div>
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
  advance(83300);
  const events = [
    [5500, cue('pet')],
    [9200, cue('pet')],
    [10400, cue('pet')],
    [11600, cue('pet')],
    [13800, cue('lift')],
    [16400, cue('land')],
    [17600, cue('play')],
    [18900, click('.ball')],
    [21100, click('.ball')],
    [22900, click('.ball')],
    [24200, click('.stow')],
    [26000, cue('lift')],
    [28500, cue('land')],
    [30300, () => advance(10000)],
    [35200, () => advance(15000)],
    [42300, () => surface({ ...timer, due: Date.now() + 60000 })],
    [45400, cue('pet')],
    [
      49300,
      () => {
        advance(53000);
        surface({ ...timer, phase: 'due' });
        cue('alarm')();
      },
    ],
    [51200, () => surface()],
    [52600, cue('pet')],
    [54200, () => advance(22800)],
  ];
  const ease = (u) => u * u * (3 - 2 * u);
  const clamp = (t) => Math.min(1, Math.max(0, t));
  const dust = Array.from({ length: 14 }, (_, i) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    node.setAttribute('r', 1.3 + ((i * 7) % 4));
    document.querySelector('#dust').append(node);
    return node;
  });
  let previous = 0;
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
    const out = clamp((t - 13800) / 2600);
    const back = clamp((t - 26000) / 2500);
    const height = Math.sin(Math.PI * out) + Math.sin(Math.PI * back);
    const x =
      53 * (ease(out) - ease(back)) -
      80 * Math.sin(out * Math.PI * 2) +
      65 * Math.sin(back * Math.PI * 2);
    const y = -103 * height;
    document.querySelector('#pet').style.transform = 'translate(' + x + 'px,' + y + 'px) scale(2)';
    const shadow = document.querySelector('#shadow');
    shadow.style.opacity = 1 - 0.62 * height;
    shadow.style.transform = 'translateX(' + x + 'px) scale(' + (1 - 0.35 * height) + ')';
    dust.forEach((dot, i) => {
      const phase = ((t * ((i % 3) + 3)) / 60000 + i * 1.83) * Math.PI * 2;
      dot.setAttribute('cx', 28 + ((i * 79) % 645) + Math.cos(phase) * 28);
      dot.setAttribute('cy', 28 + ((i * 47) % 293) + Math.sin(phase) * 25);
      dot.setAttribute('opacity', 0.33 + 0.3 * Math.sin(phase));
    });
    if (document.body.innerText.trim()) throw new Error('Unexpected text on stage');
    return document.querySelector('.cat').dataset.pose;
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
    [0, 3, 6, 7.4, 9.7, 12, 15.1, 16.5, 19.3, 32.4, 38.6, 44, 46, 49.9, 53.1, 56, 59.9].map((t) =>
      Math.round(t * fps),
    ),
  );
  const movie = join(dir, 'Orange-Cat-M1-demo.mp4');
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
  for (let frame = 0; frame < 60 * fps; frame++) {
    if (frame % (fps * 3) === 0) {
      checkpoint();
      console.log('Recording', frame / fps, 's');
    }
    if (preview && !stills.has(frame)) continue;
    const pose = await page.evaluate((t) => window.render(t), (frame * 1000) / fps);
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
  }
} finally {
  encoder?.kill();
  await browser.close();
}
