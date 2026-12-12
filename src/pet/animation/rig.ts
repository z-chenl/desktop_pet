import { contactMs, releaseMs, ramp, pulse, toyAt, origin } from './curves.ts';
import type { Rig, XY, Limb, Frame } from '../motion.ts';
import { tailChain } from './tail.ts';

const point = (x: number, y: number): XY => ({ x, y });
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: XY, b: XY, t: number) => point(mix(a.x, b.x, t), mix(a.y, b.y, t));
const short = (t: number) => Math.max(0, Math.min(1, t));
const wave = (t: number) => Math.sin(t * 2 * Math.PI);
export const lengths = { front: [16, 17], rear: [14.75, 15.75], foot: 6 } as const;
export type Side = -1 | 1;
export type Leg = Limb & { wrist: XY; roll: number; curl: number };
export interface Skeleton {
  neck: XY;
  waist: XY;
  scapula: [XY, XY];
  tail: XY[];
}

// Solve at the wrist, not the toe. Bend out from the chest on both sides.
// Ease into full extension before the pole degenerates. Unreachable targets
// move the paw, never scale a bone or flip the elbow.
export function solveLeg(
  root: XY,
  target: XY,
  side: Side,
  rear: boolean,
  roll: number,
  curl: number,
): Leg {
  const [a, b] = rear ? lengths.rear : lengths.front;
  const fx = lengths.foot * Math.sin(roll),
    fy = lengths.foot * Math.cos(roll);
  const dx = target.x - fx - root.x,
    dy = target.y - fy - root.y;
  const reach = Math.hypot(dx, dy);
  const ux = reach ? dx / reach : 0,
    uy = reach ? dy / reach : 1;
  const soft = a + b - 1.5;
  const d = Math.max(
    Math.abs(a - b) + 0.5,
    reach <= soft ? reach : soft + 1.45 * (1 - Math.exp(-(reach - soft) / 1.45)),
  );
  const along = (a * a - b * b + d * d) / (2 * d);
  const bend = side * Math.sqrt(Math.max(0, a * a - along * along));
  const joint = point(root.x + along * ux + bend * uy, root.y + along * uy - bend * ux);
  const paw = d === reach ? target : point(root.x + d * ux + fx, root.y + d * uy + fy);
  const wrist = point(paw.x - fx, paw.y - fy);
  return {
    root,
    joint,
    wrist,
    paw,
    target,
    roll,
    curl,
    active: true,
    near: false,
    pad: curl > 0.52,
  };
}

export function skeleton(r: Rig): Skeleton {
  const waist = between(r.chest, r.hip, 0.53);
  waist.x += r.swing * 0.24;
  const scapula = (side: Side, i: number) =>
    between(point(r.chest.x + side * 6, r.chest.y - 9), r.front[i]!.root, 0.35);
  return {
    neck: between(r.chest, r.head, 0.43),
    waist,
    scapula: [scapula(-1, 0), scapula(1, 1)],
    tail: tailChain(r),
  };
}

