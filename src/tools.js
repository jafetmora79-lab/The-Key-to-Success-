// Hand tools, modelled in millimetres. Each has its working point at the origin and its handle towards +z.
import * as THREE from '../vendor/three.module.js';
import { box, rod, add, mat, metal, smoothMetal, canvasTexture, bake, mergeGeometries } from './build.js';

const WOODS = [0xb9824c, 0xd8b27a, 0xa56c3b, 0xc79456, 0x7d4a2b];

const grainTex = (base) => canvasTexture(64, 256, (g) => {
  g.fillStyle = '#' + new THREE.Color(base).getHexString(); g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 46; i++) {
    g.strokeStyle = i % 3 ? 'rgba(80,40,10,.16)' : 'rgba(255,225,170,.16)';
    g.lineWidth = 0.6 + Math.random() * 1.6;
    const x = Math.random() * 64;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 5, 80, x - 5, 170, x + 3, 256); g.stroke();
  }
});
const woodMats = [];
export const wood = (i) => (woodMats[i % 5] ??= new THREE.MeshStandardMaterial({ map: grainTex(WOODS[i % 5]), roughness: 0.58 }));

// Double-cut teeth: two sets of fine diagonals, scaled by how coarse the file is
const teethCache = {};
const teethMat = (coarse, tint) => (teethCache[coarse + '-' + tint] ??= new THREE.MeshStandardMaterial({
  map: canvasTexture(64, 64, (g) => {
    g.fillStyle = '#' + new THREE.Color(tint).getHexString(); g.fillRect(0, 0, 64, 64);
    for (const [dir, a] of [[1, 0.5], [-1, 0.28]]) for (let i = -64; i < 128; i += 8) {
      g.lineWidth = 3; g.strokeStyle = `rgba(20,22,26,${a})`;
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 32 * dir, 64); g.stroke();
      g.lineWidth = 1.2; g.strokeStyle = `rgba(255,255,255,${a * 0.5})`;
      g.beginPath(); g.moveTo(i + 3, 0); g.lineTo(i + 3 + 32 * dir, 64); g.stroke();
    }
  }, { repeat: [0.22 / coarse, 0.22 / coarse] }), metalness: 0.6, roughness: 0.5, flatShading: true,
}));

// Turned handle with ferrule: narrow at the metal, swelling to a comfortable rounded end. Returns its length.
export function handle(parent, woodIndex, { length = 92, r = 12, z = 0, y = 0, collar = 0xd3d7da } = {}) {
  const k = r / 12;
  const neck = 7 * k;
  rod(parent, neck + 0.9, neck + 0.5, 11, 16, smoothMetal(collar, 0.28), 0, y, z + 5.5);
  rod(parent, neck + 1.7, neck + 1.7, 2, 16, smoothMetal(collar, 0.28), 0, y, z + 11);
  const L = length - 11;
  const pts = [[neck + 0.6, 0], [neck + 1.4, L * 0.05], [neck + 1.1, L * 0.12], [neck + 2.2, L * 0.25], [r * 0.93, L * 0.45], [r, L * 0.65], [r * 0.99, L * 0.8], [r * 0.86, L * 0.92], [r * 0.5, L * 0.985], [0.01, L]]
    .map(([a, b]) => new THREE.Vector2(a, b));
  const h = add(parent, new THREE.LatheGeometry(pts, 18), wood(woodIndex), 0, y, z + 11);
  h.rotation.x = Math.PI / 2;
  return length;
}

// Extrude a cross-section along z. The working edge (y = 0) stays straight while the body tapers to the tip (-z).
function bar(points, length, tip) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, steps: 6 });
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, p.getZ(i) / (length * 0.6));
    const k = tip + (1 - tip) * t;
    p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k);
  }
  geo.translate(0, 0, -length / 2);
  geo.computeVertexNormals();
  return geo;
}

const tri = (w, h, f) => [[-f, 0], [f, 0], [w, h], [w - 0.6, h + 0.6], [0.6 - w, h + 0.6], [-w, h]];
const FILES = {
  worn:    { pts: tri(3.5, 5.4, 0.7), len: 108, tip: 0.72, wood: 2, coarse: 1, tint: 0x7d776c },
  tri:     { pts: tri(3.5, 5.4, 0.7), len: 112, tip: 0.66, wood: 0, coarse: 0.9, tint: 0x8d949b },
  needle:  { pts: tri(2.0, 2.9, 0.25), len: 96, tip: 0.45, wood: 1, coarse: 0.5, tint: 0xa4abb1, r: 8.5, hl: 82 },
  flat:    { pts: [[-2, 0], [2, 0], [2.3, 9], [-2.3, 9]], len: 116, tip: 0.8, wood: 3, coarse: 0.9, tint: 0x858c93 },
  half:    { pts: Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i / 8) * Math.PI; return [Math.cos(a) * 4.6, 4.4 + Math.sin(a) * 4.4]; }), len: 114, tip: 0.6, wood: 0, coarse: 0.9, tint: 0x8a9197 },
  premium: { pts: tri(3.4, 5.2, 0.7), len: 114, tip: 0.6, wood: 4, coarse: 0.55, tint: 0xb4bcc4, collar: 0xd9b366 },
  coarse:  { pts: tri(4.4, 6.6, 0.7), len: 118, tip: 0.8, wood: 4, coarse: 1.7, tint: 0x6f757b, r: 13 },
};

