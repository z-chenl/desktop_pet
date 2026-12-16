import type { Point, Pose } from '../contracts.ts';
import type { Frame } from '../motion.ts';
import { pulse, ramp, lickAt, toyAt } from '../animation/curves.ts';
import { keys, type Key } from './desk.ts';

const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const bound = (x: number, max = 1) => Math.max(-max, Math.min(max, x));
function between(a: Point, b: Point, w: number) {
  return { x: mix(a.x, b.x, w), y: mix(a.y, b.y, w) };
}

// Closed-form critical damping, with the velocity carried across target changes.
class Follow {
  v = 0;
  x: number;
  constructor(x: number) {
    this.x = x;
  }
  step(goal: number, ms: number, tau: number) {
    const d = this.x - goal,
      k = this.v + d / tau,
      q = Math.exp(-ms / tau);
    this.x = goal + (d + k * ms) * q;
    this.v = (this.v - (k * ms) / tau) * q;
    return this.x;
  }
}
type Hand = Point & { curl: number; squish: number };
type Beat = { key: Key; at: number; from: Hand; source: 'rhythm' | 'note' | 'demo' };
const down = 100,
  hold = 48,
  back = 156;
const hand = (x: number, y: number, curl = 0): Hand => ({ x, y, curl, squish: 0 });

class Paw {
  now: Hand;
  beat?: Beat;
  release?: { at: number; from: Hand };
  cancel(time: number) {
    if (this.beat) this.release = { at: time, from: this.now };
    this.beat = undefined;
  }
  constructor(x: number, y: number) {
    this.now = hand(x, y);
  }
  sample(time: number, rest: Hand) {
    const hit = this.beat;
    if (!hit && this.release) {
      const u = ramp(time - this.release.at, 0, 146);
      const { from } = this.release;
      if (u >= 1) this.release = undefined;
      return (this.now = {
        ...between(from, rest, u),
        curl: mix(from.curl, rest.curl, u),
        squish: 0,
      });
    }
    this.release = undefined;
    if (!hit) return (this.now = rest);
    const age = Math.max(0, time - hit.at);
    if (age >= 382) {
      this.beat = undefined;
      return (this.now = rest);
    }
    const dropping = age < down;
    const u = dropping ? ramp(age, 0, down) : ramp(age, down + hold, down + hold + back);
    const depth = pulse(age, down, down + 16, down + hold - 8, down + hold + 24);
    const contact = hand(hit.key.x, hit.key.y - 1 + depth);
    // Rebound above the key before folding back. Successive notes can
    // start from here without a full chest-to-key swing on every tap.
    const hover = rest.curl * (1 - ramp(age, 215, 382));
    const returning = {
      ...between(rest, hand(contact.x, contact.y - 19), hover * 0.64),
      curl: rest.curl * (1 - hover * 0.8),
      squish: 0,
    };
    const a = dropping ? hit.from : contact,
      b = dropping ? contact : returning;
    const p = between(a, b, u);
    const across = ramp(Math.abs(hit.from.x - contact.x), 30, 66);
    const clearance = 4 * u * (1 - u) * (dropping ? 8 + 15 * across : 5);
    return (this.now = {
      x: p.x,
      y: p.y - clearance,
      curl: mix(a.curl, b.curl, u),
      squish: depth + (dropping ? a.squish : 0) * (1 - u),
    });
  }
}

// The right paw can start by itself. Opposite-side pairs deliberately overlap.
export const score: readonly (readonly [number, string])[] = [
  [0, 'A'],
  [138, 'S'],
  [268, 'D'],
  [584, 'D'],
  [1080, 'Shift'],
  [1330, 'L'],
  [1430, 'A'],
  [1506, 'K'],
  [1650, 'J'],
  [1650, 'S'],
  [1820, 'L'],
  [1890, 'D'],
  [2030, 'K'],
  [2110, 'A'],
  [2270, 'J'],
  [2340, 'S'],
  [2540, 'K'],
  [2690, 'A'],
  [2880, 'L'],
  [3080, 'D'],
];

// Each button has its own attack and release. A down/up pair can arrive
// between paints, so keep a short tap visible for at least a few frames.
class MouseButton {
  private start = -Infinity;
  private release = -Infinity;
  set(held: boolean, time: number) {
    if (held === (this.release === Infinity)) return false;
    if (held) {
      this.start = time;
      this.release = Infinity;
    } else {
      this.release = Math.max(time, this.start + 88);
    }
    return true;
  }
  pressure(time: number) {
    return ramp(time - this.start, 0, 38) * (1 - ramp(time - this.release, 0, 84));
  }
}

