// A private X11 connection keeps our event queue separate from Chromium's.
// XI 2.1 delivers raw buttons even during another application's pointer grab.
const press = 15,
  release = 16,
  genericEvent = 35,
  allMasterDevices = 1;
type FFI = typeof import('koffi');

function bindings(ffi: FFI) {
  const x = ffi.load('libX11.so.6');
  const xi = ffi.load('libXi.so.6');
  const mask = ffi.struct({ deviceid: 'int', mask_len: 'int', mask: 'uint8_t *' });
  const header = {
    type: 'int',
    serial: 'ulong',
    send_event: 'int',
    display: 'void *',
    extension: 'int',
    evtype: 'int',
  };
  const cookie = ffi.struct({ ...header, cookie: 'uint', data: 'void *' });
  const raw = ffi.struct({
    ...header,
    time: 'ulong',
    deviceid: 'int',
    sourceid: 'int',
    detail: 'int',
  });
  return {
    cookie,
    detailOffset: ffi.offsetof(raw, 'detail'),
    open: x.func('void *XOpenDisplay(const char *)'),
    close: x.func('int XCloseDisplay(void *)'),
    root: x.func('ulong XDefaultRootWindow(void *)'),
    extension: x.func('int XQueryExtension(void *, const char *, int *, int *, int *)'),
    version: xi.func('int XIQueryVersion(void *, int *, int *)'),
    select: xi.func('XISelectEvents', 'int', ['void *', 'ulong', ffi.pointer(mask), 'int']),
    sync: x.func('int XSync(void *, int)'),
    pending: x.func('int XPending(void *)'),
    next: x.func('int XNextEvent(void *, void *)'),
    get: x.func('int XGetEventData(void *, void *)'),
    free: x.func('void XFreeEventData(void *, void *)'),
  };
}

// Reuse the anonymous native types when the setting is toggled repeatedly.
let api: ReturnType<typeof bindings> | undefined;
export function openX11(ffi: FFI, emit: (buttons: number) => void) {
  const x = (api ??= bindings(ffi));
  const event = Buffer.alloc(24 * ffi.sizeof('long')); // XEvent union padding
  const opcode = new Int32Array(1);
  const d = x.open(null);
  if (!d) throw new Error('X11 display unavailable');
  try {
    const major = Int32Array.of(2),
      minor = Int32Array.of(1);
    if (
      !x.extension(d, 'XInputExtension', opcode, new Int32Array(1), new Int32Array(1)) ||
      x.version(d, major, minor) !== 0 ||
      major[0] !== 2 ||
      minor[0]! < 1
    )
      throw new Error('XInput 2.1 unavailable');
    const mask = Uint8Array.of(0, 1 << (press - 8), 1 << (release - 16));
    if (
      x.select(d, x.root(d), { deviceid: allMasterDevices, mask_len: mask.length, mask }, 1) !== 0
    )
      throw new Error('XISelectEvents failed');
    x.sync(d, 0);
  } catch (error) {
    x.close(d);
    throw error;
  }

  let buttons = 0;
  let closed = false;
  return {
    poll() {
      if (closed) return;
      // Drain an already queued press and release separately, including a
      // quick tap shorter than a renderer frame. Bound work per poll.
      for (let n = Math.min(x.pending(d), 128); n > 0 && !closed; n--) {
        x.next(d, event);
        const { type, extension, evtype } = ffi.decode(event, x.cookie);
        if (
          type !== genericEvent ||
          extension !== opcode[0] ||
          (evtype !== press && evtype !== release) ||
          !x.get(d, event)
        )
          continue;
        let detail: number;
        try {
          const { data } = ffi.decode(event, x.cookie);
          detail = ffi.decode(data, x.detailOffset, 'int');
        } finally {
          x.free(d, event);
        }
        const bit = detail === 1 ? 1 : detail === 3 ? 2 : 0;
        const next = evtype === press ? buttons | bit : buttons & ~bit;
        if (next === buttons) continue;
        buttons = next;
        emit(buttons);
      }
    },
    close() {
      if (closed) return;
      closed = true;
      x.close(d);
    },
  };
}
