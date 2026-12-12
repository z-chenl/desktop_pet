// Local-only WebGL and CPU rendering checks. Optional --refresh-icon exports
// the same portrait used by the pet for the application, panel and tray.
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
  export {createStudio} from './src/pet/studio/view.ts';
  import {portrait} from './src/pet/studio/portrait.ts';
  import * as T from 'three';
  export function icon(){
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
    renderer.setSize(256,256,false);
    const scene=new T.Scene();
    const kitty=portrait(scene);
    kitty.update(0,0,0,0,0);
    const sky=new T.HemisphereLight(0xfffcf8,0xffe0dd,2.25);
    const sun=new T.DirectionalLight(0xfff5e8,1.7);
    sun.position.set(-4,8,5);
    scene.add(sky,sun);
    const camera=new T.OrthographicCamera(-1.49,1.49,1.66,-1.32,.1,18);
    camera.position.z=6;
    renderer.render(scene,camera);
    const url=renderer.domElement.toDataURL();
    renderer.dispose();
    return url;
  }`,
  },
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'Check',
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-background-networking',
  ],
});
try {
  const p = await browser.newPage({ offline: true, serviceWorkers: 'block' });
  const errors = [];
  p.on('pageerror', (error) => errors.push(error.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await p.addScriptTag({ content: outputFiles[0].text });
  if (process.argv.includes('--refresh-icon')) {
    const icon = await p.evaluate(() => window.Check.icon());
    writeFileSync('src/pet/icon.png', Buffer.from(icon.split(',')[1], 'base64'));
  }
  const report = await p.evaluate(() => {
    const cases = [
      { mouse: 1, gazeX: 1, gazeY: -1 },
      { mouse: 1, gazeX: -1, gazeY: 1 },
      { pet: 1 },
      { sleep: 1 },
      { pose: 'offer', elapsed: 601 },
      { pose: 'walk', elapsed: 1500 },
      { pose: 'sulk', elapsed: 380 },
      { pose: 'groom', elapsed: 1530 },
      { pose: 'stretch', elapsed: 810 },
      { pose: 'pounce', playing: true, elapsed: 350 },
      ...[0, 95, 213, 437, 883].flatMap((elapsed) => [
        { pose: 'lift', elapsed, sway: 4, gazeX: 1, gazeY: -1 },
        { pose: 'lift', elapsed, sway: -4, gazeX: -1, gazeY: 1 },
      ]),
      ...[0, 125, 220, 318, 548].map((elapsed) => ({ pose: 'land', elapsed, liftDuration: 1200 })),
      ...[0, 40, 110, 148, 228, 290, 470].map((ms) => ({
        strokes: [
          { id: 'A', at: 1000 - ms },
          { id: 'L', at: 940 - ms },
        ],
      })),
    ];
    const all = [];
    for (const cpu of [false, true]) {
      const c = document.createElement('canvas');
      const stage = window.Check.createStudio(c, cpu);
      const readback = document
        .createElement('canvas')
        .getContext('2d', { willReadFrequently: true });
      for (const size of [180, 240, 300]) {
        stage.resize(size);
        readback.canvas.width = readback.canvas.height = size;
        const draw = (input) =>
          stage.draw({
            time: 1000,
            mouse: 0,
            sleep: 0,
            pet: 0,
            strokes: [],
            gazeX: 0,
            gazeY: 0,
            click: 0,
            ...input,
          });
        draw({});
        const picks = [
          [0.5, 0.29],
          [0.5, 0.55],
          [0.55, 0.82],
          [0.13, 0.82],
          [0.02, 0.02],
        ].map(([x, y]) => stage.pick(x, y) ?? null);
        let minimum = size * size,
          maximum = 0,
          edge = 0;
        for (const input of cases) {
          draw(input);
          readback.clearRect(0, 0, size, size);
          readback.drawImage(c, 0, 0);
          const { data } = readback.getImageData(0, 0, size, size);
          let count = 0;
          for (let i = 0; i < size * size; i++)
            if (data[i * 4 + 3]) {
              count++;
              if (i < size || i >= size * (size - 1) || i % size === 0 || i % size === size - 1)
                edge++;
            }
          minimum = Math.min(minimum, count);
          maximum = Math.max(maximum, count);
        }
        all.push({ mode: stage.mode, size, picks, frames: cases.length, minimum, maximum, edge });
      }
      stage.dispose();
    }
    return all;
  });
  assert.deepEqual(errors, []);
  console.log(JSON.stringify(report, null, 2));
  assert.deepEqual([...new Set(report.map((r) => r.mode))], ['webgl', 'software']);
  for (const r of report) {
    assert.equal(r.edge, 0);
    assert.ok(r.minimum > r.size * r.size * 0.07 && r.maximum < r.size * r.size * 0.8);
    assert.deepEqual(r.picks.slice(0, 2), ['head', 'body']);
    assert.ok(r.picks[2] && !['head', 'body', 'mouse'].includes(r.picks[2]));
    assert.deepEqual(r.picks.slice(3), ['mouse', null]);
  }
} finally {
  await browser.close();
}
