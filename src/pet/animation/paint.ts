import { changeSkin } from './handoff.ts';
import { drawSkin } from './skin.ts';
import { drawTail } from './tail.ts';
import { layer, palette, whiskers } from './layers.ts';
import { Raster } from './raster.ts';
import { paintFace } from './face.ts';
import { paintLeg, paintTail } from './joints.ts';
import { sample, origin, stageSize, ease, type Frame, type Rig } from '../motion.ts';

const cheeks = layer('face');
const hips = layer('body');
const shoulders = layer('shoulders');

// Pelvis is supported at the seat in rest and follows the shoulders with a
// delay when lifted. The white hind feet separate from the haunches in air.
function paintBody(dst: Raster, rig: Rig) {
  const { hip, hang, walk, doze, stretch } = rig;
  const scaleX = 1 - 0.38 * hang + 0.1 * doze - 0.08 * walk;
  const scaleY = 1 - 0.23 * hang - 0.29 * doze + 0.08 * stretch - 0.19 * walk;
  const hipY = hip.y + 4 * doze + 4 * stretch;
  for (let y = Math.floor(hipY - 49 * scaleY); y <= hipY + 19 * scaleY; y++) {
    const sy = Math.round((y - hipY) / scaleY + 95);
    const taper = 1 - 0.19 * hang * ease((sy - 88) / 21);
    const width = taper * scaleX;
    for (let x = Math.floor(hip.x - 40); x < hip.x + 48; x++) {
      const sx = Math.round((x - hip.x) / width + 56);
      let c = hips.read(sx, sy);
      if (c === '.') continue;
      if ((walk > 0.05 || hang > 0.05) && sy > 99 && (sx < 35 || sx > 67)) {
        if (sy > 105 && hang > 0.05) continue;
        if ('dqwmcWb'.includes(c)) c = sy > 106 ? 't' : 's';
      }
      dst.at(c, x, y);
    }
  }
  // The original folded arms hid this patch. Reveal a tuft of underfur
  // under the armpit when a single paw moves out of the way.
  if (rig.front[0].active !== rig.front[1].active && walk === 0 && hang === 0) {
    const left = rig.front[0].active;
    if (left) {
      dst.fill('t', 30, 88, 35, 93, 42, 95, 37, 96, 33, 95, 35, 97, 30, 95);
      dst.line('o', 40, 90, 42, 95, 44, 98);
      dst.fill('o', 39, 98, 45, 101, 45, 104, 42, 103, 42, 105);
    } else {
      dst.fill('s', 68, 90, 66, 99, 59, 106, 64, 104, 66, 105, 72, 97, 74, 89);
      dst.fill('t', 66, 103, 71, 91, 74, 88, 72, 97);
      dst.fill('a', 59, 91, 64, 87, 61, 95, 62, 94, 58, 99);
      dst.line('l', 63, 86, 63, 89, 61, 91);
    }
  }
  if (hang > 0.12 || walk > 0.12) {
    const x = hip.x,
      y = hipY;
    const h = hang + 0.92 * walk;
    dst.fill(
      'm',
      x - 15 * h,
      y - 17,
      x + 12 * h,
      y - 19,
      x + 11 * h,
      y + 4,
      x + 4 * h,
      y + 10,
      x - 6 * h,
      y + 9,
      x - 13 * h,
      y + 3,
    );
    dst.fill(
      'c',
      x - 9 * h,
      y - 14,
      x + 8 * h,
      y - 16,
      x + 6 * h,
      y + 3,
      x,
      y + 7,
      x - 9 * h,
      y + 1,
    );
  }
}

