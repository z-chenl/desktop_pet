// From the repository root: node --import tsx scripts/record-motion-r2.mjs /tmp/orange-review
// Requires Node 24, git, tar, FFmpeg (librsvg, libx264) and a Chinese font.
// The two players receive identical cues and window positions. Only the
// presentation stage, labels and rig overlay are added outside the app.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const baseline = '329dcec438c79e4ab69f4d1ac1e7cf47c0ae1c97';
const out = resolve(process.argv[2] ?? 'demo-r2');
const temp = mkdtempSync(join(tmpdir(), 'tabby-reel-'));
const width = 200,
  height = 184;
const fps = 60,
  end = 10 * fps;
const lift = 288,
  release = 516;
const shots = [
  ['拍球', 60, 135],
  ['提起', 285, 330],
  ['落地', 507, 561],
];
const cues = new Map([
  [36, 'play'],
  [72, 'pounce'],
  [168, 'pounce'],
  [246, 'close'],
  [lift, 'lift'],
  [release, 'land'],
]);
const ffmpeg = (args, input) =>
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
    input,
    maxBuffer: 16 * 1024 * 1024,
  });

// A small pixel-art windowsill. Leave the edges free for lateral travel.
function svg(w, h, body) {
  const file = join(temp, 'stage.svg');
  writeFileSync(
    file,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" shape-rendering="crispEdges">${body}</svg>`,
  );
  const pixels = ffmpeg(['-i', file, '-frames:v', '1', '-pix_fmt', 'rgba', '-f', 'rawvideo', '-']);
  assert.equal(pixels.length, w * h * 4);
  return pixels;
}
function windowsill() {
  return svg(
    width,
    height,
    `
    <rect width="200" height="184" fill="#e5f4ee"/>
    <path fill="#f0f8ec" d="M0 59H200V120H0Z"/>
    <path fill="#f7fbef" d="M0 96H200V120H0ZM110 0H132L57 119H35ZM149 0H157L82 119H74Z"/>
    <path fill="#d4ecde" d="M0 109H5V101H13V96H21V99H26V105H36V109H47V115H55V120H0Z M200 91H196V87H187V91H181V98H172V109H160V112H154V116H138V120H200Z"/>
    <path fill="#bddfce" d="M0 116H10V111H16V109H25V112H43V119H53V120H0Z M200 105H188V101H183V105H180V108H171V115H163V120H200Z"/>
    <path fill="#d9eae0" d="M0 27H200V33H0ZM32 0H38V120H32ZM162 0H168V120H162Z"/>
    <path fill="#fffdf1" d="M0 28H200V31H0ZM33 0H36V120H33ZM163 0H166V120H163Z"/>
    <path fill="#c8dfd3" d="M0 119H200V129H0Z"/>
    <path fill="#fff7df" d="M0 120H200V126H0Z"/>
    <path fill="#ffe9cd" d="M0 129H200V184H0Z"/>
    <path fill="#fff0d9" d="M0 129H37L0 163ZM43 129H105L42 184H0V169ZM111 129H173L112 184H50Z"/>
    <path fill="#f8d9b6" d="M0 130H200V131H0ZM0 147H12V148H0ZM18 147H23V148H18ZM171 142H196V143H171ZM14 173H40V174H14ZM152 166H175V167H152ZM178 166H182V167H178Z"/>
    <path fill="#fff6dc" d="M0 177H200V178H0Z"/>
    <path fill="#efcba8" d="M0 178H200V180H0Z"/>
    <path fill="#e5bb9b" d="M0 180H200V184H0Z"/>
  `,
  );
}

function label(text, bg, w = 76) {
  return svg(
    w,
    36,
    `<rect width="${w}" height="36" rx="8" fill="${bg}"/>
  <text x="${w / 2}" y="26" text-anchor="middle" font-family="Noto Sans CJK SC, sans-serif" font-weight="bold" font-size="22" fill="#fffdf5">${text}</text>`,
  );
}

function blit(dst, stride, img, w, x, y) {
  const offset = y * stride + x;
  for (let i = 0; i < img.length; i += 4) {
    const alpha = img[i + 3];
    if (!alpha) continue;
    const k = i / 4;
    const j = (offset + (k % w) + Math.floor(k / w) * stride) * 4;
    for (let c = 0; c < 3; c++)
      dst[j + c] = Math.round(dst[j + c] + ((img[i + c] - dst[j + c]) * alpha) / 255);
  }
}

