// The display cabinet on the east wall: two cases, four shelves each, and whatever you have put on them.
import * as THREE from '../vendor/three.module.js';
import { box, mat, metal, sign, bake } from './build.js';
import { makeItem } from './containers.js';
import './things.js';
import { thingById } from './items.js';
import { SETS, LARGE } from './collection.js';
import { makePart } from './parts.js';
import { productById } from './tech.js';
import { wallGeometry, keyMaterial, plasticMaterial } from './keys.js';
import { typeById } from './keytypes.js';

const EAST = 2.15, DEEP = 0.27, Y0 = 1.03, H = 1.12, W = 0.68, ROW = (H - 0.06) / 4, X = EAST - DEEP; // the front of the case
export const CABINET = { min: new THREE.Vector3(X, Y0, 0.07), max: new THREE.Vector3(EAST, Y0 + H, 0.07 + W * 2) };
const solid = (m) => { const b = new THREE.Box3(); m.updateMatrixWorld(true); m.traverse((o) => { if (o.isMesh && o.visible && o.material.visible !== false) b.expandByObject(o, true); }); return b; }; // what you can see of it
const caseAt = (i) => 0.07 + W / 2 + i * W;
// Your own work, as it looks when it is done
export function madeModel(id) {
  const p = productById(id), g = new THREE.Group(), top = makePart(p, ['scooter', 'motorcycle', 'carkey', 'plastichead'].includes(id) ? 'cap' : 'top'); g.add(top); if (p.btn) g.add(makePart(p, 'membrane')); if (p.blade) { const t = typeById(p.blade), geo = wallGeometry(t), k = new THREE.Mesh(geo, keyMaterial(t.finish)); k.scale.setScalar(0.34); k.rotation.set(-Math.PI / 2, 0, Math.PI / 2, 'XYZ'); k.position.set(0, 0.2, -p.shape[1] / 2 - 0.2); g.add(k); if (geo.userData.plastic && id === 'scooter') g.add(new THREE.Mesh(geo.userData.plastic, plasticMaterial(t.plastic))); }
  bake(g); return g;
}
export function makeCabinet(parent, shelf) {
  const cases = [0, 1].map((i) => {
    const g = new THREE.Group(), z = caseAt(i), wood = mat(i ? 0x3a1f16 : 0x4a3018, { roughness: 0.8, wear: { cell: 0.005, grain: 0.85, chip: 0.08 } }), back = mat(i ? 0x4c6a5e : 0x6a5646, { roughness: 1 }), trim = metal(0xb08a3e, 0.35, { rust: 0.1 }); parent.add(g); g.visible = false;
    box(g, 0.02, H, W - 0.01, back, EAST - 0.012, Y0 + H / 2, z); for (const s of [-1, 1]) box(g, DEEP, H, 0.025, wood, EAST - DEEP / 2, Y0 + H / 2, z + s * (W / 2 - 0.0125)); for (const y of [Y0 + 0.015, Y0 + H - 0.015]) box(g, DEEP + 0.02, 0.03, W, wood, EAST - DEEP / 2 - 0.01, y, z);
    for (let r = 1; r < 4; r++) box(g, DEEP - 0.02, 0.012, W - 0.05, wood, EAST - DEEP / 2, Y0 + 0.03 + r * ROW - 0.006, z); box(g, 0.02, H - 0.05, 0.018, wood, X + 0.005, Y0 + H / 2, z); for (const s of [-1, 1]) box(g, 0.012, 0.07, 0.012, trim, X - 0.008, Y0 + H / 2, z + s * 0.03);
    SETS.filter((c) => LARGE.includes(c.id) === !!i).forEach((c, r) => { const q = sign(g, 0.17, 0.026, [[c.name.toUpperCase(), 0.8]], { bg: '#c9b88a', fg: '#1c1712' }, X - 0.002, Y0 + 0.03 + (3 - r) * ROW + 0.006, z - W / 2 + 0.13); q.rotation.y = -Math.PI / 2; });
    box(g, 0.02, 0.02, W - 0.08, new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), X + 0.03, Y0 + H - 0.04, z); bake(g);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.05, H - 0.06), new THREE.MeshStandardMaterial({ color: 0xbfe3e0, transparent: true, opacity: 0.08, roughness: 0.05, depthWrite: false })); glass.rotation.y = -Math.PI / 2; glass.position.set(X + 0.01, Y0 + H / 2, z); g.add(glass); return g;
  });
  const shown = new Map();
  return {
    sync(s) {
      const own = [s.tools.includes('display'), s.tools.includes('display2')]; cases.forEach((c, i) => { c.visible = own[i]; }); shelf.visible = !own[0];
      for (const [id, m] of shown) if (!s.shown[id]) { m.removeFromParent(); shown.delete(id); }
      for (const set of SETS) { const big = +LARGE.includes(set.id), row = SETS.filter((c) => +LARGE.includes(c.id) === big).indexOf(set), n = set.items.length, gap = (W - 0.08) / n;
        set.items.forEach((id, k) => { if (!s.shown[id] || shown.has(id)) return; const m = set.id === 'made' ? madeModel(id) : makeItem(thingById(id)), q = solid(m), z = q.getSize(new THREE.Vector3()), mid = q.getCenter(new THREE.Vector3()), tilt = z.y < Math.max(z.x, z.z) * 0.45, fit = Math.min((gap - 0.008) / z.x, (ROW - 0.05) / (tilt ? z.z * 0.85 : z.y), 0.15 / (tilt ? z.y + 0.001 : z.z), set.id === 'made' ? 1 : 1.25);
          const h = new THREE.Group(), lean = new THREE.Group(); parent.add(h); h.add(lean); lean.add(m); m.position.sub(mid); lean.scale.setScalar(fit); lean.rotation.x = tilt ? 1.1 : 0; h.rotation.y = -Math.PI / 2; h.position.set(EAST - DEEP / 2 - 0.02, Y0 + 0.034 + (3 - row) * ROW + ((tilt ? z.z * 0.89 + z.y * 0.45 : z.y) * fit) / 2, caseAt(big) - W / 2 + 0.04 + (k + 0.5) * gap); shown.set(id, h); });
      }
    },
  };
}
