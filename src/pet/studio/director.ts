import type { Pose } from '../contracts.ts';
import { fade, windowed, type StudioInput, type Stroke } from './choreography.ts';

interface Moment {
  time: number;
  pose: Pose;
  elapsed: number;
  liftDuration: number;
  playing: boolean;
  sway: number;
}
const rhythm = 'DKSLAJFG';
export class Director {
  private strokes: Stroke[] = [];
  private lastTap = -Infinity;
  private startTap = -Infinity;
  private startingReach = 1;
  private demonstration = -Infinity;
  private lastClick = -Infinity;
  private last = 0;
  private activeUntil = 0;
  private sequence = 0;
  private direction = { x: 0, y: 0 };
  private x = 0;
  private y = 0;
  private mouse = 1;
  private asleep = 0;
  private soft = 0;
  petting = false;
  strikes = 0;
  gaze(x: number, y: number, time: number) {
    this.direction = { x, y };
    this.activeUntil = Math.max(this.activeUntil, time + 325);
  }
  demo(time: number) {
    this.reset();
    this.demonstration = time;
    this.activeUntil = time + 3730;
  }
  strike(time: number, id?: string) {
    this.demonstration = -Infinity;
    this.beat(time, id);
  }
  private beat(time: number, id?: string) {
    if (time - this.lastTap >= 780) {
      this.startTap = time;
      this.startingReach = this.mouse;
    }
    this.lastTap = time;
    this.activeUntil = time + 1250;
    this.strikes++;
    // Panel activity carries no typed text. A preset left/right rhythm
    // drives the paws with no letter bubble in this mode.
    this.strokes.push({
      id: id ?? rhythm[this.sequence++ % rhythm.length]!,
      at: time,
      anonymous: id === undefined,
    });
    this.strokes = this.strokes.slice(-10);
  }
  click(time: number) {
    this.lastClick = time;
    this.demonstration = -Infinity;
    this.lastTap = -Infinity;
    this.activeUntil = Math.max(this.activeUntil, time + 520);
  }
  touch(value: boolean, time: number) {
    this.petting = value;
    if (value) this.demonstration = -Infinity;
    this.activeUntil = Math.max(this.activeUntil, time + 520);
  }
  reset() {
    this.petting = false;
    this.strokes = [];
    this.lastTap = this.lastClick = this.demonstration = -Infinity;
    this.direction = { x: 0, y: 0 };
    this.activeUntil = 0;
    this.x = this.y = this.soft = 0;
    this.mouse = 1;
  }
  busy(now: number) {
    return this.petting || this.activeUntil > now;
  }
  sample(moment: Moment): StudioInput & Moment {
    const { time, pose, elapsed } = moment;
    const dt = this.last ? Math.min(120, Math.max(0, time - this.last)) : 16;
    this.last = time;
    const approach = (previous: number, goal: number, ms: number) =>
      goal + (previous - goal) * Math.exp(-dt / ms);
    if (moment.playing || pose === 'lift' || pose === 'offer') this.demonstration = -Infinity;
    if (Number.isFinite(this.demonstration)) {
      const demo = 'AJFKSLDJKASLFJD';
      const index = Math.min(demo.length - 1, Math.floor((time - this.demonstration) / 160));
      const at = this.demonstration + index * 160;
      if (index >= 0 && this.lastTap < at) this.beat(at, demo[index]!);
      if (index === demo.length - 1) this.demonstration = -Infinity;
    }
    const typing = time - this.lastTap < 780;
    const rub = pose === 'rub' ? windowed(elapsed, 0, 225, 794, 1190) : 0;
    this.strokes = this.strokes.filter((s) => time - s.at < 780);
    this.soft = approach(this.soft, this.petting ? 1 : rub, 71);
    this.asleep = approach(this.asleep, pose === 'sleep' ? 1 : 0, pose === 'sleep' ? 205 : 81);
    this.mouse = typing
      ? this.startingReach * (1 - fade(time - this.startTap, 0, 90))
      : approach(this.mouse, moment.playing ? 0 : 1, 119);
    this.x = approach(this.x, typing ? 0 : this.direction.x, 76);
    this.y = approach(this.y, typing ? 0.79 : this.direction.y, 76);
    return {
      ...moment,
      mouse: this.mouse,
      gazeX: this.x,
      gazeY: this.y,
      strokes: this.strokes,
      pet: this.soft,
      sleep: this.asleep,
      click: windowed(time - this.lastClick, 0, 63, 124, 300),
    };
  }
}
