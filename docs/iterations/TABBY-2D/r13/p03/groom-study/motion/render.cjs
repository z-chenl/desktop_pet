// Run from the repository root with the existing visual-audit Playwright.
// No application startup, desktop event listeners, network or external encoder.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const file = (name) => path.join(__dirname, name);
const dist = path.resolve('dist');
const output = (name) => path.join(dist, 'tabby-wash-' + name);
function le(n, bytes = 3) {
  const b = Buffer.alloc(bytes);
  b.writeUIntLE(n, 0, bytes);
  return b;
}
function chunk(name, ...parts) {
  const data = Buffer.concat(parts);
  return Buffer.concat([
    Buffer.from(name),
    le(data.length, 4),
    data,
    Buffer.alloc(data.length % 2),
  ]);
}
function pack(images, width, height, ms) {
  const parts = [
    chunk('VP8X', le(0x12, 4), le(width - 1), le(height - 1)),
    chunk('ANIM', Buffer.alloc(6)),
  ];
  for (const [i, bytes] of images.entries()) {
    // Each frame replaces the entire preceding RGBA cel, including empty space.
    const image = [];
    for (let p = 12; p + 8 <= bytes.length;) {
      const id = bytes.toString('ascii', p, p + 4);
      const n = bytes.readUInt32LE(p + 4),
        end = p + 8 + n + (n % 2);
      if (['ALPH', 'VP8L', 'VP8 '].includes(id)) image.push(bytes.subarray(p, end));
      p = end;
    }
    assert.ok(image.length);
    const delay = Math.round((i + 1) * ms) - Math.round(i * ms);
    parts.push(
      chunk(
        'ANMF',
        Buffer.alloc(6),
        le(width - 1),
        le(height - 1),
        le(delay),
        Buffer.from([2]),
        ...image,
      ),
    );
  }
  return chunk('RIFF', Buffer.from('WEBP'), ...parts);
}
async function main() {
  const src = fs.readFileSync(file('cels.js'), 'utf8');
  const preview = fs.readFileSync(file('preview.html'), 'utf8');
  const script = /<script src="cels\.js"><\/script>/;
  assert.ok(script.test(preview));
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--disable-background-networking'],
  });
  try {
    const page = await browser.newPage({ offline: true });
    await page.goto(require('node:url').pathToFileURL(file('cels.js')).href);
    await page.addScriptTag({ content: src });
    const [count, fps] = await page.evaluate(() => [Groom.frames, Groom.fps]);
    assert.equal(count, 288);
    assert.equal(fps, 60);
    const width = 700,
      height = 588,
      images = [];
    const audit = await page.evaluate(() => {
      const el = document.createElement('canvas');
      el.width = 800;
      el.height = 672;
      const c = el.getContext('2d', { willReadFrequently: true });
      // Count only the sock, without the cream muzzle, bib or tongue.
      const layer = document.createElement('canvas');
      layer.width = layer.height = 200;
      const paw = layer.getContext('2d', { willReadFrequently: true });
      const stats = {
        sockMin: Infinity,
        sockMax: 0,
        sweep: {},
        minMargin: 800,
        peakStep: 0,
        smoothJoins: 0,
        peakEdgeStep: 0,
        tipContacts: [],
        wipe: false,
        minOpening: 800,
        minShoulder: 800,
        shoulders: {},
        openings: {},
        checkedOpenings: 0,
        planted: [],
        back: [],
        dips: [],
      };
      const offset = ([x, y]) => (Math.round(2 * (x - 76)) + 800 * Math.round(2 * (y + 8))) * 4;
      let first, lastY, previousEdge;
      for (let i = 0; i <= Groom.frames; i++) {
        Groom.draw(c, i);
        const pixels = c.getImageData(0, 0, 800, 672).data;
        if (i === 0) first = pixels;
        if (i === Groom.frames) {
          if (first.some((v, j) => pixels[j] !== v)) throw Error('loop seam');
          break;
        }
        const { q, h, tip, trunk, join } = Groom.pose(i),
          next = Groom.pose(i + 1).q;
        // The wrist, elbow and rear layer share a contour. Reject a cusp,
        // a reversed handle or a change of tangent at any of its four joins.
        const curve = q.slice(0, 26).concat(join.rear);
        for (const j of [6, 12, 18, 24]) {
          const ax = curve[j] - curve[j - 2],
            ay = curve[j + 1] - curve[j - 1];
          const bx = curve[j + 2] - curve[j],
            by = curve[j + 3] - curve[j + 1];
          const dot = ax * bx + ay * by;
          if (!(dot > 0 && Math.abs(ax * by - ay * bx) < dot * 1e-6))
            throw Error('foreleg join ' + j + ' at ' + i);
          stats.smoothJoins++;
        }
        // Track the rendered underside rather than the moving layer split.
        if ((i >= 50 && i <= 66) || (i >= 229 && i <= 246)) {
          let y = 175;
          while (y < 245 && pixels[offset([200, y]) + 3] > 128) y += 0.5;
          if (y === 175 || y === 245) throw Error('missing foreleg edge ' + i);
          if (previousEdge !== undefined)
            stats.peakEdgeStep = Math.max(stats.peakEdgeStep, Math.abs(y - previousEdge));
          previousEdge = y;
        } else previousEdge = undefined;
        paw.reset();
        paw.setTransform(3, 0, 0, 3, 100 - 3 * q[50], 100 - 3 * q[51]);
        paw.lineCap = paw.lineJoin = 'round';
        Groom.foreleg(paw, q);
        const colors = paw.getImageData(0, 0, 200, 200).data;
        let white = 0;
        for (let j = 2; j < colors.length; j += 4) {
          if (colors[j] > 196 && colors[j + 1] > 230) white++;
        }
        const area = Math.round((white / 9) * 10) / 10;
        stats.sockMin = Math.min(stats.sockMin, area);
        stats.sockMax = Math.max(stats.sockMax, area);

        // Undo head roll and translation to measure the wrist relative
        // to the same left-eye landmark as the occlusion test below.
        if (i >= 203 && i <= 220) {
          const angle = (h[2] * Math.PI) / 180;
          const dx = q[50] - h[0],
            dy = q[51] - h[1];
          const x = dx * Math.cos(angle) + dy * Math.sin(angle) + 27;
          const y = dy * Math.cos(angle) - dx * Math.sin(angle) - 4 - h[3] * 11;
          if (Math.abs(x) > 9 || (i > 203 && y <= lastY)) throw Error('lost cheek sweep ' + i);
          lastY = y;
          if ([203, 211, 220].includes(i)) stats.sweep[i] = Math.round(y * 10) / 10;
        }
        const step = Math.hypot(q[50] - next[50], q[51] - next[51]);
        stats.peakStep = Math.max(stats.peakStep, step);
        if (!q.concat(h).every(Number.isFinite) || step > 6) throw Error('trajectory ' + i);
        for (const point of [
          [231, 286],
          [289, 282],
          [335, 286],
          [q[50], q[51]],
          [h[0], h[1]],
        ]) {
          if (pixels[offset(point) + 3] < 240) throw Error('lost landmark ' + i + ' ' + point);
        }
        // Sample the nape across the join from cheek to withers, throughout
        // the loop. Check the motion of the same landmarks used for drawing.
        for (let x = h[0] + 34; x <= trunk.sx + 20; x += 0.5) {
          if (pixels[offset([x, h[1] + 17]) + 3] < 240) throw Error('nape gap ' + i);
        }
        if ([80, 104, 125, 146, 176].includes(i)) {
          stats.dips.push([h[1], trunk.sy, trunk.stripeY].map((v) => Math.round(v * 100) / 100));
        }
        // Measure actual transparency, not the distance between pose controls.
        // Scan left from inside the rib cage at the height of the elbow.
        // Require a clear path below it, so a trapped pinhole cannot pass.
        if (i >= 40 && i <= 250) {
          // From just below the lowest possible jaw contour, the arm must
          // share solid pixels with the chest. A line running up to the neck
          // can visually split even an opaque shoulder, so check its ink too.
          const belowJaw = Math.ceil(h[1]) + 57;
          let bottom = belowJaw;
          shoulder: while (bottom < 245) {
            for (let u = 185; u <= 245; u += 0.5) {
              const k = offset([u, bottom]);
              if (pixels[k + 3] < 240) break shoulder;
              if (u >= 215 && u <= 240 && bottom <= belowJaw + 8 && pixels[k] < 160)
                throw Error('dark shoulder seam ' + i);
            }
            bottom += 0.5;
          }
          const depth = bottom - belowJaw;
          if (depth < 10) throw Error('lifted arm only meets neck ' + i);
          stats.minShoulder = Math.min(stats.minShoulder, depth);
          const row = Math.round(q[25]);
          let x = 244;
          const clear = (x, y) => pixels[offset([x, y]) + 3] === 0;
          if (clear(x, row)) throw Error('missing chest ' + i);
          while (x > 175 && !clear(x, row)) x -= 0.5;
          const right = x;
          while (x > 175 && clear(x, row)) x -= 0.5;
          const gap = right - x;
          let vent = false;
          for (let col = x + 0.5; col <= right; col += 0.5) {
            let y = row;
            while (y < row + 24 && clear(col, y)) y += 0.5;
            if (y >= row + 24) {
              vent = true;
              break;
            }
          }
          if (x <= 175 || gap < 5 || !vent) throw Error('closed arm gap ' + i + ' ' + gap);
          stats.checkedOpenings++;
          stats.minOpening = Math.min(stats.minOpening, gap);
          if ([55, 80, 104, 146, 176, 211, 243].includes(i)) {
            stats.openings[i] = gap;
            stats.shoulders[i] = depth;
          }
        }
        // Verify that the load-bearing paw stays registered while the back sways.
        const line = (x, y) => pixels[offset([x, y]) + 3] > 200;
        let l = 289,
          r = 289;
        while (l > 260 && line(l, 296)) l -= 0.5;
        while (r < 314 && line(r, 296)) r += 0.5;
        if (!i) stats.planted = [l, r];
        if (l !== stats.planted[0] || r !== stats.planted[1] || r - l < 20)
          throw Error('sliding paw ' + i);
        let back = 375;
        while (back > 315 && !line(back, 204)) back -= 0.5;
        if ([0, 55, 104, 211, 274].includes(i)) stats.back.push(back);
        for (let j = 3; j < pixels.length; j += 4)
          if (pixels[j] > 32) {
            const x = (j >> 2) % 800,
              y = Math.floor(j / 3200);
            stats.minMargin = Math.min(stats.minMargin, x, y, 799 - x, 671 - y);
          }
        if (i === 104 || i === 146) {
          const k = offset([tip[0], tip[1] - 3]),
            w = offset([tip[0], tip[1] + 4]);
          if (pixels[k] < 215 || pixels[k + 1] > 185 || pixels[w + 2] < 194)
            throw Error('tongue or cuff ' + i);
          stats.tipContacts.push(i);
        }
        if (i === 211) {
          const a = (h[2] * Math.PI) / 180,
            y = 4 + 11 * h[3];
          const k = offset([
            h[0] - 27 * Math.cos(a) - y * Math.sin(a),
            h[1] - 27 * Math.sin(a) + y * Math.cos(a),
          ]);
          stats.wipe = pixels[k + 2] > 190;
        }
      }
      return stats;
    });
    console.log(audit);
    assert.ok(audit.minMargin >= 12 && audit.wipe);
    assert.equal(audit.checkedOpenings, 211);
    assert.equal(audit.smoothJoins, 288 * 4);
    assert.ok(audit.peakEdgeStep <= 2.5);
    assert.ok(audit.sockMin > 500 && audit.sockMax < 650 && audit.sockMax < audit.sockMin * 1.05);
    assert.ok(audit.sweep[203] < -20 && audit.sweep[220] > 18 && Math.abs(audit.sweep[211]) < 8);
    // Both dips and both rebounds should travel through the spine, with
    // progressively smaller shifts at the head, shoulder and back stripe.
    assert.equal(audit.dips.length, 5);
    for (let j = 1; j < audit.dips.length; j++) {
      const [head, shoulder, stripe] = audit.dips[j].map(
        (y, k) => (y - audit.dips[j - 1][k]) * (j % 2 ? 1 : -1),
      );
      assert.ok(
        head > shoulder && shoulder >= head * 0.4 && shoulder > stripe && stripe > 0,
        'nod ' + j,
      );
    }
    const [sit, lift, lick, wipe, settled] = audit.back;
    assert.ok(lift > sit && lick < lift && wipe > lick && Math.abs(settled - sit) < 2);
    if (process.argv.includes('--check')) return;
    fs.mkdirSync(dist, { recursive: true });
    fs.writeFileSync(
      path.join(dist, 'tabby-wash.html'),
      preview.replace(script, () => '<script>' + src + '</script>'),
    );
    if (process.argv.includes('--player-only')) return;
    for (let start = 0; start < count; start += 24) {
      const batch = await page.evaluate(
        ([start, count, width, height]) => {
          const c = document.createElement('canvas');
          c.width = width;
          c.height = height;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          return Array.from({ length: Math.min(count - start, 24) }, (_, k) => {
            Groom.draw(ctx, start + k);
            return c.toDataURL('image/webp', 0.92).split(',')[1];
          });
        },
        [start, count, width, height],
      );
      for (const s of batch) images.push(Buffer.from(s, 'base64'));
    }
    for (const rate of [1, 0.5]) {
      const bytes = pack(images, width, height, 1000 / fps / rate);
      const decoded = await page.evaluate(
        async ([base64, width, height]) => {
          const decoder = new ImageDecoder({
            data: Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)),
            type: 'image/webp',
          });
          await decoder.tracks.ready;
          const n = decoder.tracks.selectedTrack.frameCount;
          const el = document.createElement('canvas');
          el.width = width;
          el.height = height;
          const c = el.getContext('2d', { willReadFrequently: true });
          let duration = 0;
          for (let i = 0; i < n; i++) {
            const { image, complete } = await decoder.decode({ frameIndex: i });
            if (!complete || image.displayWidth !== width || image.displayHeight !== height)
              throw Error('decode ' + i);
            c.clearRect(0, 0, width, height);
            c.drawImage(image, 0, 0);
            if (
              c.getImageData(0, 0, 1, 1).data[3] !== 0 ||
              c.getImageData(
                Math.floor((width * 213) / 400),
                Math.floor((height * 290) / 336),
                1,
                1,
              ).data[3] < 240
            )
              throw Error('alpha ' + i);
            duration += image.duration;
            image.close();
          }
          decoder.close();
          return [n, duration];
        },
        [bytes.toString('base64'), width, height],
      );
      assert.deepEqual(decoded, [count, (count * 1000000) / fps / rate]);
      const dest = output(rate === 1 ? 'normal.webp' : 'slow.webp');
      fs.writeFileSync(dest, bytes);
      console.log(path.basename(dest), bytes.length, decoded);
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
