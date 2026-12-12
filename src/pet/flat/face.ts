// Original ginger tabby. All points are in the local frame of the cheek line.
import type { FlatFrame } from './motion.ts';
export const coat = '#f59b46',
  band = '#d56a29',
  milk = '#fff3db',
  ink = '#48281f',
  seam = '#944722';
const outline =
  'M-31 -9 Q-33 -25 -30 -34 Q-28 -39 -23 -36 Q-17 -33 -11 -26 Q0 -29 11 -26 Q18 -34 24 -37 Q29 -39 30 -34 Q33 -26 31 -9 C41 10 30 26 5 28 Q0 29 -5 28 C-30 26 -41 10 -31 -9 Z';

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
export function oval(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  edge?: string,
  w = 0.82,
  angle = 0,
) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = w;
    c.stroke();
  }
}
export function line(c: CanvasRenderingContext2D, d: string, color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke(new Path2D(d));
}

type Expression = Pick<
  FlatFrame,
  'ex' | 'ey' | 'look' | 'nod' | 'shut' | 'pet' | 'asleep' | 'startled'
>;
function eye(c: CanvasRenderingContext2D, side: number, f: Expression) {
  c.save();
  c.translate(side * 14, -0.45);
  c.rotate(-side * (0.14 - 0.27 * f.startled));
  const open = 1 - f.shut;
  const rx = 9.9,
    ry = 8.05 * open;
  // As the eyelids meet the resting curve softens, or bows up under a pat.
  const bow = (1 - 2 * f.pet) * 3.4 * f.shut;
  if (ry > 0.65) {
    c.beginPath();
    c.moveTo(-rx, 0);
    c.bezierCurveTo(-rx, -ry * 0.56, -rx * 0.55, -ry + bow, 0, -ry + bow);
    c.bezierCurveTo(rx * 0.55, -ry + bow, rx, -ry * 0.56, rx, 0);
    c.bezierCurveTo(rx, ry * 0.56, rx * 0.55, ry + bow, 0, ry + bow);
    c.bezierCurveTo(-rx * 0.55, ry + bow, -rx, ry * 0.56, -rx, 0);
    c.fillStyle = '#ffb12d';
    c.fill();
    c.lineWidth = 1.16;
    c.strokeStyle = ink;
    c.stroke();
    c.clip();
    const x = f.ex * 5.35 - side * 0.72,
      y = f.ey * 3.3;
    oval(c, x, y, 4.13, 6.6, '#302021');
    oval(c, x - 1.12, y - 3.6, 0.99, 1.05, '#fff9e9');
  } else {
    line(c, `M-8.4 0 Q0 ${bow * 1.95} 8.4 0`, ink, 1.86);
  }
  c.restore();
}
export function head(c: CanvasRenderingContext2D, f: Expression) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  const shape = patch(c, outline, coat, seam, 0.93);
  c.save();
  c.clip(shape);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    patch(c, 'M16 -23 Q24 -33 26 -32 Q29 -30 28 -14 Q24 -20 16 -23', '#f28365');
    patch(c, 'M21 -22 Q25 -26 26 -29 L26 -23 L27 -24 L27 -17 Z', '#ffb995');
    patch(c, 'M37 0 Q31 4 24 5 Q21 6 25 7.4 Q33 8 37 5 M36 9 Q29 12 23 12 Q22 14.3 33 15 Z', band);
    c.restore();
  }
  c.save();
  c.translate(f.look * 2.8, 0);
  patch(
    c,
    'M-4 -29 Q-3 -14 0 -13 Q3 -14 4 -29 M-13 -29 Q-12 -18 -6 -16 Q-4.8 -17 -7 -29 M7 -29 Q5 -16 6 -16 Q12 -18 13 -29',
    band,
  );
  c.restore();
  c.translate(4.65 * f.look, 2.4 * f.nod);
  patch(
    c,
    'M-25 25 Q-18 23 -13 17 C-11 12 -9 10 -4 10 Q0 4 4 10 Q10 10 13 17 Q18 23 25 25 L19 34 L-20 34Z',
    milk,
  );
  eye(c, -1, f);
  eye(c, 1, f);
  line(c, 'M0 12 L0 14 Q-2.5 17 -5.4 14.4 M0 14 Q2.5 17 5.4 14.4', ink, 1.03);
  patch(
    c,
    'M-3.1 10 Q0 9 3.1 10 Q4.2 10.8 1 13 Q0 13.75 -1 13 Q-4.2 10.8 -3.1 10',
    '#f38e80',
    '#813c32',
    0.75,
  );
  c.restore();
  for (const side of [-1, 1]) {
    c.save();
    c.translate(f.look * 4.6, f.nod * 2.4);
    c.scale(side, 1);
    for (let j = 0; j < 3; j++) {
      const x = 17 + j * 0.4,
        y = 10.5 + j * 3.25;
      const length = 20 - 1.15 * j - side * f.look * 2.8;
      line(
        c,
        `M${x} ${y} q${length * 0.53} ${j * 0.8 - 1.8} ${length} ${j * 3.1 - 2.4}`,
        '#633819',
        0.82,
      );
    }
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
  const hit = c.isPointInPath(new Path2D(outline), dx * u + dy * v, dy * u - dx * v);
  c.restore();
  return hit;
}
