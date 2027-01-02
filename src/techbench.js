// Working on one vehicle key or gadget: open it, take out, put in, screw it down, try it on the test set.
import * as THREE from '../vendor/three.module.js';
import { box, mat, metal, unseen, bake } from './build.js';
import { Key } from './keys.js';
import { flyTo, tween } from './rig.js';
import { makeCase, makePart, makeScrew, makeDriver, screwAt, slotOf } from './parts.js';
import { productById, PART_NAMES } from './tech.js';
import { CIRCUITS, CIRCUIT_TEXT } from './circuits.js';
import { Inspecting } from './filing.js';
import { ELEC, AUTO } from './annex.js';
import { typeById } from './keytypes.js';
import { owns } from './economy.js';
import { ui } from './ui.js';
import { sfx } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), CM = 0.021, name = (id) => PART_NAMES[id];
// Drag a part over its place, or tap it. ok(part): what happens when it is let go over the case.
class Assembling {
  constructor({ rig, plane, parts, near, drop, finish }) { Object.assign(this, { rig, plane, parts, near, drop, finish }); this.ray = new THREE.Raycaster(); }
  get targets() { return this.parts(); }
  at(e) { this.ray.setFromCamera(new THREE.Vector2(e.nx, e.ny), this.rig.camera); const r = this.ray.ray, k = (this.plane - r.origin.y) / r.direction.y; return r.at(k, V(0, 0, 0)); }
  down(e, hit) { if (!hit || this.busy) return; this.part = hit; this.way = 0; this.off = hit.getWorldPosition(V(0, 0, 0)).sub(this.at(e)).setY(0); sfx.click(); }
  move(e) { if (!this.part) return; this.way += Math.abs(e.dx) + Math.abs(e.dy); if (this.way < 8) return; const p = this.at(e).add(this.off); this.part.parent.worldToLocal(p); this.part.position.lerp(p, 0.7); this.lifted = true; }
  async up() { const q = this.part; if (!q) return; this.part = null; const tap = this.way < 8; this.busy = true; if (tap || this.near(q)) await this.drop(q); else await q.userData.back(); this.busy = false; }
  update() {}
  dispose() {}
}

