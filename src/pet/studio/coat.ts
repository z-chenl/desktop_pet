import { cream, copper, ginger, paint, satin } from './sculpt.ts';

type Brush = CanvasRenderingContext2D;
function patches(base: string, draw: (c: Brush) => void) {
  const tex = paint(1536, 768, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 1536, 768);
    c.translate(768, 384);
    c.scale(768 / Math.PI, -384);
    draw(c);
  });
  return satin('#ffffff', tex);
}
function fill(c: Brush, color: string, d: string) {
  c.fillStyle = color;
  c.fill(new Path2D(d));
}
function sides(c: Brush, draw: () => void) {
  c.save();
  draw();
  c.scale(-1, 1);
  draw();
  c.restore();
}

export function faceCoat() {
  return patches(ginger, (c) => {
    // Symmetrical forks in the forehead stripe, a lighter nose bridge,
    // two cheek bars and a scalloped cream muzzle.
    fill(c, copper, 'M-.21 1 Q-.16 .64 -.069 .45 Q0 .26 .069 .45 Q.16 .64 .21 1Z');
    sides(c, () => {
      fill(c, copper, 'M.32 1 Q.23 .69 .3 .46 Q.33 .33 .39 .48 Q.49 .69 .69 1Z');
      fill(c, '#ffbd68', 'M.12 .31 Q.24 .48 .2 .75 Q.1 .45 .12 .31');
      fill(c, copper, 'M.8 .03 Q1.38 .24 2.25 .11 L2.25 -.09 Q1.45 .05 .9 -.05 Q.71 -.07 .8 .03');
      fill(
        c,
        copper,
        'M.84 -.21 Q1.39 -.16 2.08 -.25 L2 -.44 Q1.51 -.33 .89 -.3 Q.73 -.26 .84 -.21',
      );
      fill(c, '#ffca88', 'M.84 -.125 Q1.07 -.12 1.36 -.1 Q1.04 -.2 .84 -.125');
      fill(
        c,
        cream,
        'M-.01 -.18 Q.23 -.12 .39 -.3 C.57 -.47 .81 -.48 1.31 -.48 Q2 -.53 2.8 -1 H-.01Z',
      );
      fill(c, '#ffcb86', 'M0 .12 Q.036 .02 .14 -.16 L0 -.24Z');
    });
  });
}

export function bodyCoat() {
  return patches(ginger, (c) => {
    fill(
      c,
      cream,
      'M-.68 1 C-1.08 .63 -.52 .16 -.5 -.08 Q-.32 -.5 0 -.64 Q.33 -.5 .5 -.08 C.55 .16 1.08 .63 .68 1 Z',
    );
    sides(c, () => {
      for (const [i, h] of [0.43, 0.15, -0.15, -0.46, -0.72].entries()) {
        c.save();
        c.translate(0.86 + (i % 2) * 0.18, h);
        fill(c, copper, 'M0 0 Q.51 .14 2.5 .08 V-.08 Q.9 -.04 .09 -.09 Q-.08 -.08 0 0');
        c.restore();
      }
    });
  });
}

export function innerEar() {
  return patches('#ef8a3a', (c) => {
    fill(c, '#cf642e', 'M-.98 -.62 C-.93 -.07 -.72 .73 0 .75 C.73 .73 .92 -.15 .98 -.62Z');
    fill(c, '#ffaf99', 'M-.9 -.6 C-.77 -.05 -.56 .65 0 .66 C.6 .63 .72 -.11 .89 -.6Z');
    fill(
      c,
      '#ffceb0',
      'M-.72 -.5 Q-.67 -.16 -.28 .13 L-.29 -.09 L.19 .12 L.01 -.22 L.47 -.1 L.54 -.54 Z',
    );
  });
}

export function banded(tail = false) {
  return patches(ginger, (c) => {
    for (const h of tail ? [-0.51, -0.19, 0.15, 0.49, 0.86] : [-0.22, 0.13]) {
      c.beginPath();
      for (let i = -72; i <= 72; i++) {
        const x = (Math.PI * i) / 72;
        c.lineTo(x, h + 0.045 * Math.cos(x) + (tail ? 0.025 : 0.047) * Math.sin(x * 2));
      }
      for (let i = 72; i >= -72; i--) {
        const x = (Math.PI * i) / 72;
        c.lineTo(x, h + 0.045 * Math.cos(x) - 0.15 + 0.015 * Math.cos(x * 3));
      }
      c.closePath();
      c.fillStyle = copper;
      c.fill();
    }
    if (tail) fill(c, copper, 'M-3.2 1 L-3.2 .76 Q0 .64 3.2 .76 V1Z');
    else fill(c, cream, 'M-3.2 1 L-3.2 .62 Q-1 .66 0 .56 Q1 .66 3.2 .62 V1Z');
  });
}
