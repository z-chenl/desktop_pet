import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawTags, hitDesk, keys } from '../src/pet/flat/desk.ts';

const key = (id: string) => keys.find((k) => k.id === id)!;

test('二维键盘朝向猫，三个窗口尺寸下每枚键的落点同时是可点击的键心', () => {
  assert.equal(keys.length, 55);
  assert.equal(new Set(keys.map((k) => k.id)).size, 55);
  assert.ok(key('A').x > key('S').x && key('S').x > key('D').x && key('D').x > 148);
  assert.ok(key('L').x < key('K').x && key('K').x < key('J').x && key('J').x < 148);
  assert.ok(key('Space').y < key('Shift').y && key('Shift').y < key('A').y);
  assert.ok(key('A').y < key('Q').y && key('Q').y < key('1').y);
  for (const side of [180, 240, 300]) {
    const scale = side / 240;
    const sample = (v: number) => (Math.floor(v * scale) + 0.5) / scale;
    for (const { id, x, y } of keys) {
      assert.equal(hitDesk(sample(x), sample(y), 49, 184), id);
    }
  }
  assert.equal(hitDesk(148, 204, 49, 184), undefined);
  assert.equal(hitDesk(74, 175, 49, 184), undefined);
});

test('鼠标椭圆跟随握爪位置并排除四角', () => {
  for (const [mx, my] of [
    [49, 184],
    [44, 191],
    [55, 179],
  ] as const) {
    assert.equal(hitDesk(mx, my, mx, my), 'mouse');
    assert.equal(hitDesk(mx + 8, my - 7, mx, my), 'mouse');
    assert.equal(hitDesk(mx - 8, my + 7, mx, my), 'mouse');
    assert.equal(hitDesk(mx + 8, my + 7, mx, my), undefined);
    assert.equal(hitDesk(mx - 8, my - 7, mx, my), undefined);
  }
});

test('浮签按键位左右分组，每侧仅保留最新三次触键，忽略未到和到期的事件', () => {
  const labels: string[] = [];
  const noop = () => {};
  const c = {
    globalAlpha: 1,
    save: noop,
    restore: noop,
    beginPath: noop,
    roundRect: noop,
    scale: noop,
    translate: noop,
    fill: noop,
    stroke: noop,
    measureText: () => ({ width: 8 }),
    fillText: (label: string) => labels.push(label),
  } as unknown as CanvasRenderingContext2D;
  const tag = (id: string, age: number) => ({ key: key(id), age });
  drawTags(c, [
    tag('D', 200),
    tag('L', 230),
    tag('K', 519),
    tag('J', 80),
    tag('A', 0),
    tag('Shift', 400),
    tag('S', 270),
    tag('F', -1),
    tag('M', 520),
  ]);
  assert.deepEqual(labels, ['K', 'S', 'L', 'D', 'J', 'A']);
});
