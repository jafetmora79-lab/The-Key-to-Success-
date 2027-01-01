// Small helpers for building chunky low-poly models in code.
import * as THREE from '../vendor/three.module.js';

const mats = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) {
    mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, flatShading: true, ...opts }));
  }
  return mats.get(key);
}
export const metal = (color, roughness = 0.38) => mat(color, { metalness: 0.8, roughness });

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

// Many copies of one shape in a single draw call. items: {p, r?, s?, c?}
export function instanced(parent, geo, material, items, shadow = true) {
  const mesh = new THREE.InstancedMesh(geo, material, items.length);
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
  mesh.castShadow = mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function sign(parent, w, h, lines, { bg = '#fff6df', fg = '#a3282c', border } = {}, x = 0, y = 0, z = 0) {
  const pw = w / h > 5 ? 1024 : 512, ph = Math.round((pw * h) / w);
  const map = canvasTexture(pw, ph, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, pw, ph);
    if (border) { g.strokeStyle = border; const b = ph * 0.09; g.lineWidth = b; g.strokeRect(b / 2, b / 2, pw - b, ph - b); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const total = lines.reduce((s, l) => s + l[1], 0);
    let yy = (ph - total * ph) / 2;
    for (const [text, size, color] of lines) {
      g.fillStyle = color || fg;
      g.font = `900 ${size * ph * 0.82}px "Trebuchet MS", "Arial Black", system-ui, sans-serif`;
      g.fillText(text, pw / 2, yy + (size * ph) / 2, pw * 0.88);
      yy += size * ph;
    }
  });
  return add(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), x, y, z);
}

export function pegboard(parent, w, h, color, x, y, z) {
  const map = canvasTexture(64, 64, (g) => {
    g.fillStyle = color; g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(60,35,15,.55)';
    g.beginPath(); g.arc(32, 32, 7, 0, 7); g.fill();
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(Math.round(w / 0.04), Math.round(h / 0.04));
  return add(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.95 }), x, y, z);
}
