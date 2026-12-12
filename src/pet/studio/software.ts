import * as T from 'three';

// The studio has an orthographic camera, opaque indexed meshes, static colour
// maps and a few screen-facing badges. No WebGL settings need to be changed
// if the host blocks hardware rendering.
type Surface = T.MeshBasicMaterial | T.MeshStandardMaterial | T.MeshLambertMaterial;
export function createSoftware(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D unavailable');
  const ctx = context;
  // Sample sRGB maps in linear light and encode only the visible fragments.
  const colorSpace = new T.Color();
  const linear = Float32Array.from(
    { length: 256 },
    (_, i) => colorSpace.setScalar(i / 255).convertSRGBToLinear().r,
  );
  const srgb = Uint8ClampedArray.from(
    { length: 4097 },
    (_, i) => 255 * colorSpace.setScalar(i / 4096).convertLinearToSRGB().r,
  );
  const textures = new Map<T.Texture, ImageData>();
  const projection = new T.Matrix4(),
    transform = new T.Matrix4(),
    normalTransform = new T.Matrix3();
  const vertex = new T.Vector3(),
    normal = new T.Vector3();
  let frame = ctx.createImageData(canvas.width, canvas.height);
  let depth = new Float32Array(canvas.width * canvas.height);
  let points = new Float64Array(0);
  const sun = new T.Vector3(-4, 8, 5).normalize();
  const bounce = new T.Vector3(3, 2, -4).normalize();
  const badges: T.Sprite[] = [];

  function setSize(width: number, height: number, updateStyle = true) {
    canvas.width = width;
    canvas.height = height;
    if (updateStyle) {
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
    }
    frame = ctx.createImageData(width, height);
    depth = new Float32Array(width * height);
  }

  function read(texture: T.Texture) {
    let image = textures.get(texture);
    if (!image) {
      const source = texture.image as HTMLCanvasElement;
      image = source.getContext('2d')!.getImageData(0, 0, source.width, source.height);
      textures.set(texture, image);
    }
    return image;
  }

  function mesh(o: T.Mesh<T.BufferGeometry, Surface>) {
    const geometry = o.geometry;
    const indices = geometry.index!.array;
    const { width: w, height: h, data: rgba } = frame;
    const { position, normal: n, color, uv } = geometry.attributes;
    if (!position) return;
    const mat = o.material;
    const texture = mat.map ? read(mat.map) : undefined;
    const lit = !(mat instanceof T.MeshBasicMaterial);
    const backside = mat.side === T.BackSide;
    transform.multiplyMatrices(projection, o.matrixWorld);
    if (lit) normalTransform.getNormalMatrix(o.matrixWorld);
    // Reuse space for projected x,y,z, linear RGB and texture coordinates.
    if (points.length < position.count * 8) points = new Float64Array(position.count * 8);
    const p = points;
    for (let i = 0; i < position.count; i++) {
      const a = i * 8;
      vertex.fromBufferAttribute(position, i).applyMatrix4(transform);
      p[a] = w * 0.5 * (1 + vertex.x) - 0.5;
      p[a + 1] = h * 0.5 * (1 - vertex.y) - 0.5;
      p[a + 2] = vertex.z;
      let { r, g, b } = mat.color;
      if (color) {
        r *= color.getX(i);
        g *= color.getY(i);
        b *= color.getZ(i);
      }
      if (lit && n) {
        normal.fromBufferAttribute(n, i).applyNormalMatrix(normalTransform);
        if (backside) normal.negate();
        // Approximate the studio's two warm lights and hemisphere diffuse term.
        const key = (Math.max(0, normal.dot(sun)) * 1.7) / Math.PI;
        const fill = (Math.max(0, normal.dot(bounce)) * 0.54) / Math.PI;
        r *= 0.715 + key + fill;
        g *= 0.615 + 0.088 * normal.y + 0.915 * key + 0.846 * fill;
        b *= 0.595 + 0.075 * normal.y + 0.81 * key + 0.723 * fill;
      }
      p[a + 3] = r;
      p[a + 4] = g;
      p[a + 5] = b;
      if (texture && uv) {
        p[a + 6] = uv.getX(i) * (texture.width - 1) + 0.5;
        p[a + 7] = (1 - uv.getY(i)) * (texture.height - 1) + 0.5;
      }
    }
    for (let k = 0; k < indices.length; k += 3) {
      const a = indices[k]! * 8,
        b = indices[k + 1]! * 8,
        c = indices[k + 2]! * 8;
      const ax = p[a]!,
        ay = p[a + 1]!,
        bx = p[b]!,
        by = p[b + 1]!,
        cx = p[c]!,
        cy = p[c + 1]!;
      const u = bx - ax,
        v = by - ay,
        s = cx - ax,
        t = cy - ay;
      const det = u * t - v * s;
      if (backside ? det <= 0 : det >= 0) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx)));
      const x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx)));
      if (x0 > x1) continue;
      const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy)));
      const y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const j = ((x - ax) * t - (y - ay) * s) / det;
          const l = ((y - ay) * u - (x - ax) * v) / det;
          const i = 1 - j - l;
          if (i < -1e-7 || j < -1e-7 || l < -1e-7) continue;
          const pixel = w * y + x;
          const z = p[a + 2]! * i + p[b + 2]! * j + p[c + 2]! * l;
          if (z > depth[pixel]!) continue;
          depth[pixel] = z;
          let sample = 0;
          if (texture) {
            const mx = (p[a + 6]! * i + p[b + 6]! * j + p[c + 6]! * l) | 0;
            const my = (p[a + 7]! * i + p[b + 7]! * j + p[c + 7]! * l) | 0;
            sample = (my * texture.width + mx) * 4;
          }
          for (let q = 0; q < 3; q++) {
            const value = p[a + 3 + q]! * i + p[b + 3 + q]! * j + p[c + 3 + q]! * l;
            const texel = texture ? linear[texture.data[sample + q]!]! : 1;
            rgba[pixel * 4 + q] = srgb[Math.min(4096, (value * texel * 4096 + 0.5) | 0)]!;
          }
          rgba[pixel * 4 + 3] = 255;
        }
    }
  }

  function render(scene: T.Scene, camera: T.OrthographicCamera) {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frame.data.fill(0);
    depth.fill(Infinity);
    badges.length = 0;
    scene.traverseVisible((o) => {
      if (o instanceof T.Mesh) mesh(o);
      if (o instanceof T.Sprite) badges.push(o);
    });
    ctx.putImageData(frame, 0, 0);
    const { width, height } = frame;
    for (const sprite of badges) {
      const mat = sprite.material;
      if (!mat.map) continue;
      vertex.setFromMatrixPosition(sprite.matrixWorld).applyMatrix4(projection);
      const side = (width * sprite.scale.x * camera.zoom) / (camera.right - camera.left);
      ctx.globalAlpha = mat.opacity;
      ctx.drawImage(
        mat.map.image as HTMLCanvasElement,
        (width * (1 + vertex.x) - side) / 2,
        (height * (1 - vertex.y) - side) / 2,
        side,
        side,
      );
    }
    ctx.globalAlpha = 1;
  }
  function dispose() {
    textures.clear();
    badges.length = 0;
    points = new Float64Array(0);
    setSize(1, 1, false);
  }
  return { render, setSize, dispose };
}
