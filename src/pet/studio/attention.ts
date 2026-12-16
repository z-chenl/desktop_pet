import type { PetEvent, Point } from '../contracts.ts';
import { isCap } from '../flat/desk.ts';
import type { Rect } from '../geometry.ts';

type Gaze = Extract<PetEvent, { type: 'gaze' }>;
const interval = 1000 / 30;

// The eyes move fastest close to the cat. Distant movements are coarser
// and gradually approach the limits, including on adjacent displays.
function direction(delta: number, radius: number) {
  const near = delta / Math.hypot(delta, radius);
  // Without this wider range, half the desktop quantizes to one value
  // when the cat sits in its default bottom corner.
  const far = Math.max(-1, Math.min(1, delta / (8 * radius)));
  return Math.round(32 * (0.6 * near + 0.4 * far)) / 32 || 0;
}

export class Attention {
  private nextLook = 0;
  private nextTap = 0;
  private last?: Gaze;

  reset() {
    this.nextLook = this.nextTap = 0;
    this.last = undefined;
  }

  due(now: number) {
    return now >= this.nextLook;
  }

  gaze(now: number, pointer: Point, bounds: Rect): Gaze | undefined {
    if (!this.due(now)) return;
    // Keep the 30 Hz sample grid even if the 16 ms hit-test clock drifts.
    this.nextLook = (now >= this.nextLook + interval ? now : this.nextLook) + interval;
    const x = direction(pointer.x - bounds.x - bounds.width / 2, bounds.width);
    const y = direction(pointer.y - bounds.y - bounds.height / 3, bounds.height);
    if (this.last?.x === x && this.last.y === y) return;
    this.last = { type: 'gaze', x, y };
    return this.last;
  }

  // Only the note editor can request a named strike. Desktop activity always
  // uses tap() and has no key information.
  panelInput(
    now: number,
    id?: unknown,
  ): Extract<PetEvent, { type: 'tap' | 'noteStrike' }> | undefined {
    if (id === undefined) return this.tap(now);
    if (isCap(id)) return { type: 'noteStrike', id };
  }

  tap(now: number): Extract<PetEvent, { type: 'tap' }> | undefined {
    if (now < this.nextTap) return;
    this.nextTap = now + 100;
    return { type: 'tap' };
  }
}
