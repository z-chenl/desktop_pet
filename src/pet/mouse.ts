// Main process only. Surface gets two bits, never coordinates or OS event data.
import { createRequire } from 'node:module';
import { openX11 } from './mouse-x11.ts';
import type { Settings } from './contracts.ts';

type Emit = (buttons: number) => void;
type Source = { poll(): void; close(): void };
type Sample = { held: number; pressed: number };
type FFI = typeof import('koffi');

// Between two samples the same button can go down and back up, or up and
// back down. Keep those edges without synthesising repeats for a long hold.
export function sampledButtons(read: () => Sample, emit: Emit): Source {
  let last = read().held;
  // Don't animate the click that enabled the feature or a held key on resume.
  let ignore = last;
  return {
    poll() {
      const { held, pressed } = read();
      ignore &= held & ~pressed;
      const extra = pressed & ~(last ^ held);
      if (extra) emit((last ^ extra) & ~ignore);
      if (extra || held !== last) emit(held & ~ignore);
      last = held;
    },
    close() {},
  };
}

function windows(ffi: FFI, emit: Emit) {
  const state = ffi.load('user32.dll').func('short __stdcall GetAsyncKeyState(int)');
  return sampledButtons(() => {
    // Physical left and right only. The high bits are authoritative. Windows
    // offers a best-effort recent-down flag for taps shorter than a tick.
    const l = state(1),
      r = state(2);
    return { held: (l < 0 ? 1 : 0) | (r < 0 ? 2 : 0), pressed: (l & 1) | ((r & 1) << 1) };
  }, emit);
}

function mac(ffi: FFI, emit: Emit) {
  const cg = ffi.load('/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics');
  const down = cg.func('bool CGEventSourceButtonState(int32_t, uint32_t)');
  const count = cg.func('uint32_t CGEventSourceCounterForEventType(int32_t, uint32_t)');
  let left = 0,
    right = 0;
  return sampledButtons(() => {
    // Combined session, kCGEventLeftMouseDown / kCGEventRightMouseDown.
    const l = count(0, 1),
      r = count(0, 3);
    const pressed = (l !== left ? 1 : 0) | (r !== right ? 2 : 0);
    left = l;
    right = r;
    return { held: (down(0, 0) ? 1 : 0) | (down(0, 1) ? 2 : 0), pressed };
  }, emit);
}

export function openMouse(emit: Emit): Source {
  // The developer build and the unpacked application each ship a single,
  // target-specific Node-API binary. Load it only after local opt-in.
  const ffi: FFI = createRequire(import.meta.url)('./mouse-ffi.node');
  if (process.platform === 'win32') return windows(ffi, emit);
  if (process.platform === 'darwin') return mac(ffi, emit);
  if (
    process.platform === 'linux' &&
    process.env.DISPLAY &&
    process.env.XDG_SESSION_TYPE !== 'wayland' &&
    !process.env.WAYLAND_DISPLAY
  )
    return openX11(ffi, emit);
  throw new Error('Unsupported mouse source');
}

export class MouseSync {
  private source?: Source;
  private buttons = 0;
  failed = false;

  constructor(
    private send: Emit,
    private open = openMouse,
  ) {}

  get active() {
    return !!this.source;
  }

  configure(settings: Settings, ready: boolean) {
    if (!settings.mouseSync || settings.hidden || settings.through || !ready) {
      this.stop();
      this.failed = false;
    } else if (!this.source && !this.failed) {
      try {
        this.source = this.open((buttons) => {
          const next = buttons & 3;
          if (!this.source || next === this.buttons) return;
          this.buttons = next;
          this.send(next);
        });
      } catch {
        this.failed = true;
      }
    }
  }

  poll() {
    try {
      this.source?.poll();
    } catch {
      this.stop();
      this.failed = true;
    }
  }

  stop() {
    const source = this.source;
    this.source = undefined;
    if (this.buttons) this.send(0);
    this.buttons = 0;
    source?.close();
  }
}
