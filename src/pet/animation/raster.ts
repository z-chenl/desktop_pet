// Palette keys are single ASCII characters from the approved 128px drawing.
// A transparent pixel has code 0, exposed as "." to the hand-drawn stamps.
export class Raster {
  readonly data: Uint8Array;
  constructor(
    readonly size = 128,
    readonly offsetX = 0,
    readonly offsetY = 0,
  ) {
    this.data = new Uint8Array(size * size);
  }
  read(x: number, y: number) {
    x = Math.round(x) + this.offsetX;
    y = Math.round(y) + this.offsetY;
    const c = x < 0 || y < 0 || x >= this.size || y >= this.size ? 0 : this.data[y * this.size + x];
    return c ? String.fromCharCode(c) : '.';
  }
  at(c: string, x: number, y: number) {
    x = Math.round(x) + this.offsetX;
    y = Math.round(y) + this.offsetY;
    if (x >= 0 && y >= 0 && x < this.size && y < this.size)
      this.data[y * this.size + x] = c === '.' ? 0 : c.charCodeAt(0);
  }
  span(c: string, y: number, x0: number, x1 = x0) {
    for (let x = Math.round(x0); x <= Math.round(x1); x++) this.at(c, x, y);
  }
  dots(c: string, ...points: number[]) {
    for (let i = 0; i < points.length; i += 2) this.at(c, points[i]!, points[i + 1]!);
  }
  stamp(x: number, y: number, art: string) {
    art
      .trim()
      .split(/\s+/)
      .forEach((row, j) => {
        for (let i = 0; i < row.length; i++) if (row[i] !== '.') this.at(row[i]!, x + i, y + j);
      });
  }
  line(c: string, ...p: number[]) {
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i - 2]!,
        y = p[i - 1]!,
        dx = p[i]! - x,
        dy = p[i + 1]! - y;
      const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))) || 1;
      for (let k = 0; k <= n; k++) this.at(c, x + (k * dx) / n, y + (k * dy) / n);
    }
  }
  fill(c: string, ...points: number[]) {
    const p = points.concat(points.slice(0, 2));
    const ys = points.filter((_, i) => i % 2);
    for (let y = Math.ceil(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs: number[] = [];
      for (let k = 2; k < p.length; k += 2) {
        const x0 = p[k - 2]!,
          y0 = p[k - 1]!,
          x1 = p[k]!,
          y1 = p[k + 1]!;
        if (y0 <= y !== y1 <= y) xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
      }
      xs.sort((a, b) => a - b);
      for (let k = 1; k < xs.length; k += 2)
        this.span(c, y, Math.ceil(xs[k - 1]!), Math.floor(xs[k]!));
    }
    this.line(c, ...p);
  }
}
