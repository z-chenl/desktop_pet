import * as T from 'three';

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const ink = '#633928',
  cream = '#fff5df',
  ginger = '#f69b46',
  copper = '#cb5e24';
export const flat = (color: string) => new T.MeshBasicMaterial({ color });
export const satin = (color: string, map: T.Texture | null = null) =>
  new T.MeshStandardMaterial({ color, map, roughness: 0.79 });
export type Parent = T.Object3D;

// Shared contour pass. Only the back of the slightly larger surface is visible.
const rim = new T.MeshBasicMaterial({ color: ink, side: T.BackSide });
export function mesh(parent: Parent, geometry: T.BufferGeometry, material: T.Material, line = 0) {
  const m = new T.Mesh(geometry, material);
  parent.add(m);
  if (line) {
    const border = new T.Mesh(geometry, rim);
    border.scale.setScalar(1 + line);
    m.add(border);
  }
  return m;
}
export function ellipsoid(
  parent: Parent,
  p: T.Vector3,
  size: T.Vector3,
  material: T.Material,
  line = 0,
) {
  const m = mesh(parent, new T.SphereGeometry(1, 36, 24), material, line);
  m.position.copy(p);
  m.scale.copy(size);
  return m;
}
export function filament(parent: Parent, points: T.Vector3[], r: number, material: T.Material) {
  const path = new T.CatmullRomCurve3(points);
  return mesh(parent, new T.TubeGeometry(path, 16, r, 7, false), material);
}
export function paint(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// A surface made from horizontal rings. The seam is on the back. Body and
// head share the same coordinate convention for fur and attachment points.
export function rings(sides: number, rows: number) {
  const geometry = new T.BufferGeometry();
  const xyz = new T.BufferAttribute(new Float32Array((sides + 1) * (rows + 1) * 3), 3);
  const uv = new T.BufferAttribute(new Float32Array(xyz.count * 2), 2);
  const triangles: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= sides; i++) {
      const p = j * (sides + 1) + i;
      uv.setXY(p, i / sides, j / rows);
      if (i < sides && j < rows)
        triangles.push(p, p + 1, p + sides + 1, p + 1, p + sides + 2, p + sides + 1);
    }
  geometry.setIndex(triangles);
  geometry.setAttribute('position', xyz);
  geometry.setAttribute('uv', uv);
  function finish() {
    xyz.needsUpdate = true;
    geometry.computeVertexNormals();
    const normals = geometry.getAttribute('normal');
    const tmp = V();
    for (let q = 0; q < xyz.count; q += sides + 1) {
      tmp
        .set(
          normals.getX(q) + normals.getX(q + sides),
          normals.getY(q) + normals.getY(q + sides),
          normals.getZ(q) + normals.getZ(q + sides),
        )
        .normalize();
      for (const i of [q, q + sides]) normals.setXYZ(i, tmp.x, tmp.y, tmp.z);
    }
    geometry.computeBoundingSphere();
  }
  return { geometry, xyz, uv, finish };
}

export function sculpt(
  parent: Parent,
  mat: T.Material,
  profile: (h: number) => [number, number, number, number],
  line = 0.014,
) {
  const n = 72,
    m = 48;
  const { geometry, xyz, uv, finish } = rings(n, m);
  for (let j = 0; j <= m; j++) {
    const h = Math.sin(Math.PI * (j / m - 0.5));
    const [x, y, rx, rz] = profile(h);
    for (let i = 0; i <= n; i++) {
      const a = (i / n - 0.5) * Math.PI * 2;
      const p = j * (n + 1) + i;
      xyz.setXYZ(p, x + Math.sin(a) * rx, y, Math.cos(a) * rz);
      uv.setY(p, h * 0.5 + 0.5);
    }
  }
  finish();
  return mesh(parent, geometry, mat, line);
}

// A single flexible volume from the shoulder through the cuff or tail tip.
// Transport the cross-section along the curve so the markings cannot twist
// when a paw crosses the vertical axis.
export function sleeve(parent: Parent, mat: T.Material, outline = 0.017) {
  const sides = 20,
    rows = 32;
  const { geometry, xyz, finish } = rings(sides, rows);
  const m = mesh(parent, geometry, mat);
  const outer = mesh(parent, geometry.clone(), rim);
  const outerXYZ = outer.geometry.getAttribute('position');
  const pos = V(),
    axis = V(),
    across = V(),
    other = V(),
    normal = V();
  const path = new T.CubicBezierCurve3();
  const cos = Array.from({ length: sides + 1 }, (_, i) => Math.cos((2 * Math.PI * i) / sides));
  const sin = cos.map((_, i) => Math.sin((2 * Math.PI * i) / sides));
  return (
    a: T.Vector3,
    b: T.Vector3,
    c: T.Vector3,
    d: T.Vector3,
    radius: (t: number) => number,
  ) => {
    path.v0.copy(a);
    path.v1.copy(b);
    path.v2.copy(c);
    path.v3.copy(d);
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      path.getPoint(t, pos);
      path.getTangent(t, axis);
      if (!i) across.set(0, 0, 1);
      if (Math.abs(across.dot(axis)) > 0.999) across.set(1, 0, 0);
      other.crossVectors(axis, across).normalize();
      across.crossVectors(other, axis).normalize();
      const r = radius(t);
      for (let j = 0; j <= sides; j++) {
        const k = i * (sides + 1) + j;
        normal.copy(across).multiplyScalar(cos[j]!).addScaledVector(other, sin[j]!);
        xyz.setXYZ(k, pos.x + r * normal.x, pos.y + r * normal.y, pos.z + r * normal.z);
        const q = r + outline * Math.min(1, r * 30);
        outerXYZ.setXYZ(k, pos.x + q * normal.x, pos.y + q * normal.y, pos.z + q * normal.z);
      }
    }
    finish();
    outerXYZ.needsUpdate = true;
    outer.geometry.computeBoundingSphere();
    m.frustumCulled = outer.frustumCulled = false;
  };
}
