// Every mechanism played to the end with the pointer, on several layouts, leaving half way and coming back.
import './dom-stub.js';
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { makeContainer } from '../src/containers.js';
import '../src/crates.js';
import { LOCKS, TEXT } from '../src/boxlocks.js';
import { BOXTYPES } from '../src/items.js';
import { lockState, setLock } from '../src/keep.js';

const tap = (m, x, y) => { m.down({ x, y }); m.up({ x, y }); }, drag = (m, pts) => { m.down({ x: pts[0][0], y: pts[0][1] }); for (let i = 1; i < pts.length; i++) for (let k = 1; k <= 8; k++) m.move({ x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k / 8, y: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k / 8 }); const e = pts[pts.length - 1]; m.up({ x: e[0], y: e[1] }); };
// One move by somebody who knows what they are doing. Returns the seconds it takes.
const PLAY = {
  springs(m) { if (m.hold === undefined || m.hold < 0 || m.hold !== m.next() || m.t < 0) { m.up(); m.down({ x: m.next() ? 0.66 : -0.66, y: 0.4 }); } return 0.1; },
  zip(m) { const i = m.free.findIndex((f) => f < 1), stop = m.stop(); if (i >= 0 && m.t > stop - 0.03) { const f = m.folds[i], n = [-Math.sin(f.a) * f.dir, Math.cos(f.a) * f.dir]; drag(m, [[f.x, f.y], [f.x + n[0] * 0.5, f.y + n[1] * 0.5]]); return 1; } const pts = []; for (let t = m.t; t < stop + 0.02; t += 0.04) pts.push(m.pos(Math.min(1, t))); pts.push(m.pos(stop)); pts.push(m.pos(Math.min(1, stop + 0.02))); drag(m, pts); return 1.4; },
  petals(m) { const [x, y] = m.at6[m.next()]; tap(m, x, y); return 0.5; }, symbols(m) { const q = m.next(); tap(m, m.xs[q[0]], -0.6); return 0.5; },
  balance(m) { const i = m.next(); m.up(); if (i !== undefined) m.down({ x: i ? 0.5 : -0.5, y: 0 }); return 0.08; },
  tiles(m) { m.undo ??= m.p.undo.slice(); const at = m.undo.shift(); tap(m, ((at % 3) - 1) * m.U, (1 - Math.floor(at / 3)) * m.U); return 1; },
  rings(m) { const q = m.next(), r = m.rings[q.i], R = (r.r + r.R) / 2, a = Array.from({ length: 5 }, (_, k) => [Math.cos(k * 0.1 * q.d) * R, Math.sin(k * 0.1 * q.d) * R]); drag(m, a); return 0.5; },
  sequence(m) { const i = m.next(); if (i !== null && i !== undefined) { tap(m, ...m.at6[i]); return 0.6; } return 0.1; }, links(m) { tap(m, ...m.at6[m.next()]); return 1; },
  sync(m) { const i = m.next(); if (m.hold === undefined || m.hold < 0) { if (i >= 0) m.down({ x: m.at2[i][0], y: m.at2[i][1] }); } return 0.03; },
  paths(m) { const c = m.v.findIndex((_, i) => !m.ok(i)); drag(m, m.p.way[c].map(m.xy)); return 3; },
  memory(m) { const i = m.next(); if (i !== null && i !== undefined) { tap(m, ...m.xy[i]); return 0.6; } return 0.1; },
  emblem(m) { const q = m.next(); if (q.turn !== undefined) tap(m, ...m.xy(q.turn)); else drag(m, [m.xy(q.from), m.xy(q.to)]); return 1; },
  ornaments(m) { const q = m.next(), [x, y] = m.at5[q[0]]; if (m.stage && q[1] < 0) drag(m, [[x + 0.2, y], [x + 0.14, y + 0.14], [x, y + 0.2]]); else if (m.stage) drag(m, [[x + 0.2, y], [x + 0.14, y - 0.14], [x, y - 0.2]]); else tap(m, x, y); return 0.7; },
  gears(m) { const q = m.next(), w = m.v.findIndex((p, i) => p === q[1] && i !== q[0]); drag(m, w >= 0 ? [m.spot(w), [0, -0.9]] : [m.spot(q[0]), m.p.pegs[q[1]]]); return 2; },
  energy(m) { const q = m.next(); if (q && !m.pause) { const x = m.xs[q[0]]; tap(m, x + (q[1] > 0 ? 0.05 : -0.08), 0.56); } return 0.5; },
};
const real = (m) => (m.m?.down ? m.m : m), step = (m) => PLAY[real(m).constructor.id](real(m));
const fix = (m) => { const at = (e) => ({ x: e.x, y: e.y }); m.at = at; if (m.m?.down) m.m.at = at; };
const tick = (m, t) => { mock.timers.tick(Math.round(t * 1000)); fix(m); for (; t > 0; t -= 1 / 60) { m.update(1 / 60); fix(m); } };
function run(m, steps = 9000, until = () => false) { let t = 0; for (let i = 0; i < steps && !m.over && !until(t); i++) { if (!m.gone && !real(m).over) { const s = step(m); fix(m); tick(m, s); t += s; } else { tick(m, 0.1); t += 0.1; } } return t; }

test('all eighteen containers have a mechanism of their own, with words for it', () => { assert.equal(new Set(BOXTYPES.map((b) => b.lock)).size, 18); for (const b of BOXTYPES) { assert.equal(LOCKS[b.lock].id, b.lock); assert.equal(TEXT[b.lock].length, 3); } });
for (const b of BOXTYPES) test(`${b.name}: opens, and keeps its place`, () => {
  mock.timers.enable({ apis: ['setTimeout'] }); try { for (const seed of [1, 4, 9, 23, 77, 140]) {
    const make = () => { const c = makeContainer(b.id), m = new LOCKS[b.lock](c.plate, { seed, rig: {}, hard: b.hard }); fix(m); return [c, m]; }; const [c, m] = make(); m.update(0.5); assert.equal(c.plate.children.length, 1); const g = m.g; let done = 0; m.wake({ finish: () => done++ }); fix(m);
    run(m, 4000, (t) => { const s = lockState(m); return t > 0.4 && s && JSON.stringify(s) !== JSON.stringify(lockState(make()[1])); }); assert.ok(!m.over, 'not done at once'); const s = JSON.parse(JSON.stringify(lockState(m))); m.sleep(); assert.equal(m.g, g); assert.equal(g.parent, c.plate); assert.ok(g.children.length);
    const [, n] = make(); assert.ok(setLock(n, s), 'put back'); assert.deepEqual(lockState(n), s); for (const junk of [{ k: 'pins', v: [1, 2] }, { k: b.lock, v: [NaN] }, { k: b.lock, v: [] }, { pins: [1], at: 3 }, null]) assert.ok(!setLock(make()[1], junk)); setLock(make()[1], { k: b.lock, v: Array(s.v.length).fill(99) });
    n.wake({ finish: () => done++ }); fix(n); const t = run(n); assert.ok(n.over, `seed ${seed} opened (${t.toFixed(0)} s)`); tick(n, 1); assert.equal(lockState(n), null);
  } } finally { mock.timers.reset(); }
});
