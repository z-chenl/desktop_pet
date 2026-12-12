type Scheduler = Pick<
  Window,
  'requestAnimationFrame' | 'cancelAnimationFrame' | 'clearTimeout' | 'setTimeout'
>;

export const activeFps = 60;
const interval = 1000 / activeFps;

// Only fast gestures subscribe to every display refresh. Low-power states
// sleep on one timer, including the idle periods between ball taps.
export class FrameClock {
  private timeout?: number;
  private refresh?: number;
  private due = 0;

  constructor(
    private readonly scheduler: Scheduler,
    private readonly draw: () => void,
  ) {}

  private readonly tick = (timestamp: number) => {
    // Keep the deadline on the 60 Hz grid, allowing for sub-ms timestamp
    // rounding. A stall samples the current pose once and drops missed frames.
    if (timestamp + 0.5 < this.due) {
      this.refresh = this.scheduler.requestAnimationFrame(this.tick);
      return;
    }
    this.refresh = undefined;
    this.due = (timestamp - this.due >= interval ? timestamp : this.due) + interval;
    this.draw();
  };

  schedule(fps: number, now: number) {
    if (fps === activeFps) {
      if (this.refresh !== undefined) return;
      if (this.timeout !== undefined) this.stop();
      if (!this.due) this.due = now + interval;
      this.refresh = this.scheduler.requestAnimationFrame(this.tick);
    } else {
      this.stop();
      this.timeout = this.scheduler.setTimeout(this.draw, 1000 / fps);
    }
  }

  stop() {
    if (this.timeout !== undefined) this.scheduler.clearTimeout(this.timeout);
    if (this.refresh !== undefined) this.scheduler.cancelAnimationFrame(this.refresh);
    this.refresh = this.timeout = undefined;
    this.due = 0;
  }
}
