import test from 'node:test';
import assert from 'node:assert/strict';
import * as line from '../src/line.js';
import * as jobs from '../src/jobs.js';
import * as market from '../src/market.js';
import * as eco from '../src/economy.js';
import { boxById } from '../src/items.js';
const { mulberry } = market;
import { LEVELS } from '../src/levels.js';
import { freshState, readState } from '../src/save.js';

const copy = (s) => readState(JSON.stringify(s));
function shop(tools = ['annex', 'semi'], level = 9) { const s = freshState(); s.xp = LEVELS[level - 1].xp; s.money = 500; s.done = 9; s.tools.push(...tools); for (const f of s.families) s.stock[f] = 100; jobs.begin(s, mulberry(4)); jobs.startNight(s); return s; }
// Work a night through to the morning and start the next one
const end = (s, r) => { jobs.startNight(s); const page = jobs.endNight(s, r); jobs.startNight(s); return page; };
const work = (s, secs) => { const out = []; for (let i = 0; i < secs; i++) { s.clock = 0; out.push(...jobs.tick(s, 1)); } return out; };
const ordinary = (s, more = {}) => { jobs.offerOrdinary(s, mulberry(9)); const j = s.jobs.at(-1); Object.assign(j, { status: 'slot', due: s.night + 1, copies: 2, needs: null, rush: 0, kind: 'home', ...more }); return j; };

