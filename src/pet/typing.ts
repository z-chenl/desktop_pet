import { createRequire } from 'node:module';
import type { BrowserWindow } from 'electron';
import type { Settings } from './contracts.ts';

type Source = { poll(): boolean; close(): void };
type FFI = typeof import('koffi');

// A Windows notification says only that a keyboard was active. Never fetch
// its payload. Pair adjacent edges best-effort, without decoding up/down.
export function activityPulse() {
  let pending = false;
  let pairUntil = -Infinity;
  return {
    notify(now: number) {
      if (now < pairUntil) {
        pairUntil = -Infinity;
        return;
      }
      pairUntil = now + 350;
      pending = true;
    },
    poll() {
      const active = pending;
      pending = false;
      return active;
    },
  };
}

// macOS supplies a session-wide count. Start at the current value, and
// coalesce activity between polls instead of replaying missed keystrokes.
export function counterPulse(count: () => number): Source {
  let last = count();
  return {
    poll() {
      const next = count();
      const changed = last !== next;
      last = next;
      return changed;
    },
    close() {},
  };
}

function windows(ffi: FFI, win: BrowserWindow): Source {
  const user = ffi.load('user32.dll');
  const register = user.func('int __stdcall RegisterRawInputDevices(void *, uint32_t, uint32_t)');
  const list = user.func(
    'uint32_t __stdcall GetRegisteredRawInputDevices(void *, void *, uint32_t)',
  );
  const message = 0x00ff; // WM_INPUT
  const handle = win.getNativeWindowHandle();
  const size = 8 + handle.length; // RAWINPUTDEVICE: usage page, usage, flags, HWND
  const device = Buffer.alloc(size);
  device.writeUInt16LE(1, 0); // Generic desktop
  device.writeUInt16LE(6, 2); // Keyboard
  device.writeUInt32LE(0x100, 4); // RIDEV_INPUTSINK, leave normal input alone
  handle.copy(device, 8);

  // Windows allows only one target per device class in this process. Never
  // displace an existing registration or share this window's message source.
  const count = Buffer.alloc(4);
  const registrations = () => {
    if (list(null, count, size) !== 0) throw new Error('Cannot query input registrations');
    const n = count.readUInt32LE();
    if (!n) return [];
    const all = Buffer.alloc(n * size);
    if (list(all, count, size) !== n) throw new Error('Input registrations changed');
    return Array.from({ length: n }, (_, i) => all.subarray(i * size, (i + 1) * size));
  };
  const keyboard = (entry: Buffer) => entry.readUInt32LE(0) === device.readUInt32LE(0);
  const here = (entry: Buffer) => entry.subarray(8).equals(handle);
  if (win.isWindowMessageHooked(message) || registrations().some((e) => keyboard(e) || here(e)))
    throw new Error('Typing notifications unavailable');

  const pulse = activityPulse();
  win.hookWindowMessage(message, () => pulse.notify(performance.now()));
  try {
    if (!register(device, 1, size)) throw new Error('Cannot start typing notifications');
  } catch (error) {
    win.unhookWindowMessage(message);
    throw error;
  }
  return {
    poll: pulse.poll,
    close() {
      if (!win.isDestroyed()) win.unhookWindowMessage(message);
      if (!registrations().some((e) => keyboard(e) && here(e))) return;
      device.writeUInt32LE(1, 4); // RIDEV_REMOVE needs a null target.
      device.fill(0, 8);
      if (!register(device, 1, size)) throw new Error('Cannot stop typing notifications');
    },
  };
}

export function openTyping(win: BrowserWindow): Source {
  const ffi: FFI = createRequire(import.meta.url)('./mouse-ffi.node');
  if (process.platform === 'win32') return windows(ffi, win);
  if (process.platform === 'darwin') {
    const cg = ffi.load('/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics');
    const count = cg.func('uint32_t CGEventSourceCounterForEventType(int32_t, uint32_t)');
    return counterPulse(() => count(0, 10)); // Combined session, kCGEventKeyDown
  }
  throw new Error('Unsupported typing source');
}

export class TypingSync {
  private source?: Source;
  failed = false;

  constructor(private open: () => Source) {}

  configure(settings: Settings, ready: boolean) {
    if (!ready || !settings.typingSync || settings.hidden || settings.through) {
      this.failed = false;
      this.stop();
    } else if (!this.source && !this.failed) {
      try {
        this.source = this.open();
      } catch {
        this.failed = true;
      }
    }
  }

  poll() {
    try {
      return this.source?.poll() ?? false;
    } catch {
      this.stop();
      this.failed = true;
      return false;
    }
  }

  stop() {
    const old = this.source;
    this.source = undefined;
    try {
      old?.close();
    } catch {
      this.failed = true;
    }
  }
}
