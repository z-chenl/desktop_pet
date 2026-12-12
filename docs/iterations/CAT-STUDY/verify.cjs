// 可选的离线审稿工具。只有这里需要已安装的 Playwright 与 Chromium。
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');
async function check() {
  const executablePath =
    process.env.CHROMIUM_PATH ||
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage({ offline: true });
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push('Unexpected request');
    });
    let face;
    for (const [name, w, h] of [
      ['cat', 1330, 1000],
      ['front', 860, 860],
    ]) {
      const svg = readFileSync(join(__dirname, name + '.svg'), 'utf8');
      assert.doesNotMatch(
        svg,
        /<(?:image|script|style|foreignObject)\b|\b(?:href|src|on\w+)=|data:/i,
      );
      await page.setContent(
        '<style>body{margin:0;background:#fff7e8} svg{width:100%;height:auto;display:block}</style>' +
          svg,
      );
      const test = await page.evaluate(async (xml) => {
        const doc = new DOMParser().parseFromString(xml, 'image/svg+xml');
        if (doc.querySelector('parsererror')) throw Error('XML');
        const ids = Array.from(doc.querySelectorAll('[id]'), (node) => node.id);
        if (new Set(ids).size !== ids.length) throw Error('Duplicate ID');
        for (const [, id] of xml.matchAll(/url\(([^)]+)\)/g)) {
          if (!id.startsWith('#') || !ids.includes(id.slice(1)))
            throw Error('Invalid reference ' + id);
        }
        const image = new Image();
        image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
        await image.decode();
        const canvas = document.createElement('canvas');
        const width = (canvas.width = image.naturalWidth),
          height = (canvas.height = image.naturalHeight);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        const data = ctx.getImageData(0, 0, width, height).data;
        let l = width,
          t = height,
          r = 0,
          b = 0;
        for (let y = 0; y < height; y++)
          for (let x = 0; x < width; x++) {
            if (data[4 * (x + y * width) + 3] === 0) continue;
            l = Math.min(l, x);
            r = Math.max(r, x);
            t = Math.min(t, y);
            b = Math.max(b, y);
          }
        return { width, height, l, r, t, b, head: doc.getElementById('head').innerHTML };
      }, svg);
      const { l, r, t, b, head } = test;
      assert.deepEqual([test.width, test.height], [w, h]);
      assert.ok(l > 0 && t > 0 && r < w - 1 && l < r && t < b);
      assert.ok(name === 'front' ? b === h - 1 : b < h - 1);
      if (face) assert.equal(head, face);
      face = head;
      console.log(name, w, h, 'ink bounds', l, t, r, b);
      for (const width of [144, 390, w]) {
        await page.setViewportSize({ width, height: Math.ceil((width * h) / w) });
        assert.equal(
          await page.locator('svg').evaluate((el) => el.getBoundingClientRect().width),
          width,
        );
        const path =
          width === w
            ? join(__dirname, name + '.png')
            : process.env.PROOF_DIR && join(process.env.PROOF_DIR, name + '-' + width + '.png');
        await page.screenshot({ path });
      }
    }
    assert.deepEqual(errors, []);
    console.log('PASS: same face, local SVG, transparent margins, 6 renders');
  } finally {
    await browser.close();
  }
}
check().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
