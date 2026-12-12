import type { Pose } from '../contracts.ts';
import { durations } from '../behavior.ts';
import { lickAt, pulse, ramp, toyAt } from '../motion.ts';
import { layer } from './layers.ts';
import type { Raster } from './raster.ts';

// Local coordinates of the approved head, before its placement in the 128px master.
const face = layer('face');
const bare = layer('bare');
const ears = layer('ears');
const eyes = [
  { x: 20, y: 33, right: false },
  { x: 45, y: 36, right: true },
];

// The pinna pivots behind the cheek. Sample backwards, so a rotating ear never
// leaves pinholes. Preserve the original foreground including the ear tufts.
function swivel(out: Raster, right: boolean, degrees: number) {
  if (Math.abs(degrees) < 1) return;
  const angle = ((right ? 1 : -1) * degrees * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const cx = right ? 61 : 23;
  const cy = right ? 27 : 24;
  for (let y = 0; y <= 38; y++) {
    for (let x = right ? 40 : 0; x < (right ? 80 : 40); x++) {
      if (face.read(x, y) !== '.') continue;
      const u = Math.round(cx + (x - cx) * cos + (y - cy) * sin);
      const v = Math.round(cy - (x - cx) * sin + (y - cy) * cos);
      const sameEar = right ? u >= 40 : u < 40;
      out.at(sameEar ? ears.read(u, v) : '.', x, y);
    }
  }
}

// Move only the pupil and reflection in the original amber rim.
function look(out: Raster, x: number, y: number, dx: number, dy: number) {
  if (!dx && !dy) return;
  for (let j = 2; j < 10; j++) {
    for (let i = 1; i < 12; i++) {
      const original = face.read(x + i, y + j);
      if (!'nWgyj'.includes(original) && !(original === 'e' && j < 4)) continue;
      const source = face.read(x + i - dx, y + j - dy);
      const color =
        'nW'.includes(source) || (source === 'e' && j - dy < 4) ? source : j < 5 ? 'g' : 'y';
      out.at(color, x + i, y + j);
    }
  }
}

// Close over the iris instead of shrinking the eyeball. Each lid meets the
// other at its own arc, relaxed in sleep and lifted by the cheeks during a rub.
function eyelid(out: Raster, x: number, y: number, shut: number, happy: boolean, tilt: number) {
  if (shut < 0.05) return;
  for (let i = 0; i <= 12; i++) {
    const side = (i - 6) / 6;
    const arc = Math.round(2 * side * side);
    const meeting = happy ? 5 + arc : 7 - arc;
    const edge = (1 - shut) * arc;
    const upper = Math.round((meeting + side * tilt) * shut + edge);
    const lower = 11 - Math.round((11 - meeting) * shut + edge);
    for (let j = 0; j <= 12; j++) {
      if (j <= upper || j >= lower) out.at(bare.read(x + i, y + j), x + i, y + j);
    }
    if (upper > 0) {
      out.at('b', x + i, y + upper);
      if (i > 0 && i < 12) out.at('n', x + i, y + upper - 1);
    }
    if (lower > upper && i >= 2 && i <= 10) out.at('b', x + i, y + lower);
  }
}

function lick(out: Raster, phase: number) {
  const length = Math.round(phase * 6);
  if (!length) return;
  let x = 37;
  for (let i = 0; i < length; i++) {
    if (i === 3) x++;
    out.span('v', 54 + i, x - 2, x + 2);
    out.span(i < 2 ? 'p' : 'f', 54 + i, x - 1, x + 1);
  }
  out.span('v', 54 + length, x - 1, x + 1);
  out.at('z', x + 1, 53 + length);
}

// Hand-pixelled frames share the two upper lip curves. A lift parts the
// lips briefly, while a full stretch opens into a deeper yawn.
const mouths = [
  '',
  '..bbb.. ...b...',
  '..bnb.. ..bvb.. ...b...',
  '.bbnbb. .bnnnb. .bvpvb. ..bbb..',
  '.bbnbb. bnnnnnb bnnnnnb .bvppb. ..bbb..',
  '.bbnbb. bnnnnnb bnnnnnb bnvvvnb .bpppb. ..bbb..',
];

function openMouth(out: Raster, phase: number) {
  const art = mouths[Math.round(phase * 5)];
  if (art) out.stamp(34, 53, art);
}

export function paintFace(
  out: Raster,
  pose: Pose,
  ms: number,
  time: number,
  playing: boolean,
  held = 0,
): void {
  const is = (p: Pose) => Number(pose === p);
  const nap = is('sleep') * ramp(ms, 0, 680) + is('wake') * (1 - ramp(ms, 210, 1110));
  const rub = is('rub') * pulse(ms, 20, 240, 850, 1220);
  const stretch = is('stretch') * pulse(ms, 50, 350, 890, 1300);
  const sulk = is('sulk') * pulse(ms, 0, 160, 720, 1080);
  const groom = is('groom') * pulse(ms, 220, 570, 2200, 2640);
  const lift =
    is('lift') * ramp(ms, 0, 220) + is('land') * ramp(held, 0, 220) * (1 - ramp(ms, 0, 260));
  const focus = is('focus') * ramp(ms, 0, 490) + is('peek') * (1 - pulse(ms, 0, 240, 950, 1350));
  const listening = is('offer') * pulse(ms, 0, 220, 990, 1500);
  const toy = pose === 'pounce' || (playing && pose === 'idle');
  const rest = 11 * nap + 24 * sulk + 8 * rub + 7 * stretch + 9 * lift - 5 * listening;
  const twitch = (t: number) => pulse(t, 0, 95, 145, 330) - 0.36 * pulse(t, 260, 380, 430, 590);
  swivel(out, false, rest + 9 * twitch((time % 6300) - 1770) - (toy ? 7 : 0));
  swivel(out, true, rest + 7 * twitch((time % 7700) - 3620) + groom * 7);

  // Look down at the stationary toy and lift the pupils as it bounces.
  const risen = pose === 'pounce' && toyAt(ms).y < toyAt(0).y - 8;
  const walking = pose === 'walk' ? Math.round(Math.cos((ms * 2 * Math.PI) / durations.walk)) : 0;
  const glancingUp = listening > 0.3 || pose === 'peek';
  const dx = toy ? -2 : walking;
  const dy = toy ? (risen ? 1 : 2) : glancingUp ? -1 : 0;
  const mayBlink =
    pose === 'idle' ||
    pose === 'focus' ||
    pose === 'walk' ||
    (pose === 'lift' && ms > 1000) ||
    (pose === 'land' && held > 1000);
  const blink = mayBlink ? pulse(time % 4310, 1020, 1120, 1210, 1360) : 0;
  const squeeze = Math.max(rub, stretch, groom);
  const close = Math.max(
    squeeze,
    0.45 * focus,
    0.55 * sulk,
    is('land') * ramp(held, 0, 165) * pulse(ms, 0, 100, 175, 380),
    blink,
  );
  for (const { x, y, right } of eyes) {
    let shut = close;
    if (pose === 'sleep') shut = nap;
    if (pose === 'wake') shut = 1 - (right ? ramp(ms, 555, 1050) : ramp(ms, 180, 600));
    look(out, x, y, dx, dy);
    eyelid(out, x, y, shut, squeeze > 0.5, sulk * (right ? -3 : 3));
  }

  if (pose === 'groom') lick(out, lickAt(ms));
  if (pose === 'stretch') openMouth(out, pulse(ms, 180, 510, 725, 1140));
  if (pose === 'land')
    openMouth(out, 0.6 * pulse(held, 70, 180, 570, 880) * (1 - ramp(ms, 0, 110)));
  if (pose === 'lift') openMouth(out, 0.6 * pulse(ms, 70, 180, 570, 880));
}
