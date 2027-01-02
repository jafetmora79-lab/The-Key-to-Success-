// Every purchase has to be worth making: nothing early or cheap may do the work of what comes later.
import './dom-stub.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as eco from '../src/economy.js';
import * as pace from '../src/pace.js';
import * as market from '../src/market.js';
import { TOOLS, suits } from '../src/profile.js';
import { freshState } from '../src/save.js';
import { KEY_TYPES, typeById } from '../src/keytypes.js';
import { LEVELS } from '../src/levels.js';

globalThis.addEventListener ??= () => {}; // the catalogue page brings the interface with it
const { gains } = await import('../src/store.js');
const item = eco.itemById, withTools = (...t) => { const s = freshState(); s.xp = LEVELS.at(-1).xp; s.tools.push(...t); return s; };
const sooner = (a, b) => a.lvl < b.lvl || (a.lvl === b.lvl && a.price < b.price);

test('what outdoes another tool comes at a later level and costs at least twice as much', () => {
  for (const [id, by] of Object.entries(eco.OUTDOES)) for (const x of by) { assert.ok(item(x).lvl > item(id).lvl, `${x} after ${id}`); assert.ok(item(x).price >= 2 * item(id).price, `${x} against ${id}`); }
});
test('a file that is better in every way than another is listed as outdoing it', () => {
  const rub = (f, tip) => (TOOLS[f].push + TOOLS[f].pull) * suits(f, { tip }), ids = ['tri', 'needle', 'flat', 'half', 'premium'];
  for (const a of ids) for (const b of ids) if (a !== b && ['round', 'flat'].every((tip) => eco.FILES_FROM[a].every((f) => eco.FILES_FROM[b].some((g) => rub(g, tip) >= rub(f, tip) && TOOLS[g].rough <= TOOLS[f].rough)))) assert.ok(eco.OUTDOES[a]?.includes(b), `${b} beats ${a}`);
});
test('the big machines come after the ones they shorten', () => {
  for (const [a, b] of [['deburr', 'polisher'], ['mpress', 'duplicator'], ['assist', 'duplicator'], ['caliper', 'assist'], ['rotary', 'assist']]) { assert.ok(item(b).lvl > item(a).lvl, `${b} after ${a}`); assert.ok(item(b).price >= 2 * item(a).price, `${b} against ${a}`); }
});
test('with everything cheaper already in the room, every purchase still changes something', () => {
  for (const c of eco.CATALOG) { const s = withTools(...eco.CATALOG.filter((x) => sooner(x, c)).map((x) => x.id)); assert.ok(gains(s, c.id).length, c.id); assert.equal(eco.outdone(s, c.id), null, `${c.id} is already outdone`); }
});
test('no purchase makes a job slower, except for the time a mirror shine takes', () => {
  const work = (s, antique) => { const t = antique ? { ...s, tools: s.tools.filter((x) => x !== 'duplicator') } : s; return pace.copySeconds(t, KEY_TYPES[1]) - (pace.cleanSeconds(s) - pace.brushSeconds(s)); };
  for (const c of eco.CATALOG) for (const old of [false, true]) { const s = withTools(...eco.CATALOG.filter((x) => sooner(x, c)).map((x) => x.id)), t = { ...s, tools: [...s.tools, c.id] }; assert.ok(work(t, old) <= work(s, old), c.id); }
});
test('the two wheels need each other, whichever you bought first', () => {
  const p = withTools('polisher'), both = withTools('polisher', 'deburr'); assert.ok(pace.shineSeconds(both) < 0.6 * pace.shineSeconds(p)); assert.ok(gains(p, 'deburr').some(([n]) => n.startsWith('A mirror shine'))); assert.ok(pace.cleanSeconds(both) < pace.cleanSeconds(p));
});
test('owning the duplicator, the press and the filing head still speed up antiques', () => {
  const j = { kind: 'antique', family: typeById('larch').id, copies: 1 }, a = withTools('duplicator'), b = withTools('duplicator', 'mpress', 'assist'); assert.ok(pace.jobSeconds(b, j) < pace.jobSeconds(a, j) - 10);
  assert.ok(!eco.clampable(j)); assert.ok(eco.clampable({ kind: 'home' })); assert.ok(eco.ORDERS.some((o) => o.id === 'antique' && o.lvl >= item('assist').lvl));
});
test('the catalogue says when you already own something better', () => {
  assert.equal(eco.outdone(withTools('assist'), 'rotary').id, 'assist'); assert.equal(eco.outdone(withTools('polisher'), 'deburr'), null); assert.equal(eco.outdone(withTools(), 'flat'), null); assert.equal(eco.outdone(withTools('flat', 'premium'), 'flat'), null);
});
test('either wheel restores a find, and the polishing wheel gets more out of it', () => {
  const got = (...t) => { const s = withTools(...t); s.tools = s.tools.filter((x) => t.includes(x)); s.money = 500; s.salvage = [{ uid: 'a', id: 'pocketwatch', value: 80, seems: 80, cond: 0.4, known: true }]; const fee = market.mendable(s, s.salvage[0]) ? market.mendFee(s.salvage[0]) : 0, it = market.mend(s, 'a'); return it && it.value - 80 - fee; };
  assert.equal(got(), null); assert.ok(got('deburr') > 0); assert.ok(got('polisher') > got('deburr'));
});
