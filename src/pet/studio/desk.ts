import * as T from 'three';

const rows = [
  ['Escape', ...'1234567890', 'Backspace'],
  ['Tab', ...'QWERTYUIOP', '[', ']'],
  [...'ASDFGHJKL', ';', "'", 'Enter'],
  ['Shift', ...'ZXCVBNM,./', 'ArrowUp'],
  ['Ctrl', 'Alt', 'Space', 'ArrowLeft', 'ArrowDown', 'ArrowRight'],
];
const spans: Record<string, number> = {
  Backspace: 1.8,
  Tab: 1.4,
  Enter: 1.96,
  Shift: 1.92,
  Ctrl: 1.54,
  Alt: 1.4,
  Space: 6.53,
};
const clamp = (v: number) => Math.max(0, Math.min(1, v));

// A series of rounded-rectangle cross-sections, from the floor up. Each
// section can taper independently so the keycaps have a skirt and a bevel.
type Ring = [height: number, width: number, depth: number, radius: number, color: number];
class Mould {
  points: number[] = [];
  indices: number[] = [];
  colors: number[] = [];

  put(x: number, y: number, z: number, hex: number) {
    this.points.push(x, y, z);
    const { r, g, b } = new T.Color(hex);
    this.colors.push(r, g, b);
  }

  shell(x: number, z: number, layers: Ring[], slope = 0) {
    const count = 20;
    let first = 0;
    for (const [k, [h, w, d, r, color]] of layers.entries()) {
      first = this.points.length / 3;
      for (let i = 0; i < count; i++) {
        const corner = Math.floor(i / 5);
        const a = ((corner + (i % 5) / 4) * Math.PI) / 2;
        const dx = (corner === 0 || corner === 3 ? 1 : -1) * (w / 2 - r) + r * Math.cos(a);
        const dz = (corner < 2 ? 1 : -1) * (d / 2 - r) + r * Math.sin(a);
        this.put(x + dx, h - Math.min(h, slope) * dz, z + dz, color);
        if (k) {
          const u = first + i,
            v = first + ((i + 1) % count);
          this.indices.push(u - count, u, v, v, v - count, u - count);
        }
      }
    }
    const [h, , , , color] = layers.at(-1)!;
    this.put(x, h, z, color);
    for (let i = 0; i < count; i++)
      this.indices.push(first + count, first + ((i + 1) % count), first + i);
  }

  stroke(x: number, y: number, z: number, dx: number, dz: number) {
    const o = this.points.length / 3;
    const width = 0.012 / Math.hypot(dx, dz);
    for (const [u, v] of [
      [0, -1],
      [1, -1],
      [1, 1],
      [0, 1],
    ] as const) {
      const px = u * dx - v * dz * width,
        pz = u * dz + v * dx * width;
      this.put(x + px, y + 0.004 - 0.09 * pz, z + pz, 0x865a40);
    }
    this.indices.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }

  mesh() {
    const geo = new T.BufferGeometry();
    geo.setIndex(this.indices);
    geo.setAttribute('position', new T.Float32BufferAttribute(this.points, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    return new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true }));
  }
}

