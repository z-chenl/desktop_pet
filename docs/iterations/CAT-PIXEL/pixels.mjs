// 整数格画笔。所有坐标均为母版像素。一个格子只存一个色号。
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

export function sheet(w = 128, h = 128) {
  const pixels = Array.from({ length: h }, () => Array(w).fill('.'));
  const read = (x, y) => pixels[y]?.[x] ?? '.';
  function at(c, x, y) {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    pixels[y][x] = c;
  }
  function span(c, y, x0, x1 = x0) {
    for (let x = x0; x <= x1; x++) at(c, x, y);
  }
  function stamp(x, y, art) {
    const rows = art.trim().split(/\s+/);
    rows.forEach((row, j) =>
      [...row].forEach((c, i) => {
        if (c !== '.') at(c, x + i, y + j);
      }),
    );
  }
  // 一串整数点折线，落点在格心。
  function line(c, ...points) {
    for (let i = 2; i < points.length; i += 2) {
      const x = points[i - 2],
        y = points[i - 1],
        dx = points[i] - x,
        dy = points[i + 1] - y;
      const count = Math.max(Math.abs(dx), Math.abs(dy)) || 1;
      for (let j = 0; j <= count; j++)
        at(c, x + Math.round((dx * j) / count), y + Math.round((dy * j) / count));
    }
  }
  // 色块逐行填充，边界沿整数折线闭合，不做平滑或抗锯齿。
  function fill(c, ...points) {
    const ring = points.concat(points.slice(0, 2));
    for (let y = 0; y < h; y++) {
      const xs = [];
      for (let k = 2; k < ring.length; k += 2) {
        const x0 = ring[k - 2],
          y0 = ring[k - 1],
          x1 = ring[k],
          y1 = ring[k + 1];
        if (y0 <= y !== y1 <= y) xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
      }
      xs.sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i += 2) span(c, y, Math.ceil(xs[i - 1]), Math.floor(xs[i]));
    }
    line(c, ...ring);
  }
  function dots(c, ...points) {
    for (let k = 0; k < points.length; k += 2) at(c, points[k], points[k + 1]);
  }
  // 先画剪影，剪影内叠加花纹。轮廓分为亮边和背光面。
  function part(shape, c, detail, edge = 'b', under = 'k') {
    const mask = sheet(w, h),
      art = sheet(w, h);
    mask.fill(c, ...shape);
    art.fill(c, ...shape);
    detail(art);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (mask.read(x, y) !== '.') at(art.read(x, y), x, y);
        else if (mask.read(x, y - 1) !== '.') at(under, x, y);
        else if (
          mask.read(x, y + 1) !== '.' ||
          mask.read(x - 1, y) !== '.' ||
          mask.read(x + 1, y) !== '.'
        )
          at(edge, x, y);
      }
  }
  return { pixels, w, h, read, at, span, stamp, line, fill, dots, part };
}

const uint = (value) => {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(value);
  return bytes;
};
function chunk(tag, data) {
  const body = Buffer.concat([Buffer.from(tag), data]);
  return Buffer.concat([uint(data.length), body, uint(crc32(body))]);
}
// PNG 导出只复制像素，不加载外部图像。透明色为点号。
export function png(path, s, palette, scale = 1) {
  const colors = { '.': 0 };
  for (const [symbol, hex] of Object.entries(palette)) colors[symbol] = parseInt(hex + 'ff', 16);
  const width = s.w * scale,
    height = s.h * scale,
    stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const key = s.read(Math.floor(x / scale), Math.floor(y / scale));
      if (!(key in colors)) throw new Error('未知色号 ' + key);
      raw.writeUInt32BE(colors[key], y * stride + 1 + 4 * x);
    }
  writeFileSync(
    new URL(path, import.meta.url),
    Buffer.concat([
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', Buffer.concat([uint(width), uint(height), Buffer.from([8, 6, 0, 0, 0])])),
      chunk('IDAT', deflateSync(raw, { level: 9 })),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}
