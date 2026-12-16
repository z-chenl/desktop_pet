// A short, mono, seamless loop. Synthesize only on the first touch of a
// gesture. The audio thread can then loop it without timers or audio callbacks.
function rumble(context: AudioContext) {
  const rate = 12000;
  const buffer = context.createBuffer(1, rate * 6, rate);
  const samples = buffer.getChannelData(0);
  const tau = Math.PI * 2;
  let air = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = (tau * i) / samples.length;
    const breath = Math.sin(3 * t + 0.16 * Math.sin(t));
    // About 25 pulses per second, with a shorter, lighter inhalation.
    const phase = 150 * t + 2.5 * breath + 0.12 * Math.sin(23 * t) + 0.04 * Math.sin(79 * t);
    const throat = Math.sin(4 * phase + Math.sin(7 * t)) + 0.24 * Math.sin(9 * phase);
    const pulse = Math.exp(-1.5 * (1 - Math.cos(phase)));
    const volume = 0.32 + 0.52 * Math.abs(breath) + 0.16 * breath;
    // Filter the air noise and taper it across the join. The tonal part
    // already meets exactly at the loop boundary.
    air += 0.18 * (Math.random() * 2 - 1 - air);
    const edge = Math.min(1, i / 240, (samples.length - i) / 240);
    samples[i] = volume * (0.092 * pulse * throat + 0.15 * air * edge * (0.18 + pulse));
  }
  return buffer;
}

export class Purr {
  private voice?: { context: AudioContext; source: AudioBufferSourceNode; level: GainNode };
  // The Windows device can take hundreds of milliseconds to open.
  // A suspended graph has no source and produces no output. The source
  // is still created exclusively for a stroke, then stopped on release.
  private prepared?: { context: AudioContext; buffer: AudioBuffer };
  private active = false;
  private disposed = false;
  private release?: ReturnType<typeof setTimeout>;

  prepare() {
    if (this.prepared || this.voice || this.disposed) return;
    let context: AudioContext | undefined;
    try {
      context = new AudioContext();
      this.prepared = { context, buffer: rumble(context) };
      this.park(context);
    } catch {
      this.prepared = undefined;
      void context?.close().catch(() => {});
    }
  }
  private park(context: AudioContext) {
    void context.suspend().catch(() => {
      if (this.prepared?.context === context && !this.active) this.clear();
    });
  }
  clear() {
    const prepared = this.prepared;
    this.prepared = undefined;
    this.active = false;
    clearTimeout(this.release);
    if (this.voice) this.close();
    else void prepared?.context.close().catch(() => {});
  }
  set(active: boolean) {
    if (this.disposed || active === this.active) return;
    this.active = active;
    clearTimeout(this.release);
    if (!active && this.voice?.context.state !== 'running') return this.close();

    let newlyOpened: AudioContext | undefined;
    try {
      if (!this.voice) {
        const context = (newlyOpened = this.prepared?.context ?? new AudioContext());
        const source = context.createBufferSource();
        const level = context.createGain();
        level.gain.value = 0;
        source.buffer = this.prepared?.buffer ?? rumble(context);
        source.loop = true;
        source.connect(level).connect(context.destination);
        source.start();
        this.voice = { context, source, level };
        void context.resume().catch(() => {
          if (source === this.voice?.source) this.clear();
        });
      }

      const { context, level } = this.voice;
      const now = context.currentTime;
      const value = level.gain.value;
      level.gain.cancelScheduledValues(now);
      level.gain.setValueAtTime(value, now);
      level.gain.linearRampToValueAtTime(active ? 1 : 0, now + (active ? 0.09 : 0.14));
      if (!active) this.release = setTimeout(() => this.close(), 175);
    } catch {
      // Missing devices or blocked audio must not interrupt petting.
      if (this.voice || this.prepared) this.clear();
      else void newlyOpened?.close().catch(() => {});
    }
  }

  private close() {
    if (!this.voice) return;
    const { context, level, source } = this.voice;
    this.voice = undefined;
    source.stop();
    source.disconnect();
    level.disconnect();
    if (this.prepared?.context === context) this.park(context);
    else void context.close().catch(() => {});
  }

  dispose() {
    this.disposed = true;
    this.clear();
  }
}
