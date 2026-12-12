import type { Rect } from './geometry.ts';

// Merge equal runs vertically so setShape needs only a few hundred rectangles.
// Only the alpha of our own vector drawing is used. No desktop capture.
export function runs(pixels: Uint8ClampedArray, width: number, height: number): Rect[] {
  const result: Rect[] = [];
  const last = new Map<number, Rect>();
  for (let y = 0; y < height; ++y) {
    let start = -1;
    for (let x = 0; x <= width; ++x) {
      if (x < width && pixels[4 * (y * width + x) + 3]) {
        if (start === -1) start = x;
      } else if (start !== -1) {
        const key = start * (width + 1) + x;
        const prev = last.get(key);
        if (prev && prev.y + prev.height === y) prev.height++;
        else {
          const r = { x: start, y, width: x - start, height: 1 };
          result.push(r);
          last.set(key, r);
        }
        start = -1;
      }
    }
  }
  return result;
}

export function validMask(rects: unknown): rects is Rect[] {
  return (
    Array.isArray(rects) &&
    rects.length > 0 &&
    rects.length <= 2048 &&
    rects.every(
      (r) =>
        r &&
        [r.x, r.y, r.width, r.height].every(Number.isInteger) &&
        r.x >= 0 &&
        r.y >= 0 &&
        r.width > 0 &&
        r.height > 0 &&
        r.x + r.width <= 302 &&
        r.y + r.height <= 302,
    )
  );
}

let drawing: CanvasRenderingContext2D | null;
export function silhouette() {
  const width = window.innerWidth,
    height = window.innerHeight;
  if (!width || !height || width > 302 || height > 302) return [];
  drawing ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const ctx = drawing;
  if (!ctx) return [];
  if (ctx.canvas.width !== width || ctx.canvas.height !== height) {
    ctx.canvas.width = width;
    ctx.canvas.height = height;
  }
  ctx.resetTransform();
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Mark the outer contours in Cat.vue. Internal details never change the hit region.
  for (const el of document.querySelectorAll<SVGPathElement | SVGCircleElement>(
    '.cat path[data-edge], .heart path, .paper path, .ball circle',
  )) {
    const matrix = el.getScreenCTM();
    if (!matrix) continue;
    ctx.setTransform(matrix);
    const path = new Path2D(el.getAttribute('d') ?? '');
    if (el instanceof SVGCircleElement)
      path.arc(el.cx.baseVal.value, el.cy.baseVal.value, el.r.baseVal.value, 0, 2 * Math.PI);
    const style = getComputedStyle(el);
    if (style.fill !== 'none') ctx.fill(path);
    if (style.stroke !== 'none') {
      ctx.lineWidth = parseFloat(style.strokeWidth);
      ctx.stroke(path);
    }
  }
  ctx.resetTransform();
  for (const el of document.querySelectorAll('.speech, .stow, .paper b')) {
    const box = el.getBoundingClientRect();
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.width, box.height, 13);
    ctx.fill();
  }
  return runs(ctx.getImageData(0, 0, width, height).data, width, height);
}
