import { createSoftware } from './software.ts';
import * as T from 'three';
import { createDesk } from './desk.ts';
import { makeTabby } from './model.ts';
import { paint } from './sculpt.ts';
import { fade, keyboard, type StudioInput } from './choreography.ts';

const side = 6.5,
  center = 1.82;
function badge(text: string) {
  const texture = paint(128, 128, (c) => {
    if (text === 'heart') {
      c.fillStyle = '#ff725f';
      c.strokeStyle = '#87392a';
      c.lineWidth = 5;
      const heart = new Path2D('M64 111 Q4 69 10 39 Q15 1 64 28 Q110 0 118 41 Q124 71 64 111Z');
      c.fill(heart);
      c.stroke(heart);
      c.fillStyle = '#ffd6ae';
      c.beginPath();
      c.ellipse(34, 35, 9, 5, -0.59, 0, Math.PI * 2);
      c.fill();
      return;
    }
    c.shadowColor = '#53260551';
    c.shadowBlur = 8;
    c.shadowOffsetY = 6;
    c.fillStyle = '#fffbef';
    c.beginPath();
    c.roundRect(11, 9, 106, 103, 22);
    c.fill();
    c.shadowColor = 'transparent';
    c.lineWidth = 3;
    c.strokeStyle = '#e4ccad';
    c.stroke();
    c.fillStyle = '#482e28';
    c.font = 'bold 62px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text === 'Space' ? '␣' : text.length > 1 ? '•' : text, 64, 64);
  });
  return texture;
}

export function createStudio(canvas: HTMLCanvasElement, software = false) {
  const options = { antialias: true, alpha: true, preserveDrawingBuffer: true };
  const context = software
    ? null
    : (canvas.getContext('webgl2', options) as WebGL2RenderingContext | null);
  const renderer = context
    ? new T.WebGLRenderer({ canvas, context, ...options })
    : createSoftware(canvas);
  if (renderer instanceof T.WebGLRenderer) renderer.setClearColor(0, 0);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-side / 2, side / 2, side / 2, -side / 2, 0.05, 60);
  camera.position.set(0, center + 5, 12);
  camera.lookAt(0, center, 0);
  const sky = new T.HemisphereLight(0xfffcf8, 0xffe0dd, 2.25);
  const sun = new T.DirectionalLight(0xfff5e8, 1.7);
  sun.position.set(-4, 8, 5);
  const bounce = new T.DirectionalLight(0xffeddd, 0.54);
  bounce.position.set(3, 2, -4);
  scene.add(sky, sun, bounce);
  const desk = createDesk();
  scene.add(desk.group);
  const kitty = makeTabby(scene);
  const labels = new Map<string, T.Texture>();
  const chips = Array.from({ length: 6 }, () => {
    const m = new T.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false });
    const sprite = new T.Sprite(m);
    sprite.renderOrder = 5;
    scene.add(sprite);
    return sprite;
  });
  let used = 0;
  function place(label: string, x: number, y: number, z: number, size: number, opacity: number) {
    const s = chips[used++];
    if (!s || opacity < 0.01) return;
    if (!labels.has(label)) labels.set(label, badge(label));
    s.material.map = labels.get(label)!;
    s.material.opacity = opacity;
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    s.visible = true;
  }
  function draw(input: StudioInput) {
    const impact = keyboard(desk.keys, input.strokes, input.time);
    const d = kitty.animate(input, impact);
    desk.update(input.time, impact.pressures, d.mouseX, d.mouseZ, input.click);
    desk.group.visible = !input.playing && d.up < 0.97;
    desk.group.scale.setScalar(1 - d.up);
    used = 0;
    for (const s of chips) s.visible = false;
    if (desk.group.visible)
      for (const { key, age } of impact.tags.slice(-5)) {
        const k = age / 540;
        place(
          key.id,
          key.x + 0.08 * Math.sin(k * 5),
          key.y + 0.53 + 1.12 * k,
          key.z + 0.14,
          0.65 - 0.07 * k,
          fade(k, 0, 0.09) * (1 - fade(k, 0.48, 1)),
        );
      }
    if (input.pet > 0.05)
      place(
        'heart',
        d.skullX + 1.47,
        d.chin + 0.49 + 0.105 * Math.sin(d.clock * 4),
        0.45,
        0.45 + 0.08 * input.pet,
        input.pet,
      );
    renderer.render(scene, camera);
  }
  const ray = new T.Raycaster();
  function pick(u: number, v: number) {
    ray.setFromCamera(new T.Vector2(2 * u - 1, 1 - 2 * v), camera);
    const hit = ray.intersectObjects(
      desk.group.visible ? [kitty.cat, desk.group] : [kitty.cat],
      true,
    )[0];
    if (!hit) return;
    for (let o: T.Object3D | null = hit.object; o; o = o.parent) {
      if (desk.group.visible && u < 0.21 && v > 0.772 && v < 0.916) return 'mouse';
      if (o === kitty.head) return 'head';
      if (o === desk.group) {
        if (hit.point.x < -1.91) return 'mouse';
        const distance = (k: { x: number; z: number }) =>
          (k.x - hit.point.x) ** 2 + (k.z - hit.point.z) ** 2;
        return desk.keys.reduce((a, b) => (distance(a) < distance(b) ? a : b)).id;
      }
    }
    return 'body';
  }
  function dispose() {
    const materials = new Set<T.Material>();
    const meshes = new Set<T.BufferGeometry>();
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Sprite) {
        meshes.add(o.geometry);
        for (const m of [o.material].flat()) materials.add(m);
      }
    });
    for (const g of meshes) g.dispose();
    for (const m of materials) {
      if ('map' in m && m.map instanceof T.Texture) m.map.dispose();
      m.dispose();
    }
    for (const tex of labels.values()) tex.dispose();
    renderer.dispose();
  }
  function resize(size: number) {
    if (canvas.width !== size) renderer.setSize(size, size, false);
  }
  return { draw, pick, dispose, resize, mode: context ? 'webgl' : 'software' };
}
