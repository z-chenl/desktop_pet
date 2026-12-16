import type { Cue, Pose } from './contracts.ts';
import { activeFps } from './frame-clock.ts';

// Timings shared by the pose clock and the articulated motion curves.
export const durations = {
  groom: 4900,
  wake: 1200,
  stretch: 1350,
  rub: 1250,
  sulk: 1100,
  land: 550,
  pounce: 950,
  peek: 1350,
  offer: 1600,
  walk: 3900,
} as const satisfies Partial<Record<Pose, number>>;
const timed: Partial<Record<Pose, number>> = durations;
export function frameRate(pose: Pose, playing: boolean) {
  if (pose === 'lift' || pose === 'land' || pose === 'pounce') return activeFps;
  if (playing || pose === 'walk') return 30;
  if (pose === 'sleep') return 10;
  if (pose === 'rub' || pose === 'groom' || pose === 'wake' || pose === 'stretch') return activeFps;
  if (pose === 'idle' || pose === 'focus') return 10;
  return 16;
}
export class CatBehavior {
  pose: Pose = 'idle';
  since = 0;
  liftDuration = 0;
  private taps = 0;
  private lastTap = -Infinity;
  private idleRound = 0;
  private until = Infinity;
  private playingUntil = 0;
  private afterMotion?: 'pet' | 'play' | 'offer';
  private focus = false;
  private roam = false;
  get playing() {
    return this.playingUntil > 0;
  }
  get lift() {
    return this.pose === 'lift';
  }
  get pendingOffer() {
    return this.afterMotion === 'offer';
  }

  constructor(now: number) {
    this.enter('idle', now);
  }
  private enter(next: Pose, now: number) {
    this.liftDuration = next === 'land' ? Math.max(0, now - this.since) : 0;
    this.afterMotion = undefined;
    this.pose = next;
    this.since = now;
    const idleGap = [12500, 18000, 24000, 21000][this.idleRound % 4]!;
    this.until = now + (next === 'idle' ? idleGap : (timed[next] ?? Infinity));
  }
  configure(focus: boolean, roam: boolean, now: number) {
    this.roam = roam;
    if (focus !== this.focus) {
      this.focus = focus;
      this.playingUntil = 0;
      if (!this.lift && this.pose !== 'land') this.rest(now);
    } else if (!roam && this.pose === 'walk') this.rest(now);
  }
  private rest(now: number) {
    this.enter(this.focus ? 'focus' : 'idle', now);
  }
  dismissPendingOffer() {
    if (this.pendingOffer) this.afterMotion = undefined;
  }
  resetInteraction(now: number) {
    this.lastTap = -Infinity;
    this.playingUntil = 0;
    this.rest(now);
  }
  closeToy(now: number) {
    this.playingUntil = 0;
    if (!this.lift) this.rest(now);
  }
  pounce(now: number) {
    if (!this.playing || this.lift) return;
    if (now >= this.playingUntil) return this.closeToy(now);
    this.playingUntil = now + 10000;
    // Further taps keep the toy out, without resetting the paw mid-swing.
    if (this.pose === 'pounce' && now < this.until) return;
    this.enter('pounce', now);
  }
  cue(cue: Cue, now: number) {
    if (cue === 'lift') {
      if (this.lift) return;
      this.playingUntil = 0;
      this.lastTap = -Infinity;
      this.enter('lift', now);
    } else if (cue === 'land') {
      if (this.lift) this.enter('land', now);
    } else if (cue === 'cancelGesture') {
      if (this.lift) this.rest(now);
    } else if (!this.lift) {
      if (cue === 'alarm' || cue === 'done') {
        this.playingUntil = 0;
        // On release the host can deliver land and alarm in the same tick.
        if (this.pose === 'land') this.afterMotion = 'offer';
        else this.enter('offer', now);
      } else if (cue === 'play' && this.focus) {
        return;
      } else if (this.pose === 'pounce' || this.pose === 'land') {
        // Finish the current strike or touchdown. Keep one request at most,
        // with a pending reminder taking priority over incidental taps.
        if (!this.pendingOffer) this.afterMotion = cue;
      } else if (cue === 'play') {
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
  activity(now: number, source: 'look' | 'input' = 'input') {
    // Pointer directions alone don't imply a touch. Don't abandon
    // washing or wake every time the user moves across another window.
    if (source === 'look' && this.pose !== 'idle') return;
    if (
      this.pose === 'sleep' ||
      this.pose === 'walk' ||
      this.pose === 'groom' ||
      (source === 'input' && (this.pose === 'wake' || this.pose === 'stretch'))
    )
      this.rest(now);
    if (this.pose === 'idle') this.until = Math.max(this.until, now + 12500);
  }
  advance(now: number) {
    if (this.playing && now >= this.playingUntil) this.closeToy(now);
    if (now < this.until) return;
    if (this.pose === 'idle') {
      this.idleRound++;
      if (this.idleRound % 4 === 0) this.enter('sleep', now);
      else if (this.roam && this.idleRound % 4 === 2) this.enter('walk', now);
      else this.enter('groom', now);
    } else if (this.pendingOffer) this.enter('offer', now);
    else if (this.afterMotion === 'pet' || this.afterMotion === 'play') {
      const request = this.afterMotion;
      this.rest(now);
      this.cue(request, now);
    } else if (this.pose === 'wake') this.enter('stretch', now);
    else this.rest(now);
  }
}
