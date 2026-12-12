import type { FlatFrame } from './motion.ts';
import { drawDesk, drawTags, hitDesk } from './desk.ts';
import { head, headHit, patch, line, coat, seam, milk, band, weight } from './face.ts';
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
  const p = spine(f, 0.245);
  const side = i ? 1 : -1;
  return pt(p.x + side * (17 + f.asleep * 3), p.y - side * 2 * f.lean - 6 * f.asleep);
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
  line(c, d, seam, 21);
  line(c, d, coat, 17.7);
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
    patch(c, 'M-4 -8.7 Q-1 0 -5 8.7 L3 8.7 Q7 0 4 -8.7Z', band);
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

// Each side runs from the neck around the haunch, the sock and the
// inner hind leg. The two sides meet at the belly, with no seam over the feet.
function haunch(f: FlatFrame, i: number) {
  const s = i ? 1 : -1;
  const foot = f.feet[i]!;
  const hang = f.loose;
  const hip = spine(f, 0.72);
  const chest = spine(f, 0.36);
  const thigh = pt(
    f.base.x * 0.7 + hip.x * 0.3 + s * (49 - 16 * hang + f.squash * 3),
    f.base.y - 25 - 3 * f.asleep,
  );
  const toe = (x: number, y: number) => pt(foot.x + s * x, foot.y + y);
  const upper = pt(chest.x + s * (41 - 8 * hang), chest.y - 19 * f.asleep - 7 * f.lean * s);
  const edge = toe(10 - 1.5 * hang, -2);
  const outer = toe(10 - hang, 6 + hang * 3);
  const inner = toe(-10 + hang, 6 + hang * 3);
  return {
    s,
    foot,
    thigh,
    upper,
    edge,
    outer,
    inner,
    neck: pt(f.head.x + s * 22, f.head.y + 4),
    flank: pt(thigh.x, thigh.y - 15),
    round: pt(thigh.x, thigh.y + 14),
    calf: pt(edge.x + s * (0.4 + hang), edge.y - 5 - 13 * hang),
    heel: toe(-10 + hang, -2),
    bend: pt(f.base.x + s * (21 - 13 * hang), f.base.y - 6 + hang * 4),
    belly: pt(f.base.x + f.swing * 3 + s * (13 - 9 * hang), f.base.y - 3 - 4 * hang),
    pad: toe(0, 6 + hang * 3),
  };
}
function body(c: Ctx, f: FlatFrame) {
  const a = haunch(f, 0),
    b = haunch(f, 1);
  const d = `M${pair(a.neck)}
    C${pair(a.upper)} ${pair(a.flank)} ${pair(a.thigh)}
    C${pair(a.round)} ${pair(a.calf)} ${pair(a.edge)}
    Q${pair(a.outer)} ${pair(a.pad)}
    Q${pair(a.inner)} ${pair(a.heel)}
    Q${pair(a.bend)} ${pair(a.belly)}
    Q${f.base.x + f.swing * 3} ${f.base.y + 1 - 13 * f.loose} ${pair(b.belly)}
    Q${pair(b.bend)} ${pair(b.heel)}
    Q${pair(b.inner)} ${pair(b.pad)}
    Q${pair(b.outer)} ${pair(b.edge)}
    C${pair(b.calf)} ${pair(b.round)} ${pair(b.thigh)}
    C${pair(b.flank)} ${pair(b.upper)} ${pair(b.neck)} Z`;
  const contour = patch(c, d, coat);
  c.save();
  c.clip(contour);
  const neck = spine(f, 0.29),
    chest = spine(f, 0.46);
  // The bib has a single rounded point. Keep it behind the forelegs.
  patch(
    c,
    `M${neck.x - 23} ${neck.y - 14} L${neck.x + 21} ${neck.y - 14}
    C${neck.x + 24} ${neck.y + 10} ${chest.x + 14} ${chest.y + 9} ${chest.x} ${chest.y + 19}
    C${chest.x - 13} ${chest.y + 11} ${neck.x - 21} ${neck.y + 10} ${neck.x - 23} ${neck.y - 14} Z`,
    milk,
  );
  for (const { s, foot, thigh } of [a, b]) {
    c.save();
    c.translate(foot.x, foot.y);
    c.scale(s, 1);
    const dx = (thigh.x - foot.x) * s;
    const dy = thigh.y - foot.y;
    c.save();
    c.globalAlpha *= 1 - f.loose;
    patch(c, `M${dx + 3} ${dy - 14} q-22 5 -22 11 q3 4 23 -1Z`, band);
    line(c, 'M-10 -2 C-10 -13 -9 -20 0 -22', '#b55c27', 1.28);
    c.restore();
    patch(c, 'M-11 -2 C-9 -10 8 -10 11 -3 L13 11 L-11 11Z', milk);
    toes(c, 6 + 3 * f.loose);
    c.restore();
  }
  c.restore();
  c.strokeStyle = seam;
  c.lineWidth = weight;
  c.stroke(contour);
  return contour;
}

