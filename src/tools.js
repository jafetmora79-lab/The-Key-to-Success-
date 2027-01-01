// Hand tools, modelled in millimetres. Each has its working point at the origin and its handle towards +z.
import * as THREE from '../vendor/three.module.js';
import { seeThrough } from './see.js';
import { box, rod, slab, add, mat, metal, smoothMetal, canvasTexture, bake, mergeGeometries } from './build.js';

const WOODS = [0x8a4d22, 0x9a6230, 0x743c1a, 0x8c5628, 0x532c17];

// v runs along the piece: a little darker at both ends, where hands and dirt collect
const grainTex = (base) => canvasTexture(24, 96, (g) => {
  g.scale(24 / 128, 96 / 512);
  g.fillStyle = '#' + new THREE.Color(base).getHexString(); g.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = i % 3 ? 'rgba(40,18,6,.3)' : 'rgba(235,170,100,.25)';
    g.lineWidth = 5;
    const x = Math.random() * 128;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 7, 160, x - 7, 340, x + 4, 512); g.stroke();
  }
  for (const [y0, y1] of [[0, 90], [512, 400]]) {
    const d = g.createLinearGradient(0, y0, 0, y1);
    d?.addColorStop(0, 'rgba(60,30,12,.5)'); d?.addColorStop(1, 'rgba(60,30,12,0)');
    g.fillStyle = d; g.fillRect(0, Math.min(y0, y1), 128, Math.abs(y1 - y0));
  }
  for (let i = 0; i < 9; i++) { // dents and scratches
    g.strokeStyle = i % 2 ? 'rgba(50,24,8,.45)' : 'rgba(255,235,200,.4)'; g.lineWidth = 5;
    const x = Math.random() * 128, y = Math.random() * 512;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.random() * 16 - 8, y + Math.random() * 26); g.stroke();
  }
});
const woodMats = [];
export const wood = (i) => (woodMats[i % 5] ??= new THREE.MeshStandardMaterial({ map: grainTex(WOODS[i % 5]), roughness: 0.46, flatShading: true }));

// Double-cut teeth: a deep set of diagonals crossed by a shallow one, scaled by how coarse the file is
const teethCache = {};
const teethMat = (coarse, tint) => (teethCache[coarse + '-' + tint] ??= new THREE.MeshStandardMaterial({
  map: canvasTexture(32, 32, (g) => {
    g.scale(0.25, 0.25);
    g.fillStyle = '#' + new THREE.Color(tint).getHexString(); g.fillRect(0, 0, 128, 128);
    for (const [dir, a] of [[1, 0.42], [-1, 0.2]]) for (let i = -128; i < 256; i += 16) {
      g.lineWidth = 5; g.strokeStyle = `rgba(16,18,24,${a})`;
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64 * dir, 128); g.stroke();
      g.lineWidth = 2; g.strokeStyle = `rgba(255,255,255,${a * 0.8})`;
      g.beginPath(); g.moveTo(i + 5, 0); g.lineTo(i + 5 + 64 * dir, 128); g.stroke();
    }
  }, { repeat: [0.3 / coarse, 0.3 / coarse] }), metalness: 0.72, roughness: 0.42, flatShading: true,
}));

// Turned handle with a polished ferrule: a slim neck, a waist for the fingers, a palm swell. Returns its length.
export function handle(parent, woodIndex, { length = 92, r = 9, z = 0, y = 0, collar = 0xd3d7da } = {}) {
  const neck = r * 0.5, metalRing = smoothMetal(collar, 0.24);
  const ferrule = [[neck * 0.72, 0], [neck, 0.6], [neck * 1.04, 8], [neck * 1.22, 8.6], [neck * 1.22, 10.4], [neck * 1.04, 11], [0.01, 11]];
  add(parent, new THREE.LatheGeometry(ferrule.map((p) => new THREE.Vector2(...p)), 18), metalRing, 0, y, z).rotation.x = Math.PI / 2;
  const L = length - 11;
  const pts = [[neck, 0], [neck * 1.25, L * 0.03], [neck * 1.3, L * 0.07], [neck * 1.12, L * 0.1], [neck * 1.2, L * 0.16], [r * 0.82, L * 0.3], [r * 0.93, L * 0.44], [r * 0.9, L * 0.55], [r, L * 0.74], [r * 0.97, L * 0.85], [r * 0.78, L * 0.94], [r * 0.42, L * 0.985], [0.01, L]]
    .map(([a, b]) => new THREE.Vector2(a, b));
  add(parent, new THREE.LatheGeometry(pts, 8), wood(woodIndex), 0, y, z + 11).rotation.x = Math.PI / 2;
  return length;
}

