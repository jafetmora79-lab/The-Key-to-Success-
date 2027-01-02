// The front door, what stands outside it, and carrying it to the side table. Everything that arrives in one piece comes
// in this way: containers you bought, and the clients' things that are too big for the hatch.
import * as THREE from '../vendor/three.module.js';
import { mat, metal, painted, box, rod } from './build.js';
import { TABLE, DOOR_X } from './apartment.js';
import { journey, clearOfDoor, SLOTS, INSIDE, DECK } from './carry.js';
import { ease, damp } from './rig.js';
import { sfx } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), FRONT = Math.PI / 2;
// What you can see of a thing, in its own space: where its lowest point really is, and how far it reaches
export function bundleOf(g, kg = 1, heavy = false) {
  const b = new THREE.Box3(), one = new THREE.Box3(), m = new THREE.Matrix4(), inv = new THREE.Matrix4(); g.updateWorldMatrix(true, true); inv.copy(g.matrixWorld).invert();
  (function walk(o) { if (!o.visible) return; if (o.isMesh && o.material.visible !== false) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); b.union(one.copy(o.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld))); } o.children.forEach(walk); })(g);
  return { kg, heavy, low: b.min.y, high: b.max.y, width: 2 * Math.max(b.max.x, -b.min.x), depth: 2 * Math.max(b.max.z, -b.min.z) };
}
// A low platform on a scissor lift. up(y): height of its deck
export function makeTrolley() {
  const g = new THREE.Group(), red = painted(0x8a3a24, 0x6a6f72, { chip: 0.45, rust: 0.4, cell: 0.004 }), iron = metal(0x6a6f73, 0.5), rubber = mat(0x17181a), deck = new THREE.Group(); g.add(deck);
  box(deck, 0.6, 0.028, 0.4, red, 0, -0.014, 0); for (const s of [-1, 1]) { box(deck, 0.6, 0.05, 0.02, red, 0, -0.03, s * 0.19); for (let i = 0; i < 5; i++) box(deck, 0.07, 0.003, 0.014, mat(0xb58a1e), -0.24 + i * 0.12, -0.03, s * 0.2015).rotation.z = 0; }
  box(g, 0.56, 0.03, 0.03, red, 0, 0.1, 0.16); box(g, 0.56, 0.03, 0.03, red, 0, 0.1, -0.16); for (const s of [-1, 1]) { box(g, 0.03, 0.03, 0.34, red, s * 0.265, 0.1, 0); for (const q of [-1, 1]) { rod(g, 0.042, 0.042, 0.026, 12, rubber, s * 0.23, 0.042, q * 0.165); rod(g, 0.016, 0.016, 0.03, 8, iron, s * 0.23, 0.042, q * 0.165); box(g, 0.03, 0.05, 0.04, iron, s * 0.23, 0.08, q * 0.165); } }
  const bars = []; for (let n = 0; n < 3; n++) for (const s of [-1, 1]) for (const q of [-1, 1]) bars.push([box(g, 0.5, 0.018, 0.012, iron, 0, 0, q * (0.13 + s * 0.008)), n, s]);
  g.userData.up = (y) => { deck.position.y = y; const h = (y - 0.16) / 3, a = Math.asin(Math.max(0.01, Math.min(0.9, h / 0.5))); for (const [b, n, s] of bars) { b.position.y = 0.11 + h * (n + 0.5); b.rotation.z = s * a; } }; g.userData.up(DECK); return g;
}

