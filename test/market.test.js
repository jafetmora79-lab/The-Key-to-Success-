import test from 'node:test';
import assert from 'node:assert/strict';
import * as market from '../src/market.js';
import * as jobs from '../src/jobs.js';
import { THINGS, BOXTYPES, thingById, boxById } from '../src/items.js';
import { ITEMS, KINDS } from '../src/containers.js';
import '../src/things.js';
import '../src/crates.js';
import { LEVELS } from '../src/levels.js';
import { freshState, readState } from '../src/save.js';
import { study } from '../scripts/blindbid.js';

const copy = (s) => readState(JSON.stringify(s));
function ready(level = 7, money = 5000) { const s = freshState(), r = market.mulberry(8); s.xp = LEVELS[level - 1].xp; s.money = money; s.tools.push('picks', 'heavy', 'stand', 'polisher'); s.done = 9; jobs.begin(s, r); jobs.startNight(s); return { s, r }; }
// Work a night through to the morning and start the next one
const end = (s, r) => { jobs.startNight(s); const page = jobs.endNight(s, r); jobs.startNight(s); return page; };
const arrive = (s) => { for (let i = 0; i < 15; i++) jobs.tick(s, 1); };

test('the catalog is complete: every thing and every container has a model', () => {
  assert.ok(THINGS.length >= 60, `${THINGS.length}`); assert.equal(BOXTYPES.length, 18); assert.equal(new Set(THINGS.map((t) => t.id)).size, THINGS.length);
  for (const t of THINGS) { assert.ok(ITEMS[t.m], t.m); assert.ok(t.hi >= t.lo && t.text && t.name); }
  for (const b of BOXTYPES) assert.ok(KINDS[b.id], b.id); assert.equal(new Set(BOXTYPES.map((b) => b.cost)).size, 18);
});

test('listings: six to ten a night, the same after a reload, new the next night', () => {
  const { s, r } = ready(); const first = JSON.stringify(s.market);
  assert.ok(s.market.lots.length >= 6 && s.market.lots.length <= 10); assert.equal(market.stockMarket(s, r), false); assert.equal(JSON.stringify(copy(s).market), first);
  end(s, r); assert.notEqual(JSON.stringify(s.market), first); assert.equal(s.market.night, s.night);
  const low = freshState(); low.done = 1; jobs.begin(low, r); assert.equal(low.market.lots.length, 0, 'closed until level 4');
  for (let level = 4; level <= 12; level++) for (let i = 0; i < 20; i++) { const q = ready(level).s; for (const l of q.market.lots) assert.ok(boxById(l.kind) && l.price > 0 && market.riskOf(l).text); }
});

test('a purchase is settled at once: paid once, contents fixed, nothing lost in a reload', () => {
  const { s } = ready(), lot = s.market.lots.find((l) => !market.lotBlocked(s, l)), cash = s.money;
  const a = copy(s), b = copy(s); b.money = 9999; // what you own changes nothing about what is inside
  const c = market.buyLot(s, lot.no); assert.ok(c); assert.equal(s.money, cash - lot.price); assert.equal(s.books.crates, -lot.price);
  assert.equal(market.buyLot(s, lot.no), null, 'sold'); assert.equal(s.money, cash - lot.price);
  const inside = (x) => JSON.stringify(x.items.map((i) => [i.id, i.value])); assert.equal(inside(market.buyLot(a, lot.no)), inside(c)); assert.equal(inside(market.buyLot(b, lot.no)), inside(c));
  const t = copy(s); assert.deepEqual(t.crates, JSON.parse(JSON.stringify(s.crates))); arrive(t); assert.equal(t.crates[0].at, 'here', 'delivered although the page was closed before it was sent');
  const x = t.crates[0]; x.at = 'table'; x.open = true; market.opened(t, x); const n = x.items.length, xp = t.xp;
  market.takeItem(t, x, x.items[0].uid); const u = copy(t); assert.equal(u.crates.find((q) => q.no === x.no).items.length, n - 1); assert.equal(market.opened(u, u.crates[0]), 0, 'opening counts once'); assert.ok(u.xp >= xp);
});

