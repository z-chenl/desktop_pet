import type { FlatFrame } from './motion.ts';
import { drawDesk, drawTags, hitDesk } from './desk.ts';
import { head, headHit, patch, oval, line, coat, seam, milk, band } from './face.ts';
import type { Point } from '../contracts.ts';

type Ctx = CanvasRenderingContext2D;
const pt = (x: number, y: number) => ({ x, y });
const pair = ({ x, y }: Point) => x + ' ' + y;

// The sitting bones stay planted while the neck carries most of the lean.
// Shoulders and markings are sampled from the same flexible centre line.
export function spine(f: FlatFrame, u: number) {
  const t = 1 - u;
  return pt(
    f.base.x + (f.head.x - f.base.x) * t * t * (1 + 0.66 * u) - f.reach * 5 * Math.sin(Math.PI * u),
    f.head.y + (f.base.y - f.head.y) * u,
  );
}
export function shoulder(f: FlatFrame, i: number) {
  const p = spine(f, 0.346);
  const side = i ? 1 : -1;
  return pt(p.x + side * (16 + f.asleep * 3), p.y - side * 2 * f.lean);
}

function tail(c: Ctx, f: FlatFrame) {
  const phase = f.time * 0.0034;
  const p = spine(f, 0.71);
  c.save();
  c.translate(p.x + 24, p.y);
  c.rotate(f.loose * 1.18 - f.swing * 0.23 + f.asleep * 0.41);
  const tip = pt(59 + 3 * Math.sin(phase), -21 + 4 * Math.sin(phase + 0.6) + f.squash * 8);
  const a = pt(47, -21 + 3 * Math.sin(phase));
  const b = pt(38, 2 + 3 * Math.cos(phase));
  const d = `M0 0 C20 6 28 9 ${pair(b)} S${pair(a)} ${pair(tip)}`;
  line(c, d, seam, 12.5);
  line(c, d, coat, 10.9);
  // Stripes move with the sweep. Derive their orientation from the tangent.
  const sample = (u: number) => {
    const v = 1 - u;
    return pt(
      b.x + 3 * v * v * u * (b.x - 28) + 3 * v * u * u * (a.x - b.x) + u * u * u * (tip.x - b.x),
      b.y + 3 * v * v * u * (b.y - 9) + 3 * v * u * u * (a.y - b.y) + u * u * u * (tip.y - b.y),
    );
  };
  const ring = (q: Point, angle: number) => {
    c.save();
    c.translate(q.x, q.y);
    c.rotate(angle);
    patch(c, 'M-3 -5.3 Q1 -0.5 -4 5.3 L2 5.3 Q6 0 3 -5.3Z', band);
    c.restore();
  };
  ring(pt(23, 4.85 + Math.cos(phase) * 0.65), -0.01);
  for (const u of [0.08, 0.71]) {
    const q = sample(u),
      r = sample(u + 0.015);
    ring(q, Math.atan2(r.y - q.y, r.x - q.x));
  }
  c.restore();
}

function backFeet(c: Ctx, f: FlatFrame) {
  f.feet.forEach((foot, i) => {
    const side = i ? 1 : -1;
    const hip = spine(f, 0.76);
    const d = `M${hip.x + side * 21} ${hip.y - 4} Q${f.base.x + side * 31} ${f.base.y - 4} ${pair(foot)}`;
    line(c, d, seam, 16.6);
    line(c, d, coat, 15);
    oval(c, foot.x, foot.y, 8.45, 6.5 + 1.6 * f.loose, milk, seam, 0.96, side * -0.23);
  });
}
function body(c: Ctx, f: FlatFrame) {
  const w = 1 - f.asleep * 0.065 - f.loose * 0.103 + f.squash * 0.087;
  const at = (t: number, x: number) => {
    const p = spine(f, t);
    return pair(pt(p.x + x * w, p.y - 21 * f.asleep * Math.sin(Math.PI * t)));
  };
  c.save();
  const d = `M${at(0.06, -20)} Q${at(0.27, -24)} ${at(0.41, -33)}
     C${at(0.58, -44)} ${at(0.88, -52)} ${at(0.969, -20)}
     Q${at(1.032, 0)} ${at(0.969, 20)}
     C${at(0.9, 49)} ${at(0.6, 44)} ${at(0.41, 33)}
     Q${at(0.26, 25)} ${at(0.06, 20)} Z`;
  const outline = patch(c, d, coat, seam, 1);
  c.clip(outline);
  for (const sign of [-1, 1]) {
    for (const [i, t] of [0.54, 0.68, 0.8].entries()) {
      const inside = sign * (24 + i * 2);
      patch(
        c,
        `M${at(t - 0.064, sign * 50)} Q${at(t - 0.032, sign * 32)} ${at(t + 0.022, inside)}
        Q${at(t + 0.061, inside - 2 * sign)} ${at(t + 0.063, sign * 48)}Z`,
        band,
      );
    }
  }
  c.restore();
}

