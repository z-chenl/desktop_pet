import type { Rig } from '../motion.ts';
import { solveLeg, type Leg } from './rig.ts';
import { layer } from './layers.ts';
import { Raster } from './raster.ts';

type Vertex = { x: number; y: number; u: number; v: number };
const blend = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (a: number) => Math.min(1, Math.max(0, a));
const smooth = (a: number) => {
  const t = clamp(a);
  return t * t * (3 - 2 * t);
};
const hips = layer('body');
const bib = layer('shoulders');

// All coordinates stay fractional until this final nearest-palette sample.
// Adjacent triangles share endpoints so no cracks appear between scan lines.
function triangle(dst: Raster, tex: Raster, a: Vertex, b: Vertex, c: Vertex) {
  const bx = b.x - a.x,
    by = b.y - a.y,
    cx = c.x - a.x,
    cy = c.y - a.y;
  const det = bx * cy - by * cx;
  if (Math.abs(det) < 1e-5) return;
  const minX = Math.ceil(Math.min(a.x, b.x, c.x)),
    maxX = Math.floor(Math.max(a.x, b.x, c.x));
  const maxY = Math.floor(Math.max(a.y, b.y, c.y));
  for (let y = Math.ceil(Math.min(a.y, b.y, c.y)); y <= maxY; y++) {
    const v = y - a.y;
    for (let x = minX; x <= maxX; x++) {
      const u = x - a.x;
      const j = (u * cy - v * cx) / det,
        k = (v * bx - u * by) / det;
      if (j < -1e-7 || k < -1e-7 || j + k > 1.0000001) continue;
      const p = tex.read(
        a.u + (b.u - a.u) * j + (c.u - a.u) * k,
        a.v + (b.v - a.v) * j + (c.v - a.v) * k,
      );
      if (p !== '.') dst.at(p, x, y);
    }
  }
}
type Section = [number, number, number, number?, number?]; // material y, live x/y, width, tilt
function strip(dst: Raster, tex: Raster, center: number, radius: number, rows: Section[]) {
  let prev: Vertex[] | undefined;
  for (const [v, x, y, width = 1, turn = 0] of rows) {
    const row = [-radius, radius].map((d) => ({
      u: center + d,
      v,
      x: x + d * width * Math.cos(turn),
      y: y + d * width * Math.sin(turn),
    }));
    if (prev) {
      triangle(dst, tex, prev[0]!, prev[1]!, row[0]!);
      triangle(dst, tex, row[0]!, prev[1]!, row[1]!);
    }
    prev = row;
  }
}

// The four skins are cut from the approved drawing once at load time. The
// chest, undercoat and folded toes stay separate even when the cat sits still.
const fore = [new Raster(), new Raster()] as const;
const hind = [new Raster(), new Raster()] as const;
// The hind feet are partly hidden behind the forelegs in the bind drawing.
// Trace the visible socks separately, keeping a full lower leg behind them.
const toes = [
  [
    [25, 27],
    [23, 30],
    [21, 31],
    [21, 31],
    [22, 32],
    [22, 33],
    [23, 33],
    [24, 34],
    [25, 33],
    [27, 33],
  ],
  [
    [75, 79],
    [73, 81],
    [71, 82],
    [70, 83],
    [69, 83],
    [69, 84],
    [69, 84],
    [69, 83],
    [69, 83],
    [69, 83],
    [69, 81],
    [69, 81],
    [69, 75],
  ],
] as const;
const coat = layer('body');
const chest = layer('shoulders');
for (let y = 64; y < 119; y++)
  for (let x = 18; x <= 96; x++) {
    const i = x < 51 ? 0 : 1;
    if (y >= 69 && (x <= 48 || x >= 56)) {
      fore[i].at(bib.read(x, y), x, y);
      if (y >= 80) chest.at('.', x, y);
    }
    const sock = toes[i][y - 101];
    if (sock && x >= sock[0] && x <= sock[1]) {
      const c = hips.read(x, y);
      hind[i].at(c, x, y);
      if (!'.bk'.includes(c)) coat.at(y > 107 ? 't' : i === 0 ? 's' : 'o', x, y);
    }
  }
// White underfur and armpit shadows were previously hidden by the arms.
coat.fill('t', 32, 86, 41, 92, 45, 99, 42, 98, 43, 102, 38, 99, 34, 93);
coat.fill('s', 37, 86, 48, 90, 47, 100, 43, 96, 43, 98, 38, 95);
coat.fill('d', 45, 92, 52, 95, 59, 91, 57, 99, 49, 103, 44, 99);
coat.fill('m', 46, 93, 51, 95, 58, 92, 55, 98, 52, 97, 50, 100, 48, 96);
coat.fill('s', 59, 86, 67, 84, 67, 97, 63, 100, 64, 96, 59, 98);
coat.fill('t', 65, 95, 68, 92, 66, 100, 61, 104, 62, 100);
for (let y = 65; y < 113; y++)
  for (let x = 19; x <= 95; x++) {
    // Only reveal the new tufts where an arm covered the original colour.
    if (bib.read(x, y) === '.' && y < 100) coat.at(hips.read(x, y), x, y);
  }

