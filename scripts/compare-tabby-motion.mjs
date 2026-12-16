// Run with the project's Node and esbuild. Writes a standalone offline
// viewer outside the source tree. Both painters see the same synthetic cues.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { relative } from 'node:path';
const previous = 'ab33f829baba9c387938b3ec5018a6bf293bf3e8';

async function painter(globalName, revision) {
  const result = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
      export { Director } from './src/pet/flat/motion.ts';
      export { paint } from './src/pet/flat/paint.ts';
      export { toyAt } from './src/pet/animation/curves.ts';
    `,
    },
    plugins: revision
      ? [
          {
            name: 'historical-sources',
            setup(ctx) {
              ctx.onLoad({ filter: /\.ts$/ }, ({ path }) => ({
                contents: execFileSync('git', [
                  'show',
                  revision + ':' + relative(process.cwd(), path).replaceAll('\\', '/'),
                ]),
                loader: 'ts',
              }));
            },
          },
        ]
      : [],
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
    globalName,
  });
  return result.outputFiles[0].text;
}

function mount() {
  const chapters = [
    [
      '理毛',
      [
        ['idle', 400],
        ['groom', 2800],
        ['idle', 550],
      ],
    ],
    ['观察与休息', [['idle', 7450]]],
    ['追视与敲键', [['idle', 6500]]],
    [
      '蹭手与躲闪',
      [
        ['idle', 400],
        ['rub', 1250],
        ['idle', 800],
        ['sulk', 1100],
        ['idle', 550],
      ],
    ],
    [
      '扑球',
      [
        ['idle', 900],
        ['pounce', 950],
        ['idle', 550],
        ['pounce', 950],
        ['idle', 750],
      ],
    ],
    [
      '入睡与伸展',
      [
        ['idle', 400],
        ['sleep', 2400],
        ['wake', 1200],
        ['stretch', 1350],
        ['idle', 850],
      ],
    ],
    [
      '提起与落地',
      [
        ['idle', 400],
        ['lift', 1900],
        ['land', 550],
        ['idle', 1050],
      ],
    ],
    [
      '散步',
      [
        ['idle', 300],
        ['walk', 3900],
        ['idle', 650],
      ],
    ],
    [
      '专注与提醒',
      [
        ['focus', 550],
        ['peek', 1350],
        ['focus', 750],
        ['offer', 1600],
        ['idle', 800],
      ],
    ],
  ];
  function take(engine, index) {
    const d = new engine.Director(),
      rows = [];
    let i = 0;
    for (const [pose, ms] of chapters[index][1]) {
      for (let j = 0; j < Math.round(ms * 0.06); j++, i++) {
        const time = (i * 1000) / 60,
          elapsed = (j * 1000) / 60;
        if (index === 2) {
          if (i === 0) d.gaze(0.82, -0.33, time);
          if (i === 35) d.gaze(-0.94, 0.76, time);
          if (i === 67) d.click(time);
          if (i === 95) d.demo(time);
          if (i === 321) d.gaze(0.88, -0.6, time);
          if (i === 345) d.click(time, 'right');
        }
        const playing = index === 4 && time >= 50 && time < 3470;
        const sway =
          pose === 'lift'
            ? Math.sin(elapsed * 0.006) * 3
            : pose === 'land'
              ? Math.sin(1900 * 0.006) * 3 * Math.exp(-elapsed / 80)
              : 0;
        rows.push(
          d.sample({
            pose,
            time,
            elapsed,
            playing,
            sway,
            liftDuration: pose === 'land' ? 1900 : 0,
          }),
        );
      }
    }
    return rows;
  }
  const panels = [...document.querySelectorAll('canvas')];
  const engines = [R11, R12];
  const byId = (id) => document.getElementById(id);
  const timeline = byId('time');
  let chapter = 0,
    tracks = [],
    frame = 0,
    speed = 1,
    playing = true,
    last = 0;
  const buttons = chapters.map(([name], i) => {
    const btn = document.createElement('button');
    btn.textContent = name;
    btn.onclick = () => select(i);
    byId('chapters').append(btn);
    return btn;
  });
  function draw(at) {
    for (const [side, track] of tracks.entries()) {
      const c = panels[side].getContext('2d'),
        f = track[at];
      c.setTransform(3, 0, 0, 3, 0, 0);
      c.clearRect(0, 0, 240, 240);
      engines[side].paint(c, f);
      if (f.playing) {
        const ball = engines[side].toyAt(f.pose === 'pounce' ? f.elapsed : 0);
        c.save();
        c.translate(ball.x * 1.5, ball.y * 1.5);
        c.rotate((ball.angle * Math.PI) / 180);
        c.beginPath();
        c.arc(0, 0, 16.8, 0, Math.PI * 2);
        c.fillStyle = '#67c4b3';
        c.fill();
        c.strokeStyle = '#325554';
        c.lineWidth = 2;
        c.stroke();
        c.strokeStyle = '#39867e';
        c.stroke(
          new Path2D('M-14 -4Q-5 3 9 -12 M-14 2 Q0 10 14 -7 M-4 14 Q9 10 15 0 M-9 -12 Q-8 -8 12 6'),
        );
        c.restore();
      }
    }
    timeline.value = at;
    byId('stamp').textContent = (at / 60).toFixed(2) + ' s';
  }
  function select(i) {
    chapter = i;
    buttons.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    tracks = engines.map((e) => take(e, i));
    timeline.max = tracks[0].length - 1;
    frame = 0;
    draw(0);
  }
  function pause(paused) {
    playing = !paused;
    byId('play').textContent = paused ? '播放' : '暂停';
  }
  function tick(now) {
    if (playing && last) {
      frame += Math.min(90, now - last) * 0.06 * speed;
      if (frame >= tracks[0].length)
        select(byId('loop').checked ? chapter : (chapter + 1) % chapters.length);
      draw(Math.floor(frame));
    }
    last = now;
    requestAnimationFrame(tick);
  }
  byId('play').onclick = () => pause(playing);
  byId('speed').onchange = (e) => (speed = Number(e.target.value));
  timeline.oninput = () => {
    pause(true);
    frame = +timeline.value;
    draw(frame);
  };
  select(0);
  requestAnimationFrame(tick);
}
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<title>橘猫动作对照 · r12</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f6f2e9;color:#3b3026;font:15px 'Microsoft YaHei',sans-serif}
main{max-width:940px;margin:auto;padding:4vh 18px}header,nav,footer,.pair{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
header{justify-content:space-between;margin-bottom:18px}header small,output{font:600 13px monospace;letter-spacing:.07em;color:#806c58}
h1{font-size:clamp(22px,3.4vw,30px);margin:0}button,select{padding:8px 12px;border:1px solid #e5dbcd;border-radius:12px;color:inherit;background:#fffdf7;cursor:pointer;font:inherit}button:hover{border-color:#b4a78d}
[aria-pressed=true],#play{background:#34544c;color:white;border-color:#34544c}
.pair{margin:20px 0;flex-wrap:nowrap}article{flex:1;min-width:0;position:relative;background:#fffdf9;border-radius:22px;border:1px solid #e6ddcb}
article:last-child{background:#fffaf0;border-color:#edba82}b{position:absolute;top:14px;left:18px;color:#847465;letter-spacing:.03em}article:last-child b{color:#b45b22}
canvas{display:block;width:100%;max-height:53vh;object-fit:contain}input{accent-color:#34544c}input[type=range]{flex:1;min-width:90px}
p{color:#786752;font-size:13px}label{white-space:nowrap}output{min-width:63px}
@media(max-width:600px){main{padding:20px 10px}button,select{font-size:13px;padding:6px 9px}b{font-size:12px;top:5px;left:9px}nav{gap:6px}.pair{gap:5px}}
</style>
<main><header><h1>橘猫动作对照</h1><small>TABBY 2D · r11 / r12</small></header>
<nav id="chapters"></nav><section class="pair"><article><b>r11 · 原版</b><canvas width="720" height="720"></canvas></article>
<article><b>r12 · 新版</b><canvas width="720" height="720"></canvas></article></section>
<footer><button id="play">暂停</button><input id="time" aria-label="逐帧查看" type="range" min="0" value="0"><output id="stamp"></output>
<select id="speed" aria-label="速度"><option value="1">原速</option><option value=".5">半速</option><option value=".25">四分之一速</option></select>
<label><input id="loop" type="checkbox"> 循环本段</label></footer>
<p>两侧使用同一组模拟动作。拖动时间轴可暂停，再用方向键逐帧比较。只展示橘猫画布，毛球按应用轨迹示意。</p></main>
<script>${await painter('R11', previous)}\n${await painter('R12')}\n(${mount.toString()})();</script></html>`;
writeFileSync(process.argv[2] ?? 'dist/tabby-r12.html', html);
