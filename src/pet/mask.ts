import type { Rect } from './geometry.ts';

// Merge equal runs vertically so setShape needs only a few hundred rectangles.
// Only the alpha of the app's own drawing is used. No desktop capture.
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

// Match Chromium's drawImage without smoothing. At an exact tie between two
// source pixels the lower index wins (every third DIP at 160 → 240).
export function nearestPixel(point: number, edge: number, size: number, pixels: number) {
  return Math.ceil(((Math.floor(point) + 0.5 - edge) * pixels) / size) - 1;
}

// Include gaps between legs and tail on platforms without native window shapes.
export function catHit(x: number, y: number) {
  const cat = document.querySelector<HTMLCanvasElement>('.cat canvas');
  if (!cat) return false;
  const bounds = cat.getBoundingClientRect();
  const px = nearestPixel(x, bounds.left, bounds.width, cat.width);
  const py = nearestPixel(y, bounds.top, bounds.height, cat.height);
  if (!(px >= 0 && py >= 0 && px < cat.width && py < cat.height)) return false;
  return !!cat.getContext('2d')?.getImageData(px, py, 1, 1).data[3];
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
  // Match the antialiased edges of the vector artwork at the current window size.
  const cat = document.querySelector<HTMLCanvasElement>('.cat canvas');
  if (cat) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cat, 0, 0, width, height);
  }
  // Electron's native shape also clips visible output, including labels.
  const letters = document.querySelector<HTMLCanvasElement>('.cat canvas.letters:not([hidden])');
  if (letters) ctx.drawImage(letters, 0, 0, width, height);
  const ball = document.querySelector('.ball')?.getBoundingClientRect();
  if (ball) {
    const radius = ball.width / 2;
    ctx.beginPath();
    ctx.arc(ball.x + radius, ball.y + radius, radius, 0, 2 * Math.PI);
    ctx.fill();
  }
  for (const el of document.querySelectorAll<SVGPathElement>('.heart path, .paper path')) {
    const matrix = el.getScreenCTM();
    if (!matrix) continue;
    ctx.setTransform(matrix);
    const path = new Path2D(el.getAttribute('d') ?? '');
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