const bindings = [
  solveLeg({ x: 38, y: 74 }, { x: 38, y: 110 }, -1, false, 0, 0),
  solveLeg({ x: 65, y: 74 }, { x: 65, y: 110 }, 1, false, 0, 0),
];
// Palm colour is revealed progressively as the wrist rolls over. The tips
// of the toe beans clear the fur first, followed by the central heart pad.
const beans = ['pp..pp..pp', 'ff..ff..ff', '....pp....', '..pppppp..', '.fppppppf.', '..ppffpp..'];
function pads(dst: Raster, limb: Leg, rear: boolean) {
  const { paw, roll, curl } = limb;
  if (curl <= 0.01) return;
  for (const [y, row] of beans.entries())
    for (let x = 0; x < row.length; x++) {
      const p = row[x]!;
      if (p === '.' || curl * 7.2 < y + 0.16 * x + 0.2) continue;
      const scale = rear ? 0.83 : 1;
      const u = (x - 4.5) * scale,
        v = (y - 2) * scale + 2.5 * (1 - curl);
      const a = roll * 0.45;
      const px = paw.x + u * Math.cos(a) + v * Math.sin(a),
        py = paw.y + v * Math.cos(a) - u * Math.sin(a);
      if ('wWcdqm'.includes(dst.read(px, py))) dst.at(p, px, py);
    }
}

function forearm(dst: Raster, leg: Leg, i: 0 | 1, r: Rig) {
  const bind = bindings[i]!;
  const { root, joint, wrist, paw, roll } = leg;
  const x = bind.paw.x;
  // Blend influence of the shoulder blade into the elbow. The stationary
  // shape retains the hand-pixelled bends at the inner elbow and cuff.
  const sx = r.chest.x - 51,
    sy = r.chest.y - 72;
  const blade = r.skeleton!.scapula[i];
  const dx = blade.x - (i === 0 ? 42.55 : 59.8),
    dy = blade.y - 66.85;
  const jx = x + (joint.x - bind.joint.x) * 0.68 + 0.32 * (root.x - bind.root.x);
  const jy = 89 + joint.y - bind.joint.y;
  const turn = Math.atan2(wrist.x - root.x, wrist.y - root.y);
  const rot = -0.58 * roll;
  const elbowY = Math.min(jy, wrist.y - 3.5);
  strip(dst, fore[i], x, 15, [
    [68, x + dx, 68 + dy],
    [75, blend(x + sx, root.x, 0.58), blend(75 + sy, root.y + 1, 0.58)],
    [81, blend(root.x, jx, 0.4), blend(root.y, elbowY, 0.45), 1, -turn * 0.33],
    [87, blend(root.x, jx, 0.85), blend(root.y, elbowY, 13 / 15), 1, -turn * 0.48],
    [89, jx, elbowY, 1, -turn * 0.52],
    [96, blend(jx, wrist.x, 0.47), blend(elbowY, wrist.y, 0.47), 1, -turn * 0.58],
    [102, wrist.x - 2 * Math.sin(roll), wrist.y - 2, 1, rot],
    [110, paw.x, paw.y, 1, rot],
    [119, paw.x + 9 * Math.sin(-rot), paw.y + 9 * Math.cos(rot), 1, rot],
  ]);
  pads(dst, leg, false);
}

