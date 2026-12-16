// Original cel study. Stage units match one panel in the second 3 × 3 board.
// All paths below are drawn in the camera plane. Only the face has a local tilt.
const Groom = (() => {
  const frames = 288,
    fps = 60;
  const ink = '#673014',
    coat = '#ffb45f',
    orange = '#ee8235',
    cream = '#fff8ee';
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const mix = (a, b, w) => a + (b - a) * w;
  function ease(t, a, b) {
    const u = clamp((t - a) / (b - a));
    return u * u * (3 - 2 * u);
  }
  // Monotone cubic spacing: carry speed through intermediate poses but
  // land softly on extremes, even when adjacent drawings are close in time.
  function read(keys, t) {
    let j = 0;
    while (j + 1 < keys.length && t >= keys[j + 1][0]) j++;
    if (j + 1 === keys.length || t <= keys[0][0]) return keys[j].slice(1);
    const a = keys[j],
      b = keys[j + 1],
      dt = b[0] - a[0],
      u = (t - a[0]) / dt;
    const tangent = (i, k) => {
      const prev = keys[i - 1],
        p = keys[i],
        next = keys[i + 1];
      if (!prev || !next) return 0;
      const l = (p[k] - prev[k]) / (p[0] - prev[0]),
        r = (next[k] - p[k]) / (next[0] - p[0]);
      return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
    };
    return a
      .slice(1)
      .map(
        (v, i) =>
          mix(v, b[i + 1], u * u * (3 - 2 * u)) +
          dt * u * (1 - u) * ((1 - u) * tangent(j, i + 1) - u * tangent(j + 1, i + 1)),
      );
  }
  // Exposure chart in frames. Eyes anticipate, weight transfers, head follows.
  // time, skull offset from shoulder x/y, roll degrees, downward pitch, open, pupil x/y, back lift
  // prettier-ignore
  const acting=[
    [0,-34,-100,0,0,1,0,0,0],
    [11,-34,-100.3,0,0,1,-.3,.3,.55],
    [18,-39,-101,-.7,.06,.96,-3,3,.8],
    [31,-50,-97,-4,.36,.87,-3.7,4.6,1.8],
    [43,-54,-93,-7,.47,.80,-3.1,4.8,2.4],
    [56,-56,-91,-6,.49,.73,-2.5,4.8,3.5],
    [68,-57,-89,-5,.52,.57,-1.5,4.8,4.4],
    [80,-59,-87,-5,.58,.09,-1,4,5],
    [87,-60,-86,-6,.65,0,0,4,5.6],
    [96,-63,-85,-10,.86,0,0,4,7.3],
    [103,-63,-82.5,-12,1,0,0,4,7.8],
    [112,-64.5,-85,-12,.93,0,0,4,7],
    [123,-61,-88,-9,.66,0,0,4,5.4],
    [130,-61,-87,-8,.67,0,0,4,5.1],
    [140,-63,-84,-11,.98,0,0,4,7.2],
    [146,-63,-82.5,-12,1,0,0,4,7.6],
    [155,-64,-85,-13,.94,0,0,4,6.4],
    [168,-63,-89,-7,.55,0,0,3,4.6],
    [178,-63,-91,-6,.47,0,0,3,4.5],
    [186,-63,-92,-7,.49,0,0,3,5],
    [197,-62,-89,-14,.57,0,0,3,6.8],
    [206,-61,-86,-22,.68,0,0,3,8.1],
    [211,-60,-85,-24,.73,0,0,3,8.6],
    [220,-62,-86,-21,.70,0,0,3,7.4],
    [228,-63,-90,-13,.44,0,0,3,5.5],
    [238,-59,-95,-8,.18,0,0,3,3.9],
    [245,-55,-97,-6,.15,.03,-1,3,3.4],
    [257,-43,-98,-2,.18,.56,-2,3,1.2],
    [263,-39,-98,-.4,.13,.79,-1,1.7,0],
    [274,-34,-100,1,.01,.97,.2,.2,.6],
    [282,-34,-100.5,.3,0,1,0,0,.35],
    [288,-34,-100,0,0,1,0,0,0],
  ];
  const path = (s) => new Path2D(s);
  function stroke(c, p, color = ink, w = 3.1) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke(typeof p === 'string' ? path(p) : p);
  }
  function fill(c, p, color) {
    const shape = typeof p === 'string' ? path(p) : p;
    c.fillStyle = color;
    c.fill(shape);
    return shape;
  }
  function oval(c, x, y, rx, ry, color) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
  }
  function shade(c, x, y, r) {
    const g = c.createRadialGradient(x, y, 8, x, y, r);
    g.addColorStop(0, '#ffbd6a');
    g.addColorStop(0.68, coat);
    g.addColorStop(1, '#fda651');
    return g;
  }
  function tail(c, t, { hx, hy }) {
    const [sx, sy] = read(
      [
        [0, 0, 0],
        [35, 1, -4],
        [67, 5, 7],
        [101, 8, 17],
        [126, 7, 14],
        [164, 5, 20],
        [190, 2, 10],
        [209, -4, -7],
        [222, -6, -8],
        [246, 1, 7],
        [271, 2, 3],
        [288, 0, 0],
      ],
      t,
    );
    const dx = sx * 0.5 + hx * 0.85,
      dy = sy * 0.28 + hy;
    const edge =
      path(`M328 241 C${365 + hx} ${255 + hy} ${374 + dx} ${250 + dy} ${382 + dx} ${225 + dy}
      C${388 + dx} ${205 + dy} ${384 + sx} ${184 + sy} ${412 + sx} ${176 + sy}
      C${434 + sx} ${169 + sy} ${448 + sx} ${198 + sy} ${424 + sx} ${205 + sy}
      C${412 + sx} ${208 + sy} ${416 + dx} ${221 + dy} ${410 + dx} ${237 + dy}
      C${401 + dx} ${271 + dy} ${373 + hx} ${290 + hy} 328 271Z`);
    fill(c, edge, coat);
    c.save();
    c.clip(edge);
    for (const [x, y, roll] of [
      [365 + hx, 261 + hy, -1.56],
      [397 + dx, 234 + dy, 0.39],
      [411 + sx, 199 + sy, 0.89],
    ]) {
      c.save();
      c.translate(x, y);
      c.rotate(roll + (x > 370 ? 0.005 * sy : 0));
      fill(c, 'M-24 -4 Q0 -12 23 1 L21 16 Q0 0 -21 9Z', orange);
      c.restore();
    }
    c.restore();
    stroke(c, edge);
  }
  function toes(c, x, y, tilt = 0) {
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    stroke(c, 'M-6 0 Q-7 -5 -5 -9 M5 0 Q4 -5 6 -8', '#cc8653', 1.65);
    c.restore();
  }
  // Individual silhouette drawings in screen space. A and B meet the upper arm
  // at the elbow. Each row after A gives four underside cubics (to B),
  // then four for the folded wrist, knuckles and outer edge (back to A).
  // The last four entries locate the paw, its angle, and the wrist fold.
  // prettier-ignore
  const floor=[
    160,222,
    154,241,147,257,143,276, 137,291,133,303,153,303,
    170,304,171,298,174,284, 182,256,193,230,203,212,
    201,209,197,207,191,204, 184,199,178,198,173,200,
    168,202,166,204,164,208, 162,213,161,218,160,222,
    154,291,.21, 0
  ];
  // prettier-ignore
  const peel=[
    159,220,
    154,235,145,249,141,263, 135,279,137,291,153,291,
    166,291,170,284,173,272, 180,249,193,225,202,215,
    199,208,194,204,190,202, 185,199,177,198,173,200,
    168,201,165,205,163,209, 161,213,160,217,159,220,
    155,277,.21,0
  ];
  // prettier-ignore
  const scoop=[
    151,214,
    146,224,141,233,140,244, 138,257,144,267,157,267,
    170,267,175,260,177,248, 180,233,190,224,201,217,
    193,211,188,203,183,203, 176,201,171,201,165,202,
    161,203,157,206,155,208, 153,210,152,212,151,214,
    158,252,.11,.03
  ];
  // prettier-ignore
  const loose=[
    146,212,
    144,222,146,231,150,235, 156,241,165,241,172,239,
    180,237,183,230,183,220, 191,221,197,217,201,211,
    199,209,194,205,187,200, 185,197,180,193,174,192,
    167,190,161,191,156,195, 151,199,148,205,146,212,
    165,223,-.10,.85
  ];
  // prettier-ignore
  const cupping=[
    150,204,
    149,214,154,221,163,224, 169,226,178,225,184,221,
    187,219,190,216,192,213, 196,211,199,208,201,205,
    204,205,202,201,200,197, 195,187,186,183,178,183,
    170,183,163,185,158,189, 153,193,151,198,150,204,
    178,207,-.79,1
  ];
  // prettier-ignore
  const cradle=[
    158,191,
    157,201,164,206,174,207, 181,208,186,206,190,204,
    195,202,197,200,199,197, 201,195,202,193,203,190,
    206,192,211,193,214,193, 222,194,226,192,226,184,
    226,175,213,166,197,165, 175,163,160,173,158,191,
    205,180,-1.32,1
  ];
  // prettier-ignore
  const meet=[
    149,191,
    149,202,155,208,167,209, 176,210,182,208,187,205,
    191,203,193,201,195,199, 196,197,197,195,198,193,
    201,196,206,198,209,198, 215,197,218,194,218,187,
    218,177,205,169,187,168, 164,166,150,175,149,191,
    197,184,-1.32,1
  ];
  // prettier-ignore
  const pause=[
    153,188,
    153,198,160,205,172,205, 181,205,186,203,190,201,
    194,199,196,197,198,194, 199,192,200,191,201,189,
    205,192,209,193,213,193, 221,195,224,192,224,184,
    224,175,209,165,194,165, 172,164,154,173,153,188,
    203,180,-1.32,1
  ];
  // prettier-ignore
  const drawUp=[
    147,178,
    145,193,150,202,160,207, 168,211,177,210,183,207,
    188,205,191,202,193,199, 195,196,196,193,197,190,
    196,187,197,184,198,182, 209,182,214,175,211,166,
    207,156,193,151,181,152, 159,153,149,162,147,178,
    190,166,-1.55,1
  ];
  // prettier-ignore
  const wipe=[
    139,160,
    139,172,144,187,154,198, 163,208,171,213,181,211,
    186,210,190,207,193,203, 196,200,198,197,200,194,
    188,183,181,170,178,158, 190,156,198,148,192,138,
    185,126,170,123,158,128, 146,133,139,146,139,160,
    172,142,-1.92,1
  ];
  // prettier-ignore
  const brush=[
    135,161,
    136,176,142,191,151,200, 159,208,168,214,178,212,
    185,211,189,207,192,203, 195,200,197,197,199,194,
    186,183,180,175,174,162, 185,158,191,150,187,142,
    181,132,163,130,151,136, 141,141,134,151,135,161,
    166,148,-1.94,1
  ];
  // prettier-ignore
  const slide=[
    134,178,
    135,191,141,201,152,207, 162,213,171,214,180,213,
    186,212,191,209,194,205, 196,202,197,199,198,196,
    190,193,181,188,173,182, 185,178,189,171,185,162,
    179,152,163,150,151,155, 141,159,134,167,134,178,
    164,167,-1.54,1
  ];
  // prettier-ignore
  const unroll=[
    133,195,
    131,207,137,217,148,220, 158,223,165,219,173,213,
    181,214,187,213,192,211, 196,209,198,206,200,202,
    194,205,188,201,181,196, 174,186,169,179,157,179,
    146,179,139,183,136,187, 134,190,134,193,133,195,
    153,202,-.68,1
  ];
  // prettier-ignore
  const hang=[
    132,213,
    128,225,132,235,138,239, 144,243,154,242,160,238,
    167,233,169,224,172,217, 185,220,196,218,201,210,
    198,209,192,202,185,198, 181,195,174,191,166,191,
    154,190,147,192,141,198, 137,202,134,207,132,213,
    149,224,.22,1
  ];
  // prettier-ignore
  const reach=[
    141,218,
    136,232,132,242,132,254, 132,265,138,271,149,271,
    161,271,166,264,169,252, 175,233,191,224,203,215,
    199,210,191,204,185,202, 178,199,167,198,160,200,
    153,202,149,204,146,207, 144,210,142,214,141,218,
    150,256,.26,.18
  ];
  // prettier-ignore
  const limb=[
    [0,...floor],[22,...floor],[34,...peel],[46,...scoop],[55,...loose],
    [63,...cupping],[79,...cradle],[88,...cradle],[100,...meet],[108,...meet],
    [122,...cradle],[128,...cradle],[141,...meet],[151,...meet],[170,...pause],
    [180,...pause],[193,...drawUp],[205,...wipe],[211,...wipe],
    [217,...brush],[225,...slide],[235,...unroll],[244,...hang],
    [253,...reach],[262,...floor],[288,...floor],
  ];
  function front(q) {
    const c = (i) => ' C' + q.slice(i, i + 6).join(' ');
    const lower = c(2) + c(8) + c(14) + c(20);
    const over = c(32) + c(38) + c(44);
    return {
      lower,
      outline: path('M' + q[0] + ' ' + q[1] + lower + c(26) + over + 'Z'),
      crease: path('M' + q[30] + ' ' + q[31] + over),
      inner: path('M' + q[24] + ' ' + q[25] + c(26)),
    };
  }

  // One load path through the planted foreleg. Shoulder travel precedes
  // each nod; the haunches respond a few frames later and the feet stay put.
  // frame, lateral weight transfer, compression, elbow lift
  // prettier-ignore
  const balance = [
    [0,0,0,0],[9,0,-.5,0],[18,4,1,0],[32,11,5,4],[46,12,3,9],
    [60,9,0,14],[77,5,-2,19],[86,3,-1,20],
    [101,-4,8,21],[107,-5,8.5,21],[122,2,0,20],[128,1.5,.3,20],
    [143,-5,9,21],[150,-5.5,9,21],[167,3,-1,20],[176,5,-2,21],
    [188,8,0,22],[205,14,7,25],[214,13.5,7.5,26],[222,9,5,24],
    [236,2,-1,15],[246,0,.5,9],[259,-3,4.5,1],[264,-2,5,0],
    [276,1,-.6,0],[284,0,0,0],[288,0,0,0],
  ];
  function spine(t, arch) {
    const weight = read(balance, t);
    const [rock, drop] = weight;
    const [carry, settle] = read(balance, Math.max(0, t - 4));
    // The scapula travels over the rib cage. The pelvis takes a smaller
    // excursion with the same shift, leaving the pads on the floor.
    return {
      weight,
      sx: 250 + rock,
      sy: 199 + drop,
      hx: carry * 0.24,
      hy: settle * 0.2,
      arch,
      stripeY: drop * 0.64 - arch * 1.15,
    };
  }
  function chestAt(t, [rock, , raise]) {
    return 204 + rock * 0.57 + raise * 0.45 + 7 * ease(t, 59, 76) * (1 - ease(t, 183, 199));
  }
  function body(c, h, t, trunk) {
    const { weight, sx, sy, hx, hy, arch } = trunk;
    const [rock, drop] = weight;
    const chestX = chestAt(t, weight);
    // Join the rump to the nape via the withers. A low head can now tuck
    // into the shoulder without dragging the rear half of the back around.
    const neckX = sx + (h[0] - sx) * 0.38;
    const neckY = sy - 100 + (h[1] - sy + 100) * 0.43;
    const outline = path(`M${neckX} ${neckY}
      C${181 + rock} ${135 + drop} ${chestX - 9} ${179 + drop} ${chestX} ${207 + drop * 0.65}
      C${chestX + 10} ${233 + drop * 0.5} ${221 + hx} 254 219 275
      C212 285 213 298 231 298 Q247 299 249 288
      Q${283 + hx} ${296 + hy} 319 290 C320 302 349 303 350 290
      C351 284 349 281 352 274
      C${371 + hx} ${210 + hy} ${sx + 75} ${sy - 58 - arch * 1.48} ${neckX} ${neckY}Z`);
    const fur = shade(c, 274, 193, 143);
    fill(c, outline, fur);
    c.save();
    c.clip(outline);
    // Stripes ride the moving back. Hind paws stay registered to the floor.
    c.save();
    c.translate(rock * 0.44 + hx, trunk.stripeY);
    fill(c, 'M330 151 Q319 170 298 182 C289 189 302 194 324 183 L350 171Z', orange);
    fill(c, 'M349 185 Q334 202 316 207 C302 212 312 221 339 212 L370 199Z', orange);
    fill(c, 'M370 221 Q355 232 338 236 C327 240 332 248 352 244 L377 237Z', orange);
    c.restore();
    fill(
      c,
      'M205 286 C217 267 242 270 250 283 L252 305 H205Z M316 290 C323 267 351 273 359 286 V306 H316Z',
      cream,
    );
    stroke(
      c,
      `M249 288 Q${250 + hx} ${267 + hy} ${237 + hx} ${262 + hy} M319 290 Q${316 + hx} ${271 + hy} ${332 + hx} ${265 + hy}`,
      '#c97532',
      2.65,
    );
    toes(c, 232, 298);
    toes(c, 335, 298);
    c.restore();
    stroke(c, outline);
    // Keep the supporting leg nearly vertical as the chest shifts above it.
    const planted = path(`M${sx} ${sy}
      C${sx + 12 - drop * 0.45} ${sy + 27} ${267 + rock * 0.14 - drop * 0.35} 258 272 284
      C273 295 275 300 289 300 C307 300 306 291 304 280
      C${300 + rock * 0.16 - drop * 0.26} 257 ${sx + 46} ${sy + 21} ${sx + 38} ${sy - 13}`);
    fill(c, planted, fur);
    c.save();
    c.clip(planted);
    fill(c, 'M266 275 C270 264 301 263 310 273 L311 310 H263Z', cream);
    c.save();
    c.translate(rock * 0.69 - drop * 0.29, drop * 0.57);
    fill(
      c,
      'M303 217 Q293 225 275 226 C266 227 270 234 281 233 Q292 233 304 228Z M304 240 Q294 246 279 246 C272 246 275 253 284 253 Q292 253 304 249Z',
      orange,
    );
    c.restore();
    toes(c, 289, 300);
    c.restore();
    stroke(c, planted);
    return outline;
  }
  function bib(c, h, weight) {
    const [rock, drop, raise] = weight,
      shift = (h[0] - 216) * 0.48,
      y = h[1];
    c.save();
    c.translate(shift * 0.5 + rock * 0.45 + raise * 0.19, (y - 99) * 0.23 + drop * 0.72);
    const white = fill(
      c,
      'M180 116 C193 162 214 188 234 188 C250 188 258 139 240 127 Q209 111 180 116Z',
      cream,
    );
    c.clip(white);
    fill(c, 'M181 115 Q206 192 257 147 L260 111Z', '#ffdbb3');
    c.restore();
  }
  // The upper arm meets the rib cage below the chin. Carry the shoulder
  // from the chest, so tipping the head cannot pull the armpit up with it.
  function shoulder(c, q, weight, arm, join) {
    const [rock, drop] = weight;
    const [ax, ay] = q,
      bx = q[24],
      by = q[25];
    const { sx, sy } = join;
    const dx = q[2] - ax,
      dy = q[3] - ay;
    const lead = Math.min(30, Math.max(8, (ay - 132) * 0.4)) / Math.hypot(dx, dy);
    const leading = `M${196 + rock * 0.55} 132 C${178 + rock * 0.35} ${148 + drop} ${ax - dx * lead} ${ay - dy * lead} ${ax} ${ay}`;
    const rear = ' C' + join.rear.join(' ');
    fill(c, leading + arm.lower + rear + ` Q${sx + 18} 145 ${sx} 128Z`, coat);
    stroke(c, leading);
    const seam = c.createLinearGradient(sx - 2, sy + 2, sx + 9, sy - 5);
    seam.addColorStop(0, ink);
    seam.addColorStop(1, '#67301400');
    stroke(c, `M${bx} ${by}` + rear, seam);
  }
  function foreleg(c, q, arm = front(q)) {
    const [px, py, angle, fold] = q.slice(50);
    c.save();
    c.clip(arm.outline);
    fill(c, arm.outline, coat);
    const tuck = ease(-py, -213, -150);
    c.save();
    c.translate(q[0] + 6, q[1] + mix(21, 9, fold));
    c.rotate(0.31 - 0.8 * tuck);
    c.globalAlpha = 0.94 * (1 - 0.86 * fold * (1 - tuck));
    fill(
      c,
      'M-22 -5 Q-9 -7 7 -7 C17 -7 18 1 11 2 Q-5 4 -21 0Z M-26 8 Q-7 11 5 9 C13 8 15 14 6 16 Q-7 18 -24 16Z',
      orange,
    );
    c.restore();
    c.restore();
    stroke(c, `M${q[0]} ${q[1]}${arm.lower}`);

    if (fold > 0) {
      c.save();
      c.globalAlpha = fold;
      const roll = c.createLinearGradient(q[0], q[1], q[42], q[43]);
      roll.addColorStop(0.42, ink);
      roll.addColorStop(1, 'rgba(103,48,20,' + ease(-py, -217, -204) + ')');
      stroke(c, arm.crease, roll);
      // As the wrist crosses the face its soft under-crease becomes
      // the front contour. Keep the cuff distinct from the white bib.
      const span = Math.hypot(q[30] - q[24], q[31] - q[25]);
      c.globalAlpha *= ease(-py, -192, -176) * ease(span, 14, 32);
      const edge = ease(-py, -179, -160);
      const crease = c.createLinearGradient(q[30], q[31], q[24], q[25]);
      // Stop the fold inside the elbow on the upstroke.
      crease.addColorStop(0, ink);
      crease.addColorStop(0.48, ink);
      const fade = ease(span, 14, 27);
      crease.addColorStop(0.96, 'rgba(103,48,20,' + (1 - fade) + ')');
      c.globalAlpha *= 1 - 0.22 * edge;
      stroke(c, arm.inner, crease);
      c.restore();
    }
    c.save();
    c.translate(px, py);
    c.rotate(angle);
    fill(c, toesPath + ' C14 -14 -14 -14 -16 -1Z', cream);
    toes(c, 0, 13.7);
    stroke(c, toesPath);
    c.restore();
  }
  function eye(c, side, open, pitch, ex, ey) {
    c.save();
    c.translate(side * (27.3 + pitch * 0.45), 4 + pitch * 11);
    c.scale(side, 1);
    const lid = 5.6 * (1 - open),
      height = 10.35 * open;
    const soft = 4 * open * (1 - open);
    const top = `M-16 ${1 - soft * 2.2} C-12 ${lid * 2 - height * 1.38 - 3 * soft} 9 ${lid * 2 - height * 1.4 - 3 * soft} 16 ${-3 + soft * 3.35}`;
    if (open > 0.001) {
      const shape = path(
        top +
          ` C17 ${lid * 2 + height * 1.25} -7 ${lid * 2 + height * 1.42} -16 ${1 - soft * 2.2}Z`,
      );
      fill(c, shape, '#ffa925');
      c.save();
      c.clip(shape);
      oval(c, -1 + side * ex, ey, 7.4, 10.6, '#402118');
      oval(c, -1 + side * (ex - 3), ey - 5, 1.9, 2.45, '#fff4d6');
      c.restore();
      stroke(c, shape, '#4c2716', 2.6 * open);
    }
    stroke(c, top, '#4c2716', mix(4.35, 3.1, open));
    c.restore();
  }
  function face(c, h, t, ribs) {
    const world = c.getTransform();
    const [x, y, angle, pitch, open, ex, ey] = h;
    c.save();
    c.translate(x, y);
    c.rotate((angle * Math.PI) / 180);
    const z = pitch * 7,
      blink = ease(t, 196, 206) * (1 - ease(t, 214, 228));
    const a = read(
      [
        [0, 0],
        [33, 1],
        [62, 4],
        [108, 3],
        [157, 3],
        [182, 1],
        [195, 7],
        [203, 14],
        [212, 10],
        [230, 2],
        [264, 1],
        [271, 5],
        [279, 0],
        [288, 0],
      ],
      t,
    )[0];
    const b = read(
      [
        [0, 0],
        [44, 1],
        [89, 3],
        [171, 2],
        [206, 1],
        [243, 5],
        [262, 1],
        [288, 0],
      ],
      t,
    )[0];
    const contour = path(`M-62 -23 C-63 -38 ${-67 - a} ${-74 + a} ${-52 - a} ${-71 + a}
      Q${-43 - a} ${-70 + a} -18 ${-52 + z * 0.7}
      Q0 ${-56 + z} 16 ${-52 + z * 0.7}
      Q${36 + b} ${-76 + b} ${47 + b} ${-73 + b}
      C${62 + b} ${-73 + b} 61 -41 61 -26
      C74 -5 74 20 55 33
      C34 49 17 55 1 55
      C-21 55 -42 46 -55 35
      C${-74 + blink * 7} 19 -71 0 -62 -23Z`);
    fill(c, contour, shade(c, -7, 2, 96));
    c.save();
    c.clip(contour);
    fill(
      c,
      `M-56 -34 Q${-60 - a} ${-70 + a} ${-49 - a} ${-61 + a} L-33 -48 Q-45 -46 -56 -30Z
      M28 -49 L${45 + b} ${-65 + b} Q${54 + b} ${-66 + b} 55 -33 Q44 -46 28 -49Z`,
      '#ff9879',
    );
    c.save();
    c.translate(0, z);
    fill(
      c,
      'M-28 -62 Q-23 -31 -16 -33 Q-12 -35 -18 -62Z M-7 -64 Q-4 -25 2 -27 Q8 -28 6 -64Z M18 -62 Q12 -33 17 -34 Q23 -34 29 -62Z',
      orange,
    );
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      fill(c, 'M72 -16 Q57 -10 54 -5 C49 2 62 1 74 -4Z M72 3 Q53 9 55 13 Q58 18 71 13Z', orange);
      c.restore();
    }
    c.restore();
    const nose = 20.2 + pitch * 9;
    fill(
      c,
      `M-70 30 Q-51 ${nose + 13} -25 ${nose - 4} Q-6 ${nose - 16} 12 ${nose - 8}
      C26 ${nose - 3} 49 ${nose + 12} 70 22 L76 67 H-75Z`,
      cream,
    );
    c.save();
    // At cheek contact the lid and whiskers slip behind the mitten.
    c.translate(0, blink * 1.5);
    eye(c, -1, open, pitch, ex, ey);
    c.restore();
    eye(c, 1, open, pitch, ex, ey);
    c.restore();
    // Keep the outside silhouette inked. At the nape, the cheek rolls
    // into the same coat. Only a short chin shadow crosses the bib.
    const plane = c.getTransform();
    c.save();
    c.setTransform(world);
    const exterior = new Path2D();
    exterior.rect(0, -100, 600, 550);
    exterior.addPath(ribs);
    c.clip(exterior, 'evenodd');
    c.setTransform(plane);
    stroke(c, contour);
    c.restore();
    const jaw = c.createLinearGradient(-14, 0, 59, 0);
    jaw.addColorStop(0, ink);
    jaw.addColorStop(0.34, ink);
    jaw.addColorStop(0.77, '#95471f70');
    jaw.addColorStop(1, '#a7552300');
    stroke(c, contour, jaw);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      c.translate(0, pitch * 6);
      if (s < 0) c.scale(1 - blink * 0.22, 1);
      stroke(c, 'M48 18 Q68 14 78 15 M48 22 Q68 21 79 25 M46 26 Q63 28 72 35', '#613017', 2.25);
      c.restore();
    }
    c.translate(0, nose);
    fill(c, 'M-6 -2 Q0 -5 6 -2 Q8 0 1 4 Q0 5 -1 4 Q-8 0 -6 -2Z', '#fd9279');
    stroke(c, 'M-6 -1 Q-4 3 0 4 Q4 3 6 -1', '#c46854', 1.4);
    stroke(c, 'M0 4 L0 6 Q-1 9 -7 9 M0 6 Q2 9 7 8', '#482519', 2.35);
    c.restore();
  }
  // Falloff across the vertical control points from the outside of the elbow
  // to the wrist. Keep the toes above the elbow as they meet the muzzle.
  const rollWeights = [0.2, 0.3, 0.6, 0.61, 0.61, 0.68, 0.81, 0.95, 1, 1, 0.72, 0.26];
  // Reach out on the way up, roll inward across the eye on the way down.
  // frame, wrist offset x/y, change of angle (radians)
  // prettier-ignore
  const sweep=[
    [0,0,0,0],[176,0,0,0],[183,-12,-5,-.1],[191,-34,-26,-.28],
    [197,-27,-37,-.21],[201,-16,-38,-.12],[206,-4,-25,-.03],
    [212,6,-2,0],[217,14,5,.05],[223,12,6,0],[231,0,0,0],[288,0,0,0]
  ];
  // For each point on the underside of the foreleg, from A to B:
  // fraction of wrist travel, elbow correction x/y at full extension.
  // prettier-ignore
  const elbow=[
    [.74,3,-5],[.63,1,-10],[.52,-9,-15],[.4,-14,-18],
    [.26,-15,-19],[.12,-17,-16],[0,-13,-16],
  ];
  // One rounded arc, reused for both the silhouette and the white toes.
  // prettier-ignore
  const tip=[[-16,-1],[-16,10],[-11,16],[0,16],[11,16],[16,11],[16,-1]];
  const toesPath = 'M' + tip[0].join(' ') + ' C' + tip.slice(1).flat().join(' ');
  // Wrist turn: frame, elbow offset x/y, incoming handle offset x/y.
  // prettier-ignore
  const turnIn=[
    [0,0,0,0,0],[46,0,0,0,0],[51,-1,2,-.4,.3],
    [55,-2,7,-3,2],[57,-3,6.8,-3,2],[59,-3,1,-3,.65],[61,-3,-2.1,-2,-1.1],
    [63,-2,-4.3,-1,-2.3],[71,0,0,0,0],
    [227,0,0,0,0],[233,-3,3,-1,2],[236,-2,3,-2,.5],[240,0,1,-.5,0],[245,0,0,0,0],[288,0,0,0,0]
  ];
  // Continue the underside of the paw / elbow into the rib cage.
  // Split one cubic at the layer boundary so the outline never changes
  // direction just because the forearm crosses in front of the upper arm.
  function underarm(q, t, weight) {
    const [rock, drop, raise] = weight;
    const sx = chestAt(t, weight) - 2 + rock * 0.06 + raise * 0.02;
    const sy = 203 + drop * 0.75 - raise * 0.285;
    const folded = ease(t, 53, 64) * (1 - ease(t, 233, 245));
    const up = ease(t, 175, 193) * (1 - ease(t, 212, 230));
    // The elbow becomes the lower contour as the wrist turns inward.
    q[13] += folded * (up * 7 + 3 * ease(t, 229, 233) * (1 - ease(t, 233, 239)));
    q[10] = mix(q[10], q[12] - 11, folded);
    q[11] = mix(q[11], q[13] + 0.4, folded);
    q[14] = mix(q[14], q[12] + 5, folded);
    q[15] = mix(q[15], q[13] - 0.18, folded);
    q[16] = mix(q[16], q[12] + 9, folded);
    q[17] = mix(q[17], q[13] - 2.3, folded);
    q[18] = mix(q[18], q[12] + 14, folded);
    q[19] = mix(q[19], q[13] - 5.1, folded);
    // Keep the inside of the elbow on a continuous arc while the cuff
    // rolls from behind the forearm to in front of it and back.
    const [x, y, dx, dy] = read(turnIn, t);
    q[18] += x;
    q[19] += y;
    q[16] += dx;
    q[17] += dy;
    // Split the cubic with de Casteljau at the overlap of the two layers.
    const reach = Math.hypot(q[18] - q[16], q[19] - q[17]);
    const len = mix(10, Math.max(6, (q[19] - sy) * 0.36), 1 - folded);
    const split = mix(0.19, 0.53, 1 - folded);
    const rear = [];
    for (let k = 0; k < 2; k++) {
      const a = q[18 + k],
        b = a + ((a - q[16 + k]) * len) / reach;
      const d = k === 0 ? sx + 18 : sy - 13;
      const c = k === 0 ? sx + 1 : sy + 1;
      const ab = mix(a, b, split),
        bc = mix(b, c, split),
        cd = mix(c, d, split);
      q[20 + k] = ab;
      q[22 + k] = mix(ab, bc, split);
      const right = mix(bc, cd, split);
      q[24 + k] = mix(q[22 + k], right, split);
      rear[k] = right;
      rear[2 + k] = cd;
      rear[4 + k] = d;
    }
    return { sx, sy, rear };
  }
  // The wrist folds over the elbow. Keep the knuckles and the end of the
  // white sock in one local frame as the paw turns from vertical to cupped.
  function knuckles(q, t, weight) {
    const fold = ease(t, 52, 62) * (1 - ease(t, 231, 243));
    const extended = 1 - ease(t, 53, 64) * (1 - ease(t, 229, 238));
    // The planted pad meets the floor at y = 303.
    q[51] -= 4 * (1 - ease(t, 22, 44) * (1 - ease(t, 253, 262)));
    const [x, y, a] = q.slice(50);
    const ca = Math.cos(a),
      sa = Math.sin(a);
    const point = (i, u, v, w = fold) => {
      q[i] = mix(q[i], x + ca * u - sa * v, w);
      q[i + 1] = mix(q[i + 1], y + sa * u + ca * v, w);
    };
    // Before folding the toe is on the lower arc. After folding it
    // becomes the upper arc, with the elbow visible behind it.
    for (const [i, [u, v]] of tip.entries()) {
      point(i * 2 + 6, u, v, extended);
      point(i * 2 + 30, u, v, fold);
    }
    if (extended) {
      point(4, -16, -1 - Math.min(19, Math.abs(q[1] - y) * 0.38), extended);

      // Ease into the hanging pose at both ends of the loop.
      const span = Math.max(0, q[7] - q[1]);
      q[2] = mix(q[2], q[0] - span * 0.09, extended);
      q[3] = mix(q[3], q[1] + span * 0.39, extended);
    }
    // Smooth the outer edge around the folded wrist.
    const bend = ease(t, 56, 69) * (1 - ease(t, 228, 238));
    for (let j = 6; j <= 7; j++) {
      const tangent = (q[j + 2] - q[j - 2]) * 0.5;
      q[j - 2] = mix(q[j - 2], q[j] - tangent, bend);
      q[j + 2] = mix(q[j + 2], q[j] + tangent, bend);
    }
    // Unroll the outer wrist onto the paw tangent. Keep the short
    // section above the knuckles from doubling back when the paw drops.
    const short = extended * (1 - ease(q[7] - q[1], 9, 26));
    q[0] = q[48] = mix(q[0], q[6] + sa * (q[7] - q[1]), short * 0.86);
    q[2] = mix(q[2], mix(q[0], q[6], 0.32), short);
    const join = underarm(q, t, weight);
    // Match the tangent at the two joins around the paw. Preserve each
    // handle's length, so a change of wrist angle cannot stretch the tip.
    for (const i of [6, 12]) {
      const vx = q[i + 2] - q[i],
        vy = q[i + 3] - q[i + 1];
      const scale = Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]) / Math.hypot(vx, vy);
      q[i - 2] = q[i] - vx * scale;
      q[i - 1] = q[i + 1] - vy * scale;
    }
    // Keep the hidden end of the wrist fold inside the silhouette.
    q[46] = mix(q[0] + 2, q[46], fold);
    q[26] = q[24] - 5;
    q[27] = q[25] - 6;
    if (!fold) return join;
    const reach = Math.hypot(q[42] - q[0], q[43] - q[1]);
    const inner = Math.hypot(q[30] - q[24], q[31] - q[25]);
    point(28, -16, -1 - Math.min(11, inner * 0.25));
    for (let k = 0; k < 2; k++) {
      q[26 + k] = mix(q[26 + k], mix(q[24 + k], q[30 + k], 0.45), fold);
    }
    point(44, 16, -1 - reach * 0.48);
    q[46] = mix(q[46], q[0] - 2, fold);
    q[47] = mix(q[47], q[1] - reach * 0.45, fold);
    return join;
  }
  function pose(t) {
    const h = read(acting, t),
      q = read(limb, t);
    const trunk = spine(t, h[7]);
    const { sx, sy, weight } = trunk;
    const [rock, drop] = weight;
    // The head is posed relative to the loaded shoulder. Only the final
    // reach toward the paw and the tilt across the cheek are local motions.
    h[0] += sx;
    h[1] += sy;
    const carry = ease(t, 24, 58) * (1 - ease(t, 233, 261));
    const cup = ease(t, 54, 79) * (1 - ease(t, 181, 200));
    const brush = ease(t, 184, 204) * (1 - ease(t, 221, 243));
    // Curl the wrist in during each dip, then let the paw lead the release.
    const meet =
      ease(t, 87, 102) * (1 - ease(t, 108, 121)) + ease(t, 130, 144) * (1 - ease(t, 151, 165));
    const lower = ease(t, 228, 245) * (1 - ease(t, 249, 262));
    const dx = carry * rock * 0.32 - cup * 14.2 + 7 * meet - 4.4 * lower;
    const dy = carry * drop * 0.44 - cup * 1.7 - brush;
    for (let i = 0; i <= 50; i += 2) {
      q[i] += dx;
      q[i + 1] += dy;
    }
    // The folded elbow hangs beneath the wrist and rolls toward the sternum.
    const crook = ease(t, 52, 79) * (1 - ease(t, 228, 247));
    const depth = 10.5 * crook;
    for (let i = 0; i < rollWeights.length; i++) q[7 + 2 * i] += depth * rollWeights[i];
    // Keep the elbow under the rising paw. Most of the reach is at the
    // wrist, while the elbow bends and lifts clear of the chest.
    const [tx, ty, turn] = read(sweep, t);
    const lift = ease(t, 183, 200) * (1 - ease(t, 204, 217));
    for (const [j, [follow, ox, oy]] of elbow.entries()) {
      q[j * 2] += tx * follow + lift * ox;
      q[j * 2 + 1] += ty * follow + lift * oy;
    }
    q[49] = q[1];
    q[50] += tx;
    q[51] += ty;
    q[52] += turn;
    const join = knuckles(q, t, weight);
    const [x, y, theta, pitch] = h;
    const lick = read(
      [
        [0, 0],
        [93, 0],
        [99, 0.72],
        [104, 1],
        [110, 0.72],
        [115, 0],
        [136, 0],
        [141, 0.74],
        [146, 1],
        [153, 0.62],
        [158, 0],
        [288, 0],
      ],
      t,
    )[0];
    const a = (theta * Math.PI) / 180;
    const mouth = 27.2 + pitch * 9;
    const start = [x - Math.sin(a) * mouth, y + Math.cos(a) * mouth];
    const tip = [start[0] + 4 * Math.min(1, lick * 2), start[1] + 16 * lick];
    return { h, q, lick, start, tip, weight, trunk, join };
  }
  function paint(c, t) {
    const { h, q, lick, start, weight, trunk, join } = pose(t);
    const arm = front(q);
    c.save();
    c.lineCap = c.lineJoin = 'round';
    c.save();
    c.globalAlpha = 0.13;
    oval(c, 286, 296, 91, 4, '#c47930');
    c.globalAlpha = 0.15 * (1 - ease(303 - q[13], 0, 43));
    oval(c, 155, 302, 28, 3, '#c47930');
    c.restore();
    tail(c, t, trunk);
    const ribs = body(c, h, t, trunk);
    shoulder(c, q, weight, arm, join);
    bib(c, h, weight);
    face(c, h, t, ribs);
    foreleg(c, q, arm);
    if (lick > 0) {
      c.save();
      c.translate(...start);
      c.scale(Math.min(1, lick * 2), lick);
      fill(c, 'M-7 0 Q0 -4 7 0 C11 5 13 15 5 16 Q-3 17 -5 9Z', '#fa9179');
      stroke(c, 'M-7 0 C-4 7 -6 16 4 16 C13 16 11 5 7 0 M-7 0 Q0 -4 7 0', '#793527', 2);
      stroke(c, 'M0 0 Q2 3 2 6', '#d46b60', 1.5);
      c.restore();
    }
    c.restore();
  }
  // The player and the WebP master draw directly from the same paths.
  function draw(c, t) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.setTransform(c.canvas.width / 400, 0, 0, c.canvas.height / 336, 0, 0);
    c.translate(-76, 8);
    paint(c, t);
  }
  return { fps, frames, draw, pose, foreleg };
})();