export function makeFile(kind) {
  const f = FILES[kind], g = new THREE.Group();
  const top = Math.max(...f.pts.map((p) => p[1])), r = f.r || 12;
  add(g, bar(f.pts, f.len, f.tip), teethMat(f.coarse, f.tint));
  // Smooth shank, then a tang narrowing into the ferrule. The handle rides on the file's upper half for clearance.
  const y = Math.max(top * 0.55, 3);
  const shank = add(g, bar(f.pts.map(([x, yy]) => [x * 0.96, yy * 0.96]), 9, 1), metal(0x9aa0a5, 0.4), 0, 0.15, f.len / 2 + 4.5);
  shank.userData.part = 'shank';
  const tang = rod(g, 2.3, Math.min(4.4, top * 0.55), 14, 6, metal(0x8b9196, 0.45), 0, y, f.len / 2 + 14);
  tang.scale.x = 0.75;
  handle(g, f.wood, { z: f.len / 2 + 15, y, r, length: f.hl || 94, collar: f.collar });
  bake(g);
  g.userData.front = f.len / 2; // tip distance from the origin
  return g;
}

export function makeChisel() {
  const g = new THREE.Group();
  // Flat ground to a sharp, slightly flared edge
  add(g, new THREE.ExtrudeGeometry(new THREE.Shape([[-3.4, 0], [3.4, 0], [2.7, 13], [-2.7, 13]].map((p) => new THREE.Vector2(...p))), { depth: 3.4, bevelEnabled: false }), smoothMetal(0xc6ccd1, 0.25))
    .geometry.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, -1.7, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  const geo = g.children[0].geometry, p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0.1) p.setX(i, p.getX(i) * 0.12);
  geo.computeVertexNormals();
  rod(g, 2.6, 2.6, 46, 8, metal(0x8c9298), 0, 0, 35);
  rod(g, 4, 2.6, 5, 8, metal(0x8c9298), 0, 0, 58);
  handle(g, 3, { z: 60, r: 9, length: 58 });
  rod(g, 5, 5, 3, 12, smoothMetal(0xb9bfc4), 0, 0, 118.5); // steel striking cap
  bake(g);
  g.userData.cap = 120;
  return g;
}

// Striking face at the origin pointing -z... the handle hangs along +x so it swings like a wrist.
export function makeHammer() {
  const g = new THREE.Group();
  const steel = smoothMetal(0x70767c, 0.38);
  rod(g, 9, 8, 5, 14, smoothMetal(0xb9bfc4, 0.25), 0, 0, 2.5);
  rod(g, 7, 7, 10, 10, steel, 0, 0, 10);
  box(g, 15, 15, 17, steel, 0, 0, 23);
  const pein = add(g, new THREE.CylinderGeometry(2, 9.5, 20, 4), steel, 0, 0, 41);
  pein.rotation.set(Math.PI / 2, Math.PI / 4, 0); pein.scale.set(1, 1, 0.35);
  const pts = [[5, 0], [5.4, 15], [5, 50], [6.4, 105], [8, 160], [7.6, 190], [4, 200], [0.01, 201]].map(([r, y]) => new THREE.Vector2(r, y));
  const h = add(g, new THREE.LatheGeometry(pts, 12), wood(1), 0, 0, 23);
  h.rotation.z = -Math.PI / 2;
  h.position.x = -8;
  return bake(g);
}

// Bristle tips at the origin, handle along +z
export function makeBrush() {
  const g = new THREE.Group();
  const bristles = [];
  const geo = new THREE.CylinderGeometry(0.55, 0.25, 17, 4);
  for (let i = 0; i < 90; i++) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3));
    m.setPosition((Math.random() - 0.5) * 11, 8.5, (Math.random() - 0.5) * 40);
    bristles.push({ geo, matrix: m });
  }
  add(g, mergeGeometries(bristles), mat(0xd9c08a, { roughness: 0.95 }));
  box(g, 15, 9, 46, wood(2), 0, 20.5, 0);
  const pts = [[5, 0], [6.5, 12], [5, 30], [7.5, 75], [7, 95], [3, 102], [0.01, 103]].map(([r, y]) => new THREE.Vector2(r, y));
  const h = add(g, new THREE.LatheGeometry(pts, 12), wood(2), 0, 21, 21);
  h.rotation.x = Math.PI / 2 - 0.18;
  return bake(g);
}