// The white ruff sits over the inner shoulder seams and under the chin.
function bib(c: Ctx, f: FlatFrame) {
  const at = (t: number, x: number) => {
    const p = spine(f, t);
    return pair(pt(p.x + x, p.y));
  };
  patch(
    c,
    `M${at(0.15, -17)}
    C${at(0.34, -20)} ${at(0.4, -13)} ${at(0.44, -8)}
    Q${at(0.485, -3.4)} ${at(0.53, 0)}
    Q${at(0.48, 2)} ${at(0.43, 8)}
    C${at(0.35, 18)} ${at(0.33, 17)} ${at(0.15, 18)}Z`,
    milk,
  );
}

// Sweep two quadratic edges from a buried shoulder to the same wrist.
// Both edges share one joint, so the elbow curls without a visible hinge.
function arm(c: Ctx, f: FlatFrame, i: number) {
  const shoulderPt = shoulder(f, i),
    paw = f.arms[i]!,
    side = i ? 1 : -1;
  const { curl } = paw;
  const dx = paw.x - shoulderPt.x,
    dy = paw.y - shoulderPt.y;
  const length = Math.max(0.01, Math.hypot(dx, dy));
  const bend = side * (4.1 + curl * 13 + f.loose * 1.1);
  const ctrl = pt(shoulderPt.x + dx * 0.43 + bend, shoulderPt.y + dy * 0.52 + curl * 13);
  const point = (t: number, dist: number) => {
    const u = 1 - t;
    const x = u * u * shoulderPt.x + 2 * u * t * ctrl.x + t * t * paw.x;
    const y = u * u * shoulderPt.y + 2 * u * t * ctrl.y + t * t * paw.y;
    const vx = u * (ctrl.x - shoulderPt.x) + t * (paw.x - ctrl.x);
    const vy = u * (ctrl.y - shoulderPt.y) + t * (paw.y - ctrl.y);
    const inv = dist / Math.max(0.1, Math.hypot(vx, vy));
    return pt(x - vy * inv, y + vx * inv);
  };
  const edge = (t: number, s: number) => pair(point(t, s * (10 - 3.3 * t)));
  // Overlap the wrist and glove without a separate elbow sprite.
  const path = new Path2D();
  path.moveTo(...xy(point(0, 10)));
  for (const s of [1, -1]) {
    for (let j = 0; j <= 18; j++) {
      const t = s === 1 ? j / 18 : 1 - j / 18;
      path.lineTo(...xy(point(t, s * (10 - 3.3 * t))));
    }
  }
  path.closePath();
  c.fillStyle = coat;
  c.fill(path);
  c.save();
  c.clip(path);
  if (length > 26) {
    const u = 0.56;
    const alpha = Math.min(1, (length - 26) / 14);
    c.globalAlpha *= alpha;
    patch(
      c,
      `M${edge(u - 0.08, -side * 1.3)} Q${edge(u - 0.12, 0)} ${edge(u + 0.04, side * 0.61)}
       Q${edge(u + 0.07, side * 0.74)} ${edge(u + 0.12, -side * 1.3)} Z`,
      band,
    );
  }
  c.restore();
  for (const s of [1, -1]) {
    c.beginPath();
    const start = 0.14;
    for (let j = 0; j <= 16; j++) {
      const t = start + ((1 - start) * j) / 16;
      c.lineTo(...xy(point(t, s * (10 - 3.3 * t))));
    }
    c.strokeStyle = '#a85224';
    c.lineWidth = 0.87;
    c.stroke();
  }
  // Round white mittens with a short crease. The tip compresses on contact.
  c.save();
  c.translate(paw.x, paw.y);
  c.rotate(Math.atan2(paw.y - ctrl.y, paw.x - ctrl.x) - Math.PI / 2);
  c.scale(1 + paw.squish * 0.12, 1 - paw.squish * 0.2);
  patch(c, 'M-7.1 -5 Q-1 -3.5 7.1 -5 C10 1 8 7.3 0 7.5 C-8.2 7.5 -10 1 -7.1 -5Z', milk, seam, 0.87);
  line(c, 'M-2.6 7 Q-3 6 -2.5 5 M2.6 7 Q2.9 5.9 2.5 5', '#be855b', 0.63);
  c.restore();
}

function xy(p: Point): [number, number] {
  return [p.x, p.y];
}

export function paint(c: Ctx, f: FlatFrame, tags = true) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  tail(c, f);
  backFeet(c, f);
  body(c, f);
  if (f.desk > 0) {
    c.save();
    c.globalAlpha *= f.desk;
    drawDesk(c, f.mx, f.my, f.click, f.pressures);
    c.restore();
  }
  if (!f.grooming) arm(c, f, 0);
  arm(c, f, 1);
  bib(c, f);
  c.save();
  c.translate(f.head.x, f.head.y);
  c.rotate(f.tilt);
  head(c, f);
  c.restore();
  if (f.grooming) arm(c, f, 0);
  if (tags) drawTags(c, f.tags);
  c.restore();
}

export function pick(c: Ctx, f: FlatFrame, x: number, y: number) {
  const desk = f.desk > 0.35 ? hitDesk(x, y, f.mx, f.my) : undefined;
  return desk ?? (headHit(f, x, y, c) ? 'head' : 'body');
}
export function icon(c: Ctx) {
  c.save();
  c.translate(120, 129);
  c.scale(2.77, 2.77);
  head(c, { look: 0, nod: 0, ex: -0.12, ey: 0, shut: 0, pet: 0, asleep: 0, startled: 0 });
  c.restore();
}
