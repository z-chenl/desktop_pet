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
  [0, -32, 60],
  [500, -32, 56],
  [700, -28, 43],
  [850, -18, 32],
  [1090, -6, 25],
  [1370, -10, 32],
  [1610, -6, 25],
  [1900, -10, 32],
  [2100, -6, 25],
  [2300, -11, 23],
  [2630, -22, -3],
  [2720, -23, -4],
  [2970, -30, 9],
  [3230, -20, 25],
  [3460, -7, 25],
  [3600, -9, 26],
  [3920, -21, -2],
  [4000, -23, -3],
  [4260, -30, 15],
  [4410, -28, 36],
  [4580, -31, 54],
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
  // The elbow hangs beside the rib cage. The head dips to the paw,
  // then the elbow rises only a little as the paw wipes the cheek.
  // Project the bent limb toward the viewer on takeoff and landing.
  const x = coord(1),
    y = coord(2);
  // Counter the head's dip to keep the elbow still through each lick.
  const across = x + 26 + 2 * high - 4 * lick;
  const below = Math.max(15, 51 - 9 * high - 6.5 * lick - y);
  return {
    x,
    y,
    lick,
    high,
    turn: Math.atan2(across, below),
    reach: Math.hypot(across, below),
    fold: pulse(ms, 535, 805, 4350, 4570),
  };
}
