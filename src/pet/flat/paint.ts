import type { FlatFrame } from './motion.ts';
import { drawDesk, drawTags, hitDesk } from './desk.ts';
import { head, headHit, patch, line, coat, seam, milk, band, weight } from './face.ts';
import { ramp } from '../animation/curves.ts';
import type { Point } from '../contracts.ts';

type Ctx = CanvasRenderingContext2D;
const pt = (x: number, y: number) => ({ x, y });
const pair = ({ x, y }: Point) => x + ' ' + y;

// Both shoulders and the bib turn together above the planted haunches.
const shoulderLevel = 0.27;
// Only broaden the load-bearing shoulder as the cat leans onto the mouse.
const shoulderLoad = (f: FlatFrame) => ramp(f.lean, 0.18, 1);
export function spine(f: FlatFrame, u: number) {
  const t = 1 - u;
  return pt(
    f.base.x + (f.head.x - f.base.x) * t * t * (1 + 0.66 * u) - f.reach * 5 * Math.sin(Math.PI * u),
    f.head.y + (f.base.y - f.head.y) * u,
  );
}
export function shoulder(f: FlatFrame, i: number) {
  // Drop the mouse shoulder slightly while the far shoulder follows the back.
  const p = spine(f, shoulderLevel);
  const side = i ? 1 : -1;
  const extension = i ? ramp(f.arms[i]!.x - p.x, 42, 86) * f.typing : f.reach;
  return pt(
    p.x + side * (13 + f.asleep * 3 + f.loose + 7 * extension) - (i ? 6 : 10) * f.lean,
    p.y +
      (i ? 0 : 6 * f.lean) -
      5 * f.asleep +
      side * f.transfer * 3.2 +
      f.breath * 0.68 +
      6 * extension,
  );
}

function tail(c: Ctx, f: FlatFrame) {
  const { root, tip: curl } = f.tail;
  const p = spine(f, 0.71);
  c.save();
  c.translate(p.x + 24 + 6 * f.asleep, p.y - 4 * f.asleep);
  c.rotate(f.loose * 1.18 - f.swing * 0.23 + f.asleep * 0.32 - root * 0.135);
  const tip = pt(59 - 4 * curl * curl - 2 * curl, -21 - 12.5 * curl + f.squash * 8 + 12 * f.asleep);
  const a = pt(47 - curl * 2, -21 - 4 * curl + 16 * f.asleep);
  const b = pt(38, 2 - 3 * root);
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
  ring(pt(23, 5.27 - root * 0.56), 0.045 - root * 0.08);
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
  const lean = shoulderLoad(f);
  const near = i ? 0 : lean;
  const hip = spine(f, 0.72);
  const chest = spine(f, 0.28);
  // Roll the near thigh inward under the leaning chest. The paw stays planted.
  const roll = i ? 0 : 4 * f.lean;
  const thigh = pt(
    f.base.x * 0.7 + hip.x * 0.3 + s * (40 - 8 * hang + f.squash * 3) + roll - (i ? 2 : 3) * lean,
    f.base.y - 27 - (i ? lean : 0),
  );
  const toe = (x: number, y: number) => pt(foot.x + s * x, foot.y + y);
  // Let the outer shoulder slope from cheek to hip. Only a tucked
  // sleeping pose needs to round the back behind the head.
  const sideLoad = s * f.transfer * 2.9;
  const upper = pt(
    chest.x +
      s * (24 + 5 * hang + 11 * f.asleep + 1.4 * f.breath * (1 - 0.85 * lean)) -
      (i ? 4 : 16) * f.lean,
    chest.y + sideLoad + 2 * f.lean - 29 * f.asleep + (i ? -4 : 5) * lean,
  );
  const edge = toe(7.5 + 0.5 * hang, -4 + 2 * hang);
  const outer = toe(9, 6 + hang * 3);
  const inner = toe(-8, 6 + hang * 3);
  const seated = {
    s,
    foot,
    thigh,
    upper,
    edge,
    outer,
    inner,
    neck: pt(
      f.head.x + s * 24 + (i ? 4 : 1) * lean,
      f.head.y + 6 - 26 * f.asleep - (i ? 3 : 0) * lean,
    ),
    flank: pt(thigh.x - roll - 6 * near, thigh.y - 21 + 9 * f.asleep - f.breath * 1.9),
    round: pt(thigh.x + roll * 0.5 + 3 * near, thigh.y + 11),
    calf: pt(edge.x + s * (0.25 + hang), edge.y - 3 - 15 * hang),
    heel: toe(-8, -2),
    bend: pt(f.base.x + s * (18 - 10 * hang), f.base.y - 4 + hang * 2),
    belly: pt(f.base.x + f.swing * 3 + s * (13 - 9 * hang), f.base.y - 2 - 5 * hang),
    pad: toe(0, 6 + hang * 3),
  };
  // A folded rear leg and a long, low back rising behind the cheek.
  // These are separate prone contours, registered at the supporting pads.
  const w = ramp(f.asleep, 0.18, 0.97);
  if (!w) return seated;
  const into = (p: Point, x: number, y: number) => pt(p.x + (x - p.x) * w, p.y + (y - p.y) * w);
  const rise = f.breath * 1.5;
  return {
    ...seated,
    neck: into(seated.neck, i ? 115 : 104, 123),
    upper: into(upper, i ? 139 : 94, i ? 99 - rise : 127),
    flank: into(seated.flank, i ? 182 : 91, i ? 105 - rise : 137),
    thigh: into(thigh, i ? 185 : 90, 144),
    round: into(seated.round, i ? 187 : 84, 163),
    calf: into(seated.calf, i ? 178 : 93, 171),
    edge: into(edge, i ? 170 : 97, 171),
    outer: into(outer, i ? 165 : 100, 172),
    inner: into(inner, i ? 148 : 109, 172),
    heel: into(seated.heel, i ? 143 : 117, 171),
    bend: into(seated.bend, i ? 140 : 120, 170),
    belly: into(seated.belly, i ? 136 : 125, 170),
  };
}

