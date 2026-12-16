// Offline Chromium audit. The optional output is just a contact sheet for visual review.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { build } from 'esbuild';
const { chromium } = createRequire(import.meta.url)('playwright');
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
 export { Director,score } from './src/pet/flat/motion.ts';
 export { replay } from './src/pet/flat/replay.ts';
 export { paint,pick,shoulder } from './src/pet/flat/paint.ts';
 export { head,headHit } from './src/pet/flat/face.ts';
 export { keys } from './src/pet/flat/desk.ts';
 export { runs,validMask } from './src/pet/mask.ts';`,
  },
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'Cat',
});
function audit() {
  const { replay, paint, pick, Director, score, keys, shoulder, runs, validMask } = window.Cat;
  function check(ok, what) {
    if (!ok) throw new Error(what);
  }
  function canvas(w, h = w) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c.getContext('2d', { willReadFrequently: true });
  }
  const clip = replay().map((item) => item.frame);
  const at = (t) => clip[Math.round(t * 60)];
  const poses = [
    'idle',
    'groom',
    'sleep',
    'wake',
    'stretch',
    'rub',
    'sulk',
    'lift',
    'land',
    'pounce',
    'focus',
    'peek',
    'walk',
    'offer',
  ];
  const frames = poses.map((pose, i) => {
    const target = [530, 760, 1520, 330, 640, 540, 405, 780, 230, 350, 590, 480, 940, 660][i];
    const d = new Director();
    let out;
    for (let t = -1320; t <= target; t += 10) {
      const before = pose === 'wake' ? 'sleep' : pose === 'land' ? 'lift' : 'idle';
      const row = t < 0 ? before : pose;
      out = d.sample({
        pose: row,
        time: 1800 + t,
        playing: pose === 'pounce',
        sway: 2.7,
        liftDuration: pose === 'land' ? 1320 : 0,
        elapsed: t < 0 ? t + 1320 : t,
      });
    }
    return out;
  });
  const picks = [at(1.17), at(3.53), at(5), at(6.69), ...frames, at(7.22), at(9.56)];
  const grid = canvas(320 * 4, 320 * 5);
  picks.forEach((frame, i) => {
    grid.save();
    grid.translate((i % 4) * 320, Math.floor(i / 4) * 320);
    grid.fillStyle = i % 4 === 3 ? '#293248' : '#fffefb';
    grid.fillRect(0, 0, 320, 320);
    grid.scale(320 / 240, 320 / 240);
    paint(grid, frame);
    grid.restore();
  });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const origin = at(1.17);
  // Probe the same outline used for petting, without whiskers, rotation
  // or stroke width changing the head-to-keyboard measurement.
  const neutral = { ...origin, tilt: 0, look: 0, nod: 0, shut: 0 };
  const face = canvas(240, 96);
  let width = 0;
  for (let x = -60; x < 60; x += 0.25) {
    if (window.Cat.headHit(neutral, origin.head.x + x, origin.head.y, face)) width += 0.25;
  }
  const headPercent = +((100 * width) / 152).toFixed(1);
  check(headPercent >= 45 && headPercent <= 47, 'head width ' + headPercent);

  // Isolate the fast eye response from the slower head turn. The pupil
  // paint is darker than any outline. Measure both eyes independently.
  function pupils(ex, ey, shut = 0) {
    face.setTransform(4, 0, 0, 4, 120, 48);
    face.clearRect(-30, -12, 60, 24);
    window.Cat.head(face, { ...neutral, ex, ey, shut });
    return [0, 120].map((offset) => {
      const { data } = face.getImageData(offset, 0, 120, 96);
      let n = 0,
        x = 0,
        y = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] >= 64 || data[i + 3] < 240) continue;
        n++;
        x += (i / 4) % 120;
        y += Math.floor(i / 4 / 120);
      }
      return n ? { x: x / n / 4, y: y / n / 4 } : null;
    });
  }
  const left = pupils(-1, 0),
    right = pupils(1, 0);
  const up = pupils(0, -1),
    down = pupils(0, 1);
  const blink = pupils(0, 0, 1);
  const pupilTravel = left.map((p, i) => {
    check(p && right[i] && up[i] && down[i] && !blink[i], 'pupil visibility ' + i);
    const dx = right[i].x - p.x,
      dy = down[i].y - up[i].y;
    check(dx > 6 && dy > 3, 'pupil tracking ' + i);
    return { dx: +dx.toFixed(1), dy: +dy.toFixed(1) };
  });
  // Align the nose in head-local coordinates. A glance or a blink must not
  // pull either corner of the closed mouth away from its resting position.
  const muzzle = canvas(128, 40);
  function mouthMask(f) {
    muzzle.setTransform(8, 0, 0, 8, 64 - 8 * 3.8 * f.look, -8 * (11 + 2.4 * f.nod));
    muzzle.clearRect(-14, 6, 28, 16);
    window.Cat.head(muzzle, f);
    const { data } = muzzle.getImageData(0, 0, 128, 40);
    return Uint8Array.from(
      { length: data.length / 4 },
      (_, i) => +(data[4 * i] < 128 && data[4 * i + 3] > 200),
    );
  }
  const resting = mouthMask(neutral);
  const mouthFrames = clip.filter((f) => {
    const mask = mouthMask(f);
    return mask.every((v, i) => v === resting[i]);
  }).length;

  // A connected silhouette can still pinch in under the jaw. In the
  // deepest mouse lean, follow the outside of the arm, not the armpit.
  const zoom = 4,
    half = 55 * zoom,
    height = 80 * zoom;
  const crop = canvas(half * 2, height);
  const leaning = clip.filter((f) => f.grip > 0.99 && f.lean > 0.98);
  check(leaning.length > 0, 'missing mouse-side lean');
  const neck = { frames: leaning.length, maxInset: 0, minShoulderSpan: Infinity };
  let minArmOpening = Infinity;
  let bibSpike = 0;
  for (const f of leaning) {
    crop.setTransform(zoom, 0, 0, zoom, half, 0);
    crop.clearRect(-55, 0, 110, height / zoom);
    crop.save();
    crop.rotate(f.tilt);
    window.Cat.head(crop, f);
    crop.restore();
    const axis = crop.getImageData(half, 0, 1, height).data;
    let chin = 0;
    while (chin < height && axis[4 * chin + 3] >= 128) chin++;
    check(chin > 0 && chin + 20 * zoom < height, 'chin missing at ' + f.time);

    crop.clearRect(-55, 0, 110, height / zoom);
    crop.translate(-f.head.x, -f.head.y);
    paint(crop, { ...f, desk: 0 }, false);
    const rows = crop.getImageData(0, chin, crop.canvas.width, 20 * zoom + 1);
    // Require six solid stage units, skipping narrow whiskers.
    const edge = Array.from({ length: rows.height }, (_, y) => {
      let solid = 0;
      for (let x = 0; x < rows.width; x++) {
        solid = rows.data[4 * (rows.width * y + x) + 3] >= 128 ? solid + 1 : 0;
        if (solid === 6 * zoom) return x + 1 - solid;
      }
      throw new Error('missing shoulder at ' + f.time);
    });
    // In this pose the white chest tapers below the chin. An outward
    // reversal on its lower right edge reveals a protruding tuft.
    let right = rows.width;
    for (let y = 4 * zoom; y < rows.height; y++) {
      for (let x = rows.width - 1; x >= 0; x--) {
        const i = (y * rows.width + x) * 4;
        if (rows.data[i + 2] < 220 || rows.data[i + 3] < 240) continue;
        bibSpike = Math.max(bibSpike, (x - right) / zoom);
        right = Math.min(right, x);
        break;
      }
    }
    check(right < rows.width, 'missing chest fur at ' + f.time);
    // Measure the gap two units below the first split. A pointed V opens
    // much more slowly than an arc, even when both silhouettes are connected.
    const lower = crop.getImageData(0, chin + 12 * zoom, 2 * half, 32 * zoom);
    function gap(y) {
      const solid = (x) => lower.data[4 * (y * lower.width + x) + 3] >= 128;
      let x = 0;
      while (x < lower.width && !solid(x)) x++;
      while (x < lower.width && solid(x)) x++;
      const start = x;
      while (x < lower.width && !solid(x)) x++;
      return x < lower.width ? (x - start) / zoom : 0;
    }
    let split = 0;
    while (split < lower.height && !gap(split)) split++;
    check(split + 2 * zoom < lower.height, 'missing arm gap at ' + f.time);
    minArmOpening = Math.min(minArmOpening, gap(split + 2 * zoom));
    const inner = Math.max(...edge);
    neck.maxInset = Math.max(neck.maxInset, (inner - edge[0]) / zoom);
    neck.minShoulderSpan = Math.min(neck.minShoulderSpan, (half - inner) / zoom);
  }
  check(
    neck.maxInset <= 2 && neck.minShoulderSpan >= width / 5,
    'neck pinch ' + JSON.stringify(neck),
  );

  check(
    mouthFrames === clip.length && bibSpike <= 0.5,
    'mouth/bib ' + JSON.stringify({ mouthFrames, bibSpike }),
  );
  // Probe the ink near each end, 3.75 units either side of the nose.
  const corner = (column) => Math.floor(resting.findIndex((v, i) => v && i % 128 === column) / 128);
  check(corner(34) >= 16 && Math.abs(corner(34) - corner(93)) <= 1, 'raised mouth corner');

  // Read the continuous shoulder span just below the chin. Keep the
  // keyboard, floating letters and tail tip out of the measurement.
  const section = canvas(240 * zoom, 1);
  function chest(f) {
    section.setTransform(zoom, 0, 0, zoom, 0, -(f.head.y + 29) * zoom);
    section.clearRect(0, 0, 240, 240);
    paint(section, { ...f, desk: 0 }, false);
    const row = section.getImageData(0, 0, section.canvas.width, 1).data;
    const center = Math.round(f.head.x * zoom);
    let left = center,
      right = center;
    while (left > 0 && row[4 * (left - 1) + 3] >= 128) left--;
    while (right < section.canvas.width && row[4 * right + 3] >= 128) right++;
    check(left < center && right > center, 'missing chest at ' + f.time);
    return { span: (right - left) / zoom, back: (right - center) / zoom };
  }
  const sections = leaning.map(chest);
  const posture = {
    minLeanWidth: Math.min(...sections.map((s) => s.span)),
    minArmOpening,
    maxBackReach: Math.max(...sections.map((s) => s.back)),
    typingWidth: chest(at(5)).span,
    foldedWidth: chest(at(6.69)).span,
    minSeatHeight: +Math.min(...clip.map((f) => f.base.y - f.head.y)).toFixed(2),
  };
  check(
    posture.maxBackReach <= width * 0.82 &&
      [posture.typingWidth, posture.foldedWidth].every(
        (w) => w >= width * 0.8 && w <= width * 1.1,
      ) &&
      posture.minSeatHeight >= width * 1.15,
    'seated posture ' + JSON.stringify(posture),
  );

  check(
    neck.maxInset <= 0.5 &&
      neck.minShoulderSpan >= width * 0.28 &&
      posture.minLeanWidth >= width &&
      minArmOpening >= 4,
    'leaning contour ' + JSON.stringify({ neck, posture }),
  );

  // Count distinct bands along the outer forearm and the exposed flank.
  // Omit the desk and tags so they can't hide stripes on a reaching paw.
  const fur = canvas(240 * zoom);
  fur.scale(zoom, zoom);
  const markings = [1.17, 3.53, 5, 6.69].map((time) => {
    const f = at(time);
    fur.clearRect(0, 0, 240, 240);
    paint(fur, { ...f, desk: 0 }, false);
    const { data, width } = fur.getImageData(0, 0, fur.canvas.width, fur.canvas.height);
    function count(a, b) {
      let bands = 0,
        inside = false;
      const steps = Math.ceil(distance(a, b) * zoom);
      for (let i = 0; i <= steps; i++) {
        const x = Math.floor((a.x + ((b.x - a.x) * i) / steps) * zoom);
        const y = Math.floor((a.y + ((b.y - a.y) * i) / steps) * zoom);
        const k = 4 * (y * width + x);
        const stripe = data[k] > 220 && data[k + 1] < 150 && data[k + 2] < 70 && data[k + 3] > 240;
        if (stripe && !inside) bands++;
        inside = stripe;
      }
      return bands;
    }
    const arms = f.arms.map((paw, i) => {
      const root = shoulder(f, i);
      const dx = paw.x - root.x,
        dy = paw.y - root.y;
      const offset = (i ? 4 : -4) / distance(root, paw);
      const point = (t) => ({ x: root.x + dx * t + offset * dy, y: root.y + dy * t - offset * dx });
      return count(point(0.47), point(0.81));
    });
    // Fixed sample lines on the 240-unit replay, clear of the arms and tail.
    const flank =
      time === 1.17
        ? count({ x: 129, y: 105 }, { x: 166, y: 147 })
        : time === 5
          ? count({ x: 111, y: 112 }, { x: 91, y: 147 })
          : undefined;
    return { time, arms, flank };
  });
  check(
    markings.every(
      ({ arms, flank }) => arms.every((n) => n === 2) && (flank === undefined || flank === 3),
    ),
    'tabby markings ' + JSON.stringify(markings),
  );

  const markers = [1.17, 3.53, 5, 6.69, 7.22].map((t) => {
    const f = at(t);
    return {
      t,
      headXPercent: +((f.head.x - 72) / 1.52).toFixed(1),
      mouseWeight: +f.grip.toFixed(2),
      keys: Array.from(f.pressures.keys()),
    };
  });
  const travel = markers[2].headXPercent - markers[0].headXPercent;
  check(travel >= 38 && travel <= 43, 'head travel ' + travel);
  check(markers[1].mouseWeight > 0.98 && markers[1].keys.length === 1, 'split handling');
  check(markers[2].keys.length === 2, 'missing simultaneous press');
  const planted = Math.max(
    ...clip.flatMap((f) => f.feet.map((p, i) => distance(p, origin.feet[i]))),
  );
  check(planted <= 152 * 0.02, 'unintended foot slide');
  let contacts = 0;
  for (const f of clip) {
    for (const tag of f.tags.filter((tag) => tag.age < 1000 / 60)) {
      check(
        f.pressures.has(tag.key.id) && f.arms.some((a) => distance(a, tag.key) < 2.28),
        'key sync at ' + f.time,
      );
      contacts++;
    }
  }
  check(contacts === score.length, 'count ' + contacts);
  // A joined silhouette can hide both a glued foreleg and a single
  // white blob under the chin. Probe the painted gaps during motion.
  function pawGaps(g, sc) {
    let touches = 0,
      naps = 0,
      minGap = Infinity,
      minSeparation = Infinity;
    for (const target of ['left', 'crown', 'right', 'nap']) {
      const director = new Director();
      const nap = target === 'nap';
      for (let ms = -600; ms < (nap ? 3300 : 1900); ms += 20) {
        const time = 1000 + ms;
        if (!nap && ms === 0)
          director.touch(true, time, {
            zone: target === 'crown' ? 'crown' : 'cheek',
            side: target === 'left' ? -1 : target === 'right' ? 1 : 0,
          });
        if (!nap && ms === 1200) director.touch(false, time);
        const pose =
          ms < 0 ? 'idle' : nap ? (ms < 2300 ? 'sleep' : 'wake') : ms < 1200 ? 'idle' : 'rub';
        const f = director.sample({
          time,
          pose,
          elapsed: pose === 'wake' ? ms - 2300 : pose === 'rub' ? ms - 1200 : Math.max(0, ms),
          liftDuration: 0,
          playing: false,
        });
        if (nap ? f.asleep < 0.55 : f.pet < 0.65) continue;
        g.clearRect(0, 0, 240, 240);
        paint(g, { ...f, desk: 0 }, false);
        const [left, right] = f.arms;
        const row = g.getImageData(
          0,
          Math.floor((nap ? 165 : left.y - 5) * sc),
          g.canvas.width,
          1,
        ).data;
        const start = Math.floor(left.x * sc),
          end = Math.floor((nap ? right.x : f.base.x) * sc);
        const label = g.canvas.width + ' ' + target + ' ' + ms;
        let run = 0,
          gap = 0;
        for (let x = start + 1; x < end; x++) {
          // Ignore the pale shadow on white toes. Require uninterrupted
          // coat/ink between the socks or transparency beside a raised arm.
          const clear = nap ? row[4 * x + 2] < 145 : row[4 * x + 3] < 32;
          run = clear ? run + 1 : 0;
          gap = Math.max(gap, run);
        }
        if (nap) {
          const white = (x) => row[4 * x + 2] > 180 && row[4 * x + 3] > 210;
          check(white(start) && white(end), 'missing sock ' + label);
          minSeparation = Math.min(minSeparation, gap);
          check(gap >= 2, 'merged socks ' + label);
          naps++;
        } else {
          check(
            row[4 * start + 3] > 200 && row[4 * end + 3] > 200,
            'missing arm or torso ' + label,
          );
          minGap = Math.min(minGap, gap);
          check(gap >= 3, 'joined arm ' + label);
          touches++;
        }
      }
    }
    check(touches > 120 && naps > 50, 'insufficient contact samples');
    return { touches, minGap, naps, minSeparation };
  }
  const reports = [];
  for (const size of [180, 240, 300]) {
    // Render the cat alone: desk and labels cannot conceal a disconnected paw.
    const g = canvas(size);
    const sc = size / 240;
    g.scale(sc, sc);
    let margin = size,
      maxRects = 0,
      joined = 0;
    const stack = new Int32Array(size * size);
    for (const f of [...clip, ...frames]) {
      const desc = size + ' ' + f.pose + ' ' + f.time;
      g.clearRect(0, 0, 240, 240);
      paint(g, { ...f, desk: 0 }, false);
      const data = g.getImageData(0, 0, size, size).data;
      const pixel = (p) => Math.floor(p.y * sc) * size + Math.floor(p.x * sc);
      const center = pixel(f.head);
      stack[0] = center;
      let len = 1;
      const seen = new Uint8Array(size * size);
      seen[center] = 1;
      const next = (k) => {
        if (!seen[k] && data[k * 4 + 3] > 64) {
          seen[k] = 1;
          stack[len++] = k;
        }
      };
      while (len) {
        const i = stack[--len];
        next(i - 1);
        next(i + 1);
        next(i - size);
        next(i + size);
      }
      for (const point of [...f.feet, ...f.arms, shoulder(f, 0), shoulder(f, 1)]) {
        check(seen[pixel(point)], 'disconnected ' + desc + ' ' + JSON.stringify(point));
      }
      joined++;
      g.clearRect(0, 0, 240, 240);
      paint(g, f);
      const pixels = g.getImageData(0, 0, size, size).data;
      const rects = runs(pixels, size, size);
      check(validMask(rects), 'invalid mask ' + desc);
      maxRects = Math.max(maxRects, rects.length);
      for (const r of rects)
        margin = Math.min(margin, r.x, r.y, size - r.x - r.width, size - r.y - r.height);
      check(margin > 0, 'outline clipped ' + desc);
    }
    check(pick(g, origin, origin.head.x, origin.head.y) === 'head', 'head pick');
    check(pick(g, origin, 126, 136) === 'body', 'body pick');
    check(pick(g, origin, origin.mx, origin.my) === 'mouse', 'mouse pick');
    for (const k of keys) check(pick(g, origin, k.x, k.y) === 'keyboard', k.id + ' passive key');
    reports.push({
      size,
      connected: joined,
      minMargin: margin,
      maxRects,
      keys: keys.length,
      paws: pawGaps(g, sc),
    });
  }
  return {
    png: grid.canvas.toDataURL().split(',')[1],
    report: {
      headPercent,
      pupilTravel,
      mouthFrames,
      bibSpike,
      neck,
      posture,
      markings,
      markers,
      travel,
      planted,
      contacts,
      poses,
      reports,
    },
  };
}
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--disable-background-networking'],
});
try {
  const page = await browser.newPage({ offline: true, serviceWorkers: 'block' });
  await page.addScriptTag({ content: outputFiles[0].text });
  const { png, report } = await page.evaluate(audit);
  if (process.argv[2]) writeFileSync(process.argv[2], Buffer.from(png, 'base64'));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
