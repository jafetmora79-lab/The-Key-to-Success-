import test from 'node:test';
import assert from 'node:assert/strict';
import * as vault from '../src/vault.js';
import * as shelves from '../src/collection.js';
import * as jobs from '../src/jobs.js';
import { THINGS, thingById } from '../src/items.js';
import { LEVELS } from '../src/levels.js';
import { storyById } from '../src/story.js';
import { freshState, readState, VERSION } from '../src/save.js';
import { mulberry } from '../src/market.js';
import { simulate } from '../scripts/simulate.js';

const copy = (s) => readState(JSON.stringify(s));
const master = () => { const s = freshState(); s.xp = LEVELS[11].xp; s.rep = 100; s.money = 200000; s.tools.push('annex', 'auto', 'elecbench', 'autobench'); for (const m of vault.MARKS) s.flags[`ok:${m.id}`] = true; return s; };
// Work a night through to the morning and start the next one
const end = (s, r) => { jobs.startNight(s); const page = jobs.endNight(s, r); jobs.startNight(s); return page; };
test('Lot 000 asks for everything, is paid for once, and opens one step at a time', () => {
  for (const spoil of [(s) => (s.xp = 0), (s) => (s.rep = 1), (s) => s.tools.splice(s.tools.indexOf('auto'), 1), (s) => s.tools.splice(s.tools.indexOf('elecbench'), 1), (s) => delete s.flags['ok:vey-3'], (s) => (s.money = 10)]) { const s = master(); spoil(s); const cash = s.money; assert.equal(vault.buy(s), false); assert.equal(s.money, cash); }
  const s = master(); assert.equal(vault.price(freshState()), 1000000); assert.ok(vault.buy(s)); assert.equal(s.money, 200000 - vault.price(s)); assert.equal(vault.buy(s), false); assert.equal(vault.finish(s), null);
  assert.equal(vault.pass(s, 'dial'), false); for (const [id] of vault.STAGES) { assert.ok(vault.pass(s, id)); assert.equal(vault.pass(s, id), false); const q = copy(s); assert.equal(q.vault.stage, s.vault.stage); }
  assert.equal(vault.finish(s).cash, 12); assert.equal(vault.finish(copy(s)), null); jobs.begin(s, mulberry(3)); assert.ok(jobs.offers(s).length, 'there is work afterwards');
});
test('the five marks arrive in order, and a lost or refused one comes back', () => {
  const s = master(); for (const m of vault.MARKS) delete s.flags[`ok:${m.id}`]; s.done = 30; s.used = ['miles-1']; const r = mulberry(8), order = [];
  for (let n = 0; n < 40 && vault.marks(s) < 5; n++) { jobs.begin(s, r); jobs.startNight(s); const j = s.jobs.find((x) => x.ref?.startsWith('vey-') && x.status === 'offered'); if (j) { if (n % 3 === 0) jobs.decline(s, j.no); else { assert.ok(jobs.accept(s, j.no)); j.status = 'bench'; order.push(j.ref); jobs.finish(s, j.no, [{ match: n % 3 === 1 && order.filter((x) => x === j.ref).length === 1 ? 20 : 95, right: true, finish: 1 }], 50); } } for (const x of s.jobs) if (['coming', 'slot'].includes(x.status)) x.status = 'declined'; end(s, r); }
  assert.equal(vault.marks(s), 5); assert.deepEqual([...new Set(order)], vault.MARKS.map((m) => m.id)); for (const m of vault.MARKS) assert.ok(storyById(m.id).job);
});
test('the cabinet: things move, nothing is copied, each shelf pays once', () => {
  const s = freshState(), set = shelves.SETS.find((c) => c.id === 'watch'); set.items.forEach((id, i) => s.salvage.push({ uid: `w${i}`, id, value: 50, seems: 50, cond: 0.8 })); assert.equal(shelves.show(s, 'w0'), null, 'needs a cabinet'); s.tools.push('display');
  let paid = 0; for (let i = 0; i < 3; i++) paid += shelves.show(s, `w${i}`).cash; assert.equal(paid, set.cash * 5); assert.equal(s.money, 12 + paid); assert.equal(s.salvage.length, 0); const q = copy(s); assert.deepEqual(Object.keys(q.shown).sort(), set.items.slice().sort());
  assert.ok(shelves.takeBack(q, set.items[0])); assert.equal(q.salvage.length, 1); assert.equal(shelves.show(q, 'w0').cash, 0); assert.equal(shelves.keepBest(q, 'flip').cash, 0); assert.equal(shelves.keepBest(q, 'flip'), null);
  for (const t of THINGS.filter((x) => x.set)) assert.ok(shelves.setOf(t.id), t.id); s.salvage.push({ uid: 'k', id: 'oldkey', value: 9, seems: 9 }); assert.equal(shelves.keyFor(s, 'casket'), thingById('oldkey')); assert.equal(shelves.keyFor(s, 'oldsafe'), null);
});
test('older saves come along', () => { const old = { ...freshState(), v: 3, money: 777, night: 9, xp: 700 }; delete old.shown; delete old.vault; delete old.line; delete old.bulk; const s = readState(JSON.stringify(old)); assert.equal(s.v, VERSION); assert.equal(s.money, 777); assert.equal(s.night, 9); assert.deepEqual(s.shown, {}); assert.equal(s.vault, null); });
test('the long game: every milestone falls in its hour, and the vault can be reached', () => {
  const runs = Array.from({ length: 9 }, (_, i) => simulate(i + 1, ((i % 5) - 2) * 3, 720)), mid = (f) => runs.map(f).map((x) => x?.min ?? 1e9).sort((a, b) => a - b)[4];
  for (const [name, f, lo, hi] of [['BlindBid', (r) => r.level[4], 18, 38], ['duplicator', (r) => r.bought.duplicator, 45, 125], ['vehicle bench', (r) => r.bought.autobench, 80, 190], ['electronics bench', (r) => r.bought.elecbench, 105, 250], ['automatic line', (r) => r.bought.auto, 120, 320], ['master', (r) => r.level[12], 220, 480]]) { const m = mid(f); assert.ok(m >= lo && m <= hi, `${name} at ${m} min`); }
});
