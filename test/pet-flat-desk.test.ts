import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawDesk, drawTags, hitDesk, keys, noteCap } from '../src/pet/flat/desk.ts';

const key = (id: string) => keys.find((k) => k.id === id)!;

test('便签按物理键位映射全部 55 个键帽，不猜测未知键', () => {
  const codes = [
    ...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', (letter) => 'Key' + letter),
    ...Array.from('0123456789', (digit) => 'Digit' + digit),
    'ShiftLeft',
    'ControlRight',
    'AltLeft',
    'Semicolon',
    'Quote',
    'BracketLeft',
    'BracketRight',
    'Comma',
    'Period',
    'Slash',
    'Escape',
    'Backspace',
    'Tab',
    'Space',
    'Enter',
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
  ];
  assert.deepEqual(new Set(codes.map(noteCap)), new Set(keys.map((k) => k.id)));
  assert.equal(noteCap('KeyA'), 'A');
  assert.equal(noteCap('Numpad8'), '8');
  assert.equal(noteCap('ShiftRight'), 'Shift');
  assert.equal(noteCap('F9'), undefined);
  assert.equal(noteCap('Unidentified'), undefined);
});

test('二维键盘朝向猫，三个窗口尺寸下每枚键的动画落点均在对应的键帽内', () => {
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

test('高亮裁在鼠标轮廓中，左右分区独立继承桌面透明度', () => {
  const highlights: { start: number; end: number; alpha: number }[] = [];
  let clipped = false;
  const noop = () => {};
  const ctx = {
    globalAlpha: 0.5,
    save: noop,
    restore: noop,
    beginPath: noop,
    roundRect: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    translate: noop,
    transform: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    clip() {
      clipped = true;
    },
    fillRect(x: number, _y: number, width: number) {
      assert.ok(clipped);
      highlights.push({ start: x, end: x + width, alpha: this.globalAlpha });
    },
  };
  const c = ctx as unknown as CanvasRenderingContext2D;
  drawDesk(c, 49, 184, 0, 0, new Map());
  assert.equal(highlights.length, 0);
  drawDesk(c, 49, 184, 1, 0.25, new Map());
  assert.equal(highlights.length, 2);
  const [left, right] = highlights;
  assert.ok(left && right);
  assert.ok(left.start < 0 && left.end === 0 && right.start === 0 && right.end > 0);
  assert.equal(left.alpha, 0.5);
  assert.equal(right.alpha, 0.125);
});
