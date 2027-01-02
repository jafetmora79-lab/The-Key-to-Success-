import './dom-stub.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { THINGS, BOXTYPES, thingById } from '../src/items.js';
import { makeItem, makeContainer } from '../src/containers.js';
import '../src/crates.js';
import '../src/things.js';
import { DIMS, ROOM, fits, arrange, heights, touch } from '../src/layout.js';
import { fillBox, mulberry, makeLot, rollLot } from '../src/market.js';

test('every thing has its own model, its real size on file, and lies on the ground', () => {
  for (const t of THINGS) { const m = makeItem(t); m.userData.hit.removeFromParent(); const b = new THREE.Box3().setFromObject(m, true), s = m.userData.size, d = DIMS[t.m]; assert.ok(d, t.m); assert.ok(s.x <= d[0] + 0.0015 && s.z <= d[1] + 0.0015 && s.y <= d[2] + 0.0015, `${t.id} ${s.toArray()} ${d}`); assert.ok(b.min.y > -0.01); }
});
test('things only turn up in containers they would go into, and stay inside them', () => {
  let n = 0, over = 0;
  for (const type of BOXTYPES) for (let seed = 1; seed < 60; seed++) {
    const lot = makeLot(mulberry(seed), [type], seed), list = rollLot(lot).items.map((x) => ({ uid: x.uid, def: thingById(x.id) })), lay = arrange(type.id, list, seed), y = heights(type.id, list, lay);
    assert.deepEqual(arrange(type.id, list, seed), lay, 'the same every time');
    for (const { uid, def } of list) { assert.ok(fits(type.id, def), `${def.id} in ${type.id}`); const [x, z, a, zi] = lay[uid], [W, D, H, f, oz = 0, ox = 0] = ROOM[type.id][zi], [w, d, h] = DIMS[def.m], c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); assert.ok(Math.abs(x - ox) + (w * c + d * s) / 2 <= W / 2 + 0.001 && Math.abs(z - oz) + (w * s + d * c) / 2 <= D / 2 + 0.001, `${def.id} ${type.id}`); n++; if (y[uid] - f + h > H) over++; }
  }
  assert.ok(over / n < 0.01, `${over} of ${n} stand proud of the lid`);
});
test('take the lower one away and the upper one comes down', () => {
  const list = [{ uid: 'a', def: thingById('firsted') }, { uid: 'b', def: thingById('cash') }, { uid: 'c', def: thingById('papers') }], lay = { a: [0, 0, 0, 0], c: [0, 0, 0.2, 0], b: [0, 0, 0.1, 0] }, y = heights('jewelry', list, lay); assert.ok(y.b > y.c && y.c > y.a); const z = heights('jewelry', list.slice(1), lay); assert.ok(z.b < y.b); assert.ok(!touch({ x: 0, z: 0, a: 0, w: 0.1, d: 0.1 }, { x: 0.2, z: 0, a: 0.7, w: 0.1, d: 0.1 }));
});
test('the room on file is the room there is', () => { for (const t of BOXTYPES) { const b = makeContainer(t.id); for (const [w, d, h, y] of ROOM[t.id]) { assert.ok(w < b.size.x && d < b.size.z && y + h < b.size.y + 0.001, t.id); } } void fillBox; });
