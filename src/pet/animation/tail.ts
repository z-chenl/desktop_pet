import type { Rig, XY } from '../motion.ts';
import { layer } from './layers.ts';
import type { Raster } from './raster.ts';

const fur = layer('tail');
const rest = [
  { x: 80, y: 103 },
  { x: 93, y: 103 },
  { x: 103, y: 100 },
  { x: 110, y: 94 },
  { x: 114, y: 86 },
  { x: 114, y: 77 },
  { x: 110, y: 70 },
  { x: 104, y: 67 },
];
const rad = Math.PI / 180;
const hanging = [62, 62, 50, 27, 5, -24, -54];
const links = rest.slice(1).map((p, i) => {
  const dx = p.x - rest[i]!.x;
  const dy = p.y - rest[i]!.y;
  return { angle: Math.atan2(dy, dx), length: Math.hypot(dx, dy) };
});

// Rotate links instead of interpolating their endpoints. The base moves with
// the pelvis and the tip catches up later. The stripe spacing stays attached.
export function tailChain(rig: Rig): XY[] {
  const { hip, hang, tail, tailLag, swing, settle } = rig;
  const lag = (rig.tailDrop ?? hang) - hang;
  const chain = [{ x: hip.x + 24 - 15 * hang - 10 * lag, y: hip.y + 8 - 9 * hang }];
  for (const [i, link] of links.entries()) {
    const p = chain[i]!;
    const t = i / (links.length - 1);
    const drop = hang + lag * (0.3 + 0.7 * t);
    const fall = drop - 0.5 * t * drop * (1 - drop);
    const curl = 7 * t * tail + 8 * t ** 3 * tailLag;
    const drag = -1.15 * swing * (1 - t) ** 2;
    const recoil = 5 * settle * t ** 2;
    const angle =
      link.angle + (hanging[i]! * rad - link.angle) * fall + rad * (curl + drag + recoil);
    // Stop the centre line one tail radius above the floor.
    const a = Math.min(angle, Math.asin(Math.max(-1, Math.min(1, (113 - p.y) / link.length))));
    chain.push({ x: p.x + link.length * Math.cos(a), y: p.y + link.length * Math.sin(a) });
  }
  return chain;
}

// Cross-sections perpendicular to the mean tangent meet at each joint. Extend
// the end sections past the painted caps so they rotate with the last link.
function ribbon(chain: XY[]) {
  const mesh: XY[] = [];
  const last = chain.length - 1;
  for (const [i, p] of chain.entries()) {
    const a = chain[Math.max(0, i - 1)]!;
    const b = chain[Math.min(last, i + 1)]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = (b.x - a.x) / length;
    const ny = (b.y - a.y) / length;
    const section = (along: number) => {
      const x = p.x + along * nx,
        y = p.y + along * ny;
      mesh.push({ x: x - 11 * ny, y: y + 11 * nx }, { x: x + 11 * ny, y: y - 11 * nx });
    };
    if (i === 0) section(-9);
    section(0);
    if (i === last) section(11);
  }
  return mesh;
}

const bind = ribbon(rest);
const outline = 'b'.charCodeAt(0);
const shadow = 'k'.charCodeAt(0);

// Invert each deformed triangle at integer pixel centres. Sampling the source
// art in this direction keeps adjacent triangles sealed throughout the bend.
export function drawTail(
  dst: Raster,
  rig: Rig,
  chain: XY[] = rig.skeleton?.tail ?? tailChain(rig),
): void {
  const posed = ribbon(chain);
  const solid = new Uint8Array(dst.data.length);
  let min = solid.length,
    max = 0;
  for (let i = 0; i < posed.length - 2; i++) {
    const a = posed[i]!,
      b = posed[i + 1]!,
      c = posed[i + 2]!;
    const s = bind[i]!,
      t = bind[i + 1]!,
      u = bind[i + 2]!;
    const bx = b.x - a.x,
      by = b.y - a.y;
    const cx = c.x - a.x,
      cy = c.y - a.y;
    const area = bx * cy - by * cx;
    if (Math.abs(area) < 0.0001) continue;
    const x0 = Math.floor(Math.min(a.x, b.x, c.x)),
      x1 = Math.ceil(Math.max(a.x, b.x, c.x));
    const y0 = Math.floor(Math.min(a.y, b.y, c.y)),
      y1 = Math.ceil(Math.max(a.y, b.y, c.y));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const v = ((x - a.x) * cy - (y - a.y) * cx) / area;
        const w = (bx * (y - a.y) - by * (x - a.x)) / area;
        if (v < -1e-8 || w < -1e-8 || v + w > 1.00000001) continue;
        const color = fur.read(
          s.x + v * (t.x - s.x) + w * (u.x - s.x),
          s.y + v * (t.y - s.y) + w * (u.y - s.y),
        );
        if (color !== '.' && color !== 'b' && color !== 'k') {
          const col = x + dst.offsetX;
          const row = y + dst.offsetY;
          if (col < 0 || col >= dst.size || row < 0 || row >= dst.size) continue;
          const pixel = row * dst.size + col;
          solid[pixel] = color.charCodeAt(0);
          min = Math.min(min, pixel);
          max = Math.max(max, pixel);
        }
      }
    }
  }
  // Rebuild the same one-pixel dark rim used by the integer master.
  // Warping its original one-pixel outline in place can leave gaps at corners.
  const w = dst.size;
  for (let i = Math.max(0, min - w); i <= Math.min(max + w, solid.length - 1); i++) {
    if (solid[i]) dst.data[i] = solid[i]!;
    else if (solid[i - w]) dst.data[i] = shadow;
    else if (solid[i + w] || (solid[i - 1] && i % w > 0) || (solid[i + 1] && i % w < w - 1))
      dst.data[i] = outline;
  }
}
