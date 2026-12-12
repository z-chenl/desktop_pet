// Optional Linux / X11 integration check. Node 24, Playwright available to require().
// Run from the repo after npm run build:pet, in an isolated graphical session
// with a window manager. PET_EXECUTABLE may point at the Linux unpacked
// directory or its orange-cat-pet executable. No model, account or network needed.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { _electron: electron } = require('playwright');

assert(process.platform === 'linux' && process.env.DISPLAY, 'Requires Linux with X11');
assert(process.getuid() !== 0, 'Run as an ordinary user for the read-only storage test');
const packed = process.env.PET_EXECUTABLE;
const executablePath = packed
  ? path.resolve(packed, fs.statSync(packed).isDirectory() ? 'orange-cat-pet' : '')
  : path.resolve('node_modules/electron/dist/electron');
fs.accessSync(executablePath, fs.constants.X_OK);
const args = ['--disable-dev-shm-usage', '--disable-gpu'];
if (!packed) {
  const dist = path.resolve('dist/pet');
  assert.equal(
    JSON.parse(fs.readFileSync(path.join(dist, 'package.json'), 'utf8')).name,
    'orange-cat-pet',
  );
  args.push(dist);
}

// Pass only display and runtime essentials. Never inherit app data overrides.
const home = fs.mkdtempSync(path.join(tmpdir(), 'pet-smoke-'));
const userData = path.join(home, 'Orange Cat');
const dir = path.join(userData, 'pet-data');
const file = path.join(dir, 'state.json');
const env = {
  HOME: home,
  XDG_CONFIG_HOME: home,
  XDG_DATA_HOME: home,
  XDG_CACHE_HOME: home,
  XDG_STATE_HOME: home,
  XDG_RUNTIME_DIR: home,
  TMPDIR: home,
  GDK_BACKEND: 'x11',
  XDG_SESSION_TYPE: 'x11',
};
for (const name of [
  'PATH',
  'LANG',
  'LC_ALL',
  'DISPLAY',
  'XAUTHORITY',
  'DBUS_SESSION_BUS_ADDRESS',
]) {
  if (process.env[name]) env[name] = process.env[name];
}
const persisted = () => JSON.parse(fs.readFileSync(file, 'utf8')).tasks;
const note = '测试便签_一张纸';
const log = (...values) => console.log(new Date().toISOString(), ...values);
const errors = [];
let app, surface, panel, secondary;
const btn = (name) => panel.getByRole('button', { name, exact: true });
const click = (name) => btn(name).click();
const confirm = (name) =>
  panel.locator('dialog').getByRole('button', { name, exact: true }).click();
const text = () => panel.locator('textarea');

async function launch() {
  app = await electron.launch({ executablePath, args, env, cwd: home, timeout: 12000 });
  app.on('window', (p) => {
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 120));
    });
  });
  assert.equal(await app.evaluate(({ app }) => app.getPath('userData')), userData);
  await app.firstWindow({ timeout: 5000 });
  surface = await windowFor('/index.html');
  await surface.locator('.cat').waitFor();
  await surface.evaluate((secret) => {
    window.alarms = [];
    window.leaked = false;
    window.pet.subscribe((e) => {
      if (e.type === 'cue' && e.cue === 'alarm') window.alarms.push(Date.now());
      if (JSON.stringify(e).includes(secret)) window.leaked = true;
    });
  }, note);
}
async function windowFor(suffix) {
  for (let i = 0; i < 100; i++) {
    const page = app.windows().find((p) => p.url().endsWith(suffix));
    if (page) {
      page.setDefaultTimeout(4500);
      return page;
    }
    await delay(50);
  }
  throw new Error('Missing window ' + suffix);
}
async function quit() {
  if (!app) return;
  const closed = app.waitForEvent('close', { timeout: 5000 });
  await app.evaluate(({ app }) => {
    setTimeout(() => app.quit(), 30);
  });
  await closed;
  app = surface = panel = undefined;
}
async function open(page = 'note') {
  await surface.evaluate((which) => window.pet.intent(which), page);
  panel = await windowFor('#panel');
  await panel.getByRole('navigation').waitFor();
}
async function doubleLaunch() {
  secondary = spawn(executablePath, args, {
    cwd: home,
    env,
    stdio: 'ignore',
    timeout: 5000,
    killSignal: 'SIGKILL',
  });
  const code = await new Promise((resolve, reject) => {
    secondary.once('error', reject);
    secondary.once('exit', resolve);
  });
  secondary = undefined;
  assert.equal(code, 0);
  assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 2);
}
async function clear() {
  await click('清除数据');
  await confirm('清除数据');
  await panel.getByText('已清除桌宠数据').waitFor();
  assert(!fs.existsSync(file));
}