export function makeTechBench(c, back) {
  const { state, rig, goTo, view, ask, hands, say, teach, world, camera, game } = c, annex = back.annex;
  const panel = new THREE.Group(); panel.visible = false; annex.group.add(panel); { box(panel, 0.27, 0.3, 0.05, mat(0x6a5a30), 0, 0, -0.035); box(panel, 0.3, 0.02, 0.1, metal(0x5b6166, 0.5), 0, -0.155, -0.02); bake(panel); } const plate = new THREE.Group(); plate.scale.setScalar(0.115); panel.add(plate);

  // job: the order. key: the blade already cut for it, if it needs one. Returns { slips } or null if set aside.
  return async function work(job, key) {
    const p = productById(job.tech), st = p.bench === 'auto' ? AUTO : ELEC, yaw = p.bench === 'auto' ? Math.PI : -Math.PI / 2, help = owns(state, 'assembly'), tall = camera.aspect < 0.9, [w, l] = p.shape, repair = !!p.out;
    const g = new THREE.Group(); annex.group.add(g); g.position.set(st.x, st.y + 0.008, st.z); g.rotation.y = yaw; g.translateZ(0.05); g.scale.setScalar(CM);
    const at = (x, y, z) => g.localToWorld(V(x, y, z)), seen = (x0, x1, z0, z1, y1 = 3, pitch = 1.02, fov = 34) => { const b = new THREE.Box3(); for (const x of [x0, x1]) for (const z of [z0, z1]) for (const y of [0, y1]) b.expandByPoint(at(x, y, z)); return view(b.min, b.max, yaw, pitch, fov, 0.9); };
    g.updateMatrixWorld(true);
    const item = new THREE.Group(); g.add(item); item.position.set(tall ? 0 : -4.6, 0, tall ? -4.2 : 0); const full = () => (tall ? seen(-5.8, 5.8, -9, 8.6) : seen(-11, 11.5, -6.2, 7)), close = () => seen(item.position.x - w, item.position.x + w, item.position.z - l / 2 - 1, item.position.z + l / 2 + 1);
    const fit = (job.fit ||= { out: false, n: 0, slips: 0, shut: false, tests: 0 }); // how far this one has got, kept with the job
    let slips = fit.slips, set = null; const inside = [], layer = (id) => p.fit.indexOf(id);
    const slip = (why) => { slips++; fit.slips = slips; sfx.slip(); ui.toast(why, 'bad'); };
    const driver = makeDriver(); driver.visible = false; g.add(driver);
    const clean = () => { g.removeFromParent(); panel.visible = false; g.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); };
    const aside = (done) => ({ id: 'aside', label: 'Set it aside', kind: 'secondary', more: true, onClick: () => done('aside') });

    async function turn(screw, out) { // one screw, with the screwdriver
      const v = screw.userData.at, hi = V(v.x, v.y + 3, v.z); if (!out) { await flyTo(screw, item, { p: hi, arc: 1, seconds: 0.25 }); } item.add(driver); driver.visible = true; driver.position.copy(hi); driver.position.y += 0.1;
      const y0 = out ? v.y : v.y + 1, y1 = out ? v.y + 1 : v.y; await tween(0.62, (k) => { screw.position.set(v.x, y0 + (y1 - y0) * k, v.z); screw.rotation.y = (out ? 1 : -1) * k * 12; driver.rotation.y = screw.rotation.y; driver.position.y = screw.position.y + 0.1; if (Math.floor(k * 6) !== Math.floor((k - 0.06) * 6)) sfx.screw(k); }, (t) => t); sfx.click(); driver.visible = false;
    }
    async function screwing(out) {
      const list = Array.from({ length: p.screws }, (_, i) => set?.[i] || makeScrew()); set = list; if (!list.length) return true; const todo = new Set(list);
      list.forEach((s, i) => { s.userData.at = screwAt(p, i); item.add(s); s.position.copy(out ? s.userData.at : V(-w / 2 + i * 1.1, 0.4, l / 2 + 1.6)); s.scale.setScalar(1); });
      goTo(close(), 0.6); teach(out ? 'Undo the screws' : 'Screw it shut', `Tap each screw. ${out ? 'They go on the mat.' : 'Snug, not tight.'}`, 'Tap the screws.');
      while (todo.size) { const o = await ask([...todo], [{ id: 'aside', label: 'Set it aside', kind: 'secondary', more: true }, { id: 'next', label: out ? 'Undo' : 'Screw in', icon: 'wrench' }]); if (o === 'aside') return false; const s = o === 'next' ? [...todo][0] : o; todo.delete(s); await turn(s, out); if (out) { flyTo(s, item, { p: V(-w / 2 + list.indexOf(s) * 1.1, 0.4, l / 2 + 1.6), arc: 1, seconds: 0.3 }); } }
      return true;
    }
    const seat = (m, id, n) => { const q = slotOf(p, id, n); item.add(m); m.position.copy(q); m.rotation.set(0, 0, 0); if (id === 'blade') lay(m); };
    const lay = (m) => { m.rotation.set(0, 0, 0); if (p.fold) m.rotation.y = 0; };
    function bladePart() { // the key you cut, lying down with its blade pointing away
      const h = new THREE.Group(), k = key || new Key(typeById(p.blade)); h.add(k); k.visible = true; k.scale.setScalar(p.fold ? 0.3 : 0.34); k.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0))); k.position.set(1.7 * k.scale.x, 0.17, 0); return h;
    }

    // 1. What came in
    item.add(makeCase(p, p.id === 'housing'));
    let lid = null;
    if (repair) {
      for (const id of p.fit) { if (id === 'top') continue; const m = makePart(p, id, p.out.includes(id) ? { battery: 'flat', membrane: 'worn', board: 'dead' }[p.id === 'housing' ? 'x' : id] || '' : ''); seat(m, id, 0); m.userData.id = id; inside.push(m); }
      if (p.btn && !p.fit.includes('membrane')) { const m = makePart(p, 'membrane'); seat(m, 'membrane', 0); inside.push(m); m.userData.id = 'membrane'; m.userData.rides = true; }
      if (!p.fit.includes('board')) { const m = makePart(p, 'board'); seat(m, 'board', 0); inside.push(m); m.userData.id = 'board'; }
      if (!p.fit.includes('battery')) { const m = makePart(p, 'battery'); seat(m, 'battery', 0); inside.push(m); m.userData.id = 'battery'; }
      lid = makePart(p, 'top'); seat(lid, 'top', 0);
    }
    game.step = 'tech-look'; await goTo(full(), 0.9); say(p.name, p.text); ui.slip(job);
    const turntable = new THREE.Group(); // turn it over in your hands first
    async function inspect(label, text, extra = []) {
      const keep = item.position.clone(); g.add(turntable); turntable.position.copy(keep).setY(4.5); turntable.rotation.set(0, 0, 0); turntable.attach(item); goTo(seen(keep.x - w * 1.1, keep.x + w * 1.1, keep.z - l * 0.75, keep.z + l * 0.75, 7), 0.6); say(...text);
      const holder = { rotation: { set: (a, b) => turntable.rotation.set(a * 0.9, b, 0) } };
      const r = await hands(() => new Inspecting(holder, { yaw: 0, pitch: 0.35 }), (done) => [...extra.map((x) => ({ ...x, onClick: () => x.onClick(done) })), { label, onClick: () => done('ok') }]);
      const a = turntable.rotation.clone(); await tween(0.35, (k) => { turntable.rotation.set(a.x * (1 - k), a.y * (1 - k), 0); turntable.position.y = 4.5 * (1 - k); }); g.add(item); item.position.copy(keep); item.rotation.set(0, 0, 0); sfx.click(); return r;
    }
    if (repair && fit.out) { // opened and emptied already
      lid.visible = false; for (const m of inside) if (m.userData.rides) m.visible = false;
      for (const id of p.out) { const i = inside.findIndex((q) => q.userData.id === id); inside.splice(i, 1)[0].removeFromParent(); }
      if (p.id === 'housing') { item.children[0].removeFromParent(); item.add(makeCase(p)); }
    } else if (repair) {
      await inspect('Open it', [p.name, `${p.text} Drag to turn it.`]);
      game.step = 'tech-open'; if (!(await screwing(true))) { clean(); return null; }
      sfx.creak(); await flyTo(lid, item, { p: V(-w / 2 - (tall ? 0 : 2), 0.3, -l), arc: 2, seconds: 0.5 }); lid.visible = false; for (const m of inside) if (m.userData.rides) m.visible = false;
      game.step = 'tech-out'; await goTo(full(), 0.6); say('Take out what’s dead', p.id === 'housing' ? 'Everything still works. Lift it out of the cracked case, top layer first.' : 'Tap it to lift it out. The rest can stay.');
      for (const id of p.out) { const m = inside.find((q) => q.userData.id === id); const o = await ask([m], [{ id: 'aside', label: 'Set it aside', kind: 'secondary', more: true }, { id: 'out', label: `Lift out the ${name(id)}` }]); if (o === 'aside') { clean(); return null; } inside.splice(inside.indexOf(m), 1); sfx.clink(); await flyTo(m, g, { p: V(item.position.x + w / 2 + 2, 0.2, item.position.z + (p.out.indexOf(id) - 1) * 2.4), arc: 2, seconds: 0.4 }); tween(0.3, (k) => m.scale.setScalar(Math.max(0.01, 1 - k))).then(() => m.removeFromParent()); }
      if (p.id === 'housing') { const old = item.children[0]; await tween(0.35, (k) => { old.position.x = -k * 9; old.scale.setScalar(Math.max(0.01, 1 - k)); }); old.removeFromParent(); item.add(makeCase(p)); sfx.clunk(); }
      fit.out = true;
    }

    // 2. Put it together
    const need = repair ? p.fit.filter((id) => p.out.includes(id) || id === 'top') : p.fit.slice(), bits = need.map((id) => ({ id, look: '' })); if (p.odd) bits.push({ id: p.odd[0], look: p.odd[1], odd: true });
    const order = bits.map((b, i) => ({ b, k: ((i + 1) * 7 + job.no * 3) % 11 })).sort((a, b) => a.k - b.k).map((x) => x.b), cols = tall ? 4 : 3, rows = Math.ceil(order.length / cols), cell = tall ? 2.9 : 4;
    const loose = order.map((b, i) => {
      const m = b.id === 'blade' ? bladePart() : makePart(p, b.id, b.look), s = new THREE.Group(), q = new THREE.Box3().setFromObject(m), z = q.getSize(V(0, 0, 0)), mid = q.getCenter(V(0, 0, 0)), fit = Math.min(1, (cell - 0.5) / Math.max(z.x, z.z)); g.add(s); m.position.sub(V(mid.x, 0, mid.z)); s.add(m); s.scale.setScalar(fit);
      const home = tall ? V((i % cols - (cols - 1) / 2) * cell, 0.15, 2.6 + Math.floor(i / cols) * cell) : V(1.6 + (i % cols) * cell, 0.15, (Math.floor(i / cols) - (rows - 1) / 2) * cell); box(s, Math.max(z.x, 2.4), Math.max(z.y, 1.4), Math.max(z.z, 2.4), unseen, 0, 0.6, 0, false); s.position.copy(home).setY(6 + i); s.userData = { ...b, m, mid, home, fit, back: () => flyTo(s, g, { p: home, s: fit, arc: 0.3, seconds: 0.25 }) };
      tween(0.35 + i * 0.07, (k) => { s.position.y = home.y + 6 * (1 - k * k); }).then(() => sfx.clink()); if (help && b.odd) m.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.3); } }); return s;
    });
    const tray = box(g, cols * cell + 0.6, 0.1, rows * cell + 0.6, mat(0x1a1d20, { roughness: 1 }), tall ? 0 : 1.6 + cell, 0.02, tall ? 2.6 + ((rows - 1) * cell) / 2 : 0);
    const ghostMat = new THREE.MeshBasicMaterial({ color: 0xffb52e, transparent: true, opacity: 0.3, depthWrite: false }); let ghost = null, n = 0; const todo = need.slice(), counts = {};
    const hint = () => { ghost?.removeFromParent(); ghost = null; if (!todo.length) return; const id = todo[0], m = id === 'blade' ? new THREE.Group() : makePart(p, id); if (id === 'blade') box(m, 0.9, 0.2, 2.6, ghostMat, 0, 0.3, -1.3, false); m.traverse((o) => { if (o.isMesh && o.material.visible) o.material = ghostMat; o.castShadow = false; }); item.add(m); m.position.copy(slotOf(p, id, counts[id] || 0)).add(V(0, 0.05, 0)); ghost = m; say(`${n ? 'Next' : 'First'}: the ${name(id)}`, 'Drag it to the amber outline, or tap it. One of these parts is wrong.'.replace(p.odd ? '§' : ' One of these parts is wrong.', '')); };
    for (const id of need.slice(0, fit.n)) { const s = loose.find((x) => !x.userData.used && !x.userData.odd && x.userData.id === id), m = s.userData.m; s.userData.used = true; item.add(m); m.position.copy(slotOf(p, id, counts[id] || 0)); m.rotation.set(0, 0, 0); m.scale.setScalar(1); m.userData.id = id; counts[id] = (counts[id] || 0) + 1; s.removeFromParent(); if (id === 'top') for (const x of inside) if (x.userData.rides) x.visible = true; todo.shift(); n++; }
    game.step = 'tech-fit'; goTo(full(), 0.6); hint(); game.tech = { loose, todo, p };
    const r = !todo.length ? 'ok' : await hands((finish) => new Assembling({ rig, plane: st.y + 0.03, finish, parts: () => loose.filter((s) => !s.userData.used), near: (s) => s.position.distanceTo(item.position) < Math.max(w, l) * 0.75 + 1, drop: async (s) => {
      const u = s.userData, id = todo[0]; if (u.odd && u.id === id) { slip(p.odd[2]); await u.back(); return; } if (u.id !== id) { sfx.ratchet(); ui.toast(`The ${name(id)} goes in first.`); await u.back(); return; }
      u.used = true; const q = slotOf(p, id, counts[id] || 0), m = u.m; counts[id] = (counts[id] || 0) + 1; ghost?.removeFromParent(); ghost = null; item.attach(m); s.removeFromParent();
      await flyTo(m, item, { p: q.clone().add(V(0, 2.2, 0)), r: new THREE.Euler(0, 0, 0), s: 1, arc: 1, seconds: 0.28 }); await flyTo(m, item, { p: q, s: 1, seconds: 0.16 }); ['top', 'cap'].includes(id) ? sfx.clunk() : sfx.click(); u.m.userData.id = id; if (id === 'top') for (const x of inside) if (x.userData.rides) x.visible = true; todo.shift(); n++; fit.n = n; if (todo.length) hint(); else finish('ok');
    } }), (done) => [aside(done), { label: 'Fit it', onClick: () => { const s = loose.find((x) => !x.userData.used && !x.userData.odd && x.userData.id === todo[0]), a = game.active; if (s && a && !a.busy) { a.busy = true; a.drop(s).then(() => { a.busy = false; }); } } }]);
    if (r === 'aside') { key?.removeFromParent(); clean(); return null; }
    loose.filter((s) => !s.userData.used).forEach((s) => tween(0.3, (k) => s.scale.setScalar(Math.max(0.01, s.userData.fit * (1 - k)))).then(() => s.removeFromParent())); tray.visible = false;
    game.step = 'tech-close'; if (fit.shut) { set ||= Array.from({ length: p.screws }, () => makeScrew()); set.forEach((s, i) => { item.add(s); s.position.copy(screwAt(p, i)); s.scale.setScalar(1); }); } else if (!(await screwing(false))) { key?.removeFromParent(); clean(); return null; }
    fit.shut = true;

    // 3. The test set
    for (const kind of [p.puzzle, p.second].filter(Boolean).slice(fit.tests)) {
      game.step = 'tech-test'; plate.clear(); panel.visible = true; panel.rotation.set(-0.35, yaw, 0, 'YXZ'); panel.position.copy(at(tall ? 0 : 3.4, 0, tall ? 2.6 : -1)).setY(st.y + 0.17); if (item.position.x === 0 && tall) item.position.z = -6;
      let fin; const mech = (game.mech = new CIRCUITS[kind](plate, { rig, finish: (r) => fin(r), sfx, seed: job.no + (kind === p.second ? 2 : 0), help })); mech.update(0);
      const e = new THREE.Vector3(0.16, 0.17, 0.16); await goTo(view(panel.position.clone().sub(e).add(V(0, tall ? 0 : -0.08, 0)), panel.position.clone().add(e), yaw, 0.35, 28, 0.5, 1.0), 0.8); teach(...CIRCUIT_TEXT[kind]);
      const out = await hands((done) => { fin = done; return mech; }, (done) => [aside(done)]); slips += Math.min(4, mech.slips); fit.slips = slips; if (out === 'aside') { key?.removeFromParent(); clean(); return null; } fit.tests++;
    }
    panel.visible = false; game.step = 'tech-done';
    let out = true; const blade = p.fold && item.children.find((m) => m.userData.id === 'blade'), flick = async () => { out = !out; sfx.click(); sfx.ratchet(); const from = blade.rotation.y, to = out ? 0 : Math.PI * 0.97; await tween(0.28, (k) => { blade.rotation.y = from + (to - from) * k; }, (t) => 1 - (1 - t) ** 3); sfx.clink(); };
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0x6dff5a })); if (!p.blade || p.btn) { item.add(lamp); lamp.position.set(0, 1.2, -l / 2 + 0.5); lamp.visible = false; let k = 0; const t = setInterval(() => { lamp.visible = !lamp.visible; if (++k > 30 || !lamp.parent) clearInterval(t); }, 260); }
    sfx.unlock(); await inspect('Send it off', ['It works', p.fold ? 'Flick the blade once. Everybody does.' : 'The green lamp on the test set agrees. Drag to turn it.'], p.fold ? [{ label: 'Flick it', kind: 'secondary', onClick: () => flick() }] : []);
    key?.removeFromParent(); await tween(0.3, (k) => item.scale.setScalar(Math.max(0.01, 1 - k))); sfx.paper(); clean(); return { slips };
  };
}
