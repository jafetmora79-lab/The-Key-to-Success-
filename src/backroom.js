// Being in the room next door: walking in, choosing a station, tending the line.
import * as THREE from '../vendor/three.module.js';
import { makeAnnex, ELEC, AUTO } from './annex.js';
import * as line from './line.js';
import { owns } from './economy.js';
import { ui, dollars } from './ui.js';
import { motor, sfx } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function makeBackroom(c, scene) {
  const { state, goTo, view, ask, say, persist, room, camera } = c, annex = makeAnnex(scene);
  let inside = false;
  const walk = { look: view(V(2.2, 0.7, -1.0), V(2.3, 1.9, -0.3), -Math.PI / 2, 0.02, 50, 1.6), through: view(V(3.6, 0.9, -0.95), V(3.65, 1.75, -0.35), -Math.PI / 2, 0.05, 50, 2.2) };
  const S = {
    hub: view(V(5.9, -0.75, -1.6), V(6, 2.75, 1.5), -Math.PI / 2, 0.1, 62, 2.4, 1.0),
    line: view(V(2.75, 0.66, -1.5), V(5.72, 1.9, -1.45), -0.06, 0.16, 46, 2.0, 1.0),
    machine: view(V(3.25, 0.78, -1.5), V(4.0, 1.3, -1.35), -0.3, 0.32, 36, 0.8),
    elec: view(V(ELEC.x - 0.05, 0.75, -0.8), V(ELEC.x, 1.55, 0.6), -Math.PI / 2, 0.3, 42, 1.3), auto: view(V(AUTO.x - 0.75, 0.75, AUTO.z), V(AUTO.x + 0.75, 1.5, AUTO.z), Math.PI, 0.3, 42, 1.3),
  };
  const tall = () => camera.aspect < 0.9, fit = (s) => (!tall() ? S[s] : s === 'hub' ? view(V(5.9, 0.1, -1.0), V(6, 2.2, 0.66), -Math.PI / 2, 0.1, 50, 2.4) : s === 'line' ? view(V(3.15, 0.6, -1.5), V(4.9, 1.9, -1.45), -0.1, 0.2, 46, 1.6) : S[s]);
  const out = () => state.line.out.length, news = (r) => { if (r?.up) { sfx.level(); ui.toast(`Workshop level ${r.up}`, 'good'); } };
  const api = {
    annex, S, get inside() { return inside; },
    sync() { annex.sync(state.tools); room.planks.visible = !owns(state, 'annex'); },
    update(dt) {
      annex.update(dt, state, inside); motor('line', inside && state.line.jobs.some((x) => x.cut), 0.7);
    },
    // What the machines did, as it happens
    event(e) {
      if (e.sent) { annex.parts.packer?.press(); if (e.sent.pay) ui.payIn(3); if (e.sent.pay) ui.toast(`${e.sent.name}: posted, ${dollars(e.sent.pay)}.`, 'good'); if (e.sent.up) news(e.sent); sfx[inside ? 'cash' : 'clink'](); } else if (e.done && !owns(state, 'packer')) { ui.toast(`The line has finished ${e.done.name}.`, 'good'); sfx.clunk(); } else if (e.made && inside) sfx.clink(); else if (e.took) ui.toast(`The assistant took an order from ${e.took.name}.`);
    },
    async enter() { if (!inside) { await goTo(walk.look, 0.8); inside = true; annex.update(0, state, true); await goTo(walk.through, 0.7); } },
    async leave() { if (!inside) return; await goTo(walk.through, 0.7); goTo(walk.look, 0.8); setTimeout(() => { inside = false; }, 560); await c.wait(0.8); },
    async go(s, secs = 0.8) { await api.enter(); await goTo(fit(s), secs); },
    sendAll() { c.game.beginShift(); let sum = 0; for (const x of [...state.line.out]) { const r = line.dispatch(state, x.no); if (r) { sum += r.pay; news(r); } } persist(); c.apply(); sfx.cash(); ui.payIn(6); ui.toast(`Sealed and posted. ${dollars(sum)}.`, 'good'); },
    // The room itself. open(app): the computer. Returns when you walk back.
    async visit(open, jobsHere = () => []) {
      await api.enter(); let at = 'hub';
      for (;;) {
        c.game.step = at === 'hub' ? 'annex' : 'line'; goTo(fit(at), 0.8);
        const q = state.line.jobs, x = q[0], tech = jobsHere(), b = [{ id: 'back', label: at === 'hub' ? 'Go back' : 'Step back', kind: 'secondary' }];
        if (at === 'hub') say('The back room', !line.has(state) && !tech.length ? 'Empty, for now. Machines are under Workshop on the computer.' : x ? `${x.name}: ${x.made} of ${x.count} done.` : 'Quiet.');
        else say(x ? x.name : 'Nothing queued', x ? line.waitsFor(state, x) || `${x.made} of ${x.count} done. ${q.length > 1 ? `${q.length - 1} more waiting. ` : ''}${dollars(line.expected(x))} when it’s finished.` : 'Give the line an order from the computer.');
        if (line.has(state)) { if (at === 'hub') b.push({ id: 'line', label: 'Production line', kind: 'secondary' }); else b.push({ id: 'orders', label: 'Orders', icon: 'factory' }); if (out()) b.push({ id: 'send', label: `Post ${out()} finished`, icon: 'mail' }); }
        if (at === 'hub' && state.vault) b.push({ id: 'vault', label: 'The Black Vault', icon: 'lock', kind: state.flags.end ? 'secondary' : 'primary' });
        if (at === 'hub') tech.forEach((j) => b.push({ id: j.no, label: `Start ${j.name.toLowerCase()}` }));
        const h = annex.hits, o = await ask(at === 'hub' ? [...(line.has(state) ? [h.line] : [])] : [annex.parts.tray?.hit].filter(Boolean), b, () => 'back', true);
        if (o === 'news') continue;
        if (o === 'back') { if (at === 'line') { at = 'hub'; continue; } await api.leave(); return null; }
        if (o === 'vault') return 'vault';
        if (o === 'send' || (annex.parts.tray && o === annex.parts.tray.hit)) { if (out()) api.sendAll(); continue; }
        if (o === 'line' || o === h.line) { at = 'line'; continue; }
        if (o === 'orders') { await api.leave(); await open('line'); await api.enter(); continue; }
        const j = tech.find((t) => t.no === o); if (j) return j;
      }
    },
  };
  return api;
}
