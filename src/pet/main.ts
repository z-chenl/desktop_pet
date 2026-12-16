import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  powerMonitor,
  screen,
  session,
  Tray,
} from 'electron';
import type { IpcMainEvent, IpcMainInvokeEvent, MenuItemConstructorOptions } from 'electron';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { clearState, defaults, patchSettings, readState, saveState } from './store.ts';
import { validMask } from './mask.ts';
import { step, tick } from './tasks.ts';
import { anchor, dragged, isDrag, petBounds } from './geometry.ts';
import { Attention } from './studio/attention.ts';
import { MouseSync } from './mouse.ts';
import { openTyping, TypingSync } from './typing.ts';
import type {
  Command,
  Cue,
  Intent,
  Page,
  PetEvent,
  Point,
  SavedState,
  Settings,
} from './contracts.ts';

const root = import.meta.dirname;
const icon = join(root, 'icon.png');
const index = join(root, 'ui', 'index.html');
const baseUrl = pathToFileURL(index).href;
const userDir = join(app.getPath('appData'), 'Orange Cat');
const dataDir = join(userDir, 'pet-data');
const prefs = {
  preload: join(root, 'preload.cjs'),
  contextIsolation: true,
  sandbox: true,
  spellcheck: false,
  nodeIntegration: false,
  webSecurity: true,
};