// Attach the roots of the markings to the same cubic that runs from
// cheek to haunch. The near flank rolls away as the cat leans left.
function flankMarks(c: Ctx, f: FlatFrame, h: ReturnType<typeof haunch>) {
  const { s, neck, upper, flank, thigh } = h;
  const roll = s < 0 ? 1.45 * f.lean + 0.7 * f.reach : 0.45 * (1 - f.lean);
  c.save();
  c.globalAlpha *= 0.9 * (1 - f.loose);
  function stripe(u: number, length: number, width: number) {
    const t = 1 - u;
    const edge = (axis: 'x' | 'y') =>
      t ** 3 * neck[axis] +
      3 * t * t * u * upper[axis] +
      3 * t * u * u * flank[axis] +
      u ** 3 * thigh[axis];
    c.save();
    c.translate(edge('x') + s * length * roll, edge('y'));
    c.scale(s * length, width);
    patch(
      c,
      'M0.5 -1.1 C-0.06 -0.6 -0.43 0.22 -0.90 0.58 C-1.12 0.85 -1 1.22 -0.75 1.15 Q-0.22 1.04 0.5 0.02Z',
      band,
    );
    c.restore();
  }
  stripe(0.51, 12, 6.5);
  stripe(0.73, 16, 7);
  stripe(0.95, 10, 5.5);
  c.restore();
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
  for (const h of [a, b]) {
    flankMarks(c, f, h);
    const { s, foot } = h;
    c.save();
    c.translate(foot.x, foot.y);
    c.scale(s, 1);
    patch(c, 'M-11 -1 C-9 -9 8 -9 11 -2 L13 11 L-11 11Z', milk);
    c.save();
    c.globalAlpha *= 1 - f.loose;
    line(c, 'M-8 -2 Q-8 -11 -1 -14', '#b55c27', 1.28);
    c.restore();
    toes(c, 6 + 3 * f.loose);
    c.restore();
  }
  c.restore();
  c.strokeStyle = seam;
  c.lineWidth = weight;
  c.stroke(contour);
  return { contour, near: a };
}