export function makePorter(c) {
  const { world, room, rig, state, game, camera, goTo, view, ask, say } = c, door = room.door, runs = new Set(), sources = [], carts = new Map(), due = new Set(); let held = null, rate = 1, chain = Promise.resolve();
  // Its own clock: a tap while something is being carried hurries it along, and the night waits meanwhile
  const run = (seconds, fn, curve = ease, free = false) => new Promise((done) => runs.add({ t: 0, seconds, fn, curve, done, free }));
  addEventListener('pointerdown', () => { if (held) rate = 2.6; });
  const quick = () => state.settings.quick, turn = (b, x, y, z, a) => { b.group.position.set(x, y - b.bundle.low, z); b.group.rotation.set(0, a, 0); };
  const angle = (b) => (b.bundle.width > 0.5 ? FRONT : Math.PI);
  const cartFor = (b) => { let t = carts.get(b); if (!t) { carts.set(b, (t = makeTrolley())); world.add(t); } return t; };
  const put = (b, i) => { const [x, z] = SLOTS[i % SLOTS.length]; world.attach(b.group); b.group.scale.setScalar(1); turn(b, x, b.bundle.heavy ? DECK : 0, z, angle(b) + (i ? (i % 2 ? 0.16 : -0.1) : 0)); if (b.bundle.heavy) { const t = cartFor(b); t.visible = true; t.userData.up(DECK); t.position.set(x, 0, z); t.rotation.y = angle(b) - FRONT + FRONT; } };
  const outside = () => sources.flatMap((f) => f()).filter((b) => b !== held);
  const api = {
    get carrying() { return !!held; }, source: (f) => sources.push(f), expecting: (b) => due.has(b),
    measure(b, kg, heavy) { b.bundle = bundleOf(b.group, kg, heavy); return b; },
    // Rest on the side table, standing on whatever its lowest point is
    seat(b, top) { world.attach(b.group); b.group.scale.setScalar(1); turn(b, TABLE.x, top, TABLE.z, FRONT); },
    // Everything that waits in the corridor, in its place. first: the one right outside the door
    stand(first) { const list = outside(); if (first) list.sort((a, b) => (b === first) - (a === first)); for (const [b, t] of carts) if (!list.includes(b) && b !== held && !b.leaving) { t.removeFromParent(); carts.delete(b); } list.forEach((b, i) => { b.group.visible = true; put(b, i); }); },
    standInside(list) { list.forEach((b, i) => { const [x, z] = INSIDE[i % INSIDE.length]; world.attach(b.group); turn(b, x, 0, z, Math.PI - 0.3 + i * 0.5); }); },
    // Steps come up, something is put down, two knocks, steps go away. Only then do you hear about it
    arrive(b, text) { const heavy = b.bundle.heavy; due.add(b); chain = chain.then(async () => { const s = (n) => run(n, () => {}, ease, true); sfx.walkup(5); if (heavy) sfx.wheels(2.2); await s(2.5); sfx.setdown(heavy); await s(0.9); sfx.softknock(); await s(0.8); sfx.steps(5); await s(1.1); due.delete(b); api.stand(); c.told(text); }); },
    update(dt) { for (const r of [...runs]) { r.t = Math.min(1, r.t + (dt * (r.free ? 1 : rate * (quick() ? 1.7 : 1))) / r.seconds); r.fn(r.curve(r.t), r.t); if (r.t >= 1) { runs.delete(r); r.done(); } } },
    reset() { runs.clear(); held = null; rate = 1; game.porter = false; for (const b of due) due.delete(b); chain = Promise.resolve(); for (const t of carts.values()) t.removeFromParent(); carts.clear(); door.swing(0); door.handle(0); },
    async open() { game.porter = true; rate = 1; const riders = c.riders(); sfx.handle(); await run(0.28, (k) => door.handle(k)); sfx.doorOpen(); const go = run(0.3, () => {}); run(0.35, (k) => door.handle(1 - k)); await run(0.85, (k) => door.swing(k, riders)); await go; game.porter = false; },
    async shut() { const from = door.ajar; if (!from) return; const riders = c.riders(); await run(0.6, (k) => door.swing(from * (1 - k), riders), (t) => t * t); sfx.doorShut(); c.layOut(); },
    // To the door, open it, see what is there, take it or leave it. True if you said you would carry it
    async fetch(b, title, text) {
      api.stand(b); await goTo('door', 0.9); game.step = 'door-open'; say(title, 'Somebody knocked, and went away again.');
      if (!quick() && await ask([door.hit], [{ id: 'back', label: 'Turn back', kind: 'secondary' }, { id: 'open', label: 'Open the door', icon: 'door' }]) === 'back') return false;
      goTo(view(V(DOOR_X - 0.5, -0.02, 2.0), V(DOOR_X + 0.5, 1.25, 2.3), Math.PI, 0.44, 46, 1.3), 1.2); await api.open(); game.step = 'package'; say(title, text);
      if (await ask([b.grab || b.hit], [{ id: 'back', label: 'Leave it there', kind: 'secondary' }, { id: 'take', label: b.bundle.heavy ? 'Wheel it in' : 'Pick it up', icon: 'crate' }]) === 'back') { await api.shut(); return false; }
      return true;
    },
    // All the way from where it stands to the middle of the table
    async bring(b, top, then) {
      if (held) return false; held = b; game.porter = true; rate = 1; game.step = 'carry'; say(b.bundle.heavy ? 'Mind the step' : 'Careful', 'Tap to hurry.');
      const g = b.group; world.attach(g); const from = { x: g.position.x, y: g.position.y + b.bundle.low, z: g.position.z, a: g.rotation.y }, out = from.z > 1.8, trip = journey(b.bundle, from, top), cart = b.bundle.heavy ? cartFor(b) : null, eye0 = camera.position.clone(), look0 = rig.now.target.clone(), fov0 = rig.now.fov, one = trip.at('lift', 0);
      let open = out; // it falls shut behind you as soon as there is room for it to
      // Walk up to it first
      await run(0.45, (k) => rig.free(eye0.clone().lerp(V(...one.eye), k), look0.clone().lerp(V(...one.look), k), fov0 + (50 - fov0) * k));
      b.bundle.heavy ? sfx.wheels(1.6) : sfx.pickup();
      for (const { id, secs } of trip.phases) {
        if (id === 'walk') sfx.steps(4); if (id === 'raise' && cart) sfx.pump(); if (id === 'over') { if (cart) sfx.slide(); } if (id === 'set') then?.();
        await run(secs, (_, t) => { const p = trip.at(id, t); turn(b, p.x, p.y, p.z, p.a); if (cart) { cart.visible = true; cart.position.set(p.cart[0], 0, p.cart[1]); cart.rotation.y = p.cart[2]; cart.userData.up(p.cart[3]); } if (id !== 'set') rig.free(V(...p.eye), V(...p.look), 50); if (open && clearOfDoor(b.bundle, p)) { open = false; api.shut(); } });
      }
      if (open) api.shut();
      turn(b, TABLE.x, top, TABLE.z, FRONT); b.bundle.heavy ? sfx.heavy() : sfx.thump(); if (b.bundle.heavy) rig.shake = 0.02; held = null; game.porter = false; rate = 1;
      if (cart) { carts.delete(b); rollAway(cart, trip, out); }
      return true;
    },
    // The same way back, out into the corridor
    async takeOut(b, top) {
      if (held) return; held = b; game.porter = true; rate = 1; const trip = journey(b.bundle, { x: SLOTS[0][0], y: b.bundle.heavy ? DECK : 0, z: SLOTS[0][1], a: angle(b) }, top), cart = b.bundle.heavy ? cartFor(b) : null; await api.open(); game.porter = true;
      const last = trip.at('over', 1), eye0 = camera.position.clone(), look0 = rig.now.target.clone(), fov0 = rig.now.fov; if (cart) { cart.position.set(last.cart[0], 0, last.cart[1]); cart.rotation.y = last.cart[2]; cart.userData.up(last.cart[3]); sfx.pump(); } await run(0.4, (k) => rig.free(eye0.clone().lerp(V(...last.eye), k), look0.clone().lerp(V(...last.look), k), fov0 + (50 - fov0) * k));
      for (const { id, secs } of [...trip.phases].reverse()) { if (id === 'walk') sfx.steps(4); await run(secs, (_, t) => { const p = trip.at(id, 1 - t); turn(b, p.x, p.y, p.z, p.a); if (cart) { cart.position.set(p.cart[0], 0, p.cart[1]); cart.rotation.y = p.cart[2]; cart.userData.up(p.cart[3]); } rig.free(V(...p.eye), V(...p.look), 50); }); }
      sfx.setdown(b.bundle.heavy); await api.shut(); b.group.visible = false; if (cart) { cart.removeFromParent(); carts.delete(b); } held = null; game.porter = false; sfx.steps(4);
    },
  };
  // As far as the hatch, by hand
  api.toHatch = async (b, top) => {
    held = b; game.porter = true; const spot = door.shelfIn, trip = journey(b.bundle, { x: spot.x, y: spot.y, z: spot.z, a: 2 * Math.PI }, top), last = trip.at('over', 1), eye0 = camera.position.clone(), look0 = rig.now.target.clone(), fov0 = rig.now.fov; b.group.rotation.y = FRONT; sfx.pickup(); await run(0.3, (k) => rig.free(eye0.clone().lerp(V(...last.eye), k), look0.clone().lerp(V(...last.look), k), fov0 + (50 - fov0) * k));
    for (const { id, secs } of [...trip.phases].reverse()) if (id !== 'lift') await run(secs, (_, t) => { const p = trip.at(id, 1 - t); turn(b, p.x, p.y, p.z, p.a); rig.free(V(...p.eye), V(...p.look), 50); });
    held = null; game.porter = false;
  };
  async function rollAway(cart, trip, out) {
    const h = cart.userData; const y0 = trip.at('over', 1).cart[3]; await run(0.5, (k) => h.up(y0 + (DECK - y0) * k), ease, true); sfx.wheels(1.2);
    if (out) await run(1.2, (k) => { const p = trip.at('walk', 1 - k * 0.5); // off behind you, this side of the door: that stays shut
      cart.position.set(p.cart[0], 0, p.cart[1]); cart.rotation.y = p.cart[2]; }, ease, true);
    cart.removeFromParent();
  }
  void damp; return api;
}
