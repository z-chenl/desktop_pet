import type { Raster } from './raster.ts';

// A legacy pose (e.g. curled asleep) and an extended limb have different
// outlines. Interpolate signed edge distances on the same joints for the
// few frames of the pickup, keeping one opaque, palette-indexed contour.
function distances({ data, size }: Raster) {
  const field = new Uint16Array(data.length);
  field.fill(size * 2);
  const visit = (i: number, j: number) =>
    Boolean(data[i]) === Boolean(data[j]) ? field[j]! + 2 : 1;
  for (let i = size + 1; i < data.length - size - 1; i++) {
    field[i] = Math.min(visit(i, i - 1), visit(i, i - size));
  }
  for (let i = data.length - size - 2; i >= size + 1; i--) {
    field[i] = Math.min(field[i]!, visit(i, i + 1), visit(i, i + size));
  }
  return field;
}

const ink = 'b'.charCodeAt(0);

export function changeSkin(dst: Raster, old: Raster, t: number, centerX: number) {
  const a = distances(old);
  const b = distances(dst);
  const w = dst.size;
  for (let i = 0; i < dst.data.length; i++) {
    const p = old.data[i]!,
      q = dst.data[i]!;
    if (p === q) continue;
    if (p && q) {
      // Stagger replacement of shared fur, never dither the outer silhouette.
      // The leading edge travels outwards from the shoulder blades.
      const x = (i % w) - dst.offsetX - centerX,
        y = Math.floor(i / w) - dst.offsetY;
      const phase = 0.13 + Math.abs(x) * 0.009 + (y - 62) * 0.005 + ((i * 17 + y * 11) % 7) * 0.016;
      if (t < Math.max(0.02, Math.min(0.98, phase))) dst.data[i] = p;
    } else {
      const d = (p ? 1 : -1) * ((1 - t) * a[i]! - t * b[i]!);
      dst.data[i] = d < 0 ? 0 : d < 1 && t > 0.1 && t < 0.9 ? ink : p || q;
    }
  }
}