// Both sides meet with a common horizontal tangent. Scale the controls
// with the chest height so the curve stays smooth when the cat curls up.
function bib(c: Ctx, f: FlatFrame, torso: Path2D) {
  const neck = spine(f, 0.11);
  const center = spine(f, shoulderLevel).x - 3 * f.lean;
  const bottom = spine(f, 0.48).y - 2;
  const mid = neck.y + (bottom - neck.y) * 0.58;
  c.save();
  c.clip(torso);
  const fur = patch(
    c,
    `M${neck.x - 19} ${neck.y} H${neck.x + 19}
    C${neck.x + 19} ${mid} ${center + 9} ${bottom} ${center} ${bottom}
    C${center - 9} ${bottom} ${neck.x - 19} ${mid} ${neck.x - 19} ${neck.y}Z`,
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
function arm(c: Ctx, f: FlatFrame, i: number, torso: ReturnType<typeof body>) {
  const root = shoulder(f, i),
    end = f.arms[i]!,
    fold = i ? 0 : f.fold,
    paw = fold ? { ...end, ...f.elbow } : end,
    side = i ? 1 : -1;
  const groom = i ? 0 : f.grooming;
  const x = root.x - 3 * groom,
    y = root.y;

  const dx = paw.x - x,
    dy = paw.y - y;
  const len = Math.hypot(dx, dy);
  const r = 7.65 + 1.1 * paw.squish;
  const cap = 7.6 - 1.5 * paw.squish;
  const support = i ? 0 : shoulderLoad(f) * (1 - ramp(groom, 0.08, 0.48));
  const wide = 10 + 8 * support,
    elbow = 6.8 + 2 * support;
  const bend = side * Math.min(4 + 8 * paw.curl * (1 - fold) + 2.1 * paw.squish, len * 0.36);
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
      -u * u * wide + 2 * u * start * (bend - elbow) + start * start * left[0],
      u * start * len + start * start * left[1],
    );
    target.quadraticCurveTo(
      u * (bend - elbow) + left[0] * start,
      (u * len) / 2 + left[1] * start,
      ...left,
    );
    target.bezierCurveTo(...tip(-r, cap * 0.72), ...tip(-r * 0.54, cap), ...tip(0, cap));
    target.bezierCurveTo(...tip(r * 0.54, cap), ...tip(r, cap * 0.72), ...right);
    target.quadraticCurveTo(
      u * (bend + elbow) + right[0] * start,
      (u * len) / 2 + right[1] * start,
      u * u * wide + 2 * u * start * (bend + elbow) + start * start * right[0],
      u * start * len + start * start * right[1],
    );
  }
  draw(full, 0);
  // Round off the shoulder inside the torso instead of attaching the arm to the jaw.
  const capHeight = 11 + 10 * support;
  full.bezierCurveTo(wide, -capHeight, -wide, -capHeight, -wide, 0);
  const inset = 24 - (i ? 0 : 2 * f.lean) - 2 * f.loose + 17 * ramp(support, 0, 0.55);
  draw(part, Math.min(0.54, inset / Math.max(1, len)) * (1 - groom * 0.54));
  c.fillStyle = coat;
  c.fill(full);
  c.save();
  c.clip(full);
  // Track the curved centre of the foreleg, between the shoulder and
  // the white sock. Shorten the spacing as the paw folds back.
  const u = 0.65;
  c.save();
  c.translate(2 * u * (1 - u) * bend, len * u);
  c.rotate(Math.atan2(2 * (2 * u - 1) * bend, len));
  c.scale(side, Math.min(1, len / 68));
  c.globalAlpha *= 0.9;
  patch(c, 'M13 -10 Q5 -5 -3 -6.5 C-5.4 -6.9 -5.5 -4.1 -2 -2.6 Q4 0 13 -4Z', band);
  patch(c, 'M12 0 Q6 4.5 -1 3.5 C-4 3 -3 6 0 7 Q6 9 12 5Z', band);
  c.restore();
  c.translate(0, len);
  c.rotate(turn);
  c.globalAlpha *= 1 - ramp(fold, 0, 0.28);
  patch(c, 'M-16 -2 Q0 -13 16 -2 L16 12 L-16 12Z', milk);
  toes(c, cap);
  c.restore();
  c.lineWidth = weight;
  c.strokeStyle = seam;
  c.stroke(part);
  c.setTransform(matrix);
  const outside = new Path2D(torso.contour);
  outside.rect(0, 0, 240, 240);
  c.clip(outside, 'evenodd');
  c.translate(x, y);
  c.rotate(angle);
  c.stroke(full);
  c.restore();

  if (support && dy > 0) {
    const world = (across: number, along: number) =>
      pt(x + (dy * across + dx * along) / len, y + (dy * along - dx * across) / len);
    roundChest(
      c,
      world(wide, 0),
      world(bend + elbow, len / 2),
      world(...tip(r, 0)),
      torso.near,
      support,
    );
  }
}

