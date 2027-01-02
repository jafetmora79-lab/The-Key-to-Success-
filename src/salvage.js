// Containers you bought: in by the door, unwrapped on the side table, opened, and emptied by hand.
import * as THREE from '../vendor/three.module.js';
import { makeContainer, makeItem, Rings, Sweep, Cells, Force, bend } from './containers.js';
import { crumple } from './crates.js';
import { wrapFor } from './packing.js';
import './things.js';
import { Latches, Dial, Sliders } from './mechs.js';
import { TABLE } from './apartment.js';
import { boxById, thingById, CATS, RARITY } from './items.js';
import { keyFor } from './collection.js';
import * as market from './market.js';
import { owns } from './economy.js';
import { ui, dollars } from './ui.js';
import { sfx } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), E = (x, y, z) => new THREE.Euler(x, y, z), FRONT = Math.PI / 2;
const MECH = { rings: Rings, sweep: Sweep, cells: Cells, latches: Latches, dial: Dial, sliders: Sliders };
const TEXT = {
  latches: ['Work the catches', 'Drag a catch upwards. The grease gives a little each time.', 'Drag each catch up.'],
  dial: ['Find the dead spots', 'Turn the dial. The gauge climbs as you get close. Let go when it turns green.', 'Turn, and let go on green.'],
  sliders: ['Clear the channel', 'Slide the bars until every gap is in the middle. Each bar drags the one below it. Start at the top.', 'Gaps to the middle. Top bar first.'],
};

// Dust from under a lid nobody has lifted for years
function makeDust(world) {
  const g = new THREE.Group(), bits = []; world.add(g); g.visible = false;
  const geo = new THREE.PlaneGeometry(0.012, 0.012), m = new THREE.MeshBasicMaterial({ color: 0xa89a80, transparent: true, opacity: 0.5, depthWrite: false });
  for (let i = 0; i < 26; i++) { const b = new THREE.Mesh(geo, m); g.add(b); bits.push({ b, v: V(0, 0, 0) }); }
  let left = 0;
  return {
    puff(p, r) { left = 1.5; g.visible = true; for (const { b, v } of bits) { b.position.set(p.x + (Math.random() - 0.5) * r, p.y, p.z + (Math.random() - 0.5) * r); v.set((Math.random() - 0.5) * 0.3, 0.1 + Math.random() * 0.25, (Math.random() - 0.5) * 0.3); b.rotation.set(Math.random(), 1.2 + Math.random(), Math.random() * 3); b.scale.setScalar(0.5 + Math.random()); } },
    update(dt) { if (!left) return; left = Math.max(0, left - dt); m.opacity = 0.5 * Math.min(1, left); g.visible = left > 0; for (const { b, v } of bits) { b.position.addScaledVector(v, dt); v.multiplyScalar(1 - dt * 1.6); } },
  };
}
// Drag to turn a thing where it stands
class Turning { constructor(o) { this.o = o; } down(e) { this.x = e.nx; } move(e) { if (this.x === undefined) return; this.o.rotation.y += (e.nx - this.x) * 3.4; this.x = e.nx; } up() { this.x = undefined; } wheel(e) { this.o.rotation.y += e.delta > 0 ? 0.2 : -0.2; } update() {} dispose() {} }