export class Director {
  private left = new Paw(50, 178);
  private right = new Paw(142, 166);
  private tags: Beat[] = [];
  private last = -Infinity;
  private previousTap = -Infinity;
  private bothUntil = -Infinity;
  private mouseLeft = new MouseButton();
  private mouseRight = new MouseButton();
  private demoStart = -Infinity;
  private next = 0;
  private awake = -Infinity;
  private lastPose: Pose = 'idle';
  private lastPlaying = false;
  private lastElapsed = 0;
  private interrupted?: { pose: Pose; elapsed: number; at: number };
  private gazeTarget = { x: 0, y: 0 };
  private eyeX = new Follow(0);
  private eyeY = new Follow(0);
  private headX = new Follow(0);
  private headY = new Follow(0);
  private tilt = new Follow(0);
  private lean = new Follow(1);
  private grip = new Follow(1);
  private curl = new Follow(0);
  private sleep = new Follow(0);
  private nuzzle = new Follow(0);
  private toys = new Follow(0);
  private roll = new Follow(0);
  private momentum = new Follow(0);
  private mx = new Follow(49);
  private my = new Follow(184);
  private rhythm = 0;
  private lastAnonymous = -Infinity;
  petting = false;
  strikes = 0;
  reset() {
    Object.assign(this, new Director(), { strikes: this.strikes });
  }
  private rest(time: number, duration: number) {
    this.left.cancel(time);
    this.right.cancel(time);
    this.demoStart = -Infinity;
    this.previousTap = this.bothUntil = -Infinity;
    this.lastAnonymous = -Infinity;
    this.tags = [];
    this.awake = time + duration;
  }
  gaze(x: number, y: number, time: number) {
    this.gazeTarget = { x: bound(x), y: bound(y) };
    this.awake = Math.max(this.awake, time + 525);
  }
  demo(time: number) {
    this.rest(time, 4400);
    this.demoStart = time;
    this.next = 0;
  }
  touch(active: boolean, time: number) {
    this.petting = active;
    if (active) this.rest(time, 600);
    else this.awake = Math.max(this.awake, time + 680);
  }
  clearMouse() {
    this.mouseLeft = new MouseButton();
    this.mouseRight = new MouseButton();
  }
  mouseButtons(mask: number, time: number) {
    // A click must not cancel a keystroke or force either paw off the keyboard.
    const left = this.mouseLeft.set(!!(mask & 1), time);
    const right = this.mouseRight.set(!!(mask & 2), time);
    if (left || right) this.awake = Math.max(this.awake, time + 200);
  }
  click(time: number, button: 'left' | 'right' = 'left') {
    const target = button === 'left' ? this.mouseLeft : this.mouseRight;
    if (!target.set(true, time)) return;
    target.set(false, time);
    this.awake = Math.max(this.awake, time + 200);
  }
  strike(time: number, id?: string) {
    this.demoStart = -Infinity;
    this.hit(time, id, id === undefined ? 'rhythm' : 'note');
  }
  clearNoteStrikes(time: number) {
    for (const paw of [this.left, this.right]) {
      if (paw.beat?.source === 'note') paw.cancel(time);
    }
    this.tags = this.tags.filter((beat) => beat.source !== 'note');
  }
  private hit(time: number, id: string | undefined, source: Beat['source']) {
    const key = keys.find((k) => k.id === (id ?? ''));
    if (id !== undefined && !key) return;
    // These are synthetic animation destinations. Start each phrase with the
    // free paw, then alternate only while the typing rhythm is sustained.
    if (!key && time - this.lastAnonymous >= 300 && this.rhythm % 2) this.rhythm++;
    const chosen = key ?? keys.find((k) => k.id === 'DKSJALFK'[this.rhythm % 8])!;
    if (!key) {
      this.lastAnonymous = time;
      this.rhythm++;
    }
    const pair = time < this.bothUntil;
    const left = chosen.id === 'Space' ? pair && this.strikes % 2 === 0 : chosen.x < 148;
    if (left || pair) this.bothUntil = time + 385;
    const paw = left ? this.left : this.right;
    // A burst that overtakes the same hand redirects it from its live position.
    // Superseded targets never emit ghost key highlights or labels.
    if (paw.beat && time - paw.beat.at < down) this.tags = this.tags.filter((b) => b !== paw.beat);
    paw.beat = { key: chosen, at: time, from: paw.now, source };
    this.tags.push(paw.beat);
    this.previousTap = time;
    this.strikes++;
    this.awake = Math.max(this.awake, time + 1230);
  }
  busy(now: number) {
    return (
      this.petting ||
      now < this.awake ||
      Math.abs(this.lean.v) > 0.00006 ||
      Math.abs(this.grip.v) > 0.00008 ||
      Math.abs(this.curl.v) > 0.0001 ||
      !!this.left.beat ||
      !!this.right.beat
    );
  }
  sample(m: Frame) {
    const { time: t, pose, elapsed: e, playing } = m;
    const dt = Math.max(0, Math.min(180, t - this.last));
    this.last = t;
    const switched = pose !== this.lastPose || playing !== this.lastPlaying;
    if (pose !== this.lastPose) {
      this.interrupted = { pose: this.lastPose, elapsed: this.lastElapsed, at: t };
    }
    this.lastElapsed = e;
    if (switched) {
      if (playing || pose === 'lift' || pose === 'offer' || pose === 'sleep') this.rest(t, 720);
      this.awake = Math.max(this.awake, t + 940);
      this.lastPose = pose;
      this.lastPlaying = playing;
    }
    if (Number.isFinite(this.demoStart)) {
      while (this.next < score.length && t >= this.demoStart + score[this.next]![0]) {
        const [at, id] = score[this.next++]!;
        this.hit(this.demoStart + at, id, 'demo');
      }
      if (this.next === score.length) this.demoStart = -Infinity;
    }

    const age = t - this.previousTap;
    const two = t < this.bothUntil;
    const punching = age < 278;
    const gaze = this.gazeTarget;
    const clock = t / 1000;
    // Keep the last evaluated gesture while it fades out on interruption.
    const past = this.interrupted;
    const local = (p: Pose) => (pose === p ? e : past?.pose === p ? past.elapsed : 0);
    const beat = (p: Pose, a: number, b: number, c: number, d: number) =>
      pulse(local(p), a, b, c, d) *
      (pose === p ? 1 : past?.pose === p ? 1 - ramp(t - past.at, 0, 186) : 0);
    const grooming = beat('groom', 0, 460, 2180, 2770);
    const wave = beat('offer', 0, 410, 1030, 1570);
    const stretch = beat('stretch', 0, 380, 810, 1330);
    const step = beat('walk', 0, 380, 3420, 3860);
    const peek = beat('peek', 0, 210, 950, 1310);
    const startled = beat('sulk', 0, 156, 681, 1080);
    const grab = pose === 'lift' ? e : pose === 'land' ? m.liftDuration : 0;
    const drop = pose === 'land' ? e : 0;
    const lift = ramp(grab, 0, 264) * (1 - ramp(drop, 0, 200));
    const loose = ramp(grab, 62, 400) * (1 - ramp(drop, 32, 275));
    const squash = ramp(grab, 0, 212) * pulse(drop, 132, 220, 245, 508);
    const swing = loose * bound((m.sway ?? 0) * 0.2 + 0.23 * Math.sin(clock * 4));
    const asleep = this.sleep.step(+(pose === 'sleep'), dt, pose === 'sleep' ? 155 : 78);
    const rub = beat('rub', 0, 255, 765, 1220);
    const pet = this.nuzzle.step(this.petting ? 1 : rub, dt, 52);
    const toy = this.toys.step(+playing, dt, 52);
    const reach = beat('pounce', 38, 334, 380, 736);
    const focus = pose === 'focus' && !punching ? 1 : 0;
    const hide = Math.max(lift, toy, step);
    const free =
      (1 - hide) *
      (1 - asleep) *
      (1 - pet) *
      (1 - grooming) *
      (1 - stretch) *
      (1 - wave) *
      (1 - peek);
    const want = two ? 0 : free;
    const grip = this.grip.step(want, dt, want < 0.5 ? 31 : 44);
    const lean = this.lean.step(want * (punching ? 0.72 : 1), dt, 77);
    // A frame can straddle the release instant, especially at low frame rates.
    const lowering = Math.min(dt, Math.max(0, age - 896));
    if (lowering < dt) this.curl.step(1, dt - lowering, 50);
    const curl = lowering ? this.curl.step(0, lowering, 35) : this.curl.x;
    const typing = this.roll.step(+(two || punching), dt, 64);
    const lastKey = this.tags.at(-1);
    const bias = lastKey ? bound((lastKey.key.x - 148) / 60) : 0;
    const rock = this.momentum.step(bias * typing, dt, 78);
    const mouseLeft = this.mouseLeft.pressure(t);
    const mouseRight = this.mouseRight.pressure(t);
    const click = Math.max(mouseLeft, mouseRight);
    const mx = this.mx.step(49 + gaze.x * 7 * grip, dt, 38);
    const my = this.my.step(184 + gaze.y * 5 * grip, dt, 40);

    const tx = mix(gaze.x, bias * 0.6, typing * 0.75) - reach * 0.58;
    const ty = mix(gaze.y, 0.93, typing) + reach * 0.42;
    const ex = this.eyeX.step(bound(tx), dt, 23);
    const ey = this.eyeY.step(bound(ty), dt, 26);
    const look = this.headX.step(ex, dt, 59);
    const nod = this.headY.step(ey, dt, 70);
    const tilt = this.tilt.step(
      look * 0.095 +
        rock * 0.086 -
        lean * 0.046 +
        pet * 0.14 * Math.sin(clock * 5) +
        grooming * 0.15 +
        peek * 0.16 +
        swing * 0.074,
      dt,
      59,
    );
    const breath = Math.sin(clock * 3.09);
    const gait = step * Math.sin(local('walk') * 0.009);
    const base = { x: 131 + swing * 12 + gait * 4, y: 168 + loose * 11 - lift * 7 + step * 1.2 };
    const head = {
      x:
        146 -
        62 * lean +
        3.7 * look +
        rock * 5 -
        15 * reach +
        pet * 3.6 * Math.sin(clock * 5) -
        14 * grooming -
        14 * asleep -
        14 * lift +
        4 * peek +
        3 * gait +
        stretch * 8,
      // Sit tall over the planted feet. Ease out the added seated height
      // when the body compresses or hangs, keeping the sleeping chin low.
      y:
        85 -
        11 * (1 - asleep) * (1 - lift) * (1 - squash) +
        4 * typing +
        nod * 3 +
        breath * 1.05 +
        pet * 5 +
        asleep * 45 -
        15 * lift +
        squash * 12 +
        stretch * 16 +
        grooming * 7 +
        reach * 7 +
        focus * 4 -
        peek * 8 -
        startled * 4,
    };
    const blink = pulse(t % 3960, 2460, 2530, 2630, 2710);
    const shut = Math.max(blink * (1 - lift), pet, asleep, grooming, startled * 0.43);
    const feet = ([-1, 1] as const).map((side) => ({
      x:
        base.x +
        side * (27.5 - 10.5 * loose) +
        swing * 5 +
        step * side * Math.cos(local('walk') * 0.009) * 3,
      y:
        base.y -
        2 +
        loose * (26 + Math.sin(clock * 5 + side) * 3) +
        squash * 1.3 -
        5 * Math.max(0, side * gait),
    }));
    const arms = ([this.left, this.right] as const).map((paw, i) => {
      const side = i === 0 ? -1 : 1;
      const curled = hand(base.x + side * 21 + rock * 2, 143 + 2 * Math.sin(clock * 6 + side), 1);
      const seated = hand(base.x + side * 8 + gait * side * 4, 164 + Math.min(0, gait * side) * 8);
      let dest = { ...between(seated, curled, curl), curl, squish: 0 };
      const place = (p: Hand, w: number) => {
        dest = {
          ...between(dest, p, w),
          curl: mix(dest.curl, p.curl, w),
          squish: mix(dest.squish, p.squish, w),
        };
      };
      if (i === 0) {
        const shift = (mouseRight - mouseLeft) * 0.8;
        place(hand(mx + 1 + shift, my - 6 + click * 1.3), grip);
      }
      place(hand(base.x + side * 20, 139 + breath * 1.8, 1), pet);
      place(hand(base.x + side * 17, base.y + 2), asleep);
      place(hand(base.x + side * 19, 177 + side * 3), stretch);
      if (i === 0) {
        const ball = toyAt(0);
        place(hand(ball.x * 1.5 + 19, ball.y * 1.5 - 12), reach);
        place(hand(head.x - 14, head.y + 36 - 18 * lickAt(local('groom')), 0.18), grooming);
        dest.x -= 16 * Math.sin(Math.PI * grooming);
      } else {
        place(hand(199, 122 + Math.sin(clock * 13) * 5, 0.18), wave);
        place(seated, toy);
      }
      place(
        hand(
          130 + side * 26 + 12 * swing + 3 * Math.sin(5 * clock + side),
          161 + loose * 14 + 4 * Math.cos(6 * clock + side),
        ),
        lift,
      );
      dest.y += squash * 3;
      return paw.sample(t, dest);
    });
    this.tags = this.tags.filter((b) => t - b.at < down + 520);
    const pressures = new Map<string, number>();
    const tags: { key: Key; age: number }[] = [];
    for (const b of this.tags) {
      const ms = t - b.at - down;
      if (ms < 0) continue;
      if (ms < hold + 66) pressures.set(b.key.id, 1 - ramp(ms, hold, hold + 66));
      if (b.source !== 'rhythm') tags.push({ key: b.key, age: ms });
    }
    return {
      ...m,
      base,
      head,
      tilt,
      ex,
      ey,
      look,
      nod,
      shut,
      pet,
      asleep,
      startled,
      grooming,
      lean,
      breath,
      lift,
      loose,
      swing,
      squash,
      step,
      rock,
      typing,
      reach,
      grip,
      feet,
      arms,
      mx,
      my,
      mouseLeft,
      mouseRight,
      click,
      desk: 1 - ramp(hide, 0, 0.75),
      pressures,
      tags,
    };
  }
}
export type FlatFrame = ReturnType<Director['sample']>;