function shadow(dst, x, y, rx, ry, opacity) {
  for (let v = -ry; v <= ry; v++)
    for (let u = -rx; u <= rx; u++) {
      const d = (u / rx) ** 2 + (v / ry) ** 2;
      if (d > 1) continue;
      const j = 4 * ((y + v) * width + x + u);
      const a = opacity * (d < 0.68 ? 1 : 0.52);
      for (const [c, col] of [153, 76, 50].entries())
        dst[j + c] = Math.round((1 - a) * dst[j + c] + a * col);
    }
}

function debugBoard(sprite, rig, origin, x, y, toy) {
  const stage = Buffer.alloc(width * height * 4, Buffer.from([26, 45, 55, 255]));
  for (let j = 0; j < height; j += 8)
    for (let i = 0; i < width; i += 8) stage[(j * width + i) * 4 + 1] = 76;
  for (let i = 0; i < sprite.length; i += 4) {
    if (!sprite[i + 3]) continue;
    const k = i / 4,
      j = 4 * ((y + Math.floor(k / 160)) * width + x + (k % 160));
    const s = Math.round(sprite[i + 1] / 10);
    stage[j] = 51 + s;
    stage[j + 1] = 80 + s;
    stage[j + 2] = 88 + s;
  }
  const point = (p) => [Math.round(x + origin.x + p.x), Math.round(y + origin.y + p.y)];
  const dot = (x, y, r, col) => {
    for (let dx = -r; dx <= r; dx++)
      for (let dy = -r; dy <= r; dy++)
        if (dx * dx + dy * dy <= r * r) stage.writeUInt32BE(col, 4 * ((y + dy) * width + x + dx));
  };
  function chain(nodes, color) {
    const points = nodes.map(point);
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [c, d] = points[i],
        n = Math.max(1, Math.abs(a - c), Math.abs(b - d));
      for (let k = 0; k <= n; k++)
        dot(Math.round(a + ((c - a) * k) / n), Math.round(b + ((d - b) * k) / n), 0, color);
    }
    for (const [a, b] of points) {
      dot(a, b, 2, 0x192b37ff);
      dot(a, b, 1, color);
    }
  }
  if (toy) {
    const cx = x + Math.round(toy.x),
      cy = y + Math.round(toy.y);
    // The geometric contact target on the same pixel grid as the foreground.
    for (let j = -toy.radius; j <= toy.radius; j++)
      for (let i = -toy.radius; i <= toy.radius; i++)
        if (Math.round(Math.hypot(i, j)) === toy.radius) dot(cx + i, cy + j, 0, 0x68c1c4ff);
    dot(cx, cy, 1, 0x68c1c4ff);
  }
  const { skeleton, hip, chest, head, front, rear } = rig;
  chain([hip, ...skeleton.tail], 0xdbb3ffff);
  chain([head, skeleton.neck, chest, skeleton.waist, hip], 0xffe7a1ff);
  for (const leg of rear) chain([hip, leg.root, leg.joint, leg.wrist, leg.paw], 0x7eeee1ff);
  front.forEach((leg, i) =>
    chain([chest, skeleton.scapula[i], leg.root, leg.joint, leg.wrist, leg.paw], 0xffac82ff),
  );
  return stage;
}

async function player(root) {
  const source = (path) => import(pathToFileURL(join(root, 'src/pet', path)).href);
  const { CatBehavior, frameRate } = await source('behavior.ts');
  const { MotionPlayer } = await source('animation/transition.ts');
  const { renderCat, rgba } = await source('animation/paint.ts');
  const { DragSway, toyAt, origin, stageSize } = await source('motion.ts');
  assert.equal(stageSize, 160);
  const brain = new CatBehavior(0),
    animator = new MotionPlayer(),
    swing = new DragSway();
  const ball = readFileSync(join(root, 'src/pet/Surface.vue'), 'utf8').match(
    /<svg viewBox="0 0 24 24" shape-rendering=[\s\S]*?<\/svg>/,
  )[0];
  const yarn = new Map();
  let next = 0,
    rig,
    toy,
    sprite;
  return (frame, x, y, background, debug) => {
    const time = (1000 * frame) / fps;
    const cue = cues.get(frame);
    if (cue === 'pounce') brain.pounce(time);
    else if (cue === 'close') brain.closeToy(time);
    else if (cue) brain.cue(cue, time);
    if (cue || frame >= next) {
      brain.advance(time);
      const { pose, playing, liftDuration, since } = brain;
      const elapsed = time - since;
      const f = {
        time,
        pose,
        elapsed,
        playing,
        liftDuration,
        sway: swing.sample(pose, time, 2 * x),
      };
      rig = animator.next(f);
      sprite = new Uint8ClampedArray(stageSize ** 2 * 4);
      rgba(renderCat(f, rig), sprite);
      toy = playing ? toyAt(pose === 'pounce' ? elapsed : 0) : null;
      next = frame + fps / frameRate(pose, playing);
    }
    const board = Buffer.from(background);
    shadow(board, x + 77, 163, Math.round(60 - 1.7 * (10 - y)), 7, (0.24 * (y + 1)) / 11);
    for (let i = 0; i < sprite.length; i += 4) {
      if (!sprite[i + 3]) continue;
      const k = i / 4;
      const px = (k % 160) + x,
        py = Math.floor(k / 160) + y;
      assert.ok(px >= 0 && px < width && py >= 0 && py < height, 'Cropped sprite');
      assert.ok(py >= 24 || (px >= 44 && px < 151), 'Label overlaps a sprite');
    }
    blit(board, width, sprite, 160, x, y);
    if (toy) {
      const side = 2 * toy.radius,
        bx = x + Math.round(toy.x),
        by = y + Math.round(toy.y);
      if (!yarn.has(toy.angle))
        yarn.set(
          toy.angle,
          svg(
            side,
            side,
            ball.replace(/:transform="[^"]+"/, `transform="rotate(${toy.angle} 12 12)"`),
          ),
        );
      shadow(board, bx, 162, 12, 2, 0.1 + 0.006 * (by - 130));
      blit(board, width, yarn.get(toy.angle), side, bx - toy.radius, by - toy.radius);
    }
    return { board, joints: debug ? debugBoard(sprite, rig, origin, x, y, toy) : null };
  };
}