// Join the inside edge of the mouse foreleg to the belly, no lower than the hip.
// Trim both ends on the original outlines and follow their tangents.
function roundChest(
  c: Ctx,
  root: Point,
  elbow: Point,
  wrist: Point,
  h: ReturnType<typeof haunch>,
  support: number,
) {
  // Retract the join up the flank as the paw lifts. Split the original
  // cubic so the new endpoint and its tangent stay on the outline.
  const u = 0.64 + 0.36 * ramp(support, 0.08, 0.68);
  const mix = (a: Point, b: Point) => pt(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u);
  const mid = mix(h.upper, h.flank);
  const prev = mix(mix(h.neck, h.upper), mid);
  const b = mix(prev, mix(mid, mix(h.flank, h.thigh)));
  if (root.y >= b.y || wrist.y <= b.y) return;
  // Solve the arm quadratic at the chosen height, then split it to get its tangent.
  const d = elbow.y - root.y;
  const v = b.y - root.y;
  const t = v / (d + Math.sqrt(d * d + v * (wrist.y - 2 * elbow.y + root.y)));
  const p = pt(root.x + t * (elbow.x - root.x), root.y + t * d);
  const q = pt(elbow.x + t * (wrist.x - elbow.x), elbow.y + t * (wrist.y - elbow.y));
  const left = p.x + t * (q.x - p.x);
  const gap = b.x - left;
  if (gap <= weight) return;
  // A paw turning up towards the muzzle leaves a shallower opening.
  // Limit both handles to their share of the gap so they never cross.
  const armSlope = (p.x - q.x) / (q.y - p.y);
  const hipSlope = (b.x - prev.x) / (b.y - prev.y);
  const k = (0.56 * gap) / Math.max(1, armSlope + hipSlope);
  const path = new Path2D();
  path.moveTo(left, b.y);
  path.bezierCurveTo(left + k * armSlope, b.y - k, b.x - k * hipSlope, b.y - k, b.x, b.y);
  // Cover the old intersection, keeping the new stroke tangent to each side.
  const fill = new Path2D(path);
  fill.lineTo(b.x + 2, b.y - 2);
  fill.lineTo(b.x + 1, b.y - k - 6);
  fill.lineTo(left - 1, b.y - k - 6);
  fill.lineTo(left - 2, b.y - 2);
  c.fillStyle = coat;
  c.fill(fill);
  c.strokeStyle = seam;
  c.lineWidth = weight;
  c.stroke(path);
}
// The upper leg stays behind the face. Only the folded forearm and
// white mitten cross it. The elbow follows the lifting wrist externally.
function washFront(c: Ctx, f: FlatFrame) {
  if (!f.fold) return;
  const paw = f.arms[0]!,
    arm = f.elbow;
  const dx = paw.x - arm.x,
    dy = paw.y - arm.y;
  const len = Math.hypot(dx, dy);
  c.save();
  c.globalAlpha *= ramp(f.fold, 0, 0.28);
  c.translate(paw.x, paw.y);
  c.rotate(f.wristAngle);
  const edge = `M-8 1 C-8 -9 -4 -10 0 -10 S8 -7 8 0 Q6 ${len * 0.48} 8 ${len} Q0 ${len + 11} -8 ${len} Q-11 ${len * 0.56} -8 1Z`;
  const path = patch(c, edge, coat);
  c.save();
  c.clip(path);
  patch(c, 'M-11 6 Q-3 10 5 5 L10 4 V-13 H-12Z', milk);
  line(c, 'M-3 -9 Q-3 -7 -2.5 -6 M2 -9 Q2 -7 2.5 -6', '#d19971', 1);
  if (len > 12) {
    c.globalAlpha *= ramp(len, 12, 22);
    c.translate(0, len * 0.51);
    patch(
      c,
      'M-10 -3 Q-4 0 2 -3 Q5 -3 2 -1 Q-2 2 -10 1Z M-10 4 Q-4 7 0 5 Q3 5 1 7 Q-5 10 -10 8Z',
      band,
    );
  }
  c.restore();
  line(
    c,
    `M-8 ${len} Q-11 ${len * 0.56} -8 1 C-8 -9 -4 -10 0 -10 S8 -7 8 0 Q6 ${len * 0.48} 8 ${len}`,
    seam,
    weight,
  );
  c.restore();

  if (f.tongue > 0) {
    c.save();
    c.translate(f.head.x, f.head.y);
    c.rotate(f.tilt);
    c.translate(f.look * 3.8, 13 + f.nod * 2.4);
    c.scale(1, f.tongue);
    patch(c, 'M-3 0 Q-5 8 -1 8 Q2 9 2 1 Q0 0 -3 0Z', '#fa918e', '#b54d41', 0.85);
    c.restore();
  }
}

