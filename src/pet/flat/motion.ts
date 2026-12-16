import type { Point, Pose } from '../contracts.ts';
import type { Frame } from '../motion.ts';
import { pulse, ramp, toyAt } from '../animation/curves.ts';
import { breathing, flick, footfall, hunt, lids, listen } from './cadence.ts';
import { stroke, wash, rubs, type Contact } from './gestures.ts';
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
    const arc = 4 * u * (1 - u);
    const clearance = arc * (dropping ? (0.68 + 0.64 * (1 - u)) * (9 + 15 * across) : 9);
    return (this.now = {
      x: p.x,
      y: p.y - clearance,
      curl: Math.min(1, mix(a.curl, b.curl, u) + arc * (dropping ? 0.38 : 0.65)),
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
  private interrupted = new Map<Pose, { elapsed: number; at: number }>();
  private touchAt = -Infinity;
  private released = -Infinity;
  private spot: Contact = { zone: 'crown', side: 0 };
  private reaction = new Follow(0);
  private responseSide = new Follow(0);
  private lastLook = -Infinity;
  private cheek = new Follow(0);
  private pendulum = new Follow(0);
  private attend = new Follow(0);
  private shoulderRoll = new Follow(0);
  private compression = new Follow(0);
  private tailBase = new Follow(0);
  private tailTip = new Follow(0);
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
  private lastElbow?: Point;
  private strikeElbow?: Point;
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
    this.lastLook = time;
    this.gazeTarget = { x: bound(x), y: bound(y) };
    this.awake = Math.max(this.awake, time + 525);
  }
  demo(time: number) {
    this.rest(time, 4400);
    this.demoStart = time;
    this.next = 0;
  }
  touch(active: boolean, time: number, spot: Contact = { zone: 'crown', side: 0 }) {
    if (active) {
      this.touchAt = time;
      this.spot = spot;
      this.released = Infinity;
      this.rest(time, 600);
    } else if (this.petting) {
      this.released = Math.max(time, this.touchAt + (rubs(this.spot) ? 405 : 230));
      this.awake = Math.max(this.awake, this.released + 920);
    }
    this.petting = active;
  }
  cancelContact() {
    this.petting = false;
    this.touchAt = this.released = -Infinity;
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
    if (left) this.strikeElbow = this.lastElbow;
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
      this.interrupted.set(this.lastPose, { elapsed: this.lastElapsed, at: t });
      this.interrupted.delete(pose);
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
    const clock = t / 1000;
    // Freeze an interrupted gesture at its last sampled phase. Let its
    // contribution fade even if a second cue interrupts the first transition.
    for (const [name, past] of this.interrupted) {
      if (t - past.at >= 220) this.interrupted.delete(name);
    }
    const local = (p: Pose) => (pose === p ? e : (this.interrupted.get(p)?.elapsed ?? 0));
    const weight = (p: Pose) => {
      const past = this.interrupted.get(p);
      return pose === p ? 1 : past ? 1 - ramp(t - past.at, 0, 220) : 0;
    };
    const beat = (p: Pose, a: number, b: number, c: number, d: number) =>
      pulse(local(p), a, b, c, d) * weight(p);
    const grooming = beat('groom', 0, 760, 4330, 4900);
    const washPaw = wash(local('groom'));
    const wave = beat('offer', 70, 490, 1060, 1580);
    const beckon = beat('offer', 490, 680, 730, 915) + 0.6 * beat('offer', 890, 1030, 1060, 1260);
    const stretch = beat('stretch', 110, 590, 830, 1320);
    const extend = beat('stretch', 0, 395, 880, 1330);
    const step = beat('walk', 0, 390, 3440, 3880);
    const peek = beat('peek', 0, 270, 815, 1340);
    const startled = beat('sulk', 0, 136, 320, 1080);
    const waking = beat('wake', 0, 355, 790, 1180);
    const rising = Math.max(
      beat('wake', 0, 310, 1200, 1420),
      (1 - ramp(local('stretch'), 395, 560)) * weight('stretch'),
    );
    const grab = pose === 'lift' ? e : pose === 'land' ? m.liftDuration : 0;
    const drop = pose === 'land' ? e : 0;
    const lift = ramp(grab, 0, 264) * (1 - ramp(drop, 0, 200));
    const loose = ramp(grab, 62, 400) * (1 - ramp(drop, 32, 275));
    const squash = ramp(grab, 0, 212) * pulse(drop, 132, 220, 245, 508);
    const sway = this.pendulum.step(bound((m.sway ?? 0) * 0.25), dt, 44);
    const swing = loose * (sway + 0.12 * Math.sin(grab * 0.009) * Math.exp(-grab / 600));
    const settling = pose === 'sleep';
    const nap = settling ? 0.32 * ramp(e, 30, 690) + 0.68 * ramp(e, 570, 1580) : 0;
    const asleep = this.sleep.step(
      pose === 'wake' && e < 255 ? this.sleep.x : nap,
      dt,
      settling ? 52 : pose === 'wake' ? 110 : 57,
    );
    const closing = settling
      ? Math.max(pulse(e, 80, 320, 390, 740) * 0.85, ramp(e, 600, 1210))
      : asleep * (1 - ramp(local('wake'), 0, 360) * weight('wake'));
    if (
      this.touchAt !== -Infinity &&
      (playing || !['idle', 'rub', 'focus'].includes(pose) || punching)
    )
      this.cancelContact();
    const contactAge = t - this.touchAt;
    const localTouch = t < this.released + 1300;
    const rub = beat('rub', 0, 285, 735, 1220);
    const { zone, side: touchSide } = this.spot;
    const press = stroke(contactAge, t - this.released, touchSide, zone === 'cheek');
    const headContact = localTouch && rubs(this.spot);
    const pet = this.nuzzle.step(localTouch ? (headContact ? press.contact : 0) : rub, dt, 46);
    const rubSide = this.cheek.step(
      localTouch
        ? press.lean
        : (ramp(local('rub'), 0, 380) -
            1.56 * ramp(local('rub'), 415, 910) +
            0.56 * ramp(local('rub'), 910, 1200)) *
            weight('rub'),
      dt,
      55,
    );
    const chin = pet * (headContact ? press.lift : 1);
    const reaction = this.reaction.step(
      localTouch && !headContact
        ? ramp(contactAge, 0, 140) * (1 - ramp(t - this.released, 0, 470))
        : 0,
      dt,
      42,
    );
    const turn = this.responseSide.step(reaction * touchSide, dt, 65);
    const pawTouch = zone === 'paw' ? reaction : 0;
    const washWeight = washPaw.fold * weight('groom');
    const toy = this.toys.step(+playing, dt, 52);
    const chase = hunt(local('pounce'));
    const reach = chase.strike * weight('pounce');
    const load = chase.load * weight('pounce');
    const fold = chase.fold * weight('pounce');
    const settle = chase.settle * weight('pounce');
    const focus = this.attend.step(+(pose === 'focus' && !punching), dt, 110);
    const hide = Math.max(lift, toy, step);
    const seatedWeight = two
      ? 0
      : (1 - hide) * (1 - asleep) * (1 - extend) * (1 - wave) * (1 - rising);
    // Let the shoulder follow a fast wrist. A supported nuzzle and a
    // quick glance don't need the whole 62-unit cross-desk transfer.
    const want =
      seatedWeight * (1 - pet * 0.26) * (1 - grooming) * (1 - pawTouch) * (1 - 0.075 * peek);
    const gripPosition = this.grip.step(want, dt, want < 0.5 ? 37 : 44);
    // Pin a supporting paw instead of letting a subpixel spring slide forever.
    const grip = want === 0 && gripPosition < 0.0001 ? 0 : gripPosition;
    const support = seatedWeight * (1 - 0.13 * pet) * (1 - 0.22 * peek) * (1 - 0.56 * grooming);
    // The further the free paw travels, the more of the reach comes from
    // the torso. Keep the other wrist on the mouse until it has its own beat.
    const lastKey = this.tags.at(-1);
    const bias = lastKey ? bound((lastKey.key.x - 148) / 60) : 0;
    const acrossDesk = punching && !two ? ramp(bias, 0, 1) : 0;
    const lean = this.lean.step(
      support * (punching ? 0.8 - 0.24 * acrossDesk : 1),
      dt,
      two ? 77 : punching ? 58 : 98,
    );
    // A frame can straddle the release instant, especially at low frame rates.
    const lowering = Math.min(dt, Math.max(0, age - 896));
    if (lowering < dt) this.curl.step(1, dt - lowering, 50);
    const curl = lowering ? this.curl.step(0, lowering, 35) : this.curl.x;
    const typing = this.roll.step(+(two || punching), dt, 64);
    const rock = this.momentum.step(bias * typing, dt, 78);
    const mouseLeft = this.mouseLeft.pressure(t);
    const mouseRight = this.mouseRight.pressure(t);
    const click = Math.max(mouseLeft, mouseRight);
    // Quiet eyes briefly leave a stationary pointer. A new target always
    // takes priority. No idle sweeping while the cat is on watch.
    const quiet = ramp(t - this.lastLook, 2350, 3950) * (1 - focus);
    const glance =
      quiet *
      (pulse(t % 17300, 3070, 3290, 4310, 4860) -
        0.78 * pulse(t % 17300, 10140, 10320, 11020, 11470));
    const gaze = this.gazeTarget;
    const mx = this.mx.step(49 + gaze.x * 7 * grip, dt, 38);
    const my = this.my.step(184 + gaze.y * 5 * grip, dt, 40);
    const tx = mix(gaze.x * (1 - quiet * 0.54) + glance * 0.69, bias * 0.62, typing * 0.75);
    const ty = mix(gaze.y * (1 - quiet * 0.48) - 0.23 * Math.abs(glance), 0.93, typing);
    const attentive = 1 - Math.max(asleep, pet, grooming);
    const ex = this.eyeX.step(
      bound(mix(tx, -0.9, toy) * (1 - reaction) + 0.32 * wave + turn * 1.4) * attentive,
      dt,
      23,
    );
    const ey = this.eyeY.step(
      bound(mix(ty, 0.72 - 0.48 * fold, toy) - peek * 0.56 + 0.17 * focus) * attentive,
      dt,
      26,
    );
    const look = this.headX.step(ex, dt, 61);
    const nod = this.headY.step(ey - 1.25 * chin + 0.72 * grooming + 0.46 * reaction, dt, 75);
    const breath = breathing(t);
    const stride = (local('walk') * 2 * Math.PI) / 710;
    const gait = step * Math.sin(stride);
    const bounce = step * (1 - Math.cos(2 * stride)) * 0.5;
    const tapLoad = this.compression.step(pulse(age, 30, 90, 105, 205), dt, 26);
    const transfer = this.shoulderRoll.step(
      rock * 0.82 + 0.43 * click * grip - 0.62 * grooming + 0.42 * wave + 0.66 * reach,
      dt,
      48,
    );
    const tilt = this.tilt.step(
      look * 0.108 +
        rock * 0.068 -
        lean * 0.046 +
        pet * (0.03 + 0.31 * rubSide) +
        0.115 * turn +
        grooming * (0.17 + 0.16 * washPaw.high) +
        peek * 0.205 +
        swing * 0.105 -
        wave * 0.085 -
        0.145 * asleep +
        0.045 * gait +
        0.075 * startled,
      dt,
      58,
    );
    const base = {
      x: 131 + swing * 12 + gait * 4 - 2.6 * stretch + 2 * load,
      y: 168 + loose * 11 - lift * 7 - bounce * 2.3 - 8 * stretch + squash * 3,
    };
    const head = {
      x:
        146 -
        62 * lean * (1 - ramp(asleep, 0.79, 1)) +
        4.6 * look +
        rock * 4.2 -
        23 * reach +
        load * 4 -
        8 * settle +
        pet * (11 * rubSide - 5) +
        4 * turn +
        grooming * (-10 - 4 * washPaw.lick + 2.5 * washPaw.high) -
        39 * asleep -
        14 * lift +
        6 * peek -
        2.5 * gait +
        stretch * 5 -
        6 * wave +
        3 * startled,
      y:
        85 -
        11 * (1 - asleep) * (1 - lift) * (1 - squash) +
        3.2 * typing +
        1.9 * tapLoad +
        1.25 * click * grip +
        nod * 3.4 +
        breath * 0.84 * (1 - asleep) +
        pet * (1.7 - 1.2 * rubSide) -
        9 * chin +
        (zone === 'back' ? -3 : 2) * reaction +
        asleep * 49 -
        15 * lift +
        squash * 12 +
        stretch * 24 +
        grooming * (16 + 6.5 * washPaw.lick - 4.2 * washPaw.high) +
        reach * 12 +
        load * 9 +
        settle * 4 +
        focus * 4 -
        peek * 9 -
        startled * 6 -
        3 * wave -
        1.6 * bounce -
        4 * waking,
    };
    const blink = lids(t) * (1 - Math.max(lift, toy, typing * 0.72));
    const shut = Math.max(
      blink,
      pet,
      closing,
      grooming,
      startled * 0.48,
      waking * 0.41,
      stretch * 0.81,
    );
    // Rotate one pinna independently. Flatten both for a flinch, relax
    // during a rub and turn towards a glance, without scaling the face.
    const ears = ([-1, 1] as const).map((side) =>
      bound(
        0.8 * listen(t, side) * (1 - 0.8 * asleep) +
          0.83 * startled +
          0.42 * asleep +
          0.28 * pet +
          (zone === 'ear' && side === touchSide ? 0.97 : 0.18) * reaction +
          0.32 * side * look -
          0.21 * (peek + toy) +
          0.18 * side * swing +
          (side < 0 ? 0.56 * grooming * washPaw.high : 0),
        1.16,
      ),
    );
    const tailRoot = this.tailBase.step(
      0.4 * look +
        0.54 * gait +
        0.54 * lift +
        0.32 * rock -
        0.72 * stretch +
        0.96 * load -
        reach +
        0.5 * startled,
      dt,
      88,
    );
    const tailEnd = this.tailTip.step(tailRoot, dt, 108);
    const tail = {
      root: tailRoot + 0.34 * flick(t) * (1 - asleep),
      tip:
        tailEnd +
        (zone === 'tail' ? 1.2 : 0.52) * reaction +
        flick(t - 115) * (1 - 0.87 * asleep) +
        0.5 * settle,
    };
    const feet = ([-1, 1] as const).map((side) => {
      const stride = footfall(local('walk'), side, false);
      return {
        x: 131 + side * (27.5 - 10.5 * loose) + swing * 17 + step * stride.x,
        y: 166 + loose * (36 + Math.sin(clock * 3 + side) * 1.65) + step * stride.y,
      };
    });
    const arms = ([this.left, this.right] as const).map((paw, i) => {
      const side = i === 0 ? -1 : 1;
      const curled = hand(
        base.x + side * 21 + rock * 2,
        143 + 1.5 * breath + side * 1.2 * transfer,
        1,
      );
      const front = footfall(local('walk'), side, true);
      const seated = hand(131 + side * 8 + step * front.x, 164 + step * front.y);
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
        place({ ...hand(mx + 1 + shift, my - 6 + click * 1.3), squish: click * 0.81 }, grip);
      }
      // Keep one paw planted when leaning into a stroke.
      if (i === 0) place(hand(63 + 5 * rubSide, 142 + breath * 1.2 - 2 * rubSide, 0.63), pet);
      else place(seated, pet);
      if (touchSide === side) place(hand(i ? 144 : 74, 145, 0.8), pawTouch);
      // Set the paws down one after the other, before resting the chin.
      // On waking, keep both planted until the face has cleared them.
      const tuck = i ? ramp(asleep, 0.19, 0.55) : ramp(asleep, 0.03, 0.43);
      place(hand(i ? 117 : 95, i ? 165 : 164, 0.08), tuck);
      dest.y -= (i ? 15 : 31) * tuck * (1 - tuck);
      const extension = extend * ramp(local('stretch'), i * 85, 235 + i * 85);
      place({ ...hand(131 + side * 23, 177 + side * 3), squish: stretch * 0.88 }, extension);
      if (i === 0) {
        const ball = toyAt(0);
        place(hand(base.x - 15, 147, 0.94), load);
        place(hand(ball.x * 1.5 + 19, ball.y * 1.5 - 12), reach);
        dest.y -= 31 * fold;
        dest.curl += fold * 0.62;
        place(hand(head.x + washPaw.x, head.y + washPaw.y, 0.54 + 0.4 * washPaw.high), grooming);
        dest.x -= 3 * Math.sin(Math.PI * grooming);
      } else {
        place(hand(178 + 16 * beckon, 118 - 19 * beckon, 0.9 - 0.62 * beckon), wave);
        place(seated, toy);
      }
      place(
        hand(
          130 + side * (26 - loose * 5) + 15 * swing + 2 * Math.sin(3.3 * clock + side),
          161 + loose * (14 + 3 * side) + 2 * Math.cos(3.9 * clock + side),
          0.56 * loose,
        ),
        lift,
      );
      dest.y += squash * 2.6;
      return paw.sample(t, dest);
    });
    // A strike by the other paw must not collapse the grooming elbow.
    // Send the elbow on its own lower arc as the wrist descends.
    const wrist = arms[0]!;
    let folded = washWeight;
    let wristAngle = washPaw.turn;
    let elbow = {
      x: wrist.x - Math.sin(wristAngle) * washPaw.reach * folded,
      y: wrist.y + Math.cos(wristAngle) * washPaw.reach * folded,
    };
    if (washWeight > 0 && this.left.beat && this.strikeElbow && t - this.left.beat.at < down) {
      const fall = ramp(t - this.left.beat.at, 0, down);
      folded *= 1 - fall;
      elbow = between(this.strikeElbow, this.left.beat.key, fall);
      elbow.x = mix(this.strikeElbow.x, this.left.beat.key.x, fall ** 1.5);
      elbow.y += 22 * fall * (1 - fall);
      wristAngle = Math.atan2(wrist.x - elbow.x, elbow.y - wrist.y);
    } else if (this.left.beat && this.strikeElbow) {
      folded = 0;
      elbow = wrist;
    }
    this.lastElbow = folded > 0 ? elbow : undefined;
    const tongue =
      washPaw.lick *
      weight('groom') *
      ramp(folded, 0.89, 1) *
      (punching ? 1 - ramp(age, 0, 36) : 1);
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
      transfer,
      ears,
      tail,
      ex,
      ey,
      look,
      nod,
      shut,
      pet,
      asleep,
      startled,
      grooming,
      fold: folded,
      wristAngle,
      elbow,
      tongue,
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