const stocking = new Raster();
stocking.stamp(
  7,
  0,
  `
.....bbbbbbb.....
...bbossooalbb...
..bsstoosooaalb..
.bbttsooooaaaahb.
.bsttoooaaalallb.
bsssoooaaalaaaaab
bssttoooaaaalllab
btttsssoooaalalab
bsssstttssosalalb
.bsoaaosssssaaab.
.bsooooooaaaaalb.
.bsssooaahhlaaab.
.bstoooaaalalalb.
.bttsssooooaaasb.
.bssstttsoossssb.
..bssosssssoaab..
..bssooooaaaahb..
..bstooaaaalaab..
..bstsssoooaaab..
..btttsssssssob..
..bsssoooaaaalb..
..bsooooooaaalb..
..bsoooaaaoaaab..
..bsssooaooaabb..
..bstdddmdmdddb..
..bdmmccmcmmccb..
.bdccwwwcwwwwccb.
.bdcwwwcwwwwwwcb.
bdccwwwwcwwwwcccb
bdccwqccwwqwwcccb
bdccwqccwwqwwcccb
.bdccqccccqccmmb.
..bdmmcccmmdddb..
...bbdddddddbb...
.....kkkkkkk.....
`,
);
// A full-length shank rolls out from behind the haunch as the pelvis rises.
// Its hidden end stays under the haunch even when an opposing foot kicks.
function shank(dst: Raster, leg: Leg, i: 0 | 1, r: Rig) {
  const { root, joint, wrist, paw, roll } = leg;
  const t = r.hang;
  const kx = blend(i ? 79 : 32, blend(joint.x, (root.x + wrist.x) / 2, 0.31), t);
  const ky = blend(94, blend(joint.y, (root.y + wrist.y) / 2, 0.26), t);
  const width = 0.54 + 0.56 * smooth(t * 1.6);
  const wx = wrist.x + (i ? 0 : 3) * (1 - t);
  const wy = wrist.y - 2 * (1 - t);
  const tx = paw.x + (i ? 0 : 3) * (1 - t);
  const ty = paw.y - 4 * (1 - t);
  const tilt = -roll * 0.55;
  strip(dst, stocking, 15, 10, [
    [0, root.x, root.y - 5, width],
    [7, blend(root.x, kx, 0.7), blend(root.y, ky, 0.55), width],
    [12, kx, ky, width],
    [18, blend(kx, wx, 0.52), blend(ky, wy, 0.52), width],
    [23, wx, wy, width, tilt],
    [29, tx, ty, width, tilt],
    [35, tx - 6 * Math.sin(tilt), ty + 6 * Math.cos(tilt), width, tilt],
  ]);
}
function rearLeg(dst: Raster, leg: Leg, i: 0 | 1, r: Rig) {
  const { paw, roll } = leg;
  const x = i === 0 ? 27 : 78;
  const tilt = -roll * 0.55;
  // The folded toe patch tucks into the white cuff, revealing the
  // painted underside of the longer leg underneath it.
  const tucked = 1 - smooth(r.hang);
  const rows = [-6, 0, 8].map((v): Section => [
    106 + v,
    paw.x - v * tucked * Math.sin(tilt),
    paw.y + v * tucked * Math.cos(tilt),
    tucked,
    tilt,
  ]);
  strip(dst, hind[i], x, 12, rows);
  pads(dst, leg, true);
}

// A small patch of lighter underfur unfolds as the forelegs separate.
// Material coordinates are local to the bib and the pelvis, never the stage.
const underfur = new Raster();
underfur.stamp(
  1,
  0,
  `
...mmcccccmm...
..mmccwccccmm..
.dmcwwwwwwccmm.
.dmcwwwwwwccmd.
..mmccwwwcccmm.
..mdmccccccmm..
...dmcccccmm...
..ddmmcccmmmd..
..dmmmmcmmdmd..
.dmmdmmmmmdd...
..dmdmmmmdmd...
...ddmmmmmdd...
...dmdmmmmd....
..ddmmmmmmdd...
..dmccmmmmdmd..
.dmmcccccmmmd..
.dmmccccccmmd..
dmmmccccccmmmd.
.dmcccccmmmmd..
.dmmccmcmmmmd..
..dmmmmmmdmd...
...dmmmdmmd....
....dmddmd.....
......dd.......
`,
);
export function drawSkin(dst: Raster, r: Rig) {
  const { hip, chest: shoulder, hang, front, rear } = r;
  const waist = r.skeleton!.waist;
  const dx = shoulder.x - 51,
    dy = shoulder.y - 72;
  shank(dst, rear[0] as Leg, 0, r);
  shank(dst, rear[1] as Leg, 1, r);
  strip(dst, coat, 56, 42, [
    [46, 56 + dx, 46 + dy, 1 - 0.26 * hang],
    [72, 56 + dx, 72 + dy, 1 - 0.32 * hang],
    [84.19, waist.x + 2.35, waist.y, 1 - 0.36 * hang],
    [95, hip.x, hip.y, 1 - 0.43 * hang],
    [115, hip.x, hip.y + 20 - 8 * hang, 1 - 0.62 * hang],
  ]);
  rearLeg(dst, rear[0] as Leg, 0, r);
  rearLeg(dst, rear[1] as Leg, 1, r);
  // Split the bib at the collar to let the belly follow the spine while the
  // arms independently turn. The collar always overlaps both shoulder roots.
  strip(dst, chest, 51, 28, [
    [46, 51 + dx, 46 + dy],
    [72, 51 + dx, 72 + dy],
    [80, 51 + dx, 80 + dy],
    [95, hip.x - 5 + 3 * hang, hip.y, 1 + 1.4 * hang],
    [113, hip.x - 5 + 3 * hang, hip.y + 18 - 7 * hang, 1 + 0.7 * hang],
  ]);
  const spread = smooth(hang);
  const collar = shoulder.y + 4;
  strip(dst, underfur, 8, 8, [
    [0, shoulder.x, shoulder.y + 4, spread],
    [8, shoulder.x, collar + 8 * hang, 1.02 * spread],
    [14, waist.x - 1, blend(collar, waist.y + 2, hang), 0.94 * spread],
    [24, hip.x - 1, blend(collar, hip.y + 7, hang), spread],
  ]);
  forearm(dst, front[0] as Leg, 0, r);
  forearm(dst, front[1] as Leg, 1, r);
}