// Extrude a cross-section along z from -front to length - front. The working edge (y = 0) stays straight while
// the body slims gradually towards the tip, which is ground to a small blunt point.
function bar(points, front, length, tip) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, steps: 18 });
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getZ(i) / length;
    const k = (tip + (1 - tip) * Math.sin(Math.min(1, t / 0.5) * Math.PI / 2)) * (t < 0.01 ? 0.45 : 1);
    p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k);
  }
  geo.translate(0, 0, -front);
  geo.computeVertexNormals();
  return geo;
}

// Three-square files are true equilateral sections, w mm wide, with a tiny land on the working edge. In the hand
// they are rocked about that edge by `rock` and `shift`, which opens exactly the notch the simulation cuts.
const tri = (w, f) => { const h = (w / 2 - f) * 1.732; return [[-f, 0], [f, 0], [w / 2, h], [w / 2 - 0.35, h + 0.4], [0.35 - w / 2, h + 0.4], [-w / 2, h]]; };
const ROCK = { rock: 0.133, shift: 0.34 };
const FILES = {
  worn:    { pts: tri(4, 0.35), tip: 0.8, wood: 2, coarse: 1, tint: 0x8b8375, ...ROCK },
  tri:     { pts: tri(3.7, 0.35), tip: 0.74, wood: 0, coarse: 0.85, tint: 0xa3abb2, ...ROCK },
  needle:  { pts: tri(2.4, 0.12), tip: 0.5, wood: 1, coarse: 0.45, tint: 0xb6bdc4, r: 7, hl: 80, rock: 0.133, shift: 0.12 },
  flat:    { pts: [[-1.95, 0], [1.95, 0], [2.3, 2.6], [2.3, 3.7], [2, 4], [-2, 4], [-2.3, 3.7], [-2.3, 2.6]], tip: 0.86, wood: 3, coarse: 0.9, tint: 0x9ba3aa },
  half:    { pts: [...Array.from({ length: 11 }, (_, i) => { const x = ((i - 5) / 5) * 2.55; return [x, (x * x) / 3.3]; }), [2.1, 2.7], [-2.1, 2.7]], tip: 0.72, wood: 0, coarse: 0.9, tint: 0x9ca4ab },
  premium: { pts: tri(3.6, 0.35), tip: 0.7, wood: 4, coarse: 0.5, tint: 0xc4ccd4, collar: 0xd9b366, ...ROCK },
  coarse:  { pts: tri(4.2, 0.35), tip: 0.84, wood: 4, coarse: 1.7, tint: 0x848a90, r: 9.5, ...ROCK },
};
const FRONT = 22, LENGTH = 106;

export function makeFile(kind) {
  const f = FILES[kind], g = new THREE.Group();
  const top = Math.max(...f.pts.map((p) => p[1])), end = LENGTH - FRONT;
  add(g, bar(f.pts, FRONT, LENGTH, f.tip), teethMat(f.coarse, f.tint));
  // Uncut shoulder, then the forged tang narrowing into the ferrule
  const y = top * 0.55, plain = metal(0xa4aaaf, 0.34);
  add(g, bar(f.pts.map(([x, yy]) => [x * 0.94, yy * 0.94 + 0.1]), 0, 7, 1), plain, 0, 0, end);
  const tang = rod(g, 1.5, top * 0.52, 13, 8, plain, 0, y, end + 12.5);
  tang.scale.x = 0.9;
  handle(g, f.wood, { z: end + 15, y, r: f.r || 9, length: f.hl || 90, collar: f.collar });
  bake(g);
  Object.assign(g.userData, { front: FRONT, rock: f.rock || 0, shift: f.shift || 0 }); // front: tip distance from the origin
  return seeThrough(g);
}
// The working section in mm, for checking it against the simulated bite
export const fileSection = (kind) => FILES[kind];

