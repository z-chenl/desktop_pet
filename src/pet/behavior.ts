import type { Cue, Pose } from './contracts.ts';

// Pose timings match the curves in Cat.vue. Only the current reaction survives.
const durations: Partial<Record<Pose, number>> = {
  groom: 2800,
  wake: 1200,
  stretch: 1350,
  rub: 1250,
  sulk: 1100,
  land: 550,
  pounce: 950,
  peek: 1350,
  offer: 1600,
  walk: 3900,
};
export function frameRate(pose: Pose, playing: boolean) {
  if (playing || ['lift', 'land', 'pounce', 'walk'].includes(pose)) return 30;
  if (pose === 'sleep') return 6;
  if (pose === 'idle' || pose === 'focus') return 10;
  return 16;
}
export class CatBehavior {
  pose: Pose = 'idle';
  since = 0;
  private taps = 0;
  private lastTap = -Infinity;
  private idleRound = 0;
  private until = Infinity;
  private playingUntil = 0;
  private focus = false;
  private roam = false;
  get playing() {
    return this.playingUntil > 0;
  }
  get lift() {
    return this.pose === 'lift';
  }

  constructor(now: number) {
    this.enter('idle', now);
  }
  private enter(next: Pose, now: number) {
    this.pose = next;
    this.since = now;
    const idleGap = [12500, 18000, 24000, 21000][this.idleRound % 4]!;
    this.until = now + (next === 'idle' ? idleGap : (durations[next] ?? Infinity));
  }
  configure(focus: boolean, roam: boolean, now: number) {
    this.roam = roam;
    if (focus !== this.focus) {
      this.focus = focus;
      this.playingUntil = 0;
      if (!this.lift) this.rest(now);
    } else if (!roam && this.pose === 'walk') this.rest(now);
  }
  private rest(now: number) {
    this.enter(this.focus ? 'focus' : 'idle', now);
  }
  closeToy(now: number) {
    this.playingUntil = 0;
    if (!this.lift) this.rest(now);
  }
  pounce(now: number) {
    if (!this.playing || this.lift) return;
    this.playingUntil = now + 10000;
    this.enter('pounce', now);
  }
  cue(cue: Cue, now: number) {
    if (cue === 'lift') {
      this.playingUntil = 0;
      this.enter('lift', now);
    } else if (cue === 'land') {
      this.enter('land', now);
    } else if (cue === 'cancelGesture') {
      if (this.lift) this.rest(now);
    } else if (!this.lift) {
      if (cue === 'alarm' || cue === 'done') {
        this.playingUntil = 0;
        this.enter('offer', now);
      } else if (cue === 'play') {
        if (this.focus) return;
        this.playingUntil = now + 10000;
        this.enter('idle', now);
      } else if (cue === 'pet') {
        if (this.focus) this.enter('peek', now);
        else if (this.pose === 'sleep') {
          this.taps = 0;
          this.enter('wake', now);
        } else {
          this.taps = now - this.lastTap < 1300 ? this.taps + 1 : 1;
          this.lastTap = now;
          this.enter(this.taps >= 3 ? 'sulk' : 'rub', now);
        }
      }
    }
  }
  advance(now: number) {
    if (this.playing && now >= this.playingUntil) this.closeToy(now);
    if (now < this.until) return;
    if (this.pose === 'idle') {
      this.idleRound++;
      if (this.idleRound % 4 === 0) this.enter('sleep', now);
      else if (this.roam && this.idleRound % 4 === 2) this.enter('walk', now);
      else this.enter('groom', now);
    } else if (this.pose === 'wake') this.enter('stretch', now);
    else this.rest(now);
  }
}
