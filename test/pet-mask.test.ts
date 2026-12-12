import assert from 'node:assert/strict';
import test from 'node:test';
import { nearestPixel, runs, validMask } from '../src/pet/mask.ts';

test('透明区命中与 Chromium 近邻缩放一致，像素交界归较小的源坐标', () => {
  for (const [size, tie, source] of [
    [180, 4, 3],
    [240, 1, 0],
    [300, 7, 3],
  ] as const) {
    const sample = (x: number) => nearestPixel(x + 10, 10, size, 160);
    assert.equal(sample(-1), -1);
    assert.equal(sample(0), 0);
    assert.equal(sample(tie), source);
    assert.equal(sample(tie + 0.75), source);
    assert.equal(sample(tie + 1), source + 1);
    assert.equal(sample(size - 1), 159);
    assert.equal(sample(size), 160);
  }
});

function draw(rows: string[]) {
  const pixels = new Uint8ClampedArray(
    rows
      .join('')
      .split('')
      .flatMap((c) => [99, 99, 99, c === '.' ? 0 : 1]),
  );
  return runs(pixels, rows[0]!.length, rows.length);
}

test('轮廓保留透明洞、右边缘和半透明的细线，不跨空行合并', () => {
  assert.deepEqual(draw(['.##.#', '.##.#', '.....', '.##.#']), [
    { x: 1, y: 0, width: 2, height: 2 },
    { x: 4, y: 0, width: 1, height: 2 },
    { x: 1, y: 3, width: 2, height: 1 },
    { x: 4, y: 3, width: 1, height: 1 },
  ]);
  assert.deepEqual(draw(['....', '....']), []);
});

test('逐点还原 4×3 所有轮廓，矩形没有相互覆盖', () => {
  for (let mask = 0; mask < 4096; mask++) {
    const bits = Array.from({ length: 12 }, (_, i) => (mask & (1 << i) ? '#' : '.'));
    const rects = draw([0, 4, 8].map((i) => bits.slice(i, i + 4).join('')));
    assert.equal(validMask(rects), mask !== 0);
    const restored = Array<string>(12).fill('.');
    for (const r of rects)
      for (let y = r.y; y < r.y + r.height; y++)
        for (let x = r.x; x < r.x + r.width; x++) {
          assert.equal(restored[y * 4 + x], '.');
          restored[y * 4 + x] = '#';
        }
    assert.deepEqual(restored, bits);
  }
});

test('拒绝超界或无效的原生窗口区域', () => {
  const r = { x: 0, y: 0, width: 300, height: 300 };
  assert.ok(validMask([r]));
  for (const input of [
    null,
    {},
    [],
    [null],
    [1],
    [{}],
    [{ ...r, width: 0 }],
    [{ ...r, x: -1 }],
    [{ ...r, y: 0.5 }],
    [{ ...r, height: 303 }],
    [{ ...r, width: Infinity }],
    Array(2049).fill(r),
  ])
    assert.equal(validMask(input), false);
});