export function paint(c: Ctx, f: FlatFrame, tags = true) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  tail(c, f);

  const torso = body(c, f);
  if (f.desk > 0) {
    c.save();
    c.globalAlpha *= f.desk;
    drawDesk(c, f.mx, f.my, f.mouseLeft, f.mouseRight, f.pressures);
    c.restore();
  }
  arm(c, f, 0, torso);
  arm(c, f, 1, torso);
  // Soft, offset paws tucked under the chin. The face covers the
  // top edge; the contact shadow falls only inside the white toes.
  const rest = ramp(f.asleep, 0.66, 0.98);
  if (rest) {
    for (const i of [1, 0]) {
      const p = f.arms[i]!;
      c.save();
      c.translate(p.x, p.y);
      c.scale(i ? -1 : 1, 1);
      c.globalAlpha *= ramp(rest, 0, 0.14);
      c.scale(0.7 + 0.3 * rest, 1);
      const edge = 10 + 17 * rest;
      const pad = patch(
        c,
        `M-7 -5 C-14 -4 -14 6 -6 7 Q1 9 ${edge - 7} 6 Q${edge} 6 ${edge} 1 L${edge - 4} ${-6 - 10 * rest} Q-3 ${-10 - 7 * rest} -7 -5Z`,
        milk,
        seam,
        weight,
      );
      c.clip(pad);
      c.globalAlpha *= rest;
      patch(c, 'M-12 -10 Q-4 5 29 3 V-22 H-12Z', '#f7dab0');
      line(c, 'M-8 6 Q-9 3 -7 2 M-4 7 Q-4 4 -3 3', '#c58657', 1);
      c.restore();
    }
  }
  bib(c, f, torso.contour);

  c.save();
  c.translate(f.head.x, f.head.y);
  c.rotate(f.tilt);
  head(c, f);
  c.restore();
  washFront(c, f);
  if (tags) drawFeedback(c, f);
  c.restore();
}

// The floating marks and key labels are visible but must never start a drag.
export function drawFeedback(c: Ctx, f: FlatFrame) {
  if (f.click && f.desk) {
    c.save();
    c.translate(f.mx, f.my);
    c.lineWidth = 1.8;
    c.lineCap = 'round';
    c.strokeStyle = '#ed8938';
    // A small directional glint stays visible even when the paw covers
    // most of the button in the smallest window.
    const glint = (side: number, pressure: number) => {
      if (!pressure) return;
      c.save();
      c.scale(side, 1);
      c.translate(pressure - 0.6 * side, 0);
      c.globalAlpha *= pressure * f.desk;
      c.beginPath();
      c.moveTo(12.5, 1);
      c.lineTo(16, 1);
      c.moveTo(11, 6);
      c.lineTo(13.5, 8.5);
      c.stroke();
      c.restore();
    };
    glint(-1, f.mouseLeft);
    glint(1, f.mouseRight);
    c.restore();
  }
  drawTags(c, f.tags);
}

export function pick(c: Ctx, f: FlatFrame, x: number, y: number) {
  const desk = f.desk > 0.35 ? hitDesk(x, y, f.mx, f.my) : undefined;
  if (desk) return desk === 'mouse' ? 'mouse' : 'keyboard';
  return headHit(f, x, y, c) ? 'head' : 'body';
}
export function icon(c: Ctx) {
  c.save();
  c.translate(120, 136);
  c.scale(2.68, 2.68);
  head(c, { look: -0.56, nod: -0.15, ex: -0.56, ey: -0.15, shut: 0, pet: 0, startled: 0 });
  c.restore();
}
