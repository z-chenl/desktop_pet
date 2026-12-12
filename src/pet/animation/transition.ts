import { ramp, sample, type Limb, type Frame, type Rig, type XY } from '../motion.ts';

// An interruption (for example grabbing a sleeping cat) starts at the last
// displayed joint positions. Resample the drawing; never crossfade two sprites.
function interpolate(a: Rig, b: Rig, t: number): Rig {
  if (!t) return a;
  const mix = (x: number, y: number) => x + (y - x) * t;
  const point = (p: XY, q: XY) => ({ x: mix(p.x, q.x), y: mix(p.y, q.y) });
  const leg = (p: Limb, q: Limb) => ({
    ...(t < 0.5 ? p : q),
    root: point(p.root, q.root),
    joint: point(p.joint, q.joint),
    paw: point(p.paw, q.paw),
    active: p.active || q.active,
  });
  return {
    head: point(a.head, b.head),
    chest: point(a.chest, b.chest),
    hip: point(a.hip, b.hip),
    tilt: mix(a.tilt, b.tilt),
    doze: mix(a.doze, b.doze),
    guard: mix(a.guard, b.guard),
    stretch: mix(a.stretch, b.stretch),
    walk: mix(a.walk, b.walk),
    lift: mix(a.lift, b.lift),
    hang: mix(a.hang, b.hang),
    swing: mix(a.swing, b.swing),
    settle: mix(a.settle, b.settle),
    tail: mix(a.tail, b.tail),
    tailLag: mix(a.tailLag, b.tailLag),
    front: [leg(a.front[0], b.front[0]), leg(a.front[1], b.front[1])],
    rear: [leg(a.rear[0], b.rear[0]), leg(a.rear[1], b.rear[1])],
  };
}

export class MotionPlayer {
  private last?: { frame: Frame; rig: Rig };
  private transition?: { start: number; from: Rig; duration: number };

  next(frame: Frame) {
    let rig = sample(frame);
    const prev = this.last;
    if (prev && frame.time - prev.frame.time > 350) this.transition = undefined;
    else if (
      prev &&
      (frame.pose !== prev.frame.pose ||
        frame.playing !== prev.frame.playing ||
        frame.elapsed < prev.frame.elapsed)
    ) {
      // Landing already uses the held duration. Allow a very short grab to
      // finish its existing transition while the new target settles.
      if (!(frame.pose === 'land' && prev.frame.pose === 'lift')) {
        const distance = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
        const jump = Math.max(
          distance(prev.rig.head, rig.head),
          distance(prev.rig.front[0].paw, rig.front[0].paw),
          distance(prev.rig.front[1].paw, rig.front[1].paw),
          Math.abs(prev.rig.tilt - rig.tilt),
        );
        this.transition =
          jump > 4
            ? { start: frame.time, from: prev.rig, duration: Math.min(205, 100 + jump * 2.5) }
            : undefined;
      }
    }
    if (this.transition) {
      const { start, from, duration } = this.transition;
      const blend = ramp(frame.time - start, 0, duration);
      if (blend >= 1) this.transition = undefined;
      else rig = interpolate(from, rig, blend);
    }
    this.last = { frame, rig };
    return rig;
  }
}
