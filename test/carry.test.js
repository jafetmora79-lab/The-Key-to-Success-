import './dom-stub.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { makeApartment, makeCarton, TABLE, EXPRESS, SOUTH } from '../src/apartment.js';
import { KINDS, makeContainer } from '../src/containers.js';
import '../src/crates.js';
import { BOXTYPES } from '../src/items.js';
import { pack, sentIn, bounds } from '../src/packing.js';
import { bundleOf, makeTrolley } from '../src/delivery.js';
import { journey, clearOfDoor, HINGE, SLOTS, INSIDE, DECK } from '../src/carry.js';

// Every triangle you could bump into, in world space
function solids(upgraded) {
  const scene = new THREE.Scene(), room = makeApartment(scene); room.door.swing(1); room.door.slide(0); room.planks.visible = !upgraded; for (const o of Object.values(room.extras)) o.visible = upgraded; scene.updateMatrixWorld(true);
  const out = [], v = () => new THREE.Vector3(), m = new THREE.Matrix4(); room.door.hall.visible = true;
  (function walk(o) {
    if (!o.visible && o !== scene) return; if (o.isMesh && o.material.visible !== false && !o.material.transparent) { const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, at = (i) => v().fromBufferAttribute(p, ix ? ix.getX(i) : i); for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { if (o.isInstancedMesh) { o.getMatrixAt(k, m); m.premultiply(o.matrixWorld); } else m.copy(o.matrixWorld); for (let i = 0; i < n; i += 3) { const t = [at(i), at(i + 1), at(i + 2)].map((q) => q.applyMatrix4(m)); if (Math.max(...t.map((q) => q.y)) > 0.03 && Math.min(...t.map((q) => q.x)) < 0.9 && Math.max(...t.map((q) => q.z)) > -0.6) out.push(t); } } }
    o.children.forEach(walk);
  })(scene);
  return out;
}
const hitIn = (tris, box, pos, a) => { // box: in the thing's own space, resting at pos, turned by a
  const c = Math.cos(a), s = Math.sin(a), R = Math.hypot(Math.max(-box.min.x, box.max.x), Math.max(-box.min.z, box.max.z)), T = new THREE.Triangle(); let hit = null;
  for (const t of tris) { if (Math.min(t[0].x, t[1].x, t[2].x) > pos.x + R || Math.max(t[0].x, t[1].x, t[2].x) < pos.x - R || Math.min(t[0].z, t[1].z, t[2].z) > pos.z + R || Math.max(t[0].z, t[1].z, t[2].z) < pos.z - R || Math.max(t[0].y, t[1].y, t[2].y) < pos.y) continue;
    const q = t.map((p) => { const x = p.x - pos.x, z = p.z - pos.z; return new THREE.Vector3(c * x - s * z, p.y - pos.y, s * x + c * z); }); T.set(...q); if (box.intersectsTriangle(T)) { hit = t; break; } }
  return hit;
};
const rooms = { bare: solids(false), full: solids(true) };
const all = [...BOXTYPES.map((t) => [t.id, t.kg, !!t.large]), ...Object.keys(KINDS).filter((k) => !BOXTYPES.some((t) => t.id === k)).map((k) => [k, 10, ['safe', 'chest'].includes(k)])];