// Preserve both original, grounded white mittens. Detach only limbs that
// are bending, and keep the bib in front of the upper arms.
function paintChest(dst: Raster, rig: Rig) {
  const { chest, front, lift, doze, stretch } = rig;
  const dy = chest.y - 72;
  const bottom = 117 - 34 * lift;
  const start = Math.floor(48 + dy);
  for (let y = start; y <= bottom; y++) {
    // The shoulder line can compress as the head nestles between the paws.
    const f = ease((y - 76 - dy) / Math.max(10, bottom - 76 - dy));
    const sy = Math.round(y - dy * (1 - f) + 34 * lift * f);
    const tx = Math.round((chest.x - 51) * (1 - f));
    for (let x = 24; x <= 77; x++) {
      const left = x < 51;
      const c = shoulders.read(x, sy);
      if (c === '.') continue;
      const limb = left ? front[0] : front[1];
      if (limb.active && sy >= 80 && (left ? x <= 48 : x >= 56)) continue;
      if (sy > 86 && ((front[0].active && front[1].active) || rig.walk > 0.05)) continue;
      dst.at(c, x + tx, y);
    }
  }
  if (lift > 0.1 || stretch > 0.1 || doze > 0.1 || rig.walk > 0.1) {
    // The limbs cover the sides of this lighter bridge to the belly.
    const top = chest.y + 11;
    const bottomY = rig.hip.y;
    if (bottomY > top) {
      dst.fill(
        'm',
        chest.x - 6,
        top - 3,
        chest.x + 8,
        top - 3,
        rig.hip.x + 6,
        bottomY,
        rig.hip.x - 8,
        bottomY,
      );
      dst.fill(
        'c',
        chest.x - 4,
        top - 4,
        chest.x + 4,
        top - 4,
        rig.hip.x + 3,
        bottomY - 3,
        rig.hip.x - 6,
        bottomY - 1,
      );
    }
  }
}

function paintHead(dst: Raster, rig: Rig, f: Frame) {
  const art = layer('head');
  // Rotate the six line paths separately. A nearest-neighbour rotation of a
  // single-pixel diagonal can otherwise break it into disconnected segments.
  if (rig.tilt)
    for (let y = 42; y <= 59; y++)
      for (let x = 0; x < 80; x++) if (x <= 20 || x >= 57) art.at(cheeks.read(x, y), x, y);
  paintFace(art, f.pose, f.elapsed, f.time, f.playing, f.liftDuration);
  const r = (rig.tilt * Math.PI) / 180,
    cos = Math.cos(r),
    sin = Math.sin(r);
  const cx = Math.round(rig.head.x),
    cy = Math.round(rig.head.y);
  for (let y = -44; y <= 44; y++)
    for (let x = -50; x <= 50; x++) {
      const key = art.read(40 + cos * x + sin * y, 38 - sin * x + cos * y);
      if (key !== '.') dst.at(key, cx + x, cy + y);
    }
  if (rig.tilt)
    for (const path of whiskers) {
      const rotated = [];
      for (let i = 0; i < path.length; i += 2) {
        const x = path[i]! - 40,
          y = path[i + 1]! - 38;
        rotated.push(Math.round(cx + x * cos - y * sin), Math.round(cy + x * sin + y * cos));
      }
      dst.line('b', ...rotated);
    }
}

export function renderCat(frame: Frame, rig = sample(frame)) {
  const dst = new Raster(stageSize, origin.x, origin.y);
  if (rig.skeleton) {
    drawTail(dst, rig, rig.skeleton.tail);
    drawSkin(dst, rig);
    paintHead(dst, rig, frame);
    if (rig.handoff)
      changeSkin(dst, renderCat(frame, rig.handoff.previous), rig.handoff.t, rig.chest.x);
    return dst;
  }
  paintTail(dst, rig);
  paintBody(dst, rig);
  rig.rear.forEach((leg, i) => {
    if (leg.active) paintLeg(dst, leg, i === 0, true);
  });
  paintChest(dst, rig);
  rig.front.forEach((leg, i) => {
    if (leg.active) paintLeg(dst, leg, i === 0);
  });
  paintHead(dst, rig, frame);
  rig.front.forEach((leg, i) => {
    if (leg.near) paintLeg(dst, leg, i === 0, false, true);
  });
  return dst;
}
const colors = new Uint8ClampedArray(256 * 4);
for (const [key, hex] of Object.entries(palette)) {
  const n = parseInt(hex, 16);
  colors.set([n >>> 16, (n >>> 8) & 255, n & 255, 255], key.charCodeAt(0) * 4);
}
export function rgba(art: Raster, out: Uint8ClampedArray) {
  const lut = new Uint32Array(colors.buffer);
  const pixels = new Uint32Array(out.buffer, out.byteOffset, out.length / 4);
  for (let i = 0; i < art.data.length; i++) pixels[i] = lut[art.data[i]!]!;
}
