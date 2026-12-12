import { ease, ramp, pulse, lickAt } from './animation/curves.ts';
export {
  ease,
  ramp,
  pulse,
  lickAt,
  origin,
  stageSize,
  toyAt,
  contactMs,
  releaseMs,
} from './animation/curves.ts';
import { coreFrame, type Skeleton } from './animation/rig.ts';
import type { Pose } from './contracts.ts';
import { durations } from './behavior.ts';
export type Frame = {
  pose: Pose;
  elapsed: number;
  time: number;
  playing: boolean;
  liftDuration: number;
  sway?: number;
};
// Closed-form damped pendulum. Only the window's previous x during this
// gesture is retained. Discard it immediately when the user lets go.
export class DragSway {
  private previous?: number;
  private last = 0;
  private x = 0;
  private v = 0;
  sample(pose: Pose, now: number, windowX: number) {
    if (pose !== 'lift' && pose !== 'land') {
      this.previous = undefined;
      this.x = this.v = 0;
      return 0;
    }
    const dt = Math.max(0, now - this.last) / 1000;
    this.last = now;
    const move = pose === 'lift' && this.previous !== undefined ? windowX - this.previous : 0;
    this.previous = pose === 'lift' ? windowX : undefined;
    const decay = Math.exp(-6 * dt);
    const cs = Math.cos(10 * dt);
    const sn = Math.sin(10 * dt);
    const a = this.x;
    const b = (this.v + 6 * a) / 10;
    const x = decay * (a * cs + b * sn);
    this.v = 10 * decay * (b * cs - a * sn) - 6 * x;
    this.x = Math.max(-4, Math.min(4, x - move * 0.12));
    return this.x;
  }
}
export type XY = { x: number; y: number };
const wave = (t: number) => Math.sin(t * 2 * Math.PI);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const pt = (x: number, y: number): XY => ({ x, y });
const towards = (a: XY, b: XY, f: number) => pt(mix(a.x, b.x, f), mix(a.y, b.y, f));
export type Limb = {
  target?: XY;
  wrist?: XY;
  roll?: number;
  curl?: number;
  root: XY;
  joint: XY;
  paw: XY;
  active: boolean;
  pad: boolean;
  near: boolean;
};