// Duplicate logical pixels exactly before rendering the small caption chips.
function panel(image, tag, speed) {
  const line = 2 * width * 4;
  const out = Buffer.alloc(line * 2 * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = image.readUInt32LE(4 * (y * width + x));
      const index = y * 2 * line + x * 8;
      out.writeUInt32LE(pixel, index);
      out.writeUInt32LE(pixel, index + 4);
    }
    out.copy(out, (2 * y + 1) * line, y * 2 * line, (2 * y + 1) * line);
  }
  blit(out, 2 * width, tag, 76, 12, 12);
  if (speed) blit(out, 2 * width, speed, 86, 2 * width - 98, 12);
  return out;
}
function movie(filename, frames, rate, pair = false) {
  const shape = pair ? `${2 * width}x${4 * height}` : `${width}x${height}`;
  const scale = pair ? 'null' : 'scale=400:368:flags=neighbor';
  const codec = filename.endsWith('.mp4')
    ? [
        '-vf',
        'scale=800:736:flags=neighbor',
        '-c:v',
        'libx264',
        '-threads',
        '3',
        '-crf',
        '16',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
      ]
    : [
        '-filter_complex',
        `${scale},split[a][b];[a]palettegen[pal];[b][pal]paletteuse=dither=none`,
        '-loop',
        '0',
      ];
  ffmpeg(
    [
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      shape,
      '-r',
      String(rate),
      '-i',
      '-',
      '-an',
      ...codec,
      join(out, filename),
    ],
    Buffer.concat(frames),
  );
}

mkdirSync(out, { recursive: true });
try {
  const archive = execFileSync('git', ['archive', baseline, 'package.json', 'src/pet'], {
    maxBuffer: 8 * 1024 * 1024,
  });
  execFileSync('tar', ['-x', '-C', temp], { input: archive });
  const before = await player(temp),
    after = await player(process.cwd());
  const backdrop = windowsill();
  const old = label('旧版', '#755653'),
    current = label('新版', '#126c64');
  const bones = label('骨架', '#416075'),
    speed = label('0.25×', '#765236', 86);
  const labels = shots.map(([name]) => label(name, '#126c64'));
  const normal = [],
    comparison = [],
    slow = [];
  for (let frame = 0; frame < end; frame++) {
    const ease = (start, stop) =>
      0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, (frame - start) / (stop - start))));
    const x = 19 + Math.round(22 * ease(310, 354) - 33 * ease(369, 416) + 11 * ease(430, 471));
    const y = 10 - Math.round(8 * (ease(lift, lift + 24) - ease(release, release + 8)));
    const shot = shots.findIndex(([, start, stop]) => frame >= start && frame < stop);
    const a = before(frame, x, y, backdrop);
    const b = after(frame, x, y, backdrop, shot !== -1);
    normal.push(b.board);
    if (frame % 2 === 0) comparison.push(panel(a.board, old), panel(b.board, current));
    if (b.joints) slow.push(panel(b.board, labels[shot], speed), panel(b.joints, bones));
  }
  movie('motion.mp4', normal, fps);
  movie(
    'motion.gif',
    normal.filter((_, i) => i % 2 === 0),
    fps / 2,
  );
  movie('compare.gif', comparison, fps / 2, true);
  movie('joints.gif', slow, fps / 4, true);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
