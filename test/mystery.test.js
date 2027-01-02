import './dom-stub.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as market from '../src/market.js';
import * as jobs from '../src/jobs.js';
import { freshState, readState } from '../src/save.js';
import { DROP, thingById } from '../src/items.js';
import { LEVELS } from '../src/levels.js';
import { arrange, fits } from '../src/layout.js';
import { boxSeconds } from '../src/pace.js';
import { study, evenings } from '../scripts/mystery.js';

const shop = (money = 1000) => Object.assign(freshState(), { xp: LEVELS[3].xp, money }), load = (s) => readState(JSON.stringify(s));
test('the chances are the ones on the page, and nothing is worth what it cannot be', () => {
  assert.ok(Math.abs(market.DROPS.reduce((n, b) => n + b.p, 0) - 1) < 1e-9); const s = study(60000); assert.equal(s.bad, 0); for (const b of market.DROPS) assert.ok(Math.abs(s.share[b.id] - b.p) < 4 * Math.sqrt(b.p * (1 - b.p) / s.n), `${b.id} ${s.share[b.id]}`); assert.ok(s.mean > 75 && s.mean < 97, `${s.mean}`); assert.ok(s.kinds > 50);
  for (let i = 0; i < 4000; i++) { const { items: [it], band } = market.rollDrop(i * 31), d = thingById(it.id); assert.ok(fits(DROP.id, d), d.id); assert.ok(it.value >= Math.min(d.lo, 10) && it.value <= d.hi, `${d.id} ${it.value}`); assert.ok(!it.fake && it.known && !it.hid && !it.inner); if (band !== 'junk') assert.ok(it.value >= d.lo); assert.ok(arrange(DROP.id, [{ uid: it.uid, def: d }], i)[it.uid]); } assert.ok(evenings(20, 4000).mean < 0, 'no living to be made from it');
});
test('paid once, settled at once, and the same after loading', () => {
  const s = shop(250), a = market.buyDrop(s, () => 0.4); assert.equal(s.money, 150); assert.equal(a.items.length, 1); jobs.shipCrate(s, a); const t = load(s), b = t.crates[0]; assert.deepEqual(b.items, a.items); assert.equal(t.money, 150); assert.equal(t.crates.length, 1);
  const two = shop(250); market.buyDrop(two, () => 0.4); const first = load(two), again = load(two); assert.deepEqual(market.buyDrop(first).items.map((x) => [x.id, x.value]), market.buyDrop(again).items.map((x) => [x.id, x.value]), 'loading again changes nothing'); assert.equal(market.buyDrop(first), null, 'no money, no drop'); assert.ok(first.money >= 0);
  const poor = shop(99); assert.equal(market.buyDrop(poor), null); assert.equal(poor.money, 99); assert.equal(poor.crates.length, 0); const low = freshState(); low.money = 500; assert.equal(market.buyDrop(low), null); const full = shop(5000); while (market.buyDrop(full)); assert.equal(full.crates.length, market.room(full)); assert.equal(new Set(full.crates.map((c) => c.no)).size, full.crates.length); assert.ok(boxSeconds(full, DROP.id) < 20);
});
test('one thing out, sold once, and nothing left to open again', () => {
  let s = shop(100); const x = market.buyDrop(s, () => 0.7), want = x.items[0].value; x.at = 'table'; x.open = true; x.packed = false; s = load(s); const y = s.crates[0]; assert.ok(y.open); assert.equal(market.clearCrate(s, y.no), null, 'not while something is in it');
  const got = market.takeItem(s, y, y.items[0].uid); assert.equal(s.money, 0, 'finding is not selling'); assert.equal(market.takeItem(s, y, got.item.uid), null); s = load(s); assert.equal(s.crates[0].items.length, 0); const r = market.clearCrate(s, y.no); assert.deepEqual([r.price, r.resale, r.profit], [100, want, want - 100]); assert.equal(market.clearCrate(s, y.no), null);
  s.phase = 'shift'; assert.equal(market.sell(s, [got.item.uid]), want); assert.equal(s.money, want); assert.equal(market.sell(s, [got.item.uid]) || 0, 0); assert.equal(s.money, want);
});
