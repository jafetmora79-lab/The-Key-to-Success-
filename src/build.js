// Helpers for building models in code: materials, merging, chamfered extrusions, textures.
import * as THREE from '../vendor/three.module.js';
import { weather } from './pixel.js';

const mats = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) {
    const { cast, wear = {}, ...rest } = opts;
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, flatShading: true, ...rest });
    weather(m, cast ? { cell: 0.0018, grain: 0.8, ...wear } : wear);
    mats.set(key, m);
  }
  return mats.get(key);
}
// Brushed grain, worked out in the shader from the model's own coordinates: fine streaks along x that tint the metal,
// vary its sheen and tip the normal a little, so a flat face catches the light in lines and not as one grey slab.
// fine: streaks per modelling unit. chain: an earlier onBeforeCompile to keep.
export function brushed(m, fine = 2.2, strength = 1, chain) {
  m.onBeforeCompile = (s) => {
    chain?.(s);
    s.vertexShader = `varying vec3 vGrain;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = position;');
    s.fragmentShader = `varying vec3 vGrain;
      float gHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float gNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y); }
      ${s.fragmentShader}`
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 vG = floor(vGrain * 9.0) / 9.0;
        vec2 gp = vec2(vG.x * ${(fine * 0.05).toFixed(4)}, (vG.y + vG.z * 0.83) * ${fine.toFixed(3)});
        float grain = (gNoise(gp) * 0.5 + gNoise(gp * vec2(1.7, 3.1)) * 0.5 - 0.5) * ${strength.toFixed(2)};
        grain *= 1.0 - smoothstep(0.35, 1.1, length(fwidth(vGrain)) * 6.0); // no shimmer from afar
        float smudge = gNoise(vG.xy * ${(fine * 0.07).toFixed(4)} + 9.0) - 0.5;
        diffuseColor.rgb *= 1.0 + grain * 0.085 + smudge * 0.03;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + grain * 0.13 + smudge * 0.12, 0.08, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + vec3(0.0, grain * 0.07, 0.0));');
  };
  m.customProgramCacheKey = () => `brushed${fine}/${strength}/${!!chain}`;
  return m;
}
const STEEL = { cell: 0.0014, grain: 0.55, rust: 0.28 };
export const metal = (color, roughness = 0.38, wear) => mat(color, { metalness: 0.78, roughness, wear: { ...STEEL, ...wear } });
export const smoothMetal = (color, roughness = 0.3, wear) => mat(color, { metalness: 0.78, roughness, flatShading: false, wear: { ...STEEL, rust: 0.18, ...wear } });
// Painted sheet or cast iron, knocked about: chips show what is underneath
export const painted = (color, under = 0x6d7278, { chip = 0.55, rust = 0.25, cell = 0.0018, ...rest } = {}) => mat(color, { metalness: 0.25, roughness: 0.62, wear: { cell, grain: 0.7, chip, under, rust }, ...rest });

// Soft dark pools where things stand on a surface: cheap ambient occlusion, all in one draw call per batch.
// spots: [x, y, z, width, depth, strength?]. wall: lay them upright instead of flat.
let blob;
export function contactShadows(parent, spots, { wall = false, opacity = wall ? 0.26 : 0.5 } = {}) {
  blob ??= canvasTexture(64, 64, (g) => {
    const px = g.createImageData?.(64, 64);
    if (!px?.data) return;
    const edge = (v) => { const t = Math.min(1, (1 - Math.abs(v / 31.5 - 1)) / 0.42); return t * t * (3 - 2 * t); };
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) px.data.set([255, 255, 255, 255 * edge(x) * edge(y)], (y * 64 + x) * 4);
    g.putImageData(px, 0, 0);
  });
  const geo = new THREE.PlaneGeometry(1, 1);
  if (!wall) geo.rotateX(-Math.PI / 2);
  const mesh = instanced(parent, geo, new THREE.MeshBasicMaterial({ map: blob, color: 0x050507, transparent: true, opacity, depthWrite: false, toneMapped: false }),
    spots.map(([x, y, z, w, d]) => ({ p: [x, y, z], s: wall ? [w, d, 1] : [w, 1, d] })), false);
  mesh.renderOrder = -1;
  return mesh;
}
export const unseen = new THREE.MeshBasicMaterial({ visible: false });

export function add(parent, geo, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = shadow;
  parent.add(m);
  return m;
}
export const box = (parent, w, h, d, material, x, y, z, shadow) =>
  add(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z, shadow);
export const cyl = (parent, r1, r2, h, seg, material, x, y, z, shadow) =>
  add(parent, new THREE.CylinderGeometry(r1, r2, h, seg), material, x, y, z, shadow);
// Cylinder lying along an axis ('x' or 'z')
export function rod(parent, r1, r2, h, seg, material, x, y, z, axis = 'z') {
  const m = cyl(parent, r1, r2, h, seg, material, x, y, z);
  if (axis === 'z') m.rotation.x = Math.PI / 2; else if (axis === 'x') m.rotation.z = -Math.PI / 2;
  return m;
}

// Chamfered slab: a polygon extruded with a small bevel. plane says where the polygon lives:
// 'xy' extrudes along z, 'zy' (a side profile, points are [z, y]) along x, 'xz' (a footprint) along y.
export function slab(parent, points, depth, material, { plane = 'xy', bevel = 1, round = 1, at = [0, 0, 0], holes = [] } = {}) {
  const shape = points instanceof THREE.Shape ? points : new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) shape.holes.push(h instanceof THREE.Path ? h : new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: round, curveSegments: 12,
  });
  g.translate(0, 0, bevel - depth / 2);
  if (plane === 'zy') g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)));
  if (plane === 'xz') g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)));
  return add(parent, g, material, ...at);
}
export function slotPath(x, y, w, h) { // rounded slot, as a hole
  const r = Math.min(w, h) / 2 - 1e-4, p = new THREE.Path();
  const a = w / 2 - r, b = h / 2 - r;
  p.absarc(x + a, y + b, r, 0, Math.PI / 2); p.absarc(x - a, y + b, r, Math.PI / 2, Math.PI);
  p.absarc(x - a, y - b, r, Math.PI, Math.PI * 1.5); p.absarc(x + a, y - b, r, Math.PI * 1.5, Math.PI * 2);
  p.closePath();
  return p;
}

// Concatenate geometries (position, normal, uv), each with its own matrix.
export function mergeGeometries(list) {
  const parts = list.map(({ geo, matrix }) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) {
      g.applyMatrix4(matrix);
      if (matrix.determinant() < 0) for (const a of Object.values(g.attributes)) {
        for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) {
          const t = a.array[(i + 1) * a.itemSize + k];
          a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k];
          a.array[(i + 2) * a.itemSize + k] = t;
        }
      }
    }
    return g;
  });
  const total = parts.reduce((s, g) => s + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const arr = new Float32Array(total * size);
    let o = 0;
    for (const g of parts) { if (g.attributes[name]) arr.set(g.attributes[name].array, o); o += g.attributes.position.count * size; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  parts.forEach((g) => g.dispose());
  return out;
}

// Collapse a finished static group into one mesh per material. Objects flagged userData.live keep their own node
// and are baked separately, so moving parts still move.
export function bake(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert();
  const buckets = new Map(), keep = [], drop = [];
  const visit = (o) => {
    if (o !== group && o.userData.live) { keep.push(o); return; }
    if (o !== group && (o.isInstancedMesh || o.isLight || (o.isMesh && (o.material.transparent || o.material === unseen || o.userData.keep)))) { keep.push(o); return; }
    if (o.isMesh && o !== group) {
      const k = o.material.uuid + o.castShadow;
      if (!buckets.has(k)) buckets.set(k, { material: o.material, shadow: o.castShadow, list: [] });
      buckets.get(k).list.push({ geo: o.geometry, matrix: inv.clone().multiply(o.matrixWorld) });
      drop.push(o);
    }
    [...o.children].forEach(visit);
  };
  visit(group);
  keep.forEach((o) => group.attach(o));
  drop.forEach((o) => o.removeFromParent());
  [...group.children].forEach((c) => { if (!keep.includes(c)) c.removeFromParent(); });
  for (const b of buckets.values()) add(group, mergeGeometries(b.list), b.material, 0, 0, 0, b.shadow);
  drop.forEach((o) => o.geometry.dispose());
  keep.filter((o) => o.userData.live && o.isGroup).forEach(bake);
  return group;
}

// Many copies of one shape in a single draw call. items: {p, r?, s?, c?}
export function instanced(parent, geo, material, items, shadow = true) {
  const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, items.length));
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  items.forEach((it, i) => {
    o.position.set(...it.p);
    o.rotation.set(...(it.r || [0, 0, 0]));
    if (Array.isArray(it.s)) o.scale.set(...it.s); else o.scale.setScalar(it.s ?? 1);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    if (it.c !== undefined) mesh.setColorAt(i, c.set(it.c));
  });
  mesh.count = items.length;
  mesh.castShadow = mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

export function canvasTexture(w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

export function sign(parent, w, h, lines, { bg = '#fff6df', fg = '#a3282c', border, px } = {}, x = 0, y = 0, z = 0) {
  const pw = px || (w / h > 5 ? 256 : 128), ph = Math.round((pw * h) / w);
  const map = canvasTexture(pw, ph, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, pw, ph);
    if (border) { g.strokeStyle = border; const b = ph * 0.09; g.lineWidth = b; g.strokeRect(b / 2, b / 2, pw - b, ph - b); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const total = lines.reduce((s, l) => s + l[1], 0);
    let yy = (ph - total * ph) / 2;
    for (const [text, size, color] of lines) {
      g.fillStyle = color || fg;
      g.font = `${size * ph * 0.95}px "Silkscreen", "Courier New", monospace`;
      g.fillText(text, pw / 2, yy + (size * ph) / 2, pw * 0.88);
      yy += size * ph;
    }
  });
  const m = add(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), x, y, z, false);
  m.receiveShadow = true;
  return m;
}

// Measured size of an object in world units
export function measure(obj) {
  return new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
}

export const pipe = (g, a, b, r, m, seg = 8) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), c = cyl(g, r, r, A.distanceTo(B), seg, m, ...A.clone().add(B).multiplyScalar(0.5)); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return c; };
