// Local coordinates are centred on the face, just above the eyes.
import type { FlatFrame } from './motion.ts';
export const coat = '#ffb457',
  band = '#ec7d32',
  milk = '#fff8e9',
  ink = '#48291f',
  seam = '#723d26',
  weight = 1.45;
// The ear tips pivot out and down around a fixed root. The pink interior
// and the hit contour use the same pose. The cheek and brow stay anchored.
function outline(ears: readonly number[] = []) {
  const left = ears[0] ?? 0,
    right = ears[1] ?? 0;
  const tip = (v: number, side: number, x: number, y: number) =>
    `${side * (x + v * 6.4)} ${y + v * 9}`;
  return `M-31 -12
    C-32 -22 ${tip(left, -1, 31, -38)} ${tip(left, -1, 27, -39)}
    Q${tip(left, -1, 23, -41)} -12 -28
    Q0 -31 12 -28
    Q${tip(right, 1, 23, -41)} ${tip(right, 1, 27, -39)}
    C${tip(right, 1, 31, -38)} 32 -22 31 -12
    C35 -5 37 6 32 13
    C28 19 14 27 5 27
    L-5 27
    C-14 27 -28 19 -32 13
    C-37 6 -35 -5 -31 -12 Z`;
}
export function patch(
  c: CanvasRenderingContext2D,
  d: string,
  color: string,
  edge?: string,
  width = 0.72,
) {
  const p = new Path2D(d);
  c.fillStyle = color;
  c.fill(p);
  if (edge) {
    c.lineWidth = width;
    c.strokeStyle = edge;
    c.stroke(p);
  }
  return p;
}
function oval(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  angle = 0,
) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
export function line(c: CanvasRenderingContext2D, d: string, color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke(new Path2D(d));
}

type Expression = Pick<FlatFrame, 'ex' | 'ey' | 'look' | 'nod' | 'shut' | 'pet' | 'startled'> & {
  ears?: readonly number[];
};
// One local eye, reflected at the bridge. The gaze leads the head, while
// the lids follow the slower turn so the near eye can stay a little wider.
function eye(c: CanvasRenderingContext2D, side: number, f: Expression) {
  c.save();
  c.scale(side, 1);
  c.translate(14 + side * f.ex * 0.65, 0.25 + f.ey * 0.8);
  // Ease the outer corners down when checking the keys.
  const angle = 0.255 - 0.115 * Math.max(0, f.nod) - 0.29 * f.startled;
  c.rotate(-angle);
  const open = 1 - f.shut;
  const bow = (1 - 2 * f.pet) * 2.8 * f.shut;
  const up = bow - (4.05 - side * f.look - 0.65 * f.nod) * open;
  const down = bow + 6.4 * open;
  // Keep the same two corners through a blink.
  const lid = `M-8.3 0 C-7.4 ${1.46 * up} 7.1 ${1.18 * up} 8.3 0`;
  if (open > 0.09) {
    const iris = patch(c, lid + ` C8.4 ${1.36 * down} -7.6 ${1.32 * down} -8.3 0Z`, '#ff9815');
    c.save();
    c.clip(iris);
    const x = side * f.ex * 4.35 - 0.05;
    const y = f.ey * 2.7 + 0.86;
    oval(c, 0, 4.5, 8, 3.1, '#ffc549');
    oval(c, x, y, 3.1, 4.8, '#35201b', angle);
    oval(c, x - side * 1.18, y - 1.7, 0.73, 0.73, '#fff2cf');
    c.restore();
    c.strokeStyle = ink;
    c.lineWidth = 1.08;
    c.stroke(iris);
  }
  line(c, lid, ink, 1.62);
  c.restore();
}
export function head(c: CanvasRenderingContext2D, f: Expression) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  const shape = patch(c, outline(f.ears), coat);
  c.save();
  c.clip(shape);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    const tip = f.ears?.[side < 0 ? 0 : 1] ?? 0;
    const h = -34 + 8 * tip;
    const x = 26 + 5.5 * tip;
    patch(c, `M17 -26 Q${x - 3} ${h} ${x} ${h} Q${x + 2} ${h} 28 -17 Q23 -24 17 -26`, '#ff9781');
    patch(c, 'M36 -8 Q26 -5 26 -2 Q26 0 36 -1Z M36 3 Q27 4 27 6 Q27 8 35 10Z', band);
    c.restore();
  }
  c.translate(3.8 * f.look, 2.4 * f.nod);
  patch(
    c,
    'M-4 -32 Q-3 -15 0 -15 Q3 -15 4 -32 M-13 -32 Q-13 -20 -8 -19 Q-6 -19 -8 -32 M8 -32 Q6 -19 8 -19 Q13 -20 13 -32',
    band,
  );
  patch(
    c,
    'M-32 21 Q-21 21 -12 13 C-6 8 -5 6 0 6 C5 6 6 8 12 13 Q21 21 32 21 L32 36 L-32 36Z',
    milk,
  );
  for (const side of [-1, 1]) eye(c, side, f);
  // A resting mouth shares the nose transform. Neither gaze nor blinking
  // changes the corners relative to the nose.
  line(c, 'M-4 13.9 Q-1.7 13.9 0 12.6 Q1.7 13.9 4 13.9 M0 12.6 V11', ink, 1.25);
  patch(
    c,
    'M-2.3 9 Q0 8.2 2.3 9 C3.2 9.7 0.8 11.6 0 11.6 C-0.8 11.6 -3.2 9.7 -2.3 9',
    '#fa8b83',
    '#a04f39',
    0.72,
  );
  c.restore();
  c.lineWidth = weight;
  c.strokeStyle = seam;
  c.stroke(shape);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.translate(side * 2.2 * f.look, f.nod * 1.35);
    c.translate(24, 13);
    c.rotate(f.pet * 0.1 - f.startled * 0.15 - side * f.look * 0.065);
    c.translate(-24, -13);
    line(c, 'M24 10 Q30 9 40 9 M24 13 Q31 13 39 16 M23 16 Q30 17 36 22', seam, 1.05);
    c.restore();
  }
  c.restore();
}
export function headHit(f: FlatFrame, x: number, y: number, c: CanvasRenderingContext2D) {
  const dx = x - f.head.x,
    dy = y - f.head.y;
  const u = Math.cos(f.tilt),
    v = Math.sin(f.tilt);
  c.save();
  c.resetTransform();
  const hit = c.isPointInPath(new Path2D(outline(f.ears)), dx * u + dy * v, dy * u - dx * v);
  c.restore();
  return hit;
}
