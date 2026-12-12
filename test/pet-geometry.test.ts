import assert from 'node:assert/strict';
import test from 'node:test';
import { anchor, dragged, isDrag, petBounds, type Rect } from '../src/pet/geometry.ts';

const primary = { x: 40, y: 32, width: 1600, height: 900 };
const left = { x: -1280, y: -100, width: 1280, height: 720 };
const areas = [primary, left];

test('点击和拖动的分界是按下以来的欧氏位移 5 DIP', () => {
  assert.equal(isDrag(0, 0), false);
  assert.equal(isDrag(3, -3), false);
  assert.equal(isDrag(0, 4.99), false);
  assert.equal(isDrag(-5, 0), true);
  assert.equal(isDrag(3, -4), true);
  assert.equal(isDrag(-4, -4), true);
});

test('三档初始位置都在主工作区右下角，留出 16 DIP，不盖住任务栏', () => {
  for (const [size, side] of [
    ['small', 180],
    ['medium', 240],
    ['large', 300],
  ] as const) {
    assert.deepEqual(petBounds(null, size, areas), {
      x: 1640 - 16 - side,
      y: 932 - 16 - side,
      width: side,
      height: side,
    });
  }
});

test('副屏可在原点左上方，切换大小再恢复时脚底不漂移', () => {
  const point = { x: -800, y: 240 };
  const initial = petBounds(point, 'small', areas);
  assert.deepEqual(initial, { x: -890, y: 60, width: 180, height: 180 });
  const bigger = petBounds(anchor(initial), 'large', areas);
  assert.deepEqual(bigger, { x: -950, y: -60, width: 300, height: 300 });
  assert.deepEqual(anchor(bigger), point);
  assert.deepEqual(petBounds(anchor(bigger), 'small', areas), initial);
});

test('拔掉副屏或修改缩放后按当前工作区夹紧，无需知道旧像素比例', () => {
  const secondary = petBounds({ x: -750, y: 400 }, 'medium', areas);
  const back = petBounds(anchor(secondary), 'medium', [primary]);
  assert.deepEqual(back, { x: 40, y: 160, width: 240, height: 240 });
  const smaller = { x: 0, y: 0, width: 960, height: 540 };
  assert.deepEqual(petBounds(anchor(petBounds(null, 'medium', areas)), 'medium', [smaller]), {
    x: 720,
    y: 300,
    width: 240,
    height: 240,
  });
});

test('按方窗中心选择当前屏，中心在空隙时按最近边缘，等距优先主屏', () => {
  assert.equal(petBounds({ x: 15, y: 180 }, 'small', areas).x, -180);
  assert.equal(petBounds({ x: 20, y: 180 }, 'small', areas).x, 40);
  const above = { x: 40, y: -568, width: 1600, height: 600 };
  const stacked = [primary, above];
  assert.equal(petBounds({ x: 500, y: 121 }, 'small', stacked).y, -148);
  // At y=32 the center belongs to the lower area, even if the upper area comes first.
  assert.equal(petBounds({ x: 500, y: 122 }, 'small', [above, primary]).y, 32);
});

test('拖动使用总位移，跨屏、越界和拖回不会改变原点或累积截断误差', () => {
  const origin = Object.freeze({ x: 60, y: 120, width: 240, height: 240 });
  assert.deepEqual(dragged(origin, { x: -540, y: -170 }, areas), {
    x: -480,
    y: -50,
    width: 240,
    height: 240,
  });
  assert.deepEqual(dragged(origin, { x: -4000, y: 2000 }, areas), {
    x: -1280,
    y: 380,
    width: 240,
    height: 240,
  });
  assert.deepEqual(dragged(origin, { x: 0, y: 0 }, areas), origin);
  assert.deepEqual(dragged(origin, { x: 12.6, y: -10.2 }, areas), {
    x: 73,
    y: 110,
    width: 240,
    height: 240,
  });
});

test('极小工作区先让出边距，再等比缩小；奇数尺寸的锚点仍可保存', () => {
  const tiny = { x: -170, y: -200, width: 151, height: 161 };
  const result = petBounds(null, 'large', [tiny]);
  assert.deepEqual(result, { x: -170, y: -200, width: 151, height: 151 });
  assert.deepEqual(anchor(result), { x: -95, y: -49 });
  assert.deepEqual(petBounds(anchor(result), 'large', [tiny]), result);
  assert.deepEqual(dragged(result, { x: 0, y: 0 }, [tiny]), result);
});

test('忽略零面积工作区，所有显示器暂不可用时拒绝生成错误坐标', () => {
  const missing = { x: 0, y: 0, width: 0, height: 0 };
  assert.deepEqual(
    petBounds(null, 'small', [missing, primary]),
    petBounds(null, 'small', [primary]),
  );
  assert.throws(() => petBounds(null, 'small', []), /工作区/);
  assert.throws(
    () => dragged(petBounds(null, 'small', areas), { x: 0, y: 0 }, [missing]),
    /工作区/,
  );
});

test('各尺寸与极端存储坐标组合均完全落在某个工作区内', () => {
  function inside(rect: Rect, area: Rect) {
    return (
      rect.x >= area.x &&
      rect.y >= area.y &&
      rect.x + rect.width <= area.x + area.width &&
      rect.y + rect.height <= area.y + area.height
    );
  }
  const coords = [-2_147_483_648, -1280, -1, 0, 1, 31, 32, 1640, 2_147_483_647];
  for (const size of ['small', 'medium', 'large'] as const) {
    for (const x of coords)
      for (const y of coords) {
        const rect = petBounds({ x, y }, size, areas);
        assert.ok(areas.some((area) => inside(rect, area)));
        assert.deepEqual(petBounds(anchor(rect), size, areas), rect);
      }
  }
});
