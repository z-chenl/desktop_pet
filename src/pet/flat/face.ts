// Local coordinates are centred on the face, just above the eyes.
import type { FlatFrame } from './motion.ts';
export const coat = '#ffb457',
  band = '#ec7d32',
  milk = '#fff8e9',
  ink = '#48291f',
  seam = '#723d26',
  weight = 1.65;
const outline = `M-43 -10
  C-44 -22 -43 -40 -38 -43
  C-33 -46 -21 -36 -16 -31
  Q0 -35 16 -31
  C21 -36 33 -46 38 -43
  C43 -40 44 -22 43 -10
  C56 13 43 32 0 32
  C-43 32 -56 13 -43 -10 Z`;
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
  c.translate(side * 17.5 + f.ex * 1.15, 4.1 + f.ey * 0.86);
  c.rotate(-side * (0.05 - 0.24 * f.startled));
  const open = 1 - f.shut;
  const bow = (1 - 2 * f.pet) * 2.6 * f.shut;
  const h = 6.35 * open;
  if (h > 0.8) {
    c.beginPath();
    c.moveTo(-5.65, 0);
    for (const sign of [1, -1]) {
      c.bezierCurveTo(
        -5.65 * sign,
        -h * 0.66 * sign,
        -3.4 * sign,
        bow - h * sign,
        0,
        bow - h * sign,
      );
      c.bezierCurveTo(3.4 * sign, bow - h * sign, 5.65 * sign, -h * 0.66 * sign, 5.65 * sign, 0);
    }
    c.closePath();
    c.fillStyle = '#ff9c24';
    c.fill();
    c.lineWidth = 1.65;
    c.strokeStyle = ink;
    c.stroke();
    c.clip();
    const x = f.ex * 2.25 - side * 0.23,
      y = f.ey * 1.62 - 1.38;
    oval(c, x, y, 4.48, 5.15, '#40251c');
    oval(c, x - 1.42, y - 1.88, 1.48, 1.48, '#fffdf4');
  } else {
    line(c, `M-5.8 0 Q0 ${bow * 2} 5.8 0`, ink, 2.15);
  }
  c.restore();
}
export function head(c: CanvasRenderingContext2D, f: Expression) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  const shape = patch(c, outline, coat);
  c.save();
  c.clip(shape);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    patch(c, 'M22 -29 Q32 -39 36 -37 Q39 -36 39 -17 Q33 -25 22 -29', '#ff9882');
    patch(
      c,
      'M40 -11 Q36 -10 32 -6 Q31 -3 38 -4 L49 -6 L47 -14Z M49 -1 Q42 -1 36 2 Q33 5 41 6 L50 7Z',
      band,
    );
    c.restore();
  }
  c.translate(5 * f.look, 2.4 * f.nod);
  patch(
    c,
    'M-5 -37 Q-4 -17 0 -17 Q4 -17 5 -37 M-16 -37 Q-16 -22 -10 -21 Q-8 -21 -10 -37 M10 -37 Q8 -21 10 -21 Q16 -22 16 -37',
    band,
  );
  patch(
    c,
    'M-44 24 Q-31 25 -19 16 C-12 10 -10 6 0 6 C10 6 12 10 19 16 Q31 25 44 24 L44 40 L-44 40Z',
    milk,
  );
  for (const side of [-1, 1]) {
    oval(c, side * 26, 12, 5.8, 2.55, '#ff9172');
    eye(c, side, f);
  }
  line(c, 'M-6.3 13.1 Q-4.4 17.3 0 13.3 Q4.4 17.3 6.3 13.1 M0 13.3 L0 11.1', ink, 1.5);
  patch(
    c,
    'M-2.6 9.3 Q0 8.3 2.6 9.3 C3.9 10.1 1.1 12.3 0 12.3 C-1.1 12.3 -3.9 10.1 -2.6 9.3',
    '#fa8b83',
    '#9f4a37',
    0.86,
  );
  c.restore();
  c.lineWidth = weight;
  c.strokeStyle = seam;
  c.stroke(shape);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.translate(side * 2.7 * f.look, f.nod * 1.6);
    line(c, 'M36 10 Q44 8 51 7 M36 14 Q44 14 51 15 M35 18 Q41 19 47 22', seam, 1.25);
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
