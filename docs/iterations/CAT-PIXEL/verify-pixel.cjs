// 在本目录外也可运行 node verify-pixel.cjs，只解码同目录的三个文件。
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

async function verify() {
  const files = ['sprite.png', 'cat.png', 'preview.png'].map((name) => {
    const buf = readFileSync(join(__dirname, name));
    if (buf.toString('hex', 0, 8) !== '89504e470d0a1a0a') throw Error(name + ' 格式错误');
    return { name, url: 'data:image/png;base64,' + buf.toString('base64') };
  });
  const executablePath =
    process.env.CHROMIUM_PATH ||
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage({ offline: true });
    const result = await page.evaluate(async (files) => {
      const w = 128,
        h = 128,
        scale = 8,
        width = w * scale,
        height = h * scale;
      // 按文件的原始尺寸解码，用同一套 RGBA 顺序比较整像素。
      async function unpack({ name, url }, w, h) {
        const img = new Image();
        img.src = url;
        await img.decode();
        if (img.naturalWidth !== w || img.naturalHeight !== h) {
          throw Error(
            name + ' 需要 ' + w + '×' + h + '，实际 ' + img.naturalWidth + '×' + img.naturalHeight,
          );
        }
        const ctx = new OffscreenCanvas(w, h).getContext('2d');
        ctx.drawImage(img, 0, 0);
        const rgba = ctx.getImageData(0, 0, w, h).data;
        return { rgba, pixels: new Uint32Array(rgba.buffer) };
      }
      const src = await unpack(files[0], w, h);
      const cat = await unpack(files[1], width, height);
      const proof = await unpack(files[2], width, height);
      let left = w,
        right = -1,
        top = h,
        bottom = -1,
        count = 0;
      const colors = new Set();
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x,
            alpha = src.rgba[4 * i + 3];
          if (alpha !== 0 && alpha !== 255) throw Error('原稿有半透明像素 ' + [x, y]);
          if (alpha === 255) {
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
            colors.add(src.pixels[i]);
            count++;
          }
          // 放大稿连透明区一起比较。看稿允许添加背景和投影，猫身必须原样保留。
          for (let dy = 0; dy < scale; dy++)
            for (let dx = 0; dx < scale; dx++) {
              const u = x * scale + dx,
                v = y * scale + dy,
                j = v * width + u;
              if (cat.pixels[j] !== src.pixels[i]) throw Error('放大稿不一致 ' + [u, v]);
              if (proof.rgba[4 * j + 3] !== 255) throw Error('看稿背景未铺满 ' + [u, v]);
              if (alpha && proof.pixels[j] !== src.pixels[i])
                throw Error('看稿改动了猫身 ' + [u, v]);
            }
        }
      if (!count) throw Error('原稿全透明');
      if (!left || !top || right === w - 1 || bottom === h - 1) throw Error('猫身触及画布边缘');
      return { left, top, right, bottom, count, colors: colors.size, checked: width * height };
    }, files);
    const { left, top, right, bottom, count, colors, checked } = result;
    console.log(
      `原稿 128×128，非透明范围 (${left},${top}) 至 (${right},${bottom})，${count} 像素，${colors} 色。`,
    );
    console.log(
      `通过透明边缘、无半透明、8×8 整数放大和看稿一致性检查。两张 1024×1024 稿件各核对 ${checked} 像素。`,
    );
  } finally {
    await browser.close();
  }
}
verify().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