// Slim cold chisel: edge upright at the origin, struck on the cap
export function makeChisel() {
  const g = new THREE.Group(), steel = smoothMetal(0xaeb5bb, 0.3);
  const geo = new THREE.BoxGeometry(2.6, 5.2, 15, 1, 1, 3).translate(0, 0, 7.5), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getZ(i) / 15;
    p.setX(i, p.getX(i) * (0.04 + 0.96 * Math.min(1, t * 1.15)));
    p.setY(i, p.getY(i) * (1 - 0.38 * t));
  }
  geo.computeVertexNormals();
  add(g, geo, metal(0xc6ccd1, 0.24));
  add(g, new THREE.CylinderGeometry(2.3, 2.3, 32, 20), steel, 0, 0, 30).rotation.x = Math.PI / 2;
  for (let i = 0; i < 5; i++) rod(g, 2.75, 2.75, 1.1, 24, smoothMetal(0x6d747b, 0.5), 0, 0, 27 + i * 2.6); // knurled grip
  rod(g, 2.3, 1.9, 3, 12, steel, 0, 0, 47.5); rod(g, 2.9, 3.1, 3, 14, smoothMetal(0xc9ced2, 0.28), 0, 0, 50.5); // cap, mushroomed by use
  bake(g);
  g.userData.cap = 52;
  return seeThrough(g);
}

// Striking face at the origin pointing -z... the handle hangs along +x so it swings like a wrist.
export function makeHammer() {
  const g = new THREE.Group();
  const steel = smoothMetal(0x6b7279, 0.34), face = smoothMetal(0xc2c8cd, 0.2);
  const head = [[0.01, 0], [5.6, 0], [6.4, 0.8], [6.4, 4.5], [4.6, 6.5], [4.4, 11], [5.8, 13], [5.8, 23], [4.2, 25]];
  add(g, new THREE.LatheGeometry(head.slice(0, 4).map((p) => new THREE.Vector2(...p)), 20), face).rotation.x = Math.PI / 2;
  add(g, new THREE.LatheGeometry(head.slice(3).map((p) => new THREE.Vector2(...p)), 20), steel).rotation.x = Math.PI / 2;
  const pein = add(g, new THREE.CylinderGeometry(1.2, 6, 14, 4), steel, 0, 0, 31);
  pein.rotation.set(Math.PI / 2, Math.PI / 4, 0); pein.scale.set(1, 1, 0.4);
  const pts = [[0.01, -7], [2.8, -6.6], [3, 0], [3.2, 12], [3, 45], [4.4, 100], [6.2, 140], [6.4, 158], [5.2, 168], [0.01, 170]].map(([r, y]) => new THREE.Vector2(r, y));
  const h = add(g, new THREE.LatheGeometry(pts, 8), wood(1), 0, 0, 18);
  h.rotation.z = -Math.PI / 2;
  return seeThrough(bake(g));
}

// Bristle tips at the origin, handle along +z
export function makeBrush() {
  const g = new THREE.Group();
  const bristles = [];
  const geo = new THREE.CylinderGeometry(0.34, 0.14, 15, 4);
  for (let i = 0; i < 150; i++) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3));
    m.setPosition((Math.random() - 0.5) * 7, 7.5, (Math.random() - 0.5) * 36);
    bristles.push({ geo, matrix: m });
  }
  add(g, mergeGeometries(bristles), mat(0xdcc593, { roughness: 0.95 }));
  box(g, 9.5, 2.2, 40, smoothMetal(0xd9b366, 0.32), 0, 15.5, 0);
  slab(g, [[-5, -21], [5, -21], [5.5, -12], [5, 21], [-5, 21], [-5.5, -12]], 6, wood(2), { plane: 'xz', bevel: 1, at: [0, 19.4, 0] });
  const pts = [[3.4, 0], [4.2, 10], [3.4, 26], [5.6, 66], [5.2, 84], [2.4, 92], [0.01, 93]].map(([r, y]) => new THREE.Vector2(r, y));
  const h = add(g, new THREE.LatheGeometry(pts, 8), wood(2), 0, 19.4, 19);
  h.rotation.x = Math.PI / 2 - 0.16;
  return seeThrough(bake(g));
}
