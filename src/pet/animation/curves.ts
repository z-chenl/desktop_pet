import { durations } from '../behavior.ts';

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
// At least two 60 Hz samples of contact, even if a click falls between frames.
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
