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
export const ease = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
export const ramp = (ms: number, start: number, end: number) => ease((ms - start) / (end - start));
export const pulse = (ms: number, start: number, peak: number, hold: number, end: number) =>
  ramp(ms, start, peak) * (1 - ramp(ms, hold, end));
export function lickAt(ms: number) {
  return Math.max(...[760, 1330, 1900].map((t) => pulse(ms, t - 190, t - 20, t + 20, t + 190)));
}
export const origin = { x: 16, y: 35 };
export const contactMs = 340;
// One full 30 Hz sample of contact, even if a click falls between frames.
export const releaseMs = contactMs + 40;
export function toyAt(ms: number) {
  const t = Math.max(0, ms - releaseMs);
  const roll =
    (1 - Math.max(0, 1 - t / 210) ** 2) * (1 - ramp(t, 252, durations.pounce - releaseMs));
  const air =
    Math.max(0, 1 - ((t - 145) / 145) ** 2) * 19 + Math.max(0, 1 - ((t - 350) / 60) ** 2) * 4;
  return { x: origin.x + 6 - 9 * roll, y: origin.y + 105 - air, radius: 12, angle: -100 * roll };
}
export const stageSize = 160;
export type XY = { x: number; y: number };
const wave = (t: number) => Math.sin(t * 2 * Math.PI);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const pt = (x: number, y: number): XY => ({ x, y });
const towards = (a: XY, b: XY, f: number) => pt(mix(a.x, b.x, f), mix(a.y, b.y, f));
export type Limb = { root: XY; joint: XY; paw: XY; active: boolean; pad: boolean; near: boolean };

