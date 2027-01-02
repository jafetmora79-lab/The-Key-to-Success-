// Containers you bought: in by the door, unwrapped on the side table, opened, and emptied by hand.
import * as THREE from '../vendor/three.module.js';
import { makeContainer, makeItem, Force, bend } from './containers.js';
import './crates.js';
import { pack, sentIn, bounds, paddings, foamBed } from './packing.js';
import { ROOM, DIMS, arrange, heights, fillingOf } from './layout.js';
import './things.js';
import { LOCKS, TEXT } from './boxlocks.js';
import { TABLE } from './apartment.js';
import { boxById, thingById, CATS, RARITY } from './items.js';
import { keyFor } from './collection.js';
import * as market from './market.js';
import { owns } from './economy.js';
import { ui, dollars } from './ui.js';
import { sfx } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), E = (x, y, z) => new THREE.Euler(x, y, z), FRONT = Math.PI / 2;
const isDrop = (x) => x.kind === 'mystery';
export const dropBox = (x) => pack('mystery', new THREE.Box3(V(-0.125, 0, -0.095), V(0.125, 0.138, 0.095)), { who: 'blindbid', no: Math.abs(x.no), cond: x.cond });
// For the contact sheets
export const mechFor = (plate, kind, seed, rig) => new LOCKS[boxById(kind).lock](plate, { seed, rig: rig || {}, hard: boxById(kind).hard });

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

// Cutting, tearing, prising: the further you drag, the further it goes
class Undoing { constructor(p, o) { Object.assign(this, o, { p, k: 0, last: 0 }); } down(e) { this.x = e.nx; this.y = e.ny; } move(e) { if (this.x === undefined || this.k >= 1) return; this.k = Math.min(1, this.k + (Math.abs(e.nx - this.x) + Math.abs(e.ny - this.y)) * 1.15); this.x = e.nx; this.y = e.ny; this.p.cut(this.k); if (this.k - this.last > 0.14) { this.last = this.k; this.sound(); } if (this.k >= 1) this.finish('cut'); } up() { this.x = undefined; } wheel(e) { this.x ??= 0; this.y ??= 0; this.move({ nx: this.x + 0.12, ny: this.y }); void e; } update() {} dispose() {} }

