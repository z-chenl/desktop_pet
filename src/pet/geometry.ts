import type { Point, Settings } from './contracts.ts';

export type Rect = Point & { width: number; height: number };

const sides = { small: 180, medium: 240, large: 300 };

export function isDrag(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) >= 5;
}

// Use integer DIPs throughout. Keeping the bottom edge fixed lets the paws stay put on resize.
export function anchor(rect: Rect): Point {
  return { x: rect.x + Math.floor(rect.width / 2), y: rect.y + rect.height };
}

// Prefer the work area containing the desired window center. Across gaps and after
// monitor removal use the nearest edge, retaining primary-first order on ties.
function nearest(center: Point | null, areas: Rect[]): Rect {
  let best: Rect | undefined;
  let distance = Infinity;
  for (const area of areas) {
    if (area.width <= 0 || area.height <= 0) continue;
    if (!center) return area;
    const right = area.x + area.width;
    const bottom = area.y + area.height;
    if (center.x >= area.x && center.x < right && center.y >= area.y && center.y < bottom)
      return area;
    const dx = Math.max(area.x - center.x, 0, center.x - right);
    const dy = Math.max(area.y - center.y, 0, center.y - bottom);
    const d = Math.hypot(dx, dy);
    if (d < distance) {
      best = area;
      distance = d;
    }
  }
  if (!best) throw new Error('没有可用的显示器工作区。');
  return best;
}

function fit(position: Point | null, side: number, areas: Rect[]): Rect {
  const area = nearest(position && { x: position.x, y: position.y - side / 2 }, areas);
  const size = Math.min(side, area.width, area.height);
  const maxX = area.x + area.width - size;
  const maxY = area.y + area.height - size;
  const x = position ? Math.round(position.x) - Math.floor(size / 2) : maxX - 16;
  const y = position ? Math.round(position.y) - size : maxY - 16;
  return {
    x: Math.max(area.x, Math.min(x, maxX)),
    y: Math.max(area.y, Math.min(y, maxY)),
    width: size,
    height: size,
  };
}

export function petBounds(position: Point | null, size: Settings['size'], areas: Rect[]): Rect {
  return fit(position, sides[size], areas);
}

/** Use the original square and total displacement, never a previously clamped result. */
export function dragged(origin: Rect, delta: Point, areas: Rect[]): Rect {
  const start = anchor(origin);
  return fit({ x: start.x + delta.x, y: start.y + delta.y }, origin.width, areas);
}