test('nothing is carried through a wall, a door, the table or a machine: every container, both rooms', () => {
  for (const [kind, kg, heavy, no] of [...all.slice(0, BOXTYPES.length).flatMap((x) => [[...x, 0], [...x, 1]]), ...all.slice(BOXTYPES.length)]) {
    const c = makeContainer(kind); if (no !== undefined) c.group.add(pack(sentIn(kind, no), bounds(c.group), { who: 'estate', no }).root); const b = bundleOf(c.group, kg, heavy), box = new THREE.Box3(new THREE.Vector3(-b.width / 2, 0.004, -b.depth / 2), new THREE.Vector3(b.width / 2, b.high - b.low, b.depth / 2)), a = b.width > 0.5 ? Math.PI / 2 : Math.PI;
    for (const [name, tris] of Object.entries(rooms)) for (const top of name === 'bare' ? [TABLE.y + 0.003] : [TABLE.y + 0.027]) for (const [x, z, start] of [[...SLOTS[0], a], [...SLOTS[1], a + 0.16], [...SLOTS[2], a - 0.1], ...(heavy || b.width > 0.35 ? [] : INSIDE.map(([p, q], i) => [p, q, Math.PI - 0.3 + i * 0.5]))]) {
      const trip = journey(b, { x, y: heavy ? DECK : 0, z, a: start }, top); let last = null;
      for (const { id } of trip.phases) for (let k = 0; k <= 1.0001; k += 0.05) {
        const p = trip.at(id, k), hit = hitIn(tris, box, { x: p.x, y: p.y + (id === 'set' && k > 0.95 ? 0.004 : 0.001), z: p.z }, p.a);
        assert.equal(hit, null, `${kind} in the ${name} room: ${id} ${k.toFixed(2)} at ${[p.x, p.y, p.z].map((v) => v.toFixed(2))} touches ${hit?.map((q) => q.toArray().map((v) => v.toFixed(2))).join(' | ')}`);
        if (last) assert.ok(Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) < 0.35, `${kind} jumps at ${id} ${k}`); last = p;
        if (p.y < top - 1e-6) assert.ok(p.x - b.depth / 2 >= TABLE.x + 0.36 || p.z > TABLE.z + 0.46 + b.width / 2, `${kind} is under the table`);
        if (heavy) assert.ok(id !== 'walk' || p.cart[3] === p.y, 'it stands on the deck');
      }
      assert.ok(Math.abs(last.x - TABLE.x) < 1e-6 && Math.abs(last.y - top) < 1e-6 && Math.abs(last.z - TABLE.z) < 1e-6);
    }
  }
});
test('the trolley clears the door and the table too', () => {
  const t = makeTrolley(), box = new THREE.Box3().setFromObject(t); box.min.y = 0.035;
  for (const [name, tris] of Object.entries(rooms)) { const trip = journey({ depth: 0.5, width: 0.7, kg: 100, heavy: true }, { x: SLOTS[0][0], y: DECK, z: SLOTS[0][1], a: Math.PI / 2 }, TABLE.y); for (const { id } of trip.phases) for (let k = 0; k <= 1; k += 0.05) { const [x, z, a] = trip.at(id, k).cart, hit = hitIn(tris, box, { x, y: 0, z }, a); assert.equal(hit, null, `${name} ${id} ${k} ${[x, z]} ${hit?.map((q) => q.toArray())}`); } }
});
test('the door can fall shut behind every package before it reaches the table, without touching it', () => {
  for (const [kind, kg, heavy] of all) {
    const c = makeContainer(kind); c.group.add(pack(sentIn(kind, 1), bounds(c.group), { who: 'estate', no: 1 }).root); const b = bundleOf(c.group, kg, heavy), R = Math.max(Math.hypot(b.width, b.depth) / 2, heavy ? 0.37 : 0), trip = journey(b, { x: SLOTS[0][0], y: heavy ? DECK : 0, z: SLOTS[0][1], a: Math.PI }, TABLE.y); let shut = null;
    for (let k = 0; k <= 1.0001; k += 0.02) { const p = trip.at('walk', k), ok = clearOfDoor(b, p); if (ok && shut === null) shut = k; if (shut !== null) assert.ok(ok, `${kind} steps back into the door at ${k}`); if (ok) assert.ok(Math.hypot(p.x - HINGE[0], p.z - HINGE[1]) - R > 0.9, kind); }
    assert.ok(shut !== null && shut > 0.3, `${kind}: the door has room to shut at ${shut}`);
  }
});
test('every package is closed: there is no side you can look into', () => {
  const ray = new THREE.Raycaster(), V = (...a) => new THREE.Vector3(...a);
  const check = (name, g, W, H, D, mid) => { // look at it from all round, all over, and from above
    g.updateMatrixWorld(true); const seen = []; g.traverse((o) => { let v = true; for (let q = o; q; q = q.parent) v &&= q.visible; if (v && o.isMesh && o.material.visible !== false && !o.material.transparent) seen.push(o); });
    for (const [n, u, v, w, h, r] of [[V(0, 0, 1), V(1, 0, 0), V(0, 1, 0), W, H, D], [V(0, 0, -1), V(1, 0, 0), V(0, 1, 0), W, H, D], [V(1, 0, 0), V(0, 0, 1), V(0, 1, 0), D, H, W], [V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0), D, H, W], [V(0, 1, 0), V(1, 0, 0), V(0, 0, 1), W, D, H]]) for (let i = 0; i < 17; i++) for (let j = 0; j < 17; j++) {
      const p = mid.clone().addScaledVector(u, ((i + 0.5) / 17 - 0.5) * (w - 0.03)).addScaledVector(v, ((j + 0.5) / 17 - 0.5) * (h - 0.03)).addScaledVector(n, r / 2 + 0.3); ray.set(p, n.clone().negate()); ray.far = 0.3 + Math.min(0.06, r * 0.4);
      assert.ok(ray.intersectObjects(seen, false).length, `${name}: you can see in from ${n.toArray()} at ${i},${j}`);
    }
  };
  for (const { id } of BOXTYPES) for (const no of [0, 1, 2]) { const c = makeContainer(id), b = bounds(c.group), how = sentIn(id, no), p = pack(how, b, { who: 'rust', no, cond: no }), m = b.getCenter(V()); check(`${id} in ${how}`, p.root, p.W, p.H, p.D, V(m.x, b.min.y + p.H / 2, m.z)); }
  for (const s of [[0.24, 0.13, 0.19], [0.46, 0.34, 0.4], [0.34, 0.22, 0.27]]) check('carton', makeCarton(...s), ...s, V(0, s[1] / 2, 0));
});
test('what you buy for the wall is not hidden: nothing stands between you and the dispatch board', () => {
  const scene = new THREE.Scene(), room = makeApartment(scene); for (const o of Object.values(room.extras)) o.visible = true; room.planks.visible = false; scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), eye = new THREE.Vector3(EXPRESS.x + 0.2, EXPRESS.y, 0.5); let own = 0, all2 = 0; const mine = new Set(); room.extras.express.traverse((o) => mine.add(o));
  for (let x = -0.28; x <= 0.29; x += 0.07) for (let y = -0.36; y <= 0.2; y += 0.07) { if (y < -0.24 && (x < -0.03 || x > 0.23)) continue; const to = new THREE.Vector3(EXPRESS.x + x, EXPRESS.y + y, SOUTH - 0.01); ray.set(eye, to.sub(eye).normalize()); const seen = []; scene.traverseVisible((o) => { if (o.isMesh && o.material.visible !== false) seen.push(o); }); const h = ray.intersectObjects(seen, false)[0]; all2++; if (mine.has(h?.object)) own++; }
  assert.equal(own, all2);
});
