import { pulse, ramp } from '../animation/curves.ts';
import type { FlatFrame } from './motion.ts';

export type Contact = {
  zone: 'crown' | 'cheek' | 'ear' | 'back' | 'flank' | 'paw' | 'tail';
  side: number;
};

export const rubs = (spot: Contact) => spot.zone === 'crown' || spot.zone === 'cheek';

// Resolve once on pointer-down, in the painted pose's coordinate system.
// The cat can then lean into the contact without switching gestures.
export function locate(f: FlatFrame, x: number, y: number, onHead: boolean): Contact {
  const dx = x - f.head.x,
    dy = y - f.head.y;
  const u = dx * Math.cos(f.tilt) + dy * Math.sin(f.tilt);
  const v = dy * Math.cos(f.tilt) - dx * Math.sin(f.tilt);
  const paw = f.arms.findIndex((p) => Math.hypot(p.x - x, p.y - y) < 10);
  if (paw >= 0 && (!onHead || (paw === 0 && f.fold > 0.8)))
    return { zone: 'paw', side: paw ? 1 : -1 };
  if (onHead)
    return {
      zone: v < -22 && Math.abs(u) > 15 ? 'ear' : v > -5 && Math.abs(u) > 10 ? 'cheek' : 'crown',
      side: Math.max(-1, Math.min(1, u / 16)),
    };
  return {
    zone: x > f.base.x + 40 ? 'tail' : y > f.base.y - 26 ? 'flank' : 'back',
    side: x < f.base.x ? -1 : 1,
  };
}

// A head stroke is one clip, including a short tap. A held contact
// stays on its last pose; release only starts the easing-out segment.
export function stroke(ms: number, released: number, side: number, cheek: boolean) {
  const contact = ramp(ms, 0, 275) * (1 - ramp(released, 65, 535));
  const lift = pulse(ms, 55, 505, 1120, 1650) * 0.69 + 0.31 * ramp(ms, 220, 620);
  const press = ramp(ms, 45, 450) - 0.39 * ramp(ms, 600, 1030) + 0.17 * ramp(ms, 1420, 1810);
  const direction = Math.abs(side) < 0.12 ? 0.4 : side;
  return { contact, lift, lean: direction * press * (cheek ? 1.15 : 0.82) };
}

// Hand-posed wrist keys, in face-relative stage units. C1 Hermite
// interpolation with slope limiting holds the extremes of each wipe.
const wrist = [
  // time, x, y
  [0, -34, 64],
  [500, -32, 59],
  [700, -39, 38],
  [820, -30, 26],
  [1090, -6, 25],
  [1370, -8, 30],
  [1610, -6, 25],
  [1900, -9, 30],
  [2100, -6, 25],
  [2300, -13, 23],
  [2630, -26, -10],
  [2720, -27, -11],
  [2970, -35, 7],
  [3230, -22, 26],
  [3460, -8, 25],
  [3600, -9, 26],
  [3920, -23, -6],
  [4000, -25, -7],
  [4260, -35, 17],
  [4410, -39, 36],
  [4580, -32, 57],
  [4900, -31, 60],
] as const;

export function wash(ms: number) {
  let i = 1;
  while (i < wrist.length && wrist[i]![0] <= ms) i++;
  const coord = (axis: 1 | 2) => {
    if (i >= wrist.length) return wrist.at(-1)![axis];
    const a = wrist[i - 1]!,
      b = wrist[i]!,
      span = b[0] - a[0],
      u = Math.max(0, (ms - a[0]) / span);
    const slope = (j: number) => {
      const p = wrist[j - 1],
        q = wrist[j]!,
        r = wrist[j + 1];
      if (!p || !r) return 0;
      const l = (q[axis] - p[axis]) / (q[0] - p[0]),
        h = (r[axis] - q[axis]) / (r[0] - q[0]);
      return l * h <= 0 ? 0 : (2 * l * h) / (l + h);
    };
    return (
      a[axis] +
      (b[axis] - a[axis]) * u * u * (3 - 2 * u) +
      span * u * (1 - u) * ((1 - u) * slope(i - 1) - u * slope(i))
    );
  };
  const lick = [1090, 1610, 2100, 3460].reduce(
    (v, t) => v + pulse(ms, t - 154, t - 22, t + 27, t + 175),
    0,
  );
  const high = pulse(ms, 2250, 2640, 2720, 3250) + pulse(ms, 3600, 3910, 4010, 4480);
  // Author the wrist rotation as a separate track: never infer its
  // angle from nearly coincident points on a foreshortened limb.
  const raised = pulse(ms, 380, 1050, 4130, 4650);
  const turn =
    -2.86 +
    3.5 * raised -
    0.49 * high -
    0.88 * pulse(ms, 2670, 2980, 3010, 3430) -
    0.42 * pulse(ms, 4010, 4250, 4280, 4530);
  const reach = 16 + 18 * raised + 11 * high;
  return {
    x: coord(1),
    y: coord(2),
    lick,
    high,
    turn,
    reach,
    fold: pulse(ms, 280, 490, 4510, 4740),
  };
}