function toes(c: Ctx, cap: number) {
  line(c, `M-3 ${cap} q0 -1.5 0.5 -2.8 M3 ${cap} q0 -1.5 -0.5 -2.8`, '#d19971', 1.05);
}

// Draw both sides of the foreleg and the round paw in a single local
// frame. Bound the elbow deflection by the reach, even for a folded paw.
function arm(c: Ctx, f: FlatFrame, i: number, torso: Path2D) {
  const root = shoulder(f, i),
    paw = f.arms[i]!,
    side = i ? 1 : -1;
  const groom = i ? 0 : f.grooming;
  const x = root.x - 3 * groom,
    y = root.y + 32 * groom;

  const dx = paw.x - x,
    dy = paw.y - y;
  const len = Math.hypot(dx, dy);
  const r = 9.85 + 1.1 * paw.squish;
  const cap = 8.1 - 1.5 * paw.squish;
  const wide = 14;
  const bend = side * Math.min(9 + 6 * paw.curl, len * 0.36);
  const angle = Math.atan2(-dx, dy);
  // The wrist normal follows the final tangent, including when both paws
  // fold in. A rigid end cap here makes a sharp corner at the sock.
  const turn = Math.atan2(2 * bend, Math.max(24, len));
  const ax = Math.cos(turn),
    ay = Math.sin(turn);
  const tip = (across: number, along: number): [number, number] => [
    ax * across - ay * along,
    len + ay * across + ax * along,
  ];
  c.save();
  const matrix = c.getTransform();
  c.translate(x, y);
  c.rotate(angle);
  const edge = new Path2D();
  const part = new Path2D();
  // Begin the interior seams below the shoulder, merging the upper arms
  // into the chest. The outside contour stays unbroken at any reach.
  function draw(target: Path2D, start: number) {
    const u = 1 - start;
    const left = tip(-r, 0),
      right = tip(r, 0);
    target.moveTo(
      -u * u * wide + 2 * u * start * (bend - 12) + start * start * left[0],
      u * start * len + start * start * left[1],
    );
    target.quadraticCurveTo(
      u * (bend - 12) + left[0] * start,
      (u * len) / 2 + left[1] * start,
      ...left,
    );
    target.bezierCurveTo(...tip(-r, cap * 0.72), ...tip(-r * 0.54, cap), ...tip(0, cap));
    target.bezierCurveTo(...tip(r * 0.54, cap), ...tip(r, cap * 0.72), ...right);
    target.quadraticCurveTo(
      u * (bend + 12) + right[0] * start,
      (u * len) / 2 + right[1] * start,
      u * u * wide + 2 * u * start * (bend + 12) + start * start * right[0],
      u * start * len + start * start * right[1],
    );
  }
  draw(edge, 0);
  const full = new Path2D(edge);
  full.quadraticCurveTo(0, -10, -wide, 0);
  draw(part, Math.min(0.49, 30 / Math.max(len, 1)) * (1 - groom * 0.54));
  c.fillStyle = coat;
  c.fill(full);
  c.save();
  c.clip(full);
  c.translate(0, len);
  c.rotate(turn);
  patch(c, 'M-16 -2 Q0 -13 16 -2 L16 12 L-16 12Z', milk);
  toes(c, cap);
  c.restore();
  c.lineWidth = weight;
  c.strokeStyle = seam;
  c.stroke(part);
  c.setTransform(matrix);
  const outside = new Path2D(torso);
  outside.rect(0, 0, 240, 240);
  c.clip(outside, 'evenodd');
  c.translate(x, y);
  c.rotate(angle);
  c.stroke(edge);
  c.restore();
}
export function paint(c: Ctx, f: FlatFrame, tags = true) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  tail(c, f);

  const torso = body(c, f);
  if (f.desk > 0) {
    c.save();
    c.globalAlpha *= f.desk;
    drawDesk(c, f.mx, f.my, f.click, f.pressures);
    c.restore();
  }
  const liftedPaw = f.grooming > 0.71;
  if (!liftedPaw) arm(c, f, 0, torso);
  arm(c, f, 1, torso);

  c.save();
  c.translate(f.head.x, f.head.y);
  c.rotate(f.tilt);
  head(c, f);
  c.restore();
  if (liftedPaw) arm(c, f, 0, torso);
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
  c.scale(2.1, 2.1);
  head(c, { look: 0, nod: 0, ex: -0.12, ey: 0, shut: 0, pet: 0, asleep: 0, startled: 0 });
  c.restore();
}