test('everything comes out, adds up, and sells for what it is worth', () => {
  const { s } = ready(12, 1e6); let bought = 0, sold = 0;
  for (let k = 0; k < 300; k++) {
    const lot = market.makeLot(market.mulberry(k), BOXTYPES, 5000 + k); s.market.lots = [lot]; s.crates = s.crates.filter((c) => c.price === 0); s.crates.length = 0; const c = market.buyLot(s, lot.no); bought += lot.price; const total = market.worth(c.items);
    assert.ok(c.items.length >= 1 && c.items.length <= 14, `${c.items.length}`); for (const i of c.items) assert.ok(i.value >= 0 && i.value <= Math.max(1, thingById(i.id).hi) + 1, `${i.id} ${i.value}`);
    c.open = true; for (const i of [...c.items]) market.takeItem(s, c, i.uid); const tally = market.clearCrate(s, c.no); assert.equal(tally.resale, total); assert.equal(tally.profit, total - lot.price);
    const inner = s.crates.find((x) => x.price === 0); if (inner) { inner.open = true; for (const i of [...inner.items]) market.takeItem(s, inner, i.uid); market.clearCrate(s, inner.no); }
    const before = s.money; assert.equal(market.sell(s, s.salvage.map((i) => i.uid)), total); assert.equal(s.money, before + total); sold += total; assert.equal(s.salvage.length, 0);
  }
  assert.equal(market.sell(s, ['nope']), 0); assert.equal(s.books.salvage, sold); assert.equal(s.books.crates, -bought);
});

test('kept things are never sold, appraising tells the truth, mending and using work once', () => {
  const { s } = ready(); s.salvage = [{ uid: 'a', id: 'pocketwatch', value: 80, seems: 95, cond: 0.5, known: false, fake: false }, { uid: 'b', id: 'spares', value: 40, seems: 40, cond: 1, known: true }, { uid: 'c', id: 'socks', value: 1, seems: 1, cond: 1, known: true }];
  market.toggleKeep(s, 'a'); assert.equal(market.sell(s, ['a']), 0); assert.equal(s.salvage.length, 3); market.toggleKeep(s, 'a');
  assert.ok(market.appraise(s, 'a')); assert.equal(market.estimate(s.salvage[0]), 80); assert.equal(market.appraise(s, 'a'), null);
  const fee = market.mendFee(s.salvage[0]), it = market.mend(s, 'a'); assert.ok(it.value - 80 > fee); assert.equal(market.mend(s, 'a'), null);
  assert.deepEqual(market.useItem(s, 'b'), { parts: 4 }); assert.equal(market.useItem(s, 'b'), null); assert.equal(s.parts, 4);
  assert.deepEqual(market.junkOf(s).map((x) => x.id), ['socks']); s.tools.push('tri'); market.sell(s, ['tri', 'worn']); assert.ok(s.tools.includes('tri'));
  const c = { items: [{ id: 'pocketwatch', value: 100, seems: 100, cond: 1 }, { id: 'goldbar', value: 2000, seems: 2000, cond: 1 }] }; market.ruin(c); market.ruin(c); assert.equal(c.items[0].value, 40); assert.equal(c.items[1].value, 2000);
});

test('the odds are what the spec asked for and nobody gets rich by waiting', () => {
  for (const b of BOXTYPES) {
    const s = study(b.id, 1500); const at = `${b.id} ${JSON.stringify(s)}`;
    assert.ok(s.ratio > 0.88 && s.ratio < 1.2, at); assert.ok(s.loss > 0.52 && s.loss < 0.68, at); assert.ok(s.wow > 0.01 && s.wow < 0.06, at); assert.ok(s.median < 0.95, at); assert.ok(s.max <= 8.6, at);
  }
});

test('something hidden in a harmless thing is counted, found and yours', () => {
  const s = ready(5).s, seen = []; for (let i = 1; i < 4000 && seen.length < 3; i++) { const list = market.fillBox(boxById('suitcase'), 260, market.mulberry(i)); if (list.some((x) => x.hid)) seen.push(list); } assert.ok(seen.length, 'it happens');
  const items = seen[0], total = market.worth(items), crate = { no: 1, kind: 'suitcase', price: 50, items, took: [] }; s.crates = [crate]; for (const it of [...items]) market.takeItem(s, crate, it.uid); assert.equal(market.clearCrate(s, 1).resale, total); assert.ok(s.salvage.every((x) => !x.hid)); assert.equal(new Set(s.salvage.map((x) => x.uid)).size, s.salvage.length);
});
