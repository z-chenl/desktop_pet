import type { FlatFrame } from './motion.ts';
import { drawDesk, drawTags, hitDesk } from './desk.ts';
import { head, headHit, patch, line, coat, seam, milk, band, weight } from './face.ts';
import type { Point } from '../contracts.ts';

type Ctx = CanvasRenderingContext2D;
const pt = (x: number, y: number) => ({ x, y });
const pair = ({ x, y }: Point) => x + ' ' + y;

// Both shoulders and the bib turn together above the planted haunches.
const shoulderLevel = 0.23;
export function spine(f: FlatFrame, u: number) {
  const t = 1 - u;
  return pt(
    f.base.x + (f.head.x - f.base.x) * t * t * (1 + 0.66 * u) - f.reach * 5 * Math.sin(Math.PI * u),
    f.head.y + (f.base.y - f.head.y) * u,
  );
}
export function shoulder(f: FlatFrame, i: number) {
  // Keep the shoulder sockets together under the cheeks, even on a deep lean.
  const p = spine(f, shoulderLevel);
  const side = i ? 1 : -1;
  return pt(
    p.x + side * (14 + f.asleep * 2 + f.loose) - f.lean * 2.5,
    p.y - side * 1.5 * f.lean - 5 * f.asleep,
  );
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
  line(c, d, seam, 15.5);
  line(c, d, coat, 12.6);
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
    patch(c, 'M-3.6 -6.2 Q-1 0 -4 6.2 L2.7 6.2 Q6 0 3.6 -6.2Z', band);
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
  const chest = spine(f, 0.28);
  const thigh = pt(
    f.base.x * 0.7 + hip.x * 0.3 + s * (45 - 13 * hang + f.squash * 3),
    f.base.y - 25 - 3 * f.asleep,
  );
  const toe = (x: number, y: number) => pt(foot.x + s * x, foot.y + y);
  // Broaden the upper back on the outside of the lean. During sleep
  // the back rounds up behind the lowered head.
  const upper = pt(
    chest.x + s * (38 - 5 * hang + 6 * f.lean),
    chest.y - 29 * f.asleep - (i ? 19 * f.lean : 0),
  );
  const edge = toe(9 - 0.5 * hang, -2);
  const outer = toe(9, 6 + hang * 3);
  const inner = toe(-9, 6 + hang * 3);
  return {
    s,
    foot,
    thigh,
    upper,
    edge,
    outer,
    inner,
    neck: pt(f.head.x + s * 23, f.head.y + 5 - 26 * f.asleep),
    flank: pt(thigh.x, thigh.y - 22 + 10 * f.asleep),
    round: pt(thigh.x, thigh.y + 14),
    calf: pt(edge.x + s * (0.4 + hang), edge.y - 5 - 13 * hang),
    heel: toe(-9, -2),
    bend: pt(f.base.x + s * (20 - 12 * hang), f.base.y - 6 + hang * 4),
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
  for (const { s, foot, thigh } of [a, b]) {
    c.save();
    c.translate(foot.x, foot.y);
    c.scale(s, 1);
    const dx = (thigh.x - foot.x) * s;
    const dy = thigh.y - foot.y;
    c.save();
    c.globalAlpha *= 1 - f.loose;
    // The near-side stripe rolls out of view behind the supporting leg.
    const wrap = s < 0 ? 20 * f.lean : 0;
    patch(c, `M${dx + 3 + wrap} ${dy - 14 + 6 * f.asleep} q-17 3 -18 8 q1 5 20 1Z`, band);
    line(c, 'M-9 -2 C-9 -13 -8 -20 0 -22', '#b55c27', 1.28);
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

// Keep the bib continuous over the shoulder roots as the forelegs pivot.
// Its point ends above the inner seams and disappears under a sleeping chin.
function bib(c: Ctx, f: FlatFrame, torso: Path2D) {
  const neck = spine(f, 0.11);
  const chest = spine(f, 0.53 - 0.045 * f.loose);
  const tip = spine(f, shoulderLevel).x;
  c.save();
  c.clip(torso);
  const fur = patch(
    c,
    `M${neck.x - 21} ${neck.y} H${neck.x + 22}
    C${neck.x + 24} ${neck.y + 16} ${tip + 17} ${chest.y - 8} ${tip + 5} ${chest.y - 4}
    l2 2 Q${tip - 6} ${chest.y} ${tip - 13} ${chest.y - 9}
    Q${neck.x - 23} ${chest.y - 14} ${neck.x - 21} ${neck.y}Z`,
    milk,
  );
  // Cast a small shadow onto the white fur, tracking the chin tilt.
  c.clip(fur);
  c.translate(f.head.x, f.head.y);
  c.rotate(f.tilt);
  patch(c, 'M-30 13 Q0 47 32 14 L30 0 H-30Z', '#ffe3b8');
  c.restore();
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
  const r = 8.75 + 1.1 * paw.squish;
  const cap = 8.1 - 1.5 * paw.squish;
  const wide = 13;
  const bend = side * Math.min(8 + 3 * paw.curl, len * 0.36);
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
  const full = new Path2D();
  const part = new Path2D();
  // Begin the interior seams below the shoulder, merging the upper arms
  // into the chest. The outside contour stays unbroken at any reach.
  function draw(target: Path2D, start: number) {
    const u = 1 - start;
    const left = tip(-r, 0),
      right = tip(r, 0);
    target.moveTo(
      -u * u * wide + 2 * u * start * (bend - 10) + start * start * left[0],
      u * start * len + start * start * left[1],
    );
    target.quadraticCurveTo(
      u * (bend - 10) + left[0] * start,
      (u * len) / 2 + left[1] * start,
      ...left,
    );
    target.bezierCurveTo(...tip(-r, cap * 0.72), ...tip(-r * 0.54, cap), ...tip(0, cap));
    target.bezierCurveTo(...tip(r * 0.54, cap), ...tip(r, cap * 0.72), ...right);
    target.quadraticCurveTo(
      u * (bend + 10) + right[0] * start,
      (u * len) / 2 + right[1] * start,
      u * u * wide + 2 * u * start * (bend + 10) + start * start * right[0],
      u * start * len + start * start * right[1],
    );
  }
  draw(full, 0);
  // Round off the shoulder inside the torso instead of attaching the arm to the jaw.
  full.bezierCurveTo(wide, -11, -wide, -11, -wide, 0);
  const inset = 24 - (i ? 0 : 7 * f.lean) - 2 * f.loose;
  draw(part, Math.min(0.54, inset / Math.max(1, len)) * (1 - groom * 0.54));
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
  c.stroke(full);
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
  bib(c, f, torso);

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
  c.translate(120, 136);
  c.scale(2.68, 2.68);
  head(c, { look: -0.56, nod: -0.15, ex: -0.56, ey: -0.15, shut: 0, pet: 0, startled: 0 });
  c.restore();
}