// Joint positions in the original 128px drawing. Separate the shoulder and hip
// tracks so that weight can shift without dislodging a supporting foot.
export function sample(frame: Frame) {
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
  const toy = Number(frame.playing && (pose === 'pounce' || pose === 'idle'));
  const load = beat('pounce', 0, 135, 190, 320);
  const strike = beat('pounce', 165, contactMs, 408, 760);
  const pull = beat('pounce', releaseMs, 492, 545, 775);
  // For a short grab land starts exactly at the pose reached when released.
  const airborne = pose === 'lift' || pose === 'land';
  const held = pose === 'land' ? frame.liftDuration : ms;
  const drop = is('land') * ramp(ms, 0, 190);
  const suspension = airborne ? ramp(held, 0, 310) : 0;
  const lift = suspension * (1 - drop);
  const floatTime = held + is('land') * ms;
  const hang = airborne ? ramp(held, 45, 385) * (1 - is('land') * ramp(ms, 20, 205)) : 0;
  const settle =
    is('land') * suspension * (pulse(ms, 82, 218, 239, 389) - 0.2 * pulse(ms, 246, 370, 410, 550));
  const swing =
    hang * (2.1 * wave(floatTime / 1500) + 1.2 * wave(floatTime / 915) + (frame.sway ?? 0));
  const balance = dx + 1.6 * trot;
  const hip = pt(
    56 + balance + 3 * stretch + 9 * doze - 2 * hang + swing,
    95 - 17 * lift + 5 * doze - 7 * stretch + 2 * settle - 10 * walk,
  );
  const chest = pt(
    51 +
      balance -
      5 * doze -
      8 * stretch +
      2 * petLean -
      3 * rub +
      3 * groom +
      2 * load -
      3 * strike +
      2 * lift +
      swing * 0.4,
    72 +
      25 * doze +
      13 * stretch +
      6 * guard +
      4 * rub -
      31 * lift +
      6 * settle +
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
      3 * flinch -
      4 * toy -
      3 * strike +
      3 * lift,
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
      2 * toy +
      5 * load +
      2 * strike -
      32 * lift +
      10 * settle +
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
    9 * toy -
    4 * strike -
    6 * wavePaw -
    5 * glance +
    2 * trot -
    5 * lift +
    2 * settle;

  function front(side: -1 | 1): Limb {
    const right = side > 0;
    const root = pt(chest.x + side * 13, chest.y + 2);
    const strideOffset = step(right ? 0.5 : 0, 10);
    const reach = right ? 0 : strike;
    const free = right ? groom + wavePaw : load + 0.48 * strike;
    const idle = pt(right ? 65 : 38, 110);
    let paw = pt(idle.x + strideOffset.x + side * settle * 3, idle.y + strideOffset.y);
    paw = towards(paw, pt(right ? 59 : 26, 111), doze);
    paw = towards(paw, pt(right ? 55 : 17, right ? 113 : 114), stretch);
    if (right) {
      // The wrist rotates up, then the tongue meets the top of the raised paw.
      paw = towards(paw, pt(52 - 2 * lick, 73 + 2 * lick), groom);
      paw = towards(paw, pt(85 + 3 * wave(ms / 470), 62 + 4 * wave(ms / 460)), wavePaw);
    } else {
      // Wind up above the floor, uncurl, touch the ball and draw the wrist back.
      const wind = beat('pounce', 0, 147, 174, contactMs);
      paw = towards(paw, pt(42, 83), wind);
      const ball = toyAt(contactMs);
      const touch = pt(ball.x - origin.x + ball.radius + 8, ball.y - origin.y - 1);
      paw = towards(paw, touch, strike);
      // The leading pixel of the mitten reaches the yarn on the contact tick.
      if (strike && ms < contactMs) paw.x = Math.max(paw.x, touch.x + 1);
      paw = towards(paw, pt(23, 92), pull);
    }
    const pendulum = wave(floatTime / 1050 + (right ? 0.45 : 0));
    const curl = pulse((floatTime + (right ? 550 : 0)) % 1760, 295, 550, 640, 950);
    const heldPaw = pt(
      53 + side * (14 - 4 * curl) + swing + pendulum * 4,
      81 + (right ? 1 : -1) + 2 * pendulum - curl * 8,
    );
    paw = towards(paw, heldPaw, lift);
    const joint = pt(
      mix(root.x, paw.x, 0.46) + side * (1 + 9 * free + 2 * hang + 4 * stretch),
      mix(root.y, paw.y, 0.51) +
        (right ? 17 * groom + 10 * wavePaw : 2 * load - 3 * reach) +
        1.8 * hang,
    );
    return {
      root,
      joint,
      paw,
      active: walk > 0.05 || Math.hypot(paw.x - idle.x, paw.y - idle.y) > 0.52,
      pad: (right && wavePaw > 0.55) || (hang > 0.55 && curl > 0.48),
      near: right ? wavePaw + groom > 0.12 : false,
    };
  }
  function rear(side: -1 | 1): Limb {
    const right = side > 0;
    const strideOffset = step(right ? 0.74 : 0.24, 7);
    const root = pt(hip.x + side * 18, hip.y - 6);
    const seated = pt(
      (right ? 78 : 27) + strideOffset.x + side * 3 * walk + (right ? 8 : 9) * doze + stretch * 6,
      106 + strideOffset.y,
    );
    const flex = pulse((floatTime + (right ? 0 : 730)) % 2130, 260, 495, 535, 865);
    const drift = wave(floatTime / 1320 + (right ? 0.3 : 0.84));
    const fall = hang * (1 - is('land') * ramp(ms, 0, 130));
    const paw = towards(
      seated,
      pt(
        54 + side * (12 + flex * 9) + swing * 1.8 + drift * 3,
        105 + drift * 2 + (right ? 1 : -1) - 9 * flex,
      ),
      fall,
    );
    // Rear toes reach down and catch the weight before the front wrists settle.
    paw.y += is('land') * suspension * 4 * pulse(ms, 0, 123, 149, 211);
    const joint = pt(
      mix(root.x, paw.x, 0.55) + side * (2 + 2 * flex),
      mix(root.y, paw.y, 0.6) - 2 * flex,
    );
    return {
      root,
      joint,
      paw,
      active: walk > 0.05 || hang > 0.05,
      pad: fall > 0.4 && flex > 0.58,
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
    lift,
    hang,
    swing,
    settle,
    front: [front(-1), front(1)] as const,
    rear: [rear(-1), rear(1)] as const,
    tail:
      wave(time / 3130) * (1 - 0.8 * doze - 0.6 * guard) +
      0.65 * flinch * wave(ms / 520) +
      0.45 * strike +
      0.32 * rub,
    tailLag: (wave(time / 3130) - 0.35 * wave(time / 1565)) * (1 - 0.8 * doze - 0.6 * guard),
  };
}
export type Rig = ReturnType<typeof sample>;
