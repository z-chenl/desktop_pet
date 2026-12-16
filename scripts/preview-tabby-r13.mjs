// Offline P02 viewer. No desktop hooks, network or stored settings.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { painter } from './tabby-painter.mjs';
const baseline = 'fb67bb637bd4cbcd093680f76d5273557e656a37';
const extra = `
 export {locate,rubs} from './src/pet/flat/gestures.ts';
 export {pick} from './src/pet/flat/paint.ts';
`;
function mount() {
  const $ = (id) => document.getElementById(id);
  const tabs = [...document.querySelectorAll('nav button')];
  const [oldCat, cat] = document.querySelectorAll('canvas');
  const artists = [R12, R13],
    contexts = [oldCat, cat].map((c) => c.getContext('2d', { willReadFrequently: true }));
  const names = {
    crown: '头顶',
    cheek: '脸颊',
    ear: '耳朵',
    back: '背部',
    flank: '侧腹',
    paw: '前爪',
    tail: '尾巴',
  };
  let scene = 0,
    stopped = false,
    stamp = performance.now(),
    time = 0,
    phase = 0,
    held,
    manual = false;
  const players = artists.map((art) => ({ d: new art.Director(), pose: 'idle', since: 0 }));
  function pose(i, next) {
    players[i].pose = next;
    players[i].since = time;
  }
  function press(spot) {
    pause(false);
    phase = time;
    held = spot;
    for (const i of [0, 1]) {
      pose(i, 'idle');
      if (i === 1 || ['ear', 'crown', 'cheek'].includes(spot.zone))
        players[i].d.touch(true, time, spot);
    }
    $('state').textContent = '正在触摸 · ' + names[spot.zone];
  }
  function release() {
    if (!held) return;
    players.forEach((p) => p.d.touch(false, time));
    pose(0, 'rub');
    if (R13.rubs(held)) pose(1, 'rub');
    $('state').textContent = names[held.zone] + ' · 已松开';
    held = undefined;
  }
  function pause(p) {
    stopped = p;
    $('pause').textContent = p ? '继续播放' : '暂停';
  }
  function select(index, live = false) {
    release();
    pause(false);
    scene = index;
    phase = time;
    manual = live;
    tabs.forEach((el, i) => el.setAttribute('aria-pressed', String(index === i)));
    $('state').textContent = ['轻点或按住猫咪', '前爪抬起 · 留意肘部', '入睡 · 留意胸背'][scene];
    $('tip').textContent = [
      '按住右边的脸颊，再试试背部和前爪。两边会同时回应。',
      '观察舔爪、擦脸和落爪。可以在擦脸时直接点猫，试试动作衔接。',
      '下巴落在爪上后，等她醒来或轻点猫咪。',
    ][scene];
    players.forEach((p, i) => pose(i, ['idle', 'groom', 'sleep'][scene]));
  }
  function wake() {
    players.forEach((p, i) => {
      if (p.pose === 'sleep') pose(i, 'wake');
    });
    $('state').textContent = '醒来 · 眼睛先睁开';
  }
  function sample() {
    const t = time - phase;
    if (scene === 0 && !manual) {
      if (t >= 400 && t < 1480 && !held) pressDemo();
      if (t >= 1480 && held) release();
      if (t > 3420) $('state').textContent = '轻点或按住猫咪';
    }
    if (scene === 1) {
      if (t > 800)
        $('state').textContent =
          t > 4900 ? '理毛结束' : t > 4250 ? '放下前爪' : t > 2270 ? '擦洗脸颊' : '低头舔爪';
      if (t >= 2800 && players[0].pose === 'groom') pose(0, 'idle');
      if (t >= 4900 && players[1].pose === 'groom') pose(1, 'idle');
    }
    if (scene === 2) {
      if (t > 1780 && players[1].pose === 'sleep') $('state').textContent = '枕爪休息';
      if (t >= 3900 && players[1].pose === 'sleep') wake();
    }
    if (!manual && $('loop').checked && t >= [3850, 5900, 7400][scene]) select(scene);
    players.forEach((p, i) => {
      if (p.pose === 'rub' && time - p.since >= 1250) pose(i, 'idle');
      if (p.pose === 'wake' && time - p.since >= 1200) pose(i, 'stretch');
      if (p.pose === 'stretch' && time - p.since >= 1350) pose(i, 'idle');
      p.frame = p.d.sample({
        time,
        elapsed: time - p.since,
        pose: p.pose,
        playing: false,
        liftDuration: 0,
      });
    });
  }
  function pressDemo() {
    const start = phase;
    press({ zone: 'cheek', side: -1 });
    phase = start;
  }
  function draw() {
    contexts.forEach((g, i) => {
      g.setTransform(3, 0, 0, 3, 0, 0);
      g.clearRect(0, 0, 240, 240);
      artists[i].paint(g, players[i].frame);
    });
  }
  let pointer;
  for (const [i, el] of [oldCat, cat].entries()) {
    el.onpointerdown = (e) => {
      if (pointer !== undefined || e.button !== 0) return;
      const b = el.getBoundingClientRect(),
        x = ((e.clientX - b.left) * 240) / b.width,
        y = ((e.clientY - b.top) * 240) / b.height;
      const g = contexts[i],
        f = players[i].frame;
      if (!g.getImageData(Math.floor(x * 3), Math.floor(y * 3), 1, 1).data[3]) return;
      const hit = R13.pick(g, f, x, y);
      if (hit === 'keyboard' || hit === 'mouse') return;
      if (players[1].pose === 'sleep') {
        pause(false);
        wake();
        return;
      }
      const spot = R13.locate(f, x, y, hit === 'head');
      select(0, true);
      pointer = e.pointerId;
      el.setPointerCapture(pointer);
      press(spot);
    };
    el.onlostpointercapture =
      el.onpointercancel =
      el.onpointerup =
        (e) => {
          if (pointer !== e.pointerId) return;
          pointer = undefined;
          release();
        };
  }
  tabs.forEach((b, i) => (b.onclick = () => select(i)));
  $('pause').onclick = () => pause(!stopped);
  $('replay').onclick = () => select(scene);
  $('size').onchange = () =>
    document.documentElement.style.setProperty('--size', $('size').value + 'px');
  function tick(now) {
    const delta = Math.min(65, now - stamp) * Number($('speed').value);
    stamp = now;
    if (!stopped) {
      const steps = Math.max(1, Math.ceil(delta / 17));
      for (let j = 0; j < steps; j++) {
        time += delta / steps;
        sample();
      }
      draw();
    }
    requestAnimationFrame(tick);
  }
  select(0);
  sample();
  draw();
  requestAnimationFrame(tick);
}
const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline'">
<title>橘猫动作室 · r13 交互样片</title>
<style>
*{box-sizing:border-box} :root{--size:300px;--pine:#234e46;--orange:#be551f}
body{margin:0;background:#f6f4ed;color:#293e36;font:14px/1.55 "Microsoft YaHei UI",sans-serif}
main{max-width:846px;margin:auto;padding:clamp(16px,4vh,48px) 26px}
h1{font-size:26px;letter-spacing:.04em;margin:0 0 2px}header,nav,footer,.pair,.label,.controls{display:flex;align-items:center;gap:10px}
header,.label,footer{justify-content:space-between}small{color:#946e4d;font:600 11px/1.6 Consolas,monospace;letter-spacing:.16em}
nav{margin:22px 0 14px;gap:6px}
button,select{font:inherit;color:var(--pine);background:#fffefa;border:1px solid #dddcd0;border-radius:10px;padding:8px 14px;cursor:pointer}
button[aria-pressed=true]{background:var(--pine);border-color:var(--pine);color:white}
button:hover,select:hover{border-color:#658e74}button:focus-visible,select:focus-visible{outline:3px solid #eea35b}
.pair{gap:14px}article{flex:1;min-width:0;background:#fffefa;border:1px solid #e2e1d8;border-radius:20px;overflow:hidden}
article+article{background:#fff9ed;border-color:#edc297}
.label{padding:15px 18px 0;color:#707971}article+article .label{color:var(--orange)}
strong{font-weight:600} .label span{font:600 13px Consolas,monospace;letter-spacing:.07em}
canvas{display:block;width:min(100%,var(--size));height:auto;touch-action:none;cursor:pointer;margin:auto}
#state{color:#815131;margin-left:auto;font-size:13px}
#tip{min-height:22px;color:#526059;margin:14px 1px 18px}
label{display:flex;align-items:center;gap:5px}input{accent-color:var(--pine)}
footer{padding-top:15px;border-top:1px solid #deded3}footer,.controls{flex-wrap:wrap}
@media(max-width:620px){main{padding:18px 10px}.pair{gap:6px}.label{padding:12px 10px 0}.controls,nav{flex-wrap:wrap}button,select{padding:6px 9px}#state{margin-left:0}h1{font-size:22px}body{font-size:13px}}
</style></head><body>
<main><header><div><small>TABBY &nbsp; / &nbsp; MOTION STUDY &nbsp; 13</small><h1>橘猫动作室</h1></div>
<select id="size" aria-label="画布尺寸"><option value="300">大号 · 300</option><option value="240">标准 · 240</option><option value="180">小号 · 180</option></select></header>
<nav><button>摸摸橘猫</button><button>舔爪洗脸</button><button>枕爪小睡</button><output id="state"></output></nav>
<section class="pair"><article><div class="label"><strong>原版</strong><span>r12</span></div><canvas width="720" height="720" aria-label="原版橘猫"></canvas></article>
<article><div class="label"><strong>交互样片</strong><span>r13</span></div><canvas width="720" height="720" aria-label="新版橘猫"></canvas></article></section>
<p id="tip"></p><footer><div class="controls"><button id="replay">重新播放</button><button id="pause">暂停</button>
<select id="speed" aria-label="播放速度"><option value="1">原速</option><option value=".5">半速</option><option value=".25">四分之一速</option></select></div><label><input id="loop" type="checkbox" checked>循环播放</label></footer>
</main><script>${await painter('R12', baseline)}\n${await painter('R13', undefined, extra)}\n(${mount.toString()})();</script></body></html>`;
const output = process.argv[2] ?? 'dist/tabby-r13.html';
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, html);