async function liveReminder() {
  await launch();
  await open();
  await text().fill(note);
  await click('保存便签');
  await click('给便签设提醒');
  assert(await panel.getByRole('checkbox').isChecked());
  await panel.locator('#minutes').fill('1');
  const start = Date.now();
  await click('设置提醒');
  await btn('暂停').waitFor();
  const t = persisted().timer;
  assert(t.linked && t.due >= start + 60000 && t.minutes === 1);
  await click('便签');
  await text().fill(note + '更正');
  await click('保存修改');
  await btn('重新设提醒').waitFor();
  assert.equal(persisted().timer.due, t.due);
  const closed = panel.waitForEvent('close');
  await click('收起');
  await closed;
  await open();
  assert.equal(await text().inputValue(), note + '更正');
  await doubleLaunch();
  assert.equal(persisted().timer.id, t.id);
  const denied = await surface.evaluate(() => window.pet.command({ type: 'reset' }, 0));
  assert.match(denied.error, /无权操作/);
  await click('清空');
  await confirm('返回');
  await click('换一张');
  await text().fill('尚未提交的内容');
  await click('替换便签');
  await confirm('返回');
  assert.equal(persisted().note, note + '更正');
  assert.equal(persisted().timer.id, t.id);
  await click('保留原便签');
  await text().focus();
  log(
    'Note, single instance, denied surface IPC and safe cancellation passed. Waiting for real reminder.',
  );
  await surface.waitForFunction(() => window.alarms.length > 0, null, { timeout: 66000 });
  assert.equal(persisted().timer.phase, 'due');
  assert(await text().evaluate((el) => document.activeElement === el && document.hasFocus()));
  assert(!(await surface.locator('body').innerText()).includes(note));
  await delay(2000);
  const { alarms, leaked } = await surface.evaluate(() => ({
    alarms: window.alarms,
    leaked: window.leaked,
  }));
  assert(!leaked);
  assert.equal(alarms.length, 1);
  const skew = alarms[0] - t.due;
  log('One alarm, focus retained, no note disclosure. Lateness in ms:', skew);
  assert(skew >= 0 && skew < 3000);
  await click('计时');
  await click('延后 5 分钟');
  await btn('暂停').waitFor();
  assert.equal(persisted().timer.minutes, 5);
  await click('暂停');
  await btn('继续').waitFor();
  const paused = persisted().timer;
  assert.equal(paused.phase, 'paused');
  await quit();
  await launch();
  await open();
  assert.equal(await text().inputValue(), note + '更正');
  await click('计时');
  await btn('继续').waitFor();
  assert.deepEqual(persisted().timer, paused);
  await click('继续');
  await btn('暂停').waitFor();
  assert.equal(persisted().timer.phase, 'running');
  await click('新计时');
  await click('专注');
  await click('开始专注');
  await confirm('替换并开始');
  await btn('暂停').waitFor();
  await click('便签');
  await click('完成');
  await confirm('完成');
  await btn('保存便签').waitFor();
  assert.equal(persisted().note, '');
  assert.equal(persisted().timer.kind, 'focus');
  await click('计时');
  await click('取消计时');
  await confirm('取消计时');
  await btn('开始专注').waitFor();
  assert.equal(persisted().timer, null);
  await click('便签');
  await text().fill(note);
  await click('保存便签');
  await click('给便签设提醒');
  await click('设置提醒');
  await btn('暂停').waitFor();
  await click('便签');
  await click('换一张');
  await text().fill('新便签');
  await click('替换便签');
  await confirm('替换');
  await btn('给便签设提醒').waitFor();
  assert.equal(persisted().note, '新便签');
  assert.equal(persisted().timer, null);
  await click('给便签设提醒');
  await click('设置提醒');
  await btn('暂停').waitFor();
  await click('设置');
  await panel.getByRole('switch', { name: '隐藏橘猫' }).click();
  await click('回主屏并恢复互动');
  await clear();
  await quit();
  await launch();
  await open();
  assert.equal(await text().inputValue(), '');
  await click('计时');
  await btn('开始专注').waitFor();
  assert.equal(await surface.locator('.paper').count(), 0);
  await quit();
  log('Restart while paused, replacements, cancellation, clear and clean boot passed.');
}
async function expiredFocus() {
  fs.mkdirSync(dir, { recursive: true });
  // Synthetic expired deadline, not a real suspend/resume test.
  const timer = {
    kind: 'focus',
    id: 23,
    phase: 'running',
    due: Date.now() - 1000,
    remaining: null,
    minutes: 25,
    linked: false,
  };
  const settings = {
    size: 'medium',
    onTop: true,
    through: false,
    quiet: true,
    roam: false,
    hidden: false,
  };
  fs.writeFileSync(
    file,
    JSON.stringify({ tasks: { note, timer, nextId: 24 }, settings, position: null }),
  );
  // Let the first durable transition fail. The automatic retry must clear
  // the temporary warning without needing a reset or a second launch.
  fs.chmodSync(dir, 0o500);
  try {
    await launch();
    panel = await windowFor('#panel');
    await panel.getByText(/无法保存到期状态/).waitFor();
    assert.equal(persisted().timer.phase, 'running');
  } finally {
    fs.chmodSync(dir, 0o700);
  }
  await panel.getByText(/无法保存到期状态/).waitFor({ state: 'hidden', timeout: 9000 });
  await click('计时');
  await btn('休息 5 分钟').waitFor();
  assert.equal(persisted().timer.phase, 'due');
  assert(!/伸个懒腰|专注完成/.test(await surface.locator('body').innerText()));
  await click('休息 5 分钟');
  await btn('暂停').waitFor();
  const prior = persisted().timer;
  assert.equal(prior.kind, 'break');
  await click('取消计时');
  // Observe the revision update before confirming a stale action.
  await panel.evaluate(() => {
    window.changed = false;
    window.pet.subscribe((e) => {
      if (e.type === 'panel') window.changed = true;
    });
  });
  await doubleLaunch();
  await panel.waitForFunction(() => window.changed);
  await confirm('取消计时');
  await panel.getByText('状态已改变，请核对后重试。').waitFor();
  assert.deepEqual(persisted().timer, prior);
  await click('取消计时');
  await confirm('取消计时');
  await btn('开始专注').waitFor();
  assert.equal(persisted().note, note);
  assert.equal(persisted().timer, null);
  await quit();
  log('Expired focus, manual break and stale confirmation passed.');
}
async function storageFailures() {
  const broken = '{-invalid-fixture';
  fs.writeFileSync(file, broken);
  await launch();
  panel = await windowFor('#panel');
  await panel.getByText(/桌宠数据损坏/).waitFor();
  const copies = fs.readdirSync(dir).filter((n) => n.includes('corrupt'));
  assert.equal(copies.length, 1);
  assert.equal(fs.readFileSync(path.join(dir, copies[0]), 'utf8'), broken);
  await panel.getByRole('switch', { name: '勿扰模式' }).click();
  await panel.getByRole('switch', { name: '勿扰模式', checked: true }).waitFor();
  assert.equal(await panel.getByText(/桌宠数据损坏/).count(), 1);
  await clear();
  assert.equal(fs.readdirSync(dir).length, 0);
  await click('便签');
  await text().fill(note);
  fs.chmodSync(dir, 0o500);
  try {
    await click('保存便签');
    const alert = panel.getByRole('alert');
    await alert.waitFor();
    assert.match(await alert.innerText(), /无法保存|无法完成/);
    assert.equal(await text().inputValue(), note);
  } finally {
    fs.chmodSync(dir, 0o700);
  }
  await click('保存便签');
  await btn('给便签设提醒').waitFor();
  assert.equal(persisted().note, note);
  await quit();
  fs.unlinkSync(file);
  log('Corrupt data recovery, read-only error and retry passed.');
}

function cleanup() {
  secondary?.kill('SIGKILL');
  app?.process().kill('SIGKILL');
  fs.rmSync(home, { recursive: true, force: true });
}
const watchdog = setTimeout(() => {
  console.error('Smoke test exceeded 110 seconds');
  cleanup();
  process.exit(124);
}, 110000);
async function run() {
  try {
    await expiredFocus();
    await storageFailures();
    await liveReminder();
    assert.deepEqual(errors, []);
    log('PASS');
  } finally {
    try {
      await quit();
    } finally {
      clearTimeout(watchdog);
      cleanup();
    }
  }
}
run().catch((e) => {
  console.error(e, errors);
  process.exitCode = 1;
});