// Grounded bind pose. The same paths are used with zero motion and at full
// extension, so neither the chest nor a mitten changes drawing at touchdown.
export function coreFrame(f: Frame): Rig {
  const ms = f.elapsed;
  const hit = f.pose === 'pounce' ? ms : -1;
  const wait = f.playing && (f.pose === 'idle' || hit >= 0) ? 1 : 0;
  const dropping = f.pose === 'land';
  const held = dropping ? f.liftDuration : f.pose === 'lift' ? ms : 0;
  const clock = held + (dropping ? ms : 0);
  const land = dropping ? ms : 0;
  const breath = wave(f.time / 3700);
  const load = pulse(hit, 0, 105, 153, 300);
  const bat = pulse(hit, 150, contactMs, releaseMs, 695);
  const follow = pulse(hit, releaseMs, 512, 555, 820);
  const rise = ramp(held, 0, 324);
  const back = ramp(held, 48, 404);
  const lift = rise * (1 - ramp(land, 0, 196));
  const hang = back * (1 - ramp(land, 22, 224));
  const tailDrop = back * (1 - ramp(land, 64, 365));
  const settle = rise * (pulse(land, 108, 230, 242, 378) - 0.135 * pulse(land, 254, 387, 394, 550));
  const swing =
    hang *
    ((f.sway ?? 0) + 2.8 * Math.exp(-clock / 930) * wave(clock / 1180) + 0.8 * wave(clock / 2380));
  // The ribcage moves over the planted right foot before the left one unloads.
  const hip = point(56 - 2.5 * hang + swing, 95 - 20 * hang + 1.5 * settle);
  const center = 51 + 3.2 * load - 2.1 * bat + 1.6 * lift;
  const chest = point(
    center + 0.22 * swing,
    72 + 0.48 * breath + 1.8 * load + 2.5 * bat - 31 * lift + 5.5 * settle,
  );
  const head = point(
    center - 1 - 3.5 * wait - 2 * load - 1.2 * bat + 1.5 * lift,
    chest.y - 32 + 0.52 * breath + 2 * wait + 1.6 * load - 2.2 * follow - lift + 2.4 * settle,
  );
  const tilt = -7 * wait - 4 * load - 3 * bat + 2.5 * follow - 4 * lift + 2.1 * settle;
  const reach = back * (1 - ramp(land, 0, 113));
  // Independent, intermittent flexion with quiet holds in between.
  const tuck = (phase: number, delay: number) =>
    pulse(phase, delay, delay + 235, delay + 322, delay + 703);
  function front(side: Side): Leg {
    const left = side < 0,
      x = left ? 38 : 65;
    const root = point(
      chest.x + (left ? -13 : 14) + side * 0.8 * lift - (left ? 1.6 * bat : 0),
      chest.y + 2 + 0.5 * lift - (left ? 6 * load + 2 * follow : 0),
    );
    const curl = tuck((clock + (left ? 0 : 1400)) % 3210, 405);
    const drift = wave(clock / 1510 + (left ? 0.18 : 0.67)) * 1.5;
    const rotation = -side * (0.14 + 0.64 * curl) + 0.055 * drift;
    // Aim at a free-hanging wrist in the lifted frame. Interpolating an
    // already moving shoulder twice would pull the elbow straight mid-lift.
    const extension = 24 * (1 - lift);
    const loose = point(
      root.x + 0.72 * swing + drift - side * (2 + 5 * curl),
      root.y + 35 - extension + (left ? -1 : 0) + drift * 0.55 - 9.5 * curl,
    );
    const air = rise * (1 - ramp(land, 25, 182));
    let paw = between(point(x, 110), loose, air);
    let roll = rotation * air;
    if (left && hit >= 0) {
      const up = pulse(hit, 42, 161, contactMs, releaseMs);
      const sweep = short((hit - 168) / (contactMs - 168));
      const strike = sweep * sweep * (1.85 - 0.85 * sweep) * (1 - ramp(hit, releaseMs, 745));
      const t = toyAt(contactMs);
      // The outermost digit of the open white mitten is ten pixels from its pivot.
      const touch = point(t.x - origin.x + t.radius + 10.12, t.y - origin.y - 2);
      paw = between(paw, point(41, 86), up);
      paw = between(paw, touch, strike);
      paw = between(paw, point(29, 90), follow);
      roll = 0.27 * up * (1 - strike) - 0.44 * strike - 0.25 * follow;
    }
    return solveLeg(root, paw, side, false, roll, curl * air);
  }
  function rear(side: Side): Leg {
    const left = side < 0;
    const root = point(hip.x + side * (15 - 2.5 * hang), hip.y - 6 + 3 * hang);
    const cycle = (clock + (left ? 1610 : 0)) % 3390;
    const kick = tuck(cycle, 648);
    const pendulum = wave(clock / 1740 + (left ? 0.78 : 0.24));
    const loose = point(
      hip.x + side * (16.5 + 4.8 * kick) + 0.68 * swing + 2 * pendulum,
      105.5 + (left ? -1 : 0) + 1.1 * pendulum - 10 * kick,
    );
    const paw = between(point(left ? 27 : 78, 106), loose, reach);
    const roll = side * reach * (0.08 + 0.64 * kick - 0.06 * pendulum);
    return solveLeg(root, paw, side, true, roll, reach * kick);
  }
  const r: Rig = {
    chest,
    head,
    hip,
    tilt,
    swing,
    settle,
    lift,
    hang,
    tailDrop,
    doze: 0,
    guard: 0,
    stretch: 0,
    walk: 0,
    front: [front(-1), front(1)],
    rear: [rear(-1), rear(1)],
    tail: wave(f.time / 3130) + 0.45 * bat,
    tailLag: wave(f.time / 3130) - 0.35 * wave(f.time / 1565),
  };
  r.skeleton = skeleton(r);
  return r;
}