import { lockState, setLock } from './keep.js';
export function makeSalvage(c, table) {
  const { world, state, rig, goTo, view, ask, hands, say, teach, tween, wait, flyTo, persist, pivot, sizeHold, Inspecting, porter } = c, { around, plateView, top } = table.help;
  const shown = new Map(), dust = makeDust(world);
  const step = (s) => { c.game.step = s; }, type = (x) => boxById(x.kind);
  function boxOf(x) {
    let b = shown.get(x.no); if (b) return b;
    b = makeContainer(x.kind); shown.set(x.no, b); world.add(b.group); b.entry = { box: {} };
    if (isDrop(x)) { b.wrap = dropBox(x); b.group.add(b.wrap.root); if (x.open) { b.wrap.cut(1); b.wrap.unfold(1); } porter.measure(b, type(x).kg, false); b.grab = b.wrap.hit; return b; }
    // The lock is built once, with the box, and stays on it
    b.mech = new LOCKS[type(x).lock](b.plate, { rig, seed: Math.abs(x.no), hard: type(x).hard, help: owns(state, 'picks') }); if (x.lock?.k === 'seals') { x.blows = x.lock; delete x.lock; } setLock(b.mech, x.lock); b.mech.update(0.5); if (x.blows) bend(b.plate, 3 - x.blows.v[0]);
    if (x.packed) { const q = bounds(b.group); b.wrap = pack(sentIn(x.kind, x.no), q, { who: x.seller, no: Math.abs(x.no), cond: x.cond }); b.group.add(b.wrap.root); for (const o of b.group.children) if (o !== b.wrap.root) { o.userData.was = o.visible; o.visible = false; } }
    porter.measure(b, type(x).kg, !!type(x).large); b.grab = b.wrap?.hit; return b;
  }
  const unhide = (b) => { for (const o of b.group.children) if (o !== b.wrap?.root && o.userData.was !== undefined) o.visible = o.userData.was; };
  const inner = (x) => !x.price, here = () => state.crates.filter((x) => x.at === 'here' && !porter.expecting(shown.get(x.no)) && shown.get(x.no) !== lifted), onTable = () => state.crates.find((x) => x.at === 'table');
  const busy = () => !!onTable() || state.jobs.some((j) => j.status === 'table');
  let lifted = null; porter.source(() => here().filter((x) => !inner(x)).map(boxOf));
  function stand() { porter.stand(); porter.standInside(here().filter(inner).map(boxOf)); }
  const scar = (b) => bend(b.plate, 3);
  const front = (x) => !!boxOf(x).lid && ['hotel', 'oldsafe', 'private', 'safe'].includes(x.kind);

  const api = {
    here, onTable, busy, stand, boxFor: (x) => boxOf(x), reset() { for (const b of shown.values()) { b.group.removeFromParent(); for (const p of b.litter || []) p.removeFromParent(); } shown.clear(); api.lay(); },
    lay() { stand(); const x = onTable(); if (x) { const b = boxOf(x); porter.seat(b, top()); if (x.open) { if (x.broke) scar(b); b.open(1); fill(x, b); } } },
    update(dt) { dust.update(dt); for (const r of [...runs]) { r.t = Math.min(1, r.t + (dt * rate) / r.seconds); r.fn(r.t); if (r.t >= 1) { runs.delete(r); r.done(); } } const x = onTable(), m = x && shown.get(x.no)?.mech; if (m && !m.live) m.update(dt); },
    meshes: () => here().map((x) => boxOf(x).group), crateOf: (g) => here().find((x) => shown.get(x.no)?.group === g || shown.get(x.no) === g),
    arrive(x) { porter.arrive(boxOf(x), `${type(x).name}: delivered. It is outside your door.`); },
    // A box that came out of another one stands inside already
    look: () => { const x = here()[0]; if (!inner(x)) return 'door'; const p = boxOf(x).group.position; return view(V(p.x - 0.3, 0, p.z - 0.3), V(p.x + 0.3, 0.4, p.z + 0.2), Math.PI + 0.6, 0.5, 38, 1.1); },
    async haul(x) {
      const b = boxOf(x); if (lifted || porter.carrying) return; if (x.packed === false && b.wrap && !isDrop(x)) { b.wrap.root.removeFromParent(); b.wrap = null; }
      if (inner(x)) { stand(); await goTo(api.look(), 0.7); } else if (!await porter.fetch(b, type(x).name, `From ${market.sellerById(x.seller).name}. ${type(x).large ? 'They left it on a trolley.' : ''}`)) return;
      // It is only on the table, as far as the save knows, once it stands there. Until then it is still by the door
      lifted = b; try { if (!await porter.bring(b, top(), () => goTo(around(0.1, 0.36, FRONT, b), 0.8))) return; x.at = 'table'; persist(); } finally { lifted = null; }
      await api.work(x);
    },
    async work(x) {
      const b = boxOf(x), t = type(x), clue = market.clues(x);
      step('crate'); goTo(around(0.1, 0.36, FRONT, b), 0.8);
      if (isDrop(x)) { if (!x.open && !await slit(x, b)) return; await empty(x, b); return; }
      if (x.packed) {
        if (!await unpack(x, b)) return;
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

  // The Mystery Drop: tape, flaps, and whatever it is. What it is was settled when you paid.
  async function slit(x, b) {
    const w = b.wrap, sound = () => sfx.rip(); step('unpack'); goTo(around(0.14, 0.5, FRONT, b, 0.03), 0.7); say(w.lines[0], w.lines[1]);
    const r = await hands((finish) => new Undoing(w, { finish, sound }), (done) => [{ label: 'Later', kind: 'secondary', onClick: () => done('back') }, { label: w.lines[2], onClick: () => done('auto') }]); if (r === 'back') { w.cut(0); return false; }
    if (r !== 'cut') { const k0 = c.game.active?.k || 0; sound(); setTimeout(sound, 160); await tween(0.5, (k) => w.cut(k0 + (1 - k0) * k)); } w.cut(1);
    x.packed = false; x.open = true; const up = market.opened(state, x); plan(x); persist(); c.apply(); fill(x, b); step('open-box'); say(boxById(x.kind).name, 'One thing. It shifts when you touch the box.'); await wait(0.35);
    goTo(around(0.05, 0.95, FRONT, b, 0.03), 0.9); sfx.flap(); setTimeout(() => sfx.flap(), 300); setTimeout(() => sfx.flap(), 620); await tween(1.05, (k) => w.unfold(k)); dust.puff(V(TABLE.x, top() + b.size.y, TABLE.z), 0.2); if (up) { sfx.level(); ui.toast(`Workshop level ${up}`, 'good'); } return true;
  }
  // Slit, unfold, lift out, put the packaging away. A few seconds, and quicker once you have done it before.
  async function unpack(x, b) {
    const w = b.wrap, t = type(x), sound = () => sfx[w.sound === 'paper' ? 'rustle' : { tape: 'rip', strap: 'unstrap' }[w.sound] || w.sound](), y0 = b.group.position.y; let quick = false;
    step('unpack'); goTo(around(0.16, 0.42, FRONT, b, Math.max(0, w.H - b.size.y) + (w.style === 'lift' && !w.low ? b.size.y * 0.5 : 0)), 0.7); say(w.lines[0], w.lines[1]);
    const r = await hands((finish) => new Undoing(w, { finish, sound }), (done) => [{ label: 'Later', kind: 'secondary', onClick: () => done('back') }, ...((state.opens || 0) >= 2 ? [{ label: 'Quick unpack', kind: 'secondary', onClick: () => done('quick') }] : []), { label: w.lines[2], onClick: () => done('auto') }]);
    if (r === 'back') { w.cut(0); return false; }
    quick = r === 'quick'; const rate = quick ? 0.55 : 1, go = (s, f) => tween(s * rate, f), ease = (k) => k * k * (3 - 2 * k); say(t.name, `From ${market.sellerById(x.seller).name}.`);
    if (r !== 'cut') { const k0 = c.game.active?.k || 0; sound(); setTimeout(sound, 160 * rate); await go(0.45, (k) => w.cut(k0 + (1 - k0) * k)); } w.cut(1); unhide(b);
    if (w.how !== 'envelope' && !w.soft) { sfx.flap(); setTimeout(() => sfx.flap(), 260 * rate); } await go(w.soft ? 0.05 : 0.75, (k) => w.unfold(k));
    const out = w.style === 'lift' ? (w.low ? 0.035 : w.H + 0.035) : 0; world.attach(w.root); const from = w.root.position.clone(), away = TABLE.x + 0.5 + w.D / 2;
    if (out) { sfx.pickup(); await go(0.6, (k) => { b.group.position.y = y0 + out * ease(k); }); }
    if (w.style === 'hood') { (w.soft ? sfx.fabric : sfx.pry)(); await go(0.75, (k) => { w.root.position.y = from.y + k * k * (1.1 + w.H); }); w.root.removeFromParent(); sfx.setdown(false); }
    else { (w.low || w.style === 'slide' ? sfx.rustle : sfx.flatten)(); if (!w.low) await go(0.22, (k) => w.flat(k)); await go(0.4, (k) => { w.root.position.x = from.x + (away - from.x) * k * k; }); sfx.slide(); tween(0.3, (k) => { w.root.position.y = from.y * (1 - k * k); }).then(() => w.root.removeFromParent()); }
    b.wrap = null; b.grab = undefined; porter.measure(b, t.kg, !!t.large); const y = b.group.position.y; porter.seat(b, top()); const y1 = b.group.position.y;
    await go(0.35, (k) => { b.group.position.y = y + (y1 - y) * k * k; }); sfx.setdown(t.kg > 12); x.packed = false; persist(); return true;
  }
  async function solve(x, b, force, old) {
    const t = type(x), text = force ? ['Force it', 'Hold to draw the hammer back, let go to strike. Amber breaks a seal. Red breaks a seal and whatever is behind it.', 'Hold, and let go on amber.'] : TEXT[t.lock];
    step('puzzle'); await goTo(plateView(b), 0.7); if (!old) teach(...text); // the lock you saw from a step back is the one you put your hands on
    if (old) { say(old.name, 'It goes in as if it had never been out.'); const k = makeItem(old); b.plate.add(k); k.rotation.set(Math.PI / 2, 0, 0); k.scale.setScalar(1.3 / Math.max(k.userData.size.x, k.userData.size.z)); await tween(0.7, (q) => k.position.set(0, 0, 1.4 - q)); sfx.click(); await tween(0.5, (q) => { k.rotation.z = q * 1.5; }); sfx.unlock(); await wait(0.5); k.removeFromParent(); }
    let r; const m = force ? null : b.mech, key = force ? 'blows' : 'lock'; c.game.keep = () => { const s = lockState(c.game.mech); if (s) x[key] = s; else delete x[key]; }; // what has given stays given
    try { r = old ? 'open' : await hands((done) => { if (!force) return (c.game.mech = m.wake({ finish: done, sfx, help: owns(state, 'picks') })); const f = (c.game.mech = new Force(b.plate, { finish: done, sfx, help: owns(state, 'stand') })); setLock(f, x.blows); return f; }, (done) => [...(force ? [] : [{ label: 'Step back', kind: 'secondary', onClick: () => done('back') }])]); } finally { if (!old) c.game.keep(); c.game.keep = null; }
    if (r === 'back') { goTo(around(0.1, 0.36, FRONT, b), 0.5); return; }
    x.open = true; delete x.lock; delete x.blows; if (force) { x.broke = true; scar(b); } if (r === 'ruined') market.ruin(x); // settled before you see it
    const up = market.opened(state, x); plan(x); persist(); c.apply(); fill(x, b);
    step('open-box'); goTo(around(0.1, front(x) ? 0.34 : 0.72, FRONT, b, 0.06), 1); say(r === 'ruined' ? 'That went through more than the lock.' : force ? 'The plate comes away.' : 'It gives.', 'Slowly.');
    await wait(0.45); await reveal(x, b);
    if (x.band === 'wow') sfx.sting(); if (up) { sfx.level(); ui.toast(`Workshop level ${up}`, 'good'); }
  }
  // What holds it shut lets go, the lid gives a little, and then it comes up the way a thing of that weight does. Tap to hurry.
  const LID = { // [catches: seconds, sound], [lid: seconds, sound], how far it gives first, how it moves
    rustbox: [[0.3, 'clasp'], [1, 'creak'], 0.05, 'stiff'], backpack: [[0.55, 'zipper'], [0.8, 'fabric'], 0.04, 'soft'], jewelry: [[0.25, 'clasp'], [1.3, 'click'], 0.03, 'soft'], suitcase: [[0.28, 'clasp'], [0.9, 'fabric'], 0.07, 'soft'], lunchbox: [[0.3, 'clasp'], [0.6, 'hinge'], 0.06, 'loose'], toolbox: [[0.4, 'clamp'], [1, 'hinge'], 0.04, 'weight'],
    casket: [[0.25, 'clasp'], [1.4, 'click'], 0.03, 'soft'], doccase: [[0.25, 'clasp'], [0.8, 'hinge'], 0.05, 'loose'], trunk: [[0.8, 'unstrap'], [1.3, 'creak'], 0.05, 'weight'], briefcase: [[0.16, 'clasp'], [0.8, 'hinge'], 0.08, 'soft'], military: [[0.7, 'clamp'], [0.9, 'hinge'], 0.05, 'weight'], hotel: [[0.4, 'bolts'], [1.5, 'groan'], 0.03, 'heavy'],
    collector: [[0.35, 'clasp'], [1.4, 'board'], 0.03, 'weight'], luxury: [[0.35, 'clasp'], [1.3, 'fabric'], 0.05, 'soft'], oldsafe: [[1, 'bolts'], [2, 'groan'], 0.025, 'heavy'], private: [[0.9, 'bolts'], [1.9, 'groan'], 0.02, 'heavy'], industrial: [[1.5, 'clamp'], [1.5, 'board'], 0.03, 'stiff'], blackbox: [[0.9, 'bolts'], [2, 'groan'], 0.02, 'heavy'],
  }, MOVE = { soft: (k) => k * k * (3 - 2 * k), loose: (k) => 1 - (1 - k) ** 3, weight: (k) => (k < 0.82 ? 1.02 * (k / 0.82) ** 1.7 : 1 + 0.02 * Math.cos(((k - 0.82) / 0.18) * 7) * (1 - (k - 0.82) / 0.18)), heavy: (k) => k * k * k * (k * (6 * k - 15) + 10), stiff: (k) => { const m = k * k * (3 - 2 * k); return k < 0.3 ? m * 0.45 : m * (0.45 + 0.55 * Math.min(1, (k - 0.3) / 0.25)); } };
  const runs = new Set(); let rate = 1; const run = (seconds, fn) => new Promise((done) => runs.add({ t: 0, seconds, fn, done })); addEventListener('pointerdown', () => { if (runs.size) rate = 2.8; });
  async function reveal(x, b) {
    const [[s1, one], [s2, two], give, move] = LID[x.kind] || LID.suitcase, n = Math.max(1, b.catches), heavy = ['heavy', 'weight'].includes(move); rate = state.settings.quick ? 1.8 : 1; let heard = 0; const glow = inside(b), rise = (k) => { for (const p of b.paper || []) p.scale.y = 0.8 + 0.2 * k; glow.material.opacity = 0.42 * Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.72); }; rise(0);
    if (!b.freed) await run(s1, (k) => { b.free(k); const at = one === 'zipper' || one === 'bolts' || s1 < 0.2 ? Math.min(1, heard + (k > 0 ? 1 : 0)) : Math.min(n, Math.floor(k * n * 0.98) + 1); if (at > heard) { sfx[one](heard); heard = at; } });
    await run(0.14, (k) => b.open(give * k)); await run(0.3, () => {}); sfx[two](); dust.puff(V(TABLE.x, top() + b.size.y * (front(x) ? 0.4 : 0.8), TABLE.z + (front(x) ? 0 : 0)), b.size.x);
    await run(s2, (k) => { const m = MOVE[move](k); b.open(give + (1 - give) * m); rise(k); }); b.open(1); sfx.rest(heavy); await run(0.25, (k) => { glow.material.opacity = 0.32 * (1 - k); }); glow.removeFromParent();
  }
  // The lamp finds its way in
  let halo; function inside(b) { if (!halo) { const cv = Object.assign(document.createElement('canvas'), { width: 32, height: 32 }), g = cv.getContext('2d'), q = g.createRadialGradient(16, 16, 1, 16, 16, 16); q.addColorStop(0, 'rgba(255,214,140,1)'); q.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; halo = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }); }
    const [W, D, H, F, oz = 0] = ROOM[b.kind][0], m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), halo); m.rotation.x = -Math.PI / 2; m.position.set(0, F + H * 0.6, oz); b.group.add(m); return m; }
  // Where everything lies is settled once and saved with the box
  const defsOf = (x) => x.items.map((it) => ({ uid: it.uid, def: thingById(it.id) })), low = (x) => { const y = heights(x.kind, defsOf(x), x.lay); return (uid) => y[uid]; };
  function plan(x) {
    if (!ROOM[x.kind] || (x.lay && x.items.every((it) => x.lay[it.uid]))) return; x.lay = arrange(x.kind, defsOf(x), Math.abs(x.no));
    if (fillingOf(x.kind, Math.abs(x.no)) === 'foam') { const y = low(x), f = ROOM[x.kind][0][3]; x.bed = defsOf(x).filter((d) => y(d.uid) < f + 0.003).map((d) => { const [a, z, turn] = x.lay[d.uid], [w, l] = DIMS[d.def.m]; return [a, z, w, l, turn]; }); }
  }
  function fill(x, b) {
    plan(x); const y = x.lay && low(x), n = x.items.length, r = Math.abs(x.no);
    b.things = x.items.map((it, i) => { const m = makeItem(thingById(it.id)); b.group.add(m); let fit = 1; if (x.lay) { const [a, z, turn] = x.lay[it.uid]; m.position.set(a, y(it.uid), z); m.rotation.y = turn; } else { fit = Math.min(1, b.room / Math.max(m.userData.size.x, m.userData.size.z)); m.scale.setScalar(fit); m.position.copy(b.spot(i, n)); m.rotation.y = ((i * 37 + x.no) % 11 - 5) * 0.12; } Object.assign(m.userData, { it, fit, home: m.position.clone(), turn: m.rotation.clone() }); return m; });
    if (x.bed?.length) b.group.add(foamBed(x.kind, x.bed.map(([a, z, w, d, turn]) => ({ x: a, z, w, d, a: turn }))));
    b.paper = []; b.litter = []; if (x.looked || front(x) || !x.lay) return;
    const f = ROOM[x.kind][0][3], on = b.things.filter((m) => (x.lay[m.userData.it.uid][3] || 0) === 0).map((m) => ({ p: m.position, a: m.rotation.y, w: m.userData.size.x / 2 + 0.006, d: m.userData.size.z / 2 + 0.006, t: m.position.y + m.userData.size.y - f }));
    b.sort = fillingOf(x.kind, r); b.paper = paddings(x.kind, b.sort, r, (u, v) => { let t = 0; for (const o of on) { const k = Math.cos(o.a), s = Math.sin(o.a), X = u - o.p.x, Z = v - o.p.z; if (Math.abs(X * k - Z * s) < o.w && Math.abs(X * s + Z * k) < o.d) t = Math.max(t, o.t); } return t; }); for (const p of b.paper) b.group.add(p);
  }
  // What was lying on top of something comes down when that something goes
  function settle(x, b) { if (!x.lay) return; const y = low(x), list = b.things.filter((m) => x.items.includes(m.userData.it) && m.parent === b.group).map((m) => [m, m.position.y, y(m.userData.it.uid)]).filter(([, a, z]) => Math.abs(a - z) > 0.001); if (!list.length) return; for (const [m, , z] of list) m.userData.home.y = z; tween(0.16, (k) => { for (const [m, a, z] of list) m.position.y = a + (z - a) * k * k; }).then(() => sfx.click()); }
  const VOICE = { paper: ['doc', 'cash', 'photo', 'ticket', 'coupons', 'map', 'sealed', 'book', 'stamp', 'cards'], coins: ['coins', 'coin', 'caps'], jewel: ['ring', 'chain', 'necklace', 'locket', 'gem', 'egg'], glass: ['glasses', 'snowglobe', 'opera', 'watchcase'], electric: ['phone', 'calculator', 'remote', 'gadget', 'board', 'battery', 'camera', 'tape', 'motor'], fabric: ['sock', 'shoe', 'wallet'], rest: ['chicken', 'dino', 'toy', 'smallbox', 'idol', 'mask', 'ringbox', 'skate', 'toothbrush'], thump: ['bar'] };
  const heard = (def) => sfx[Object.keys(VOICE).find((k) => VOICE[k].includes(def.m)) || 'clink']();
  const SOFT = { news: ['Old newspaper', 'rustle'], kraft: ['Packing paper', 'rustle'], shred: ['Shredded paper', 'rustle'], velvet: ['A velvet cloth', 'fabric'], silk: ['A silk scarf', 'fabric'], hanky: ['A folded handkerchief', 'fabric'], canvas: ['An oily canvas', 'fabric'], clothes: ['Somebody’s clothes', 'fabric'], foam: ['Cut foam', 'foam'] };
  // Up out of the box, forward past the edge of the table, and down to the floor
  async function aside(x, b, p, i) { const edge = b.size.y + top() + p.userData.r * 0.5 + 0.06, z = TABLE.z + ((i % 3) - 1) * 0.12; b.litter.push(p); await flyTo(p, world, { p: V(TABLE.x + b.size.z * 0.3, edge, z), arc: 0.02, seconds: 0.26 }); await flyTo(p, world, { p: V(TABLE.x + 0.62 + p.userData.r, top() + 0.05, z), r: E(0.5, i, 0.3), arc: 0.03, seconds: 0.24 }); await flyTo(p, world, { p: V(TABLE.x + 0.66 + p.userData.r, 0.03, z), r: E(0.2, i * 1.4, 0), seconds: 0.2 }); }
  async function empty(x, b) {
    const t = type(x);
    goTo(around(0.05, front(x) ? 0.3 : 0.95, FRONT, b, 0.03), 0.6);
    while (b.paper.length) {
      const [name, sound] = SOFT[b.sort] || SOFT.news; step('paper'); say(name, 'Lift it out of the way.');
      const q = await ask(b.paper.map((p) => p.userData.hit), [{ id: 'all', label: 'Clear it out', kind: 'secondary' }]);
      const list = q === 'all' ? b.paper : b.paper.filter((p) => p.userData.hit === q); b.paper = b.paper.filter((p) => !list.includes(p)); sfx[sound]();
      await Promise.all(list.map((p, i) => wait(i * 0.09 + 0.001).then(() => aside(x, b, p, b.litter.length))));
    }
    x.looked = true; persist();
    while (x.items.length) {
      step('contents'); const list = b.things.filter((m) => x.items.includes(m.userData.it));
      say(x.price ? `${t.name}, ${dollars(x.price)}` : t.name, isDrop(x) ? `${thingById(x.items[0].id).name}. Tap it to lift it out.` : `${list.length} thing${list.length > 1 ? 's' : ''} inside. Tap one to lift it out.`);
      const seen = list.filter((m) => m.userData.seen), a = await ask(list.map((m) => m.userData.hit), [{ id: 'back', label: 'Leave it open', kind: 'secondary' }, ...(seen.length || x.took.length ? [{ id: 'all', label: 'Take everything' }] : [{ id: 'one', label: isDrop(x) ? 'Lift it out' : 'Lift something out' }])]);
      if (a === 'back') return;
      if (a === 'all') { for (const m of list) { await take(x, m, 0.28); } continue; }
      await lift(x, b, a === 'one' ? list[0] : list.find((m) => m.userData.hit === a));
    }
    if (isDrop(x)) {
      step('tally'); const got = x.took[0], r = market.clearCrate(state, x.no); persist(); c.apply(); goTo(around(0.1, 0.42, FRONT, b), 0.4); const p = r.profit;
      say(`Found: ${got ? thingById(got.id).name : 'nothing'}`, `Purchase price ${dollars(r.price)}. Resale value ${dollars(r.resale)}. Potential ${p < 0 ? 'loss' : 'profit'} ${dollars(Math.abs(p))}. ${got ? 'It is yours to sell or to keep.' : ''}`);
      await ask([b.hit], [{ id: 'ok', label: 'Flatten the box' }]); sfx.flatten(); await tween(0.35, (k) => b.wrap.flat(k)); await tween(0.25, (k) => { b.group.scale.setScalar(1 - k * 0.9); }); b.group.removeFromParent(); shown.delete(x.no); for (const q of b.litter || []) q.removeFromParent(); stand(); return;
    }
    // The books on this one, then the box itself goes for scrap
    step('tally'); const r = market.clearCrate(state, x.no); persist(); c.apply(); sfx.clunk();
    await goTo(around(0.1, 0.5, FRONT, b), 0.4);
    if (r && x.price) await ui.note(t.name, [`Purchase price: ${dollars(r.price)}`, `Items recovered: ${r.count}`, `Resale value: ${dollars(r.resale)}`, `If you sell it all: ${r.profit < 0 ? 'a loss of ' : 'a profit of '}${dollars(Math.abs(r.profit))}`].join('\n'), [{ id: 'ok', label: 'Break up the box' }], false);
    sfx.smash(0.4); await tween(0.4, (k) => { b.group.scale.set(1, 1 - k * 0.97, 1); }); b.group.removeFromParent(); shown.delete(x.no);
    for (const p of b.litter || []) p.removeFromParent(); stand();
  }
  async function take(x, m, seconds = 0.4) {
    const got = market.takeItem(state, x, m.userData.it.uid); persist(); c.apply(); heard(thingById(m.userData.it.id));
    await flyTo(m, c.camera, { p: V(0.1, -0.3, -0.4), s: 0.5, seconds }); m.removeFromParent(); settle(x, shown.get(x.no));
    if (got.hid) { sfx.sting(); await ui.note('There was something in it', `${thingById(got.hid.id).name}. Folded into the ${thingById(got.item.id).name.toLowerCase()}, where nobody would look twice.`, [{ id: 'ok', label: 'Well, well' }], false); }
    if (got.up) { sfx.level(); ui.toast(`Workshop level ${got.up}`, 'good'); } else if (got.item.inner) { ui.toast('It can go on the table next.'); stand(); } else if (got.first) ui.toast(`New find: ${thingById(got.item.id).name}`, 'good');
    return got;
  }
  async function lift(x, b, m) {
    const it = m.userData.it, def = thingById(it.id), size = m.userData.size; m.userData.seen = true; step('item'); heard(def);
    sizeHold(Math.max(size.x, size.z) * 2.2, Math.max(size.x, size.z, size.y) * 2.1);
    await flyTo(m, pivot, { p: V(0, Math.max(size.x, size.z) * 0.18, 0), r: E(1.0, 0, 0), s: 1, arc: 0.06, seconds: 0.55 });
    const v = market.estimate(it), worth = it.inner ? 'Worth whatever is in it.' : def.cat === 'junk' ? (v ? `A dealer might give ${dollars(v)}.` : 'Worth nothing.') : it.known ? `Worth ${dollars(v)}.` : `Looks like about ${dollars(v)}. Have it appraised to be sure.`;
    say(`${def.name}${it.hurt ? ', broken' : ''}`, `${def.text} ${worth}`); if (def.rar >= 4) sfx.sting();
    ui.readout(`${RARITY[def.rar]}, ${CATS[def.cat].toLowerCase()}${state.found[def.id] ? '' : '. Never seen before'}`);
    document.body.classList.add('reading-item');
    const r = await hands(() => new Inspecting(pivot, { yaw: 0, pitch: 0 }), (done) => [{ label: 'Put it back', kind: 'secondary', onClick: () => done('back') }, { label: 'Take it', onClick: () => done('take') }]);
    document.body.classList.remove('reading-item'); ui.readout('');
    if (r === 'take') return void await take(x, m);
    await flyTo(m, b.group, { p: m.userData.home, r: m.userData.turn, s: m.userData.fit, arc: 0.05, seconds: 0.4 }); heard(def);
  }
  return api;
}