import { lockState, setLock } from './keep.js';
export function makeSalvage(c, table) {
  const { world, state, rig, goTo, view, ask, hands, say, teach, tween, wait, flyTo, persist, pivot, sizeHold, Inspecting, porter } = c, { around, plateView, top } = table.help;
  const shown = new Map(), dust = makeDust(world);
  const step = (s) => { c.game.step = s; }, type = (x) => boxById(x.kind);
  function boxOf(x) {
    let b = shown.get(x.no); if (b) return b;
    b = makeContainer(x.kind); shown.set(x.no, b); world.add(b.group); b.entry = { box: {} };
    // The lock is built once, with the box, and stays on it
    b.mech = new MECH[type(x).lock](b.plate, { rig, seed: Math.abs(x.no), hard: type(x).hard, help: owns(state, 'picks') }); if (x.lock?.k === 'seals') { x.blows = x.lock; delete x.lock; } setLock(b.mech, x.lock); b.mech.update(0.5); if (x.blows) bend(b.plate, 3 - x.blows.v[0]);
    if (x.packed) { b.wrap = wrapFor(b, type(x)); b.group.add(b.wrap); for (const o of b.group.children) if (o !== b.wrap) { o.userData.was = o.visible; o.visible = false; } }
    porter.measure(b, type(x).kg, !!type(x).large); b.grab = b.wrap?.userData.hit; return b;
  }
  const unhide = (b) => { for (const o of b.group.children) if (o !== b.wrap && o.userData.was !== undefined) o.visible = o.userData.was; };
  const inner = (x) => !x.price, here = () => state.crates.filter((x) => x.at === 'here' && !porter.expecting(shown.get(x.no)) && shown.get(x.no) !== lifted), onTable = () => state.crates.find((x) => x.at === 'table');
  const busy = () => !!onTable() || state.jobs.some((j) => j.status === 'table');
  let lifted = null; porter.source(() => here().filter((x) => !inner(x)).map(boxOf));
  function stand() { porter.stand(); porter.standInside(here().filter(inner).map(boxOf)); }
  const scar = (b) => bend(b.plate, 3);
  const front = (x) => !!boxOf(x).lid && ['hotel', 'oldsafe', 'private', 'safe'].includes(x.kind);

  const api = {
    here, onTable, busy, stand, boxFor: (x) => boxOf(x), reset() { for (const b of shown.values()) b.group.removeFromParent(); shown.clear(); api.lay(); },
    lay() { stand(); const x = onTable(); if (x) { const b = boxOf(x); porter.seat(b, top()); if (x.open) { if (x.broke) scar(b); b.open(1); fill(x, b, true); } } },
    update(dt) { dust.update(dt); const x = onTable(), m = x && shown.get(x.no)?.mech; if (m && !m.live) m.update(dt); },
    meshes: () => here().map((x) => boxOf(x).group), crateOf: (g) => here().find((x) => shown.get(x.no)?.group === g || shown.get(x.no) === g),
    arrive(x) { porter.arrive(boxOf(x), `${type(x).name}: delivered. It is outside your door.`); },
    // A box that came out of another one stands inside already
    look: () => { const x = here()[0]; if (!inner(x)) return 'door'; const p = boxOf(x).group.position; return view(V(p.x - 0.3, 0, p.z - 0.3), V(p.x + 0.3, 0.4, p.z + 0.2), Math.PI + 0.6, 0.5, 38, 1.1); },
    async haul(x) {
      const b = boxOf(x); if (lifted || porter.carrying) return; if (x.packed === false && b.wrap) { b.wrap.removeFromParent(); b.wrap = null; }
      if (inner(x)) { stand(); await goTo(api.look(), 0.7); } else if (!await porter.fetch(b, type(x).name, `From ${market.sellerById(x.seller).name}. ${type(x).large ? 'They left it on a trolley.' : ''}`)) return;
      // It is only on the table, as far as the save knows, once it stands there. Until then it is still by the door
      lifted = b; try { if (!await porter.bring(b, top(), () => goTo(around(0.1, 0.36, FRONT, b), 0.8))) return; x.at = 'table'; persist(); } finally { lifted = null; }
      await api.work(x);
    },
    async work(x) {
      const b = boxOf(x), t = type(x), clue = market.clues(x);
      step('crate'); goTo(around(0.1, 0.36, FRONT, b), 0.8);
      if (x.packed) {
        say(t.name, `From ${market.sellerById(x.seller).name}. Tap to cut the string.`);
        if (await ask([b.wrap.userData.hit], [{ id: 'back', label: 'Later', kind: 'secondary' }, { id: 'go', label: 'Unwrap it' }]) === 'back') return;
        sfx.tape(); setTimeout(() => { unhide(b); sfx.paper(); }, 320); await tween(1.1, (k) => b.wrap.userData.off(k)); b.wrap.removeFromParent(); b.wrap = null; unhide(b); x.packed = false; persist();
      }
      while (!x.open) {
        step('crate'); say(t.name, x.price ? `${clue.cond}. ${clue.origin}.`.replace('..', '.') : 'It came out of another one.');
        const a = await ask([b.hit], [{ id: 'back', label: 'Leave it', kind: 'secondary' }, { id: 'turn', label: 'Turn it', kind: 'secondary', icon: 'undo' }, { id: 'force', label: 'Force it', kind: 'danger', more: true }, ...(keyFor(state, x.kind) ? [{ id: 'key', label: `Try the ${keyFor(state, x.kind).name.toLowerCase()}`, icon: 'lock' }] : []), { id: 'go', label: 'Work on the lock' }]);
        if (a === 'key') { await solve(x, b, false, keyFor(state, x.kind)); continue; }
        if (a === 'back') return;
        if (a === 'turn') { say(t.name, `${t.text} Drag to turn it.`); await hands(() => new Turning(b.group), (done) => [{ label: 'Done', onClick: () => done() }]); const from = ((b.group.rotation.y - FRONT + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; await tween(0.35, (k) => { b.group.rotation.y = FRONT + from * (1 - k); }); continue; }
        if (a === 'force') { if (!await ui.confirm('Force it?', 'It will open. Anything delicate inside may not survive, and you can’t know what is in there.', 'Force it', { no: 'Put the hammer down', danger: true })) continue; await solve(x, b, true); continue; }
        await solve(x, b, false);
      }
      await empty(x, b);
    },
  };

  async function solve(x, b, force, old) {
    const t = type(x), text = force ? ['Force it', 'Hold to draw the hammer back, let go to strike. Amber breaks a seal. Red breaks a seal and whatever is behind it.', 'Hold, and let go on amber.'] : TEXT[t.lock] || table.help.TEXT[t.lock];
    step('puzzle'); await goTo(plateView(b), 0.7); // the lock you saw from a step back is the one you put your hands on if (!old) teach(...text);
    if (old) { say(old.name, 'It goes in as if it had never been out.'); const k = makeItem(old); b.plate.add(k); k.rotation.set(Math.PI / 2, 0, 0); k.scale.setScalar(1.3 / Math.max(k.userData.size.x, k.userData.size.z)); await tween(0.7, (q) => k.position.set(0, 0, 1.4 - q)); sfx.click(); await tween(0.5, (q) => { k.rotation.z = q * 1.5; }); sfx.unlock(); await wait(0.5); k.removeFromParent(); }
    let r; const m = force ? null : b.mech, key = force ? 'blows' : 'lock'; c.game.keep = () => { const s = lockState(c.game.mech); if (s) x[key] = s; else delete x[key]; }; // what has given stays given
    try { r = old ? 'open' : await hands((done) => { if (!force) return (c.game.mech = m.wake({ finish: done, sfx, help: owns(state, 'picks') })); const f = (c.game.mech = new Force(b.plate, { finish: done, sfx, help: owns(state, 'stand') })); setLock(f, x.blows); return f; }, (done, m) => [...(force ? [] : [{ label: 'Step back', kind: 'secondary', onClick: () => done('back') }]), ...(t.lock === 'sweep' && !force ? [{ label: 'Press', onClick: () => m.down() }] : [])]); } finally { if (!old) c.game.keep(); c.game.keep = null; }
    if (r === 'back') { goTo(around(0.1, 0.36, FRONT, b), 0.5); return; }
    x.open = true; delete x.lock; delete x.blows; if (force) { x.broke = true; scar(b); } if (r === 'ruined') market.ruin(x); // settled before you see it
    const up = market.opened(state, x); persist(); c.apply(); fill(x, b);
    step('open-box'); goTo(around(0.1, front(x) ? 0.34 : 0.72, FRONT, b, 0.06), 1); say(r === 'ruined' ? 'That went through more than the lock.' : force ? 'The plate comes away.' : 'It gives.', 'Slowly.');
    await wait(0.45); sfx.creak(); sfx.hinge(); dust.puff(V(TABLE.x, top() + b.size.y * 0.7, TABLE.z), b.size.x); await tween(1.3, (k) => b.open(k * k * (3 - 2 * k)));
    if (x.band === 'wow') sfx.sting(); if (up) { sfx.level(); ui.toast(`Workshop level ${up}`, 'good'); }
  }
  function fill(x, b, quiet) {
    const n = x.items.length; b.things = x.items.map((it, i) => { const m = makeItem(thingById(it.id)); b.group.add(m); const fit = Math.min(1, b.room / Math.max(m.userData.size.x, m.userData.size.z)); m.scale.setScalar(fit); const p = b.spot(i, n); m.position.copy(p); m.rotation.y = ((i * 37 + x.no) % 11 - 5) * 0.12; Object.assign(m.userData, { it, fit, home: p.clone(), turn: m.rotation.clone() }); return m; });
    b.paper = []; if (quiet || x.looked || front(x)) return;
    const s = b.size, k = s.x > 0.3 ? 5 : 3; for (let i = 0; i < k; i++) { const r = Math.min(s.x / (k * 0.9), s.z * 0.34), q = crumple(r); b.group.add(q); q.position.set((i - (k - 1) / 2) * (s.x * 0.8 / k), b.spot(0, 1).y + 0.03, ((i % 2) - 0.5) * s.z * 0.28); q.rotation.y = i * 1.3; b.paper.push(q); }
  }
  async function empty(x, b) {
    const t = type(x);
    goTo(around(0.05, front(x) ? 0.3 : 0.95, FRONT, b, 0.03), 0.6);
    while (b.paper.length) {
      step('paper'); say('Old newspaper', 'Tap it out of the way.');
      const q = await ask(b.paper.map((p) => p.userData.hit), [{ id: 'all', label: 'Clear it out', kind: 'secondary' }]);
      const list = q === 'all' ? b.paper : b.paper.filter((p) => p.userData.hit === q); b.paper = b.paper.filter((p) => !list.includes(p)); sfx.paper();
      await Promise.all(list.map((p, i) => wait(i * 0.07 + 0.001).then(() => flyTo(p, world, { p: V(TABLE.x + 0.55 + i * 0.09, 0.03, TABLE.z + 0.35 - i * 0.14), arc: 0.15, seconds: 0.45 })).then(() => { setTimeout(() => p.removeFromParent(), 2500); })));
    }
    x.looked = true; persist();
    while (x.items.length) {
      step('contents'); const list = b.things.filter((m) => x.items.includes(m.userData.it));
      say(x.price ? `${t.name}, ${dollars(x.price)}` : t.name, `${list.length} thing${list.length > 1 ? 's' : ''} inside. Tap one to lift it out.`);
      const seen = list.filter((m) => m.userData.seen), a = await ask(list.map((m) => m.userData.hit), [{ id: 'back', label: 'Leave it open', kind: 'secondary' }, ...(seen.length || x.took.length ? [{ id: 'all', label: 'Take everything' }] : [{ id: 'one', label: 'Lift something out' }])]);
      if (a === 'back') return;
      if (a === 'all') { for (const m of list) { await take(x, m, 0.28); } continue; }
      await lift(x, b, a === 'one' ? list[0] : list.find((m) => m.userData.hit === a));
    }
    // The books on this one, then the box itself goes for scrap
    step('tally'); const r = market.clearCrate(state, x.no); persist(); c.apply(); sfx.clunk();
    await goTo(around(0.1, 0.5, FRONT, b), 0.4);
    if (r && x.price) await ui.note(t.name, [`Purchase price: ${dollars(r.price)}`, `Items recovered: ${r.count}`, `Resale value: ${dollars(r.resale)}`, `If you sell it all: ${r.profit < 0 ? 'a loss of ' : 'a profit of '}${dollars(Math.abs(r.profit))}`].join('\n'), [{ id: 'ok', label: 'Break up the box' }], false);
    sfx.smash(0.4); await tween(0.4, (k) => { b.group.scale.set(1, 1 - k * 0.97, 1); }); b.group.removeFromParent(); shown.delete(x.no);
    stand(); void view;
  }
  async function take(x, m, seconds = 0.4) {
    const got = market.takeItem(state, x, m.userData.it.uid); persist(); c.apply(); sfx.clink();
    await flyTo(m, c.camera, { p: V(0.1, -0.3, -0.4), s: 0.5, seconds }); m.removeFromParent();
    if (got.up) { sfx.level(); ui.toast(`Workshop level ${got.up}`, 'good'); } else if (got.item.inner) { ui.toast('It can go on the table next.'); stand(); } else if (got.first) ui.toast(`New find: ${thingById(got.item.id).name}`, 'good');
    return got;
  }
  async function lift(x, b, m) {
    const it = m.userData.it, def = thingById(it.id), size = m.userData.size; m.userData.seen = true; step('item'); def.m === 'doc' || def.m === 'cash' ? sfx.paper() : sfx.clink();
    sizeHold(Math.max(size.x, size.z) * 2.2, Math.max(size.x, size.z, size.y) * 2.1);
    await flyTo(m, pivot, { p: V(0, Math.max(size.x, size.z) * 0.18, 0), r: E(1.0, 0, 0), s: 1, arc: 0.06, seconds: 0.55 });
    const v = market.estimate(it), worth = it.inner ? 'Worth whatever is in it.' : def.cat === 'junk' ? (v ? `A dealer might give ${dollars(v)}.` : 'Worth nothing.') : it.known ? `Worth ${dollars(v)}.` : `Looks like about ${dollars(v)}. Have it appraised to be sure.`;
    say(`${def.name}${it.hurt ? ', broken' : ''}`, `${def.text} ${worth}`); if (def.rar >= 4) sfx.sting();
    ui.readout(`${RARITY[def.rar]}, ${CATS[def.cat].toLowerCase()}${state.found[def.id] ? '' : '. Never seen before'}`);
    document.body.classList.add('reading-item');
    const r = await hands(() => new Inspecting(pivot, { yaw: 0, pitch: 0 }), (done) => [{ label: 'Put it back', kind: 'secondary', onClick: () => done('back') }, { label: 'Take it', onClick: () => done('take') }]);
    document.body.classList.remove('reading-item'); ui.readout('');
    if (r === 'take') return void await take(x, m);
    await flyTo(m, b.group, { p: m.userData.home, r: m.userData.turn, s: m.userData.fit, arc: 0.05, seconds: 0.4 }); sfx.click();
  }
  return api;
}
