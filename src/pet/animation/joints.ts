import { type Limb, type Rig, type XY, ease } from '../motion.ts';
import { layer } from './layers.ts';
import type { Raster } from './raster.ts';

type Bone = [number, number, number]; // x, y, local radius

// Blend adjacent tapered segments by distance. One outline around the whole
// chain, never a seam at a flexed elbow, ankle or tail joint.
function sweep(dst: Raster, bones: Bone[], shade: (phase: number, side: number) => string) {
  const segments = bones.slice(1).map(([x, y, r], i) => {
    const [a, b, s] = bones[i]!;
    const dx = x - a,
      dy = y - b,
      len2 = dx * dx + dy * dy || 1;
    return { a, b, s, dx, dy, dr: r - s, len2, len: Math.sqrt(len2) };
  });
  const minX = Math.floor(Math.min(...bones.map(([x, , r]) => x - r - 1)));
  const maxX = Math.ceil(Math.max(...bones.map(([x, , r]) => x + r + 1)));
  const minY = Math.floor(Math.min(...bones.map(([, y, r]) => y - r - 1)));
  const maxY = Math.ceil(Math.max(...bones.map(([, y, r]) => y + r + 1)));
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      let distance = Infinity,
        phase = 0,
        side = 0;
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i]!;
        const u = x - seg.a,
          v = y - seg.b;
        const f = Math.max(0, Math.min(1, (u * seg.dx + v * seg.dy) / seg.len2));
        const rx = u - seg.dx * f,
          ry = v - seg.dy * f,
          r = seg.s + seg.dr * f;
        const d2 = rx * rx + ry * ry;
        if (d2 > (r + 1.1) ** 2) continue;
        const d = Math.sqrt(d2) - r;
        if (d < distance) {
          distance = d;
          phase = i + f;
          side = (rx - ry * 0.4) / r;
        }
      }
      if (distance <= 1) {
        // Roots blend into the fur. Keep a single contour on exposed edges.
        if (phase < 0.31 && dst.read(x, y) !== '.' && distance > -1) continue;
        dst.at(distance > 0 ? 'b' : shade(phase, side), x, y);
      }
    }
}
const pawTop = `
.....bbbbbbbb.....
...bbmmccmcccb....
..bmccwwcwwwwcb...
.bmcwwWwwwWwwwcb..
.bccwWwwwwwwwwccb.
bmcwwwccwwwccwwwcb
bcwwwqwwwwqwwwwwcb
bmcwwqwwwwqwwwwccb
bdccwqwwwwqwwwccmb
.bdmcqcwwcqccccmb.
..bddmmcccmmcmdb..
....bdddmmdddbb...
.....kkkkkkkk.....
`;
const pawPad = `
.....bbbbbbbb.....
...bbmmccccccb....
..bmccwwwwwwwwb...
.bmcffwffwwffwcb..
.bcwppwppwwppwwcb.
bmcwffwffwwffwwwcb
bcwwwwwppppwwwwwcb
bmwwwfppppppfwwccb
bdccwfppppppfwccmb
.bdmccpfccfpcccmb.
..bddmmcccmmcmdb..
....bdddmmdddbb...
.....kkkkkkkk.....
`;

export function paintLeg(dst: Raster, limb: Limb, left: boolean, rear = false, forearm = false) {
  const { root, joint, paw } = limb;
  const size = rear ? 6.4 : 7.1;
  const bones: Bone[] = [
    [root.x, root.y, 9.1],
    [joint.x, joint.y, size],
    [paw.x, paw.y, 6.1],
  ];
  if (forearm) bones.shift();
  sweep(dst, bones, (u, side) => {
    const t = u + Number(forearm);
    if (t > 1.72 + side * 0.05) return side < -0.45 ? 'm' : 'c';
    const band = (t + 0.07 * side) % 0.59;
    const stripe = band > 0.38 + side * side * 0.04 && (left ? side < 0.58 : side > -0.52);
    if (!stripe && side > 0.33 && side < 0.57 && (band > 0.29 || band < 0.08))
      return rear ? 'a' : 'l';
    if (band > 0.14 && band < 0.23 && side > 0.48 && side < 0.72) return 'h';
    if (stripe) return side < -0.15 ? 't' : 's';
    if (side < -0.6) return 's';
    if (side < 0.06 || (left && side < 0.5)) return 'o';
    return side > 0.7 && !rear ? 'l' : 'a';
  });
  dst.stamp(paw.x - 8, paw.y - 5, limb.pad ? pawPad : pawTop);
}
const tail = layer('tail');
const restTail: XY[] = [
  { x: 82, y: 104 },
  { x: 97, y: 103 },
  { x: 108, y: 97 },
  { x: 114, y: 87 },
  { x: 115, y: 76 },
  { x: 110, y: 69 },
  { x: 104, y: 67 },
];
const looseTail: XY[] = [
  { x: 65, y: 79 },
  { x: 76, y: 85 },
  { x: 81, y: 96 },
  { x: 85, y: 106 },
  { x: 93, y: 108 },
  { x: 102, y: 108 },
  { x: 109, y: 104 },
];
export function paintTail(dst: Raster, rig: Rig) {
  const { hang, hip, tail: swish, tailLag, doze, walk, stretch } = rig;
  const dx = hip.x - 56 - 7 * doze;
  const dy = (hip.y - 95) * 0.35;
  if (hang < 0.025) {
    // The tail base is anchored. Its midsection leads, the tip follows.
    for (let y = 45; y < 118; y++) {
      const u = ease((103 - y) / 40);
      const offset = dx + (5 * swish + 2 * tailLag) * u;
      const rise = dy + u * (2 * tailLag + 11 * doze + 4 * rig.guard - 4 * stretch - 6 * walk);
      for (let x = 74; x < 128; x++) {
        const c = tail.read(x, y - rise);
        if (c !== '.') dst.at(c, x + offset, y);
      }
    }
    return;
  }
  const bones = restTail.map((p, i): Bone => {
    const q = looseTail[i]!;
    const f = i / 6;
    return [
      p.x + (q.x - p.x) * hang + f * swish * 5 + rig.swing * (1 + f),
      p.y + (q.y - p.y) * hang + tailLag * 3 * f,
      7.6 + Math.sin(f * Math.PI),
    ];
  });
  sweep(dst, bones, (u, side) => {
    const stripe = (u + 0.09 * side + 0.33) % 1.42;
    const band = stripe < 0.49;
    if (stripe > 0.7 && stripe < 1.24 && side > 0.42 && side < 0.61) return 'h';
    if (stripe > 0.55 && stripe < 0.87 && side < -0.2 && side > -0.57) return 's';
    return band ? (side < -0.15 ? 't' : 's') : side < -0.4 ? 'o' : side > 0.64 ? 'l' : 'a';
  });
}
