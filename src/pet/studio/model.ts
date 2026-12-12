import * as T from 'three';
import { sculpt, satin, ellipsoid, sleeve, cream, ginger, V } from './sculpt.ts';
import { banded, bodyCoat } from './coat.ts';
import { portrait } from './portrait.ts';
import { dynamics, keyboard, fade, type StudioInput } from './choreography.ts';

const cap = (t: number) => Math.sqrt(Math.max(0, 1 - t * t));
export function makeTabby(scene: T.Scene) {
  const cat = new T.Group();
  scene.add(cat);
  const torso = sculpt(
    cat,
    bodyCoat(),
    (h) => {
      const half = cap(h) * (1 - 0.23 * h);
      return [0, 1.55 * h, 1.119 * half, 0.865 * half];
    },
    0.016,
  );
  const face = portrait(cat);
  const mitten = satin(cream);
  const honey = satin(ginger);
  const sleeveCoat = banded();
  const tip = ellipsoid(cat, V(), V(0.169, 0.169, 0.169), satin('#cb5e24'), 0.08);
  const swingTail = sleeve(cat, banded(true), 0.021);
  const arms = [-1, 1].map((side) => {
    const leg = ellipsoid(cat, V(), V(0.335, 0.46, 0.33), honey, 0.035);
    const foot = ellipsoid(cat, V(), V(0.304, 0.21, 0.345), mitten, 0.053);
    const foreleg = sleeve(cat, sleeveCoat, 0.017);
    const paw = ellipsoid(cat, V(), V(0.291, 0.207, 0.285), mitten, 0.053);
    return { side, leg, foot, foreleg, paw };
  });
  function animate(input: StudioInput, switches: ReturnType<typeof keyboard>) {
    const { pet, sleep, pose, time, elapsed = 0 } = input;
    const d = dynamics(input);
    const {
      up,
      loose,
      squash,
      reach,
      curl,
      wave,
      step,
      stretch,
      retreat,
      mouse,
      mouseX,
      mouseZ,
      breath,
      sway,
      torsoX,
      lift,
      chin,
      skullX,
      gazeX,
      gazeY,
      shut,
      clock: t,
    } = d;
    const keyBeat = Math.max(...switches.pressures.values(), 0);
    const keyLook = Math.max(
      0,
      ...input.strokes.map((s) => fade(time - s.at, 0, 119) * (1 - fade(time - s.at, 248, 633))),
    );
    const forward = keyLook * 0.15;
    torso.position.set(
      torsoX * 0.71,
      1.62 + breath + 0.6 * lift - 0.69 * sleep - 0.18 * squash,
      0.005 + forward - 0.15 * up,
    );
    torso.scale.set(
      1 + 0.109 * sleep + 0.05 * squash - 0.105 * up,
      1 - 0.44 * sleep + 0.13 * up - 0.1 * squash + breath * 0.4,
      1 + 0.12 * sleep,
    );
    torso.rotation.set(
      0.087 + forward - 0.16 * retreat,
      -0.13 * mouse,
      0.278 * mouse + 0.121 * reach - 0.142 * sway,
    );
    face.head.position.set(
      skullX,
      chin - 0.048 * keyBeat - 0.133 * keyLook,
      0.225 + 0.48 * sleep + forward + 0.21 * pet - 0.2 * retreat,
    );
    face.head.rotation.order = 'YXZ';
    face.head.rotation.set(
      -0.36 + 0.17 * gazeY + 0.21 * keyLook + 0.12 * sleep + 0.14 * reach - 0.14 * retreat,
      0.335 * gazeX - 0.115 * mouse - 0.115 * reach,
      0.087 * mouse -
        0.075 * gazeX +
        0.115 * pet * Math.sin(t * 3.1) -
        0.076 * sleep +
        0.078 * wave,
    );
    face.update(gazeX, gazeY + 0.5 * keyLook, shut, Math.max(sleep, pet, retreat), t);
    // Stable base, independently moving, rounded tail tip.
    const tailWave = Math.sin(t * 2.26) * 0.17 + Math.sin(t * 3.4) * 0.052;
    const end = V(
      2.53 + 0.15 * Math.sin(t * 1.75) + sway * 0.54 - 0.2 * sleep,
      1.1 + tailWave + 0.38 * pet - 0.69 * sleep - 0.46 * up + 0.14 * wave,
      -0.575,
    );
    tip.position.copy(end);
    swingTail(
      V(0.68 + torsoX * 0.3, 0.57 + lift * 0.64, -0.296),
      V(2.14 + sway, 0.08 - 0.49 * loose, -0.32),
      V(1.58 + tailWave, 1.13 + tailWave + 0.3 * pet - 0.85 * up - 0.61 * sleep, -0.74),
      end,
      (p) => 0.193 * (1 - 0.13 * p),
    );
    for (const { side, leg, foot, foreleg, paw } of arms) {
      const left = side < 0;
      const swing = Math.sin(t * 4.4 + side * 1.74);
      const stride = step * Math.sin(elapsed * 0.011 + side * 1.57);
      const fx = side * (0.667 + 0.132 * sleep - 0.18 * loose) + sway * 1.2 + 0.111 * loose * swing;
      foot.position.set(
        fx,
        0.208 + lift - 0.762 * loose + 0.1 * loose * swing + 0.19 * Math.max(0, stride),
        0.554 + 0.27 * stride + 0.105 * sleep - 0.45 * loose,
      );
      foot.rotation.set(
        0.045 + 0.47 * loose + 0.1 * swing * loose,
        side * 0.23,
        0.126 * loose * swing,
      );
      leg.position.copy(foot.position).add(V(0, 0.46 + 0.27 * loose, -0.4 + 0.254 * loose));
      leg.scale.y = 0.46 + 0.32 * loose;
      leg.rotation.x = -0.18 + 0.161 * loose;
      const shoulder = V(
        torsoX * 1.1 + side * (0.531 - 0.072 * sleep),
        2.53 + breath + 0.415 * lift - 1.49 * sleep - 0.19 * squash - side * 0.147 * mouse,
        0.393 + forward,
      );
      const aim = V(
        torsoX * 0.36 + side * 0.81,
        0.839 + breath + 0.059 * Math.sin(t * 3 + side),
        1.049,
      );
      const key = left ? switches.left : switches.right;
      if (key && !input.playing) {
        aim.lerp(V(key.x, key.y, key.z), Math.min(1, key.amount + key.back));
        aim.y += key.bounce;
      }
      if (left) aim.lerp(V(-2.42 + mouseX, 0.474 - input.click * 0.03, 1.55 + mouseZ), mouse);
      else aim.lerp(V(0.742, 1.17 + breath, 1.12), mouse);
      aim.lerp(V(side * 0.565, 0.4, 0.941), sleep);
      aim.lerp(V(side * 0.73, 0.48, 1.32), stretch);
      aim.lerp(V(side * 0.625, 0.41 + 0.24 * Math.max(0, -stride), 0.878 - 0.31 * stride), step);
      if (!left) {
        aim.lerp(V(0.087, 2.045 + 0.125 * Math.cos(elapsed * 0.0114), 1.24), curl);
        aim.lerp(V(1.394 + 0.12 * Math.sin(t * 12), 2.72 + 0.095 * Math.cos(t * 12), 0.95), wave);
      }
      if (input.playing) {
        aim.lerp(V(side * 0.7, 0.24, 0.862), 0.84);
        if (left) {
          aim.lerp(V(-2.3, 0.47, 1.46), reach);
          aim.y += 0.64 * Math.sin(Math.PI * reach);
        }
      }
      aim.lerp(
        V(
          shoulder.x + side * 0.105 + 1.24 * sway + 0.074 * swing,
          1.08 + 0.195 * swing,
          0.565 + 0.062 * swing,
        ),
        up,
      );
      const elbow = V(shoulder.x + side * (0.239 + 0.08 * up), shoulder.y - 0.687, 1.034 + forward);
      const wrist = V(aim.x - side * 0.183, aim.y + 0.392, aim.z - 0.145);
      if (!left) {
        elbow.y += 0.72 * wave;
        wrist.y -= 0.82 * wave;
      }
      const cuff = aim.clone().lerp(wrist, 0.056);
      foreleg(
        shoulder,
        elbow,
        wrist,
        cuff,
        (p) => (0.266 - 0.082 * p + 0.05 * Math.pow(p, 6)) * cap(Math.max(0, 1 - p / 0.128)),
      );
      paw.position.copy(aim);
      paw.rotation.set(0.023 + 0.46 * up, side * 0.16, 0.124 * side * mouse + 0.214 * side * wave);
    }
    return d;
  }
  return { animate, head: face.head, cat };
}
