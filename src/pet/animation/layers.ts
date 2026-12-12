// Regenerate with node docs/iterations/CAT-PIXEL/tabby.mjs --layers > src/pet/animation/tabby.json
import source from './tabby.json';
import { Raster } from './raster.ts';

type Name = keyof typeof source.layers;
const cache = new Map<Name, Raster>();
export function layer(name: Name) {
  let base = cache.get(name);
  if (!base) {
    base = new Raster();
    for (const [y, row] of source.layers[name].entries()) {
      for (let x = 0; x < row.length; x++) base.at(row[x]!, x, y);
    }
    cache.set(name, base);
  }
  const copy = new Raster();
  copy.data.set(base.data);
  return copy;
}
export const palette: Record<string, string> = source.palette;
export const whiskers = source.whiskers.map((path) => path.split(',').map(Number));
