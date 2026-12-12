import * as T from 'three';
import { ellipsoid, flat, filament, ink, satin, sculpt, V } from './sculpt.ts';
import { faceCoat, innerEar } from './coat.ts';

const span = (h: number) => Math.sqrt(Math.max(0, 1 - h * h));
function profile(h: number): [number, number, number, number] {
  const half = span(h);
  const cheek = 1 - 0.065 * h + 0.035 * Math.exp(-((h + 0.24) ** 2) / 0.063);
  return [0, h * 0.995, 1.21 * half * cheek, 1.012 * half];
}
function surface(x: number, y: number, z = 0) {
  const [, , w, d] = profile(y / 0.995);
  return V(x, y, d * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) + z);
}

export function portrait(parent: T.Object3D) {
  const head = new T.Group();
  parent.add(head);
  const skull = sculpt(head, faceCoat(), profile, 0.015);
  const line = flat(ink),
    pupil = flat('#302023'),
    spark = flat('#fffef5');
  const iris = satin('#ffab28'),
    earCoat = innerEar();
  function sideParts(side: number) {
    const ear = sculpt(
      head,
      earCoat,
      (h) => {
        const r = Math.pow(span(h), 0.75) * (1 - 0.43 * h);
        return [h * 0.123 * side, 0.592 * h, 0.413 * r, 0.308 * r];
      },
      0.037,
    );
    ear.position.set(side * 0.785, 0.757, -0.012);
    ear.rotation.y = side * 0.25;
    const eye = new T.Group();
    head.add(eye);
    eye.position.copy(surface(side * 0.482, 0.093, 0.015));
    eye.rotation.y = side * 0.26;
    const sphere = new T.Group();
    eye.add(sphere);
    ellipsoid(sphere, V(), V(0.318, 0.315, 0.11), line);
    ellipsoid(sphere, V(0, -0.009, 0.022), V(0.296, 0.289, 0.115), iris);
    const gaze = new T.Group();
    sphere.add(gaze);
    ellipsoid(gaze, V(), V(0.154, 0.209, 0.049), pupil);
    ellipsoid(gaze, V(-0.056, 0.103, 0.037), V(0.043, 0.047, 0.012), spark);
    ellipsoid(gaze, V(0.075, -0.093, 0.038), V(0.016, 0.016, 0.006), spark);
    const closed = filament(
      eye,
      [
        V(-0.251, 0, 0.028),
        V(-0.12, 0.068, 0.052),
        V(0, 0.083, 0.064),
        V(0.12, 0.066, 0.052),
        V(0.25, -0.008, 0.027),
      ],
      0.027,
      line,
    );
    filament(
      head,
      [
        surface(0, -0.241, 0.015),
        surface(side * 0.062, -0.3, 0.022),
        surface(side * 0.129, -0.311, 0.018),
        surface(side * 0.189, -0.275, 0.015),
      ],
      0.014,
      line,
    );
    for (let i = 0; i < 3; i++) {
      const a = surface(side * (0.624 - 0.039 * i), -0.298 - 0.076 * i, 0.025);
      const b = V(side * (1.025 - 0.039 * i), -0.266 - 0.128 * i, 0.567);
      const c = V(side * (1.45 - 0.062 * i), -0.224 - 0.199 * i, 0.36);
      filament(head, [a, b, c], 0.0095, line);
    }
    return (x: number, y: number, shut: number, soft: number, t: number) => {
      ear.rotation.z =
        side *
        (-0.12 -
          0.25 * soft +
          0.034 * Math.sin(3 * t + side) +
          0.09 * Math.pow(Math.max(0, Math.cos(2.1 * t + side)), 33));
      ear.rotation.x = -0.045 - 0.16 * soft;
      const dx = 0.109 * x - 0.013 * side,
        dy = -0.064 * Math.max(-1, Math.min(1, y));
      gaze.position.set(dx, dy, 0.134 - 0.65 * (dx * dx + dy * dy));
      const open = Math.max(0.001, 1 - shut);
      sphere.scale.y = open;
      sphere.visible = shut < 0.89;
      closed.visible = shut >= 0.89;
    };
  }
  const sides = [sideParts(-1), sideParts(1)];
  const pink = satin('#ff9587');
  ellipsoid(head, surface(0, -0.186, 0.014), V(0.107, 0.069, 0.065), flat('#914433'));
  ellipsoid(head, surface(0, -0.174, 0.036), V(0.092, 0.056, 0.059), pink);
  return {
    head,
    skull,
    update: (x: number, y: number, shut: number, soft: number, t: number) => {
      for (const side of sides) side(x, y, shut, soft, t);
    },
  };
}