function keyboard() {
  const tray = new Mould();
  tray.shell(
    0.29,
    1.7,
    [
      [0, 4.27, 1.51, 0.14, 0x281d20],
      [0.034, 4.34, 1.55, 0.15, 0x39292a],
      [0.13, 4.32, 1.54, 0.15, 0x4c3530],
      [0.154, 4.27, 1.49, 0.13, 0x67493b],
      [0.154, 4.17, 1.41, 0.1, 0x43312f],
    ],
    0.061,
  );
  // Raised back rail behind the function row, with a warm inner reveal.
  tray.shell(0.29, 0.997, [
    [0.14, 4.15, 0.13, 0.06, 0x39292a],
    [0.313, 4.15, 0.13, 0.06, 0x543832],
    [0.322, 4.12, 0.107, 0.045, 0x89604b],
  ]);
  const caps = new Mould();
  const keys: { id: string; x: number; y: number; z: number }[] = [];
  const offsets = [0];
  const pitch = 0.27;
  for (const [j, row] of rows.entries()) {
    const z = 1.7 + (j - 2) * pitch;
    const y = 0.277 - (z - 1.7) * 0.09;
    const unit = 4.09 / row.reduce((s, id) => s + (spans[id] ?? 1), 0);
    let edge = 0.29 - 4.09 / 2;
    for (const id of row) {
      const step = unit * (spans[id] ?? 1);
      const x = edge + step / 2;
      const w = step - 0.019;
      const honey = id === 'Escape' || id === 'Enter' || id === 'ArrowRight';
      const face = honey ? 0xffbd50 : id.length === 1 || id === 'Space' ? 0xfffcf0 : 0xf3e3ca;
      caps.shell(
        x,
        z,
        [
          [y - 0.116, w, 0.25, 0.041, honey ? 0xad5c26 : 0xb59579],
          [y - 0.036, w - 0.014, 0.24, 0.042, honey ? 0xe88b2f : 0xc6a384],
          [y - 0.006, w - 0.046, 0.21, 0.039, honey ? 0xffda84 : 0xfff8ec],
          [y, w - 0.06, 0.199, 0.036, face],
        ],
        0.09,
      );
      // Sparse engraved legends stay legible when the pet is only 180 DIP.
      if (id === 'Enter' || id === 'Backspace') {
        caps.stroke(x - 0.07, y, z, 0.14, 0);
        caps.stroke(x - 0.07, y, z, 0.049, -0.057);
        caps.stroke(x - 0.07, y, z, 0.049, 0.057);
        if (id === 'Enter') caps.stroke(x + 0.06, y, z, 0, -0.068);
      } else if (id === 'Space') caps.stroke(x - 0.29, y, z, 0.58, 0);
      else if (id === 'F' || id === 'J') caps.stroke(x - 0.045, y, z + 0.04, 0.09, 0);
      else if (id.startsWith('Arrow')) {
        const a = (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].indexOf(id) * Math.PI) / 2;
        const c = Math.cos(a),
          s = Math.sin(a);
        for (const dz of [-0.059, 0.059])
          caps.stroke(x + 0.038 * c, y, z + 0.038 * s, -0.07 * c - dz * s, dz * c - 0.07 * s);
      }
      keys.push({ id, x, y, z });
      offsets.push(caps.points.length);
      edge += step;
    }
  }
  const keyMesh = caps.mesh();
  const position = keyMesh.geometry.getAttribute('position');
  const color = keyMesh.geometry.getAttribute('color');
  const depth = keys.map(() => 0);
  function pressKeys(pressed: ReadonlyMap<string, number>) {
    // One draw for the entire keybed. Rewrite only the moving key ranges
    // from their original values so repeated hits cannot accumulate drift.
    for (const [i, key] of keys.entries()) {
      const d = clamp(pressed.get(key.id) ?? 0);
      if (depth[i] === d) continue;
      depth[i] = d;
      for (let p = offsets[i]!; p < offsets[i + 1]!; p += 3) {
        position.array[p + 1] = caps.points[p + 1]! - 0.065 * d;
        color.array[p + 1] = caps.colors[p + 1]! * (1 - 0.62 * d);
        color.array[p + 2] = caps.colors[p + 2]! * (1 - 0.94 * d);
      }
      color.needsUpdate = position.needsUpdate = true;
    }
  }
  return { tray: tray.mesh(), keyMesh, keys, pressKeys };
}

export function createDesk() {
  const group = new T.Group();
  const mouse = new T.Group();
  const { tray, keyMesh, keys, pressKeys } = keyboard();
  const oval = new T.SphereGeometry(1, 32, 18);
  // Flatten the underside while retaining the dome over the scroll wheel.
  const pos = oval.getAttribute('position');
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0) pos.setY(i, pos.getY(i) * 0.57);
  oval.computeVertexNormals();
  function dome(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    outline = false,
  ) {
    const m = new T.Mesh(
      oval,
      new T.MeshLambertMaterial({ color, side: outline ? T.BackSide : T.FrontSide }),
    );
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    mouse.add(m);
    return m;
  }
  const brown = 0x543832;
  dome(0, 0.104, 0, 0.357, 0.182, 0.532, brown, true);
  const body = dome(0, 0.111, 0, 0.326, 0.156, 0.493, 0xfff8e5);
  dome(0, 0.249, 0.124, 0.048, 0.029, 0.13, brown);
  const wheel = dome(0, 0.27, 0.124, 0.032, 0.04, 0.092, 0xffb239);
  const groove = new T.CatmullRomCurve3(
    Array.from({ length: 8 }, (_, i) => {
      const angle = 0.36 + i * 0.17;
      return new T.Vector3(0, 0.111 + 0.156 * Math.cos(angle), 0.493 * Math.sin(angle));
    }),
  );
  mouse.add(
    new T.Mesh(
      new T.TubeGeometry(groove, 12, 0.01, 6, false),
      new T.MeshBasicMaterial({ color: 0x795744 }),
    ),
  );
  group.add(tray, keyMesh, mouse);
  const cream = body.material.color.clone(),
    hot = new T.Color(0xffc35b);
  function update(
    time: number,
    pressed: ReadonlyMap<string, number>,
    mouseX: number,
    mouseZ: number,
    press: number,
  ) {
    pressKeys(pressed);
    const d = clamp(press);
    mouse.position.set(-2.42 + mouseX, 0, 1.55 + mouseZ);
    mouse.rotation.y = 0.14 + mouseX * 0.26;
    mouse.scale.y = 1 - 0.1 * d;
    body.material.color.lerpColors(cream, hot, d * 0.68);
    wheel.rotation.x = 0.05 * Math.sin(time * 0.012) * d;
  }
  update(0, new Map(), 0, 0, 0);
  return { group, keys, update };
}