function start() {
  const initial = readState(dataDir);
  let data = initial.data;
  let recoveryWarning = initial.warning;
  let positionFailed = false;
  let revision = 0;
  let locked = false;
  let suspended = false;
  let surfaceReady = false;
  let panelReady = false;
  let panel: BrowserWindow | undefined;
  let page: Page = 'note';
  let pendingAlarm: number | undefined;
  let lastPoint: Point | undefined;
  const attention = new Attention();
  let ignoring: boolean | undefined;
  let gesture:
    { origin: Electron.Rectangle; start: Point; moving: boolean; since: number } | undefined;
  let quitting = false;
  let retrySaveAt = 0;
  function storageWarning() {
    if (retrySaveAt) return '无法保存到期状态，请检查磁盘和权限。';
    if (positionFailed) return '无法记住位置，请检查磁盘和权限。';
    return recoveryWarning;
  }

  // Prevent Chromium from attempting its own dictionary download at startup.
  session.defaultSession.setSpellCheckerDictionaryDownloadURL(
    new URL('./dictionaries/', baseUrl).href,
  );
  session.defaultSession.setSpellCheckerEnabled(false);
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, cb) => cb(false));
  session.defaultSession.webRequest.onBeforeRequest((event, cb) => {
    const url = new URL(event.url);
    cb({
      cancel: !(
        url.protocol === 'file:' &&
        (url.href.split('#')[0] === baseUrl ||
          url.href.startsWith(new URL('./assets/', baseUrl).href))
      ),
    });
  });
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-navigate', (event) => event.preventDefault());
    contents.on('will-attach-webview', (event) => event.preventDefault());
  });
  Menu.setApplicationMenu(null);
  const tray = new Tray(nativeImage.createFromPath(icon).resize({ width: 32, height: 32 }));
  const areas = () =>
    [
      screen.getPrimaryDisplay().workArea,
      ...screen
        .getAllDisplays()
        .filter((d) => d.id !== screen.getPrimaryDisplay().id)
        .map((d) => d.workArea),
    ].filter((a) => a.width > 0 && a.height > 0);
  const bounds = () => petBounds(data.position, data.settings.size, areas());
  let logical = bounds();
  let nativeShape = process.platform === 'win32' || process.platform === 'linux';
  let shaped = false;
  const surface = new BrowserWindow({
    ...logical,
    icon,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    title: '橘猫',
    skipTaskbar: true,
    resizable: false,
    fullscreenable: false,
    focusable: false,
    alwaysOnTop: data.settings.onTop,
    webPreferences: prefs,
  });
  function send(win: BrowserWindow | undefined, event: PetEvent) {
    if (win && !win.isDestroyed() && !win.webContents.isDestroyed())
      win.webContents.send('pet:event', event);
  }
  const mouse = new MouseSync((buttons) => send(surface, { type: 'mouseButtons', buttons }));
  const typing = new TypingSync(() => openTyping(surface));
  function syncInputs() {
    const ready = surfaceReady && !quitting && !locked && !suspended;
    mouse.configure(data.settings, ready);
    typing.configure(data.settings, ready);
  }
  function cue(c: Cue) {
    if (surfaceReady) send(surface, { type: 'cue', cue: c });
  }
  function updateSurface() {
    if (surfaceReady)
      send(surface, {
        type: 'surface',
        state: {
          settings: data.settings,
          locked,
          nativeShape,
          mouseSyncActive: mouse.active,
          timer: data.tasks.timer,
          hasNote: !!data.tasks.note,
        },
      });
  }
  function updatePanel(requested?: Page) {
    if (panelReady)
      send(panel, {
        type: 'panel',
        state: {
          tasks: data.tasks,
          settings: data.settings,
          revision,
          storageWarning: storageWarning(),
          mouseSyncFailed: mouse.failed,
          typingSyncFailed: typing.failed,
        },
        page: requested,
      });
  }
  function openPanel(which: Page) {
    page = which;
    if (panel && !panel.isDestroyed()) {
      if (panel.isMinimized()) panel.restore();
      panel.show();
      panel.focus();
      updatePanel(page);
      return;
    }
    const area = screen.getDisplayMatching(surface.getBounds()).workArea;
    const width = Math.min(388, area.width),
      height = Math.min(560, area.height - 42);
    panel = new BrowserWindow({
      width,
      height,
      minWidth: Math.min(width, 350),
      minHeight: Math.min(height, 360),
      useContentSize: true,
      show: false,
      icon,
      title: '橘猫桌宠',
      backgroundColor: '#fffbf2',
      webPreferences: prefs,
      autoHideMenuBar: true,
    });
    panel.on('blur', clearNoteStrikes);
    panel.on('closed', () => {
      clearNoteStrikes();
      panelReady = false;
      panel = undefined;
    });
    panel.webContents.on('render-process-gone', () => panel?.destroy());
    panel.once('ready-to-show', () => panel?.show());
    void panel.loadFile(index, { hash: 'panel' }).catch(() => {
      panel?.destroy();
      dialog.showErrorBox('橘猫桌宠', '面板加载失败，请检查应用是否完整。');
    });
  }

  function ignore(value: boolean) {
    if (value === ignoring) return;
    ignoring = value;
    surface.setIgnoreMouseEvents(value, value ? { forward: true } : undefined);
  }
  function blocked() {
    return data.settings.through || data.settings.hidden || locked;
  }
  function canNotify() {
    return !blocked() && !data.settings.quiet;
  }
  function reposition() {
    attention.reset();
    if (!areas().length) return;
    logical = bounds();
    surface.setBounds(logical);
    lastPoint = undefined;
  }
  function applySettings() {
    syncInputs();
    if (gesture) endDrag(true);
    ignore(!nativeShape || !shaped || blocked());
    reposition();
    surface.setAlwaysOnTop(data.settings.onTop);
    if (data.settings.hidden) surface.hide();
    else if (surfaceReady && !surface.isVisible()) surface.showInactive();
  }
  function publish(next: SavedState, reset = false) {
    const old = data;
    if (reset) {
      clearState(dataDir);
      recoveryWarning = '';
    } else saveState(dataDir, next);
    retrySaveAt = 0;
    positionFailed = false;
    data = next;
    revision++;
    if (data.settings !== old.settings || reset) applySettings();
    if (!canNotify() || pendingAlarm !== data.tasks.timer?.id) pendingAlarm = undefined;
    updateSurface();
    updatePanel();
    updateTray();
  }
  function tickClock() {
    if (quitting || surface.isDestroyed()) return;
    const now = Date.now();
    if (now < retrySaveAt) return;
    const tasks = tick(data.tasks, now);
    if (tasks === data.tasks) return;
    try {
      publish({ ...data, tasks });
    } catch {
      retrySaveAt = now + 5000;
      updatePanel();
      updateTray();
      return;
    }
    if (canNotify()) {
      if (gesture) pendingAlarm = tasks.timer?.id;
      else cue('alarm');
    }
  }
  function execute(command: Command, expected: number) {
    tickClock();
    if (revision !== expected) throw new Error('状态发生变化，请核对后再操作。');
    if (!command || typeof command !== 'object') throw new Error('无效操作。');
    if (command.type === 'settings') {
      publish({ ...data, settings: patchSettings(data.settings, command.patch) });
    } else if (command.type === 'home') {
      publish({
        ...data,
        position: null,
        settings: { ...data.settings, through: false, hidden: false },
      });
    } else if (command.type === 'reset') {
      const fresh = defaults();
      fresh.tasks.nextId = data.tasks.nextId;
      publish(fresh, true);
    } else {
      const tasks = step(data.tasks, command, Date.now());
      publish({ ...data, tasks });
      if (!blocked() && !gesture && (command.type === 'ack' || command.type === 'note'))
        cue('done');
    }
  }
  function operate(command: Command, expected = revision) {
    try {
      execute(command, expected);
    } catch {
      openPanel('timer');
    }
  }

  function quick(minutes: number) {
    const captured = revision;
    const kind = minutes === 25 ? 'focus' : 'remind';
    const start = () =>
      operate({ type: 'start', minutes, kind, linked: false, confirm: true }, captured);
    if (!data.tasks.timer) start();
    else
      void dialog
        .showMessageBox({
          type: 'question',
          message: '替换当前计时？',
          detail: '原计时与提醒将取消，便签仍然保留。',
          buttons: ['取消', '替换'],
          cancelId: 0,
          defaultId: 0,
        })
        .then((result) => {
          if (result.response === 1) start();
        });
  }
  function menuItems(): MenuItemConstructorOptions[] {
    const s = data.settings;
    const t = data.tasks.timer;
    const focus = t?.kind === 'focus' && t.phase === 'running';
    const change = (patch: Partial<Settings>) => operate({ type: 'settings', patch });
    return [
      { label: '摸摸橘猫', enabled: !blocked(), click: () => cue('pet') },
      {
        label: '演示双爪敲键',
        enabled: !blocked() && !focus,
        click: () => send(surface, { type: 'keyDemo' }),
      },
      { label: '逗猫 · 毛线球', enabled: !focus && !blocked(), click: () => cue('play') },
      { type: 'separator' },
      { label: '猫爪便签', click: () => openPanel('note') },
      {
        label: t?.phase === 'due' ? '到点了 · 查看' : '专注与提醒',
        click: () => openPanel('timer'),
      },
      {
        label: '快速计时',
        submenu: [
          ...[5, 10, 25, 30].map((n) => ({
            label: n + ' 分钟' + (n === 25 ? '专注' : '提醒'),
            click: () => quick(n),
          })),
          { label: '自定义…', click: () => openPanel('timer') },
        ],
      },
      { type: 'separator' },
      {
        label: '勿扰模式',
        type: 'checkbox',
        checked: s.quiet,
        click: () => change({ quiet: !s.quiet }),
      },
      { label: s.hidden ? '显示橘猫' : '隐藏橘猫', click: () => change({ hidden: !s.hidden }) },
      { label: '恢复互动', click: () => change({ through: false, hidden: false }) },
      { label: '回到主屏', click: () => operate({ type: 'home' }) },
      { label: '设置', click: () => openPanel('settings') },
      { type: 'separator' },
      { label: '退出橘猫', click: () => app.quit() },
    ];
  }
  function updateTray() {
    tray.setToolTip(
      storageWarning()
        ? '橘猫 · 请查看设置'
        : data.tasks.timer?.phase === 'due'
          ? '橘猫 · 到时间了'
          : '橘猫桌宠',
    );
    tray.setContextMenu(Menu.buildFromTemplate(menuItems()));
  }

  // While pressed, retain the entire gesture even outside the current silhouette.
  function moveDrag(point: Point) {
    if (!gesture) return;
    const delta = { x: point.x - gesture.start.x, y: point.y - gesture.start.y };
    if (!gesture.moving) {
      if (!isDrag(delta.x, delta.y)) return;
      gesture.moving = true;
      cue('lift');
    }
    const displays = areas();
    if (displays.length) {
      const next = dragged(gesture.origin, delta, displays);
      if (next.x === logical.x && next.y === logical.y && next.width === logical.width) return;
      logical = next;
      surface.setBounds(logical);
    }
  }
  function endDrag(cancel: boolean, release?: Point) {
    if (!gesture) return;
    if (!cancel) {
      // Use the same DIP rounding at both ends. During a native move Chromium can
      // report a release relative to the old window origin, so reject large offsets.
      const actual = screen.getCursorScreenPoint();
      moveDrag(
        release && Math.hypot(release.x - actual.x, release.y - actual.y) <= 3 ? release : actual,
      );
    }
    const { moving, origin } = gesture;
    gesture = undefined;
    attention.reset();
    lastPoint = undefined;
    if (cancel) {
      if (moving) {
        logical = origin;
        surface.setBounds(logical);
      }
      cue('cancelGesture');
    } else if (moving) {
      // Keep the new anchor in memory so the next successful save can include
      // it even when a temporary disk problem prevents writing on drop.
      data = { ...data, position: anchor(logical) };
      const previous = positionFailed;
      try {
        saveState(dataDir, data);
        positionFailed = false;
      } catch {
        positionFailed = true;
      }
      if (positionFailed !== previous) {
        updatePanel();
        updateTray();
      }
      cue('land');
    } else cue('pet');
    if (pendingAlarm !== undefined && pendingAlarm === data.tasks.timer?.id && canNotify())
      cue('alarm');
    pendingAlarm = undefined;
  }
  function pointLoop() {
    if (quitting || !surfaceReady || surface.isDestroyed() || blocked() || suspended) return;
    // Drain both button edges even when the cursor is stationary.
    if (mouse.active) {
      mouse.poll();
      if (mouse.failed) {
        updateSurface();
        updatePanel();
      }
    }
    const now = performance.now();
    // Always drain pending activity. The panel has its own local tap path.
    const failed = typing.failed;
    if (typing.poll() && !gesture && !panel?.isFocused()) {
      const tap = attention.tap(now);
      if (tap) send(surface, tap);
    }
    if (typing.failed !== failed) updatePanel();
    if (nativeShape && !gesture && !attention.due(now)) return;
    const pointer = screen.getCursorScreenPoint();
    if (gesture) {
      if (now - gesture.since > 60000) endDrag(true);
      else moveDrag(pointer);
      return;
    }
    // Only a coarse look direction can leave this function for outside points.
    const b = nativeShape ? logical : surface.getBounds();
    const gaze = attention.gaze(now, pointer, b);
    if (gaze) send(surface, gaze);
    if (nativeShape) return;
    const x = pointer.x - b.x,
      y = pointer.y - b.y;
    if (x < 0 || y < 0 || x >= b.width || y >= b.height) {
      if (lastPoint) send(surface, { type: 'point', point: { x: -1, y: -1 } });
      lastPoint = undefined;
      ignore(true);
      return;
    }
    if (lastPoint?.x !== x || lastPoint?.y !== y) {
      lastPoint = { x, y };
      send(surface, { type: 'point', point: lastPoint });
    }
  }
  function trusted(e: IpcMainEvent | IpcMainInvokeEvent, w: BrowserWindow | undefined) {
    return (
      !!w &&
      !w.isDestroyed() &&
      e.sender === w.webContents &&
      e.senderFrame === w.webContents.mainFrame &&
      e.senderFrame.url.split('#')[0] === baseUrl
    );
  }
  ipcMain.on('pet:ready', (e) => {
    if (trusted(e, surface)) {
      surfaceReady = true;
      applySettings();
      updateSurface();
    } else if (trusted(e, panel)) {
      panelReady = true;
      updatePanel(page);
    }
  });
  ipcMain.on('pet:shape', (e, rects: unknown) => {
    if (!nativeShape || !trusted(e, surface) || data.settings.hidden || locked) return;
    try {
      if (!validMask(rects)) throw new Error('Invalid window region');
      surface.setShape(rects);
      shaped = true;
      ignore(blocked());
    } catch {
      nativeShape = false;
      if (shaped) surface.setShape([]);
      if (!gesture) ignore(true);
      updateSurface();
    }
  });
  ipcMain.on('pet:close', (e) => {
    if (trusted(e, panel)) panel?.close();
  });
  function clearNoteStrikes() {
    if (!quitting && surfaceReady) send(surface, { type: 'clearNoteStrikes' });
  }
  ipcMain.on('pet:clearNoteStrikes', (e) => {
    if (trusted(e, panel)) clearNoteStrikes();
  });
  ipcMain.on('pet:panelTap', (e, id: unknown) => {
    if (
      !trusted(e, panel) ||
      !panelReady ||
      !panel?.isFocused() ||
      !surfaceReady ||
      quitting ||
      blocked() ||
      suspended ||
      gesture
    )
      return;
    const tap = attention.panelInput(performance.now(), id);
    if (tap) send(surface, tap);
  });
  ipcMain.handle('pet:command', (e, command, expected) => {
    if (!trusted(e, panel)) return { error: '无权操作。' };
    try {
      execute(command, expected);
      return {};
    } catch (err) {
      return {
        error:
          err instanceof Error && /^[\u4e00-\u9fff]/.test(err.message)
            ? err.message
            : '无法完成操作，请重试。',
      };
    }
  });
  ipcMain.on('pet:intent', (e, action: Intent, point?: Point) => {
    if (!trusted(e, surface) || blocked()) return;
    // The OS may have delivered both motion and release by the time IPC arrives.
    if (point !== undefined && (!Number.isFinite(point?.x) || !Number.isFinite(point?.y))) return;
    switch (action) {
      case 'hit':
      case 'miss':
        if (!nativeShape && !gesture) ignore(action === 'miss');
        break;
      case 'down':
        if (!gesture) {
          ignore(false);
          gesture = {
            origin: logical,
            start: point ?? screen.getCursorScreenPoint(),
            moving: false,
            since: performance.now(),
          };
        }
        break;
      case 'up':
        endDrag(false, point);
        break;
      case 'cancel':
        endDrag(true);
        break;
      case 'note':
      case 'timer':
      case 'settings':
        openPanel(action);
        break;
      case 'menu':
        endDrag(true);
        Menu.buildFromTemplate(menuItems()).popup({ window: surface });
        break;
    }
  });
  const refreshDisplays = () => {
    endDrag(true);
    reposition();
  };
  screen.on('display-added', refreshDisplays);
  screen.on('display-removed', refreshDisplays);
  screen.on('display-metrics-changed', refreshDisplays);
  powerMonitor.on('lock-screen', () => {
    locked = true;
    syncInputs();
    endDrag(true);
    attention.reset();
    ignore(true);
    updateSurface();
  });
  powerMonitor.on('unlock-screen', () => {
    tickClock();
    locked = false;
    syncInputs();
    updateSurface();
    updatePanel();
    lastPoint = undefined;
  });
  powerMonitor.on('suspend', () => {
    suspended = true;
    clearNoteStrikes();
    syncInputs();
    updateSurface();
  });
  powerMonitor.on('resume', () => {
    suspended = false;
    syncInputs();
    updateSurface();
    updatePanel();
    tickClock();
    refreshDisplays();
  });
  tray.on('click', () => {
    if (blocked()) operate({ type: 'settings', patch: { hidden: false, through: false } });
    else openPanel(data.tasks.timer ? 'timer' : 'note');
  });
  app.on('second-instance', () =>
    operate({ type: 'settings', patch: { through: false, hidden: false } }),
  );
  app.on('activate', () => operate({ type: 'settings', patch: { through: false, hidden: false } }));
  app.on('before-quit', () => {
    quitting = true;
    mouse.stop();
    typing.stop();
    gesture = undefined;
    clearInterval(timer);
    clearInterval(pointer);
  });
  surface.on('close', (e) => {
    if (!quitting) {
      e.preventDefault();
      operate({ type: 'settings', patch: { hidden: true } });
    }
  });
  surface.on('blur', () => endDrag(true));
  surface.on('closed', () => {
    surfaceReady = false;
    typing.stop();
  });
  surface.webContents.on('render-process-gone', () => {
    app.exit(1);
  });
  ignore(true);
  tickClock();
  updateTray();
  void surface.loadFile(index).catch(() => {
    dialog.showErrorBox('橘猫桌宠', '无法加载橘猫，请检查应用是否完整。');
    app.exit(1);
  });
  if (storageWarning()) openPanel('settings');
  const timer = setInterval(tickClock, 500);
  const pointer = setInterval(pointLoop, 16);
  app.on('will-quit', () => {
    clearInterval(timer);
    clearInterval(pointer);
    tray.destroy();
  });
}

function boot() {
  app.commandLine.appendSwitch('disable-background-networking');
  app.setAppUserModelId('local.orange-cat.pet');
  mkdirSync(userDir, { recursive: true, mode: 0o700 });
  app.setPath('userData', userDir);
  app.setPath('sessionData', userDir);
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  void app
    .whenReady()
    .then(start)
    .catch(() => {
      dialog.showErrorBox('橘猫桌宠', '无法启动。请检查橘猫的数据目录、磁盘和应用文件。');
      app.exit(1);
    });
}
boot();