// Joint positions in the original 128px drawing. Separate the shoulder and hip
// tracks so that weight can shift without dislodging a supporting foot.
export type Rig = {
  head: XY;
  tilt: number;
  chest: XY;
  hip: XY;
  doze: number;
  guard: number;
  stretch: number;
  walk: number;
  lift: number;
  hang: number;
  swing: number;
  settle: number;
  tail: number;
  tailLag: number;
  front: readonly [Limb, Limb];
  rear: readonly [Limb, Limb];
  skeleton?: Skeleton;
  tailDrop?: number;
  handoff?: { previous: Rig; t: number };
};
export function sample(frame: Frame): Rig {
  if (
    frame.pose === 'idle' ||
    frame.pose === 'pounce' ||
    frame.pose === 'lift' ||
    frame.pose === 'land'
  )
    return coreFrame(frame);
  return secondary(frame);
}
// P4 poses retain their existing authored trajectories during the r2 review.
function secondary(frame: Frame): Rig {
  const { pose, elapsed: ms, time } = frame;
  const is = (p: Pose) => Number(pose === p);
  const beat = (p: Pose, a: number, b: number, c: number, d: number) =>
    is(p) * pulse(ms, a, b, c, d);
  const breathing = wave(time / 3700);
  const doze = is('sleep') * ramp(ms, 0, 910) + is('wake') * (1 - ramp(ms, 360, 1200));
  const guard = is('focus') * ramp(ms, 0, 590) + is('peek') * (1 - pulse(ms, 0, 300, 970, 1350));
  const glance = beat('peek', 0, 300, 970, 1350);
  const rub = beat('rub', 0, 320, 850, 1250);
  const flinch = beat('sulk', 0, 200, 740, 1100);
  const groom = beat('groom', 0, 480, 2230, 2800);
  const lick = is('groom') * lickAt(ms);
  const stretch = beat('stretch', 0, 565, 845, 1350);
  const wavePaw = beat('offer', 0, 420, 1110, 1600);
  const petLean = wave(ms / 770) * rub;
  const walk = beat('walk', 0, 310, 3520, durations.walk);
  const stride = ms / 645;
  const dx = walk * wave(ms / durations.walk) * 9;
  // A four-beat walk. During stance each foot stays at its ground coordinate,
  // even when the shoulders turn. Move to the next foothold only in the air.
  function step(phase: number, height: number) {
    if (!walk) return pt(0, 0);
    const cycle = stride + phase;
    const progress = Math.min(1, (cycle % 1) / 0.42);
    const off = (Math.floor(cycle) - phase) * 645;
    const plant = (at: number) => (at < 310 || at > 3520 ? 0 : 9 * wave(at / durations.walk));
    return pt(
      walk * mix(plant(off - 0.29 * 645), plant(off + 0.71 * 645), ease(progress)),
      -walk * height * Math.sin(progress * Math.PI) ** 2,
    );
  }
  const trot = walk * wave(stride);
  const balance = dx + 1.6 * trot;
  const hip = pt(56 + balance + 3 * stretch + 9 * doze, 95 + 5 * doze - 7 * stretch - 10 * walk);
  const chest = pt(
    51 + balance - 5 * doze - 8 * stretch + 2 * petLean - 3 * rub + 3 * groom,
    72 +
      25 * doze +
      13 * stretch +
      6 * guard +
      4 * rub +
      breathing * (1 - doze * 0.65) -
      Math.abs(trot) * 2,
  );
  const head = pt(
    50 +
      dx -
      7 * doze -
      12 * stretch -
      6 * rub +
      5 * petLean +
      7 * groom -
      3 * wavePaw +
      3 * flinch,
    40 +
      38 * doze +
      25 * stretch +
      8 * guard -
      3 * glance +
      5 * rub +
      4 * petLean -
      3 * flinch +
      6 * groom +
      3 * lick -
      4 * wavePaw +
      breathing -
      Math.abs(trot) * 2,
  );
  const tilt =
    -7 * doze -
    6 * stretch -
    13 * rub -
    5 * petLean +
    9 * flinch +
    8 * groom -
    3 * lick -
    6 * wavePaw -
    5 * glance +
    2 * trot;

  function front(side: -1 | 1): Limb {
    const right = side > 0;
    const root = pt(chest.x + side * 13, chest.y + 2);
    const strideOffset = step(right ? 0.5 : 0, 10);

    const free = right ? groom + wavePaw : 0;
    const idle = pt(right ? 65 : 38, 110);
    let paw = pt(idle.x + strideOffset.x, idle.y + strideOffset.y);
    paw = towards(paw, pt(right ? 59 : 26, 111), doze);
    paw = towards(paw, pt(right ? 55 : 17, right ? 113 : 114), stretch);
    if (right) {
      // The wrist rotates up, then the tongue meets the top of the raised paw.
      paw = towards(paw, pt(52 - 2 * lick, 73 + 2 * lick), groom);
      paw = towards(paw, pt(85 + 3 * wave(ms / 470), 62 + 4 * wave(ms / 460)), wavePaw);
    }
    const joint = pt(
      mix(root.x, paw.x, 0.46) + side * (1 + 9 * free + 4 * stretch),
      mix(root.y, paw.y, 0.51) + (right ? 17 * groom + 10 * wavePaw : 0),
    );
    return {
      root,
      joint,
      paw,
      active: walk > 0.05 || Math.hypot(paw.x - idle.x, paw.y - idle.y) > 0.52,
      pad: right && wavePaw > 0.55,
      near: right ? wavePaw + groom > 0.12 : false,
    };
  }
  function rear(side: -1 | 1): Limb {
    const right = side > 0;
    const strideOffset = step(right ? 0.74 : 0.24, 7);
    const root = pt(hip.x + side * 18, hip.y - 6);
    const paw = pt(
      (right ? 78 : 27) + strideOffset.x + side * 3 * walk + (right ? 8 : 9) * doze + stretch * 6,
      106 + strideOffset.y,
    );
    const joint = pt(mix(root.x, paw.x, 0.55) + side * 2, mix(root.y, paw.y, 0.6));
    return {
      root,
      joint,
      paw,
      active: walk > 0.05,
      pad: false,
      near: false,
    };
  }
  return {
    head,
    tilt,
    chest,
    hip,
    doze,
    guard,
    stretch,
    walk,
    lift: 0,
    hang: 0,
    swing: 0,
    settle: 0,
    front: [front(-1), front(1)] as const,
    rear: [rear(-1), rear(1)] as const,
    tail:
      wave(time / 3130) * (1 - 0.8 * doze - 0.6 * guard) +
      0.65 * flinch * wave(ms / 520) +
      0.32 * rub,
    tailLag: (wave(time / 3130) - 0.35 * wave(time / 1565)) * (1 - 0.8 * doze - 0.6 * guard),
  };
}
