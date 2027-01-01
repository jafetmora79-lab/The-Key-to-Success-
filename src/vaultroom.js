// The Black Vault itself, in the corner of the back room, and the last evening's work.
import * as THREE from '../vendor/three.module.js';
import { box, cyl, rod, mat, metal, painted, bake, unseen, sign, contactShadows } from './build.js';
import { Rings } from './containers.js';
import { Dial } from './mechs.js';
import { Wires, Tune, CIRCUIT_TEXT } from './circuits.js';
import { flyTo, tween } from './rig.js';
import { VAULT } from './annex.js';
import { KEY } from './dims.js';
import * as vault from './vault.js';
import { owns } from './economy.js';
import { ui } from './ui.js';
import { sfx } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), YAW = -Math.PI / 2 - 0.75;
// Faces -x. In its own space: x right, y up, z out of the door.
export function makeVault() {
  const g = new THREE.Group(), body = new THREE.Group(), iron = painted(0x23272b, 0x50565b, { chip: 0.25, rust: 0.12, cell: 0.004 }), edge = metal(0x3a3f44, 0.45, { rust: 0.25 }), brass = metal(0x8a6c34, 0.45, { rust: 0.2 }); g.add(body);
  for (const [w, h, d, x, y, z] of [[0.66, 0.06, 0.52, 0, 0.1, 0], [0.66, 0.06, 0.52, 0, 1.15, 0], [0.06, 1.1, 0.52, -0.3, 0.62, 0], [0.06, 1.1, 0.52, 0.3, 0.62, 0], [0.6, 1.0, 0.04, 0, 0.62, -0.24]]) box(body, w, h, d, iron, x, y, z);
  for (const x of [-0.28, 0.28]) for (const z of [-0.2, 0.2]) cyl(body, 0.05, 0.06, 0.08, 8, edge, x, 0.04, z); for (const x of [-0.31, 0.31]) for (let i = 0; i < 6; i++) rod(body, 0.014, 0.014, 0.012, 6, edge, x, 0.2 + i * 0.17, 0.262); box(body, 0.54, 0.02, 0.4, edge, 0, 0.5, 0); bake(body);
  const inside = new THREE.Group(); g.add(inside); { const paper = mat(0xcbb98d, { roughness: 1 }); box(inside, 0.16, 0.004, 0.11, paper, -0.06, 0.514, 0.02).rotation.y = 0.15; rod(inside, 0.006, 0.006, 0.2, 6, metal(0x8a8f93, 0.5, { rust: 0.5 }), 0.12, 0.52, 0.02, 'x').rotation.y = 0.5; rod(inside, 0.011, 0.011, 0.08, 8, mat(0x5a3a1e), 0.19, 0.522, 0.0, 'x'); for (let i = 0; i < 3; i++) box(inside, 0.07, 0.003, 0.034, mat(0x5d7a52), 0.1, 0.514 + i * 0.004, 0.11 + i * 0.006).rotation.y = i * 0.3; const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd58a })); lamp.position.set(0, 0.98, -0.06); inside.add(lamp); cyl(inside, 0.03, 0.03, 0.03, 8, brass, 0, 1.01, -0.06); inside.visible = false; }
  const door = new THREE.Group(); g.add(door); door.position.set(-0.27, 0, 0.25); const d = new THREE.Group(); door.add(d); box(d, 0.54, 1.0, 0.07, iron, 0.27, 0.62, 0); box(d, 0.5, 0.03, 0.02, brass, 0.27, 1.08, 0.04); box(d, 0.5, 0.03, 0.02, brass, 0.27, 0.16, 0.04); sign(d, 0.1, 0.035, [['000', 0.9]], { bg: '#8a6c34', fg: '#0d0e10' }, 0.27, 0.235, 0.0365); for (const y of [0.3, 0.95]) rod(d, 0.022, 0.022, 0.1, 8, edge, 0, y, 0.03, 'y'); bake(d);
  const plate = new THREE.Group(); plate.position.set(0.27, 0.66, 0.05); plate.scale.setScalar(0.19); door.add(plate); const face = new THREE.Group(); plate.add(face); box(face, 2.1, 2.1, 0.06, painted(0x1d2023, 0x50565b, { chip: 0.2 }), 0, 0, 0); for (const s of [-1, 1]) for (const q of [-1, 1]) rod(face, 0.08, 0.08, 0.08, 6, edge, s * 0.9, q * 0.9, 0.04); rod(face, 0.4, 0.4, 0.06, 20, brass, 0, 0, 0.04); bake(face);
  const lock = new THREE.Group(); plate.add(lock); box(lock, 2.1, 2.1, 0.06, painted(0x1d2023, 0x50565b, { chip: 0.2 }), 0, 0, 0); rod(lock, 0.34, 0.34, 0.1, 20, brass, 0, 0, 0.05); box(lock, 0.06, 0.34, 0.02, mat(0x050607), 0, 0, 0.105, false); bake(lock); lock.visible = false;
  const lamps = vault.STAGES.map((_, i) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0x2a1a10 })); l.position.set(0.17 + i * 0.05, 0.925, 0.045); door.add(l); return l; });
  const hit = box(g, 0.7, 1.2, 0.6, unseen, 0, 0.6, 0, false);
  return { g, plate, face, lock, hit, door, inside, lamp: (n) => lamps.forEach((l, i) => l.material.color.set(i < n ? 0xffc23c : 0x2a1a10)), open: (k) => { door.rotation.y = -1.9 * k; inside.visible = k > 0.02; } };
}
const TEXT = {
  rings: ['The outer rings', 'Turn a ring and the next one in turns against it. Bring every gap under the mark.', 'Line up the gaps.'],
  dial: ['The dial', 'Turn slowly. Let go where the gauge is full. Four times.', 'Let go when the gauge is full.'], wires: CIRCUIT_TEXT.wires, tune: CIRCUIT_TEXT.tune,
};
// ctx.cut(): goes to the vise and makes the last key, returns it with its match.
export function makeVaultWork(c, back) {
  const { state, rig, goTo, view, ask, hands, say, teach, persist, game, cut } = c, box3 = makeVault(), g = box3.g; back.annex.group.add(g); g.position.set(VAULT.x, 0, VAULT.z - 0.03); g.rotation.y = YAW; g.visible = false; contactShadows(g, [[0, 0.004, 0, 0.9, 0.7]]);
  const at = (x, y, z) => { g.updateWorldMatrix(true, false); return g.localToWorld(V(x, y, z)); }, look = (x0, y0, x1, y1, z = 0.3, pitch = 0.08, fov = 32) => { const b = new THREE.Box3().expandByPoint(at(x0, y0, z)).expandByPoint(at(x1, y1, z)); return view(b.min, b.max, YAW, pitch, fov, 0.8, 1.06); };
  const near = () => goTo(look(-0.26, 0.4, 0.26, 0.96), 0.8), whole = () => goTo(look(-0.42, 0, 0.42, 1.25), 0.9);
  const api = {
    hit: box3.hit, sync() { g.visible = !!state.vault; box3.lamp(state.vault?.stage || 0); const last = state.vault?.stage >= 4; box3.face.visible = !last; box3.lock.visible = last; if (state.flags.end) box3.open(0.85); },
    async work() { const l = back.annex.light.position, was = l.clone(), to = at(0.3, 1.25, 1.1); tween(0.8, (k) => l.lerpVectors(was, to, k)); try { await evening(); } finally { l.copy(was); } },
  };
  async function evening() {
      game.step = 'vault'; await whole();
      if (state.flags.end) { say('The Black Vault', 'Open. Nobody has tried to shut it.'); const a = await ask([box3.hit], [{ id: 'back', label: 'Step back', kind: 'secondary' }, { id: 'read', label: 'Read the letter' }]); if (a !== 'back') await ui.note('In the vault', vault.LETTER); return; }
      while (state.vault.stage < vault.STAGES.length) {
        const [kind, title] = vault.STAGES[state.vault.stage]; game.step = 'vault'; api.sync(); say('The Black Vault', `${title}. ${state.vault.stage} of 5 behind you.`);
        if (await ask([box3.hit], [{ id: 'back', label: 'Leave it for tonight', kind: 'secondary' }, { id: 'go', label: kind === 'key' ? (state.vault.made.length ? 'Try the key' : 'Cut the last key') : 'Work on it' }]) === 'back') return;
        if (kind === 'key') { if (await lastKey()) break; continue; }
        await near(); game.step = 'vault-puzzle'; box3.face.visible = false; teach(...TEXT[kind]); let fin; const M = { rings: Rings, wires: Wires, tune: Tune, dial: Dial }[kind], m = (game.mech = new M(box3.plate, { rig, finish: (r) => fin(r), sfx, seed: 7 + state.vault.stage * 2, hard: true, help: owns(state, 'picks') }));
        const r = await hands((done) => { fin = done; return m; }, (done) => [{ label: 'Step back', kind: 'secondary', onClick: () => done('back') }]); m.g.removeFromParent(); box3.face.visible = true;
        if (r === 'open' && vault.pass(state, kind)) { persist(); sfx.thump(); rig.shake = 0.02; api.sync(); } await whole();
      }
  }
  async function lastKey() {
    if (!state.vault.made.length) { await ui.note('Five marks', 'You lay the five tracings on top of one another: the ring, the bar, the gate, the cross, the open hand.\n\nWhere the lines cross there are six notches. It was a key all along. He never cut it. There is no number on it, and no copy to go by but this.', [{ id: 'ok', label: 'To the vise' }]); await back.leave(); const made = await cut(); if (!made) { await back.enter(); await whole(); return false; } state.vault.made = [made]; persist(); await back.enter(); await whole(); }
    const key = c.rebuilt(state.vault.made[0]).key, match = state.vault.made[0].input.match; key.visible = true; back.annex.group.add(key); key.scale.setScalar(KEY * 1.5); key.position.copy(at(0.2, 0.5, 0.6)); await near(); say('His key', 'Your work.'); game.step = 'vault-key';
    // blade into the slot: the key's x points into the door
    const into = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(0, 1, 0), V(1, 0, 0))), q = g.getWorldQuaternion(new THREE.Quaternion()).multiply(into), mouth = (z) => at(0, 0.66, z);
    await flyTo(key, back.annex.group, { p: mouth(0.42).add(V(0, -0.006, 0)), q, s: KEY * 1.5, seconds: 0.9 }); sfx.click(); const b = new THREE.Box3().setFromCenterAndSize(at(0, 0.66, 0.38), V(0.24, 0.2, 0.24)); goTo(view(b.min, b.max, YAW - 0.8, 0.25, 32, 0.6), 0.9); await flyTo(key, back.annex.group, { p: mouth(0.335).add(V(0, -0.006, 0)), q, s: KEY * 1.5, seconds: 0.6 }); sfx.ratchet(); await c.wait(0.4);
    if (match < 70) { sfx.slip(); await c.wait(0.3); key.dispose(); state.vault.made = []; persist(); await ui.note('It goes in, and stops', `A ${match}% match. He would have handed it back to you, politely, and asked for another.`, [{ id: 'ok', label: 'Try again' }]); await whole(); return false; }
    const turned = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 1.4)); await flyTo(key, back.annex.group, { p: key.position.clone(), q: turned, s: KEY * 1.5, seconds: 0.9 }); vault.pass(state, 'key'); const end = vault.finish(state); persist(); sfx.unlock(); await c.wait(0.7); for (let i = 0; i < 5; i++) { sfx.clunk(); rig.shake = 0.012; await c.wait(0.28); }
    key.visible = false; game.step = 'vault-open'; whole(); sfx.hinge(); sfx.creak(); await tween(2.4, (k) => box3.open(0.85 * k * k * (3 - 2 * k))); sfx.sting(); await goTo(look(-0.25, 0.42, 0.25, 0.95, 0, 0.3), 1.6); say('The Black Vault', 'A lamp comes on by itself. He left it wired.'); await ask([box3.hit], [{ id: 'read', label: 'Read the letter' }]); sfx.paper();
    await ui.note('To whoever opens this', vault.LETTER); c.apply(); sfx.level();
    await ui.note('The Key to Success', `Nights: ${state.night}\nJobs: ${state.done}, of which ${state.perfect} perfect\nEarned in all: $${Math.round(state.earned).toLocaleString('en-US')}\nContainers opened: ${state.opens}\n\nYou have his file, and $${end?.cash || 12}. The workshop is yours, and the light is still on.`, [{ id: 'ok', label: 'Back to work' }], false); key.dispose(); return true;
  }
  return api;
}