test('a commission goes through the machine: blanks used, paid once, off your hands meanwhile', () => {
  const s = shop(), j = ordinary(s), stock = s.stock[j.family], cash = s.money;
  assert.equal(line.assign(s, j.no), true); assert.equal(line.assign(s, j.no), false); assert.equal(jobs.inHand(s).length, 0);
  work(s, 26 * 2 + 2); assert.equal(j.status, 'tray'); assert.equal(s.stock[j.family], stock - 2); assert.equal(s.money, cash, 'not paid until it is posted');
  const t = copy(s); for (const q of [s, t]) { const r = line.dispatch(q, j.no); assert.ok(r.pay > 0); assert.equal(q.money, cash + r.pay); assert.equal(q.books.auto, r.pay); assert.equal(line.dispatch(q, j.no), null); assert.equal(jobs.finish(q, j.no, [line.quality(q)], 1), null); assert.equal(q.money, cash + r.pay); }
});
test('the machine stops for blanks and never makes keys out of nothing', () => {
  const s = shop(), b = s.bulk[0]; s.stock[b.family] = 3; assert.ok(line.takeBulk(s, b.no)); assert.equal(line.takeBulk(s, b.no), false);
  work(s, 400); assert.equal(s.line.jobs[0].made, 3); assert.ok(line.waitsFor(s, s.line.jobs[0])); assert.equal(s.stock[b.family], 0);
  const t = copy(s); work(t, 100); assert.equal(t.line.jobs[0].made, 3);
  s.tools.push('restock'); const cash = s.money; work(s, 30); assert.ok(s.money < cash && s.stock[b.family] > 0 && s.books.materials < 0, 'the replenisher pays for what it brings');
});
test('what may go on the line', () => {
  const s = shop(); assert.equal(line.unfit(s, ordinary(s)), null); assert.ok(line.unfit(s, ordinary(s, { ref: 'x' }))); assert.ok(line.unfit(s, ordinary(s, { needs: { match: 90 } }))); assert.ok(line.unfit(s, ordinary(s, { needs: { finish: 0.6 } }))); assert.ok(line.unfit(s, ordinary(s, { status: 'offered' })));
  s.tools.push('auto', 'finisher'); assert.equal(line.unfit(s, ordinary(s, { needs: { match: 90, finish: 0.6 } })), null);
  for (let i = 0; i < 9; i++) line.assign(s, ordinary(s).no); assert.equal(s.line.jobs.length, line.capacity(s));
  const last = s.line.jobs.at(-1); assert.ok(line.recall(s, last.no)); assert.equal(jobs.jobOf(s, last.no).status, 'bench');
});
test('wholesale is bounded: new each night, nothing extra by waiting, and the machines stop for the night', () => {
  const s = shop(['annex', 'semi', 'auto', 'feeder', 'packer', 'assistant', 'restock', 'line2'], 11), n = s.bulk.length, cash = s.money; assert.ok(n >= 2 && n <= 4);
  for (const j of jobs.offers(s)) j.status = 'declined'; const most = s.bulk.reduce((a, b) => a + line.bulkPay(b), 0); s.later = []; s.opened = 0; // nothing on the board, and nothing to come
  work(s, 4000); assert.equal(s.bulk.length, 0); assert.equal(s.line.jobs.length, 0); assert.equal(s.books.auto, most); assert.ok(s.money <= cash + most);
  work(s, 1000); assert.equal(s.books.auto, most, 'idling pays nothing');
  const two = shop(['annex', 'semi', 'auto', 'feeder', 'assistant'], 11); two.bulk = []; jobs.offerOrdinary(two, mulberry(4)); const j = two.jobs.at(-1); Object.assign(j, { needs: null, kind: 'home', heat: 0, tech: undefined }); for (const x of jobs.offers(two)) if (x !== j) x.status = 'declined'; two.opened = 0; work(two, 2); assert.equal(j.status, 'line', 'the assistant takes work off the board');
  const queue = (tools, clock) => { const q = shop(tools, 8); line.takeBulk(q, q.bulk[0].no); q.line.jobs[0].count = 500; q.clock = clock; const page = end(q, mulberry(2)); return page.machines; };
  assert.equal(queue(['annex', 'semi', 'auto', 'packer'], 600).keys, 0, 'nothing runs overnight without the feeder');
  const full = queue(['annex', 'semi', 'auto', 'feeder'], 600), half = queue(['annex', 'semi', 'auto', 'feeder'], 200), none = queue(['annex', 'semi', 'auto', 'feeder'], 0);
  assert.equal(full.secs, 90); assert.ok(full.keys >= 7 && full.keys <= 9); assert.equal(half.secs, 30); assert.ok(half.keys < full.keys); assert.deepEqual([none.secs, none.keys, none.pay], [0, 0, 0], 'going straight to bed earns nothing');
});
test('an order on the line is never thrown away at the end of the night', () => {
  const s = shop(), j = ordinary(s, { due: 1 }); s.stock[j.family] = 0; line.assign(s, j.no); const page = end(s, mulberry(1)); assert.deepEqual(page.lost, []); s.stock[j.family] = 50; work(s, 120); assert.equal(jobs.jobOf(s, j.no).status, 'tray'); assert.ok(line.dispatch(s, j.no).pay > 0);
});
test('the evening it is all for: three commissions, a suitcase, a watch, a machine, and a remote on the bench', () => {
  const s = freshState(), r = mulberry(21); jobs.begin(s, r); jobs.startNight(s); let n = 0;
  while (n < 3) { const o = jobs.offers(s)[0] || (end(s, r), jobs.begin(s, r), jobs.offers(s)[0]); if (!o || !jobs.accept(s, o.no)) continue; o.status = 'bench'; const pay = jobs.finish(s, o.no, Array.from({ length: o.copies }, () => ({ match: 92, right: true, finish: 0.9, clean: true })), 60); assert.ok(pay.total > 0); n++; }
  assert.ok(s.money > 12, 'paid for the work'); s.xp = LEVELS[7].xp; s.money += 9000; // a few weeks go by
  const lot = Array.from({ length: 400 }, (_, i) => ({ ...market.makeLot(mulberry(i), [boxById('suitcase')], 7000 + i) })).find((l) => { const t = structuredClone(s); t.market.lots = [{ ...l }]; const x = market.buyLot(t, l.no); return x?.items.some((i) => i.id === 'pocketwatch'); });
  assert.ok(lot, 'a suitcase can hold the antique watch'); s.market.lots = [lot]; const x = market.buyLot(s, lot.no); x.at = 'table'; market.opened(s, x);
  const w = x.items.find((i) => i.id === 'pocketwatch'); assert.ok(market.takeItem(s, x, w.uid)); const before = s.money; market.sell(s, [w.uid]); assert.ok(s.money > before);
  for (const id of ['annex', 'semi', 'elecbench']) { const o = eco.order(s, 'tool', id); assert.ok(o, id); o.here = true; s.later = s.later.filter((q) => q.no !== o.no); eco.unpack(s, o.no); assert.ok(s.tools.includes(id)); }
  const j = ordinary(s, { tech: null, box: null, family: 'larch', depths: [2, 1, 3, 2, 1] }), remote = { ...j, no: ++s.no, tech: 'battery', kind: 'battery', copies: 1, price: 190, made: [] }; s.jobs.push(remote); s.stock[j.family] = 9; assert.ok(line.assign(s, j.no)); remote.status = 'bench'; assert.ok(line.unfit(s, remote)); work(s, 60);
  assert.equal(j.status, 'tray'); assert.equal(remote.status, 'bench'); const cash = s.money; assert.ok(line.dispatch(s, j.no).pay > 0); assert.ok(s.money > cash);
});
test('straight from the board to the machines', () => {
  const s = shop(); jobs.offerOrdinary(s, mulberry(2)); const j = s.jobs.at(-1); Object.assign(j, { needs: null, rush: 0, kind: 'home', copies: 2 }); assert.equal(line.suits(s, j), null);
  assert.ok(jobs.acceptToLine(s, j.no)); assert.equal(j.status, 'line'); assert.equal(jobs.inHand(s).length, 0); assert.equal(jobs.acceptToLine(s, j.no), false);
  jobs.offerOrdinary(s, mulberry(3)); const k = s.jobs.at(-1); k.needs = { finish: 0.6 }; assert.equal(jobs.acceptToLine(s, k.no), false, 'not without the finishing station'); assert.equal(k.status, 'offered');
});
