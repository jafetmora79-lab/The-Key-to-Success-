import test from 'node:test';
import assert from 'node:assert/strict';
import * as line from '../src/line.js';
import * as jobs from '../src/jobs.js';
import { mulberry } from '../src/market.js';
import { LEVELS } from '../src/levels.js';
import { freshState, readState } from '../src/save.js';

const copy = (s) => readState(JSON.stringify(s));
function shop(tools = ['annex', 'semi'], level = 9) { const s = freshState(); s.xp = LEVELS[level - 1].xp; s.money = 500; s.done = 9; s.tools.push(...tools); for (const f of s.families) s.stock[f] = 100; jobs.begin(s, mulberry(4)); return s; }
const work = (s, secs) => { const out = []; for (let i = 0; i < secs; i++) out.push(...jobs.tick(s, 1)); return out; };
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
  const s = shop(['annex', 'semi', 'auto', 'feeder', 'packer', 'assistant', 'restock', 'line2'], 11), n = s.bulk.length, most = s.bulk.reduce((a, b) => a + line.bulkPay(b), 0), cash = s.money; assert.ok(n >= 2 && n <= 4);
  work(s, 4000); assert.equal(s.bulk.length, 0); assert.equal(s.line.jobs.length, 0); assert.equal(s.books.auto, most); assert.ok(s.money <= cash + most);
  work(s, 1000); assert.equal(s.books.auto, most, 'idling pays nothing');
  const q = shop(['annex', 'semi', 'packer'], 7); line.takeBulk(q, q.bulk[0].no); q.line.jobs[0].count = 500; jobs.endNight(q, mulberry(2)); assert.ok(q.line.jobs[0].made <= line.OVERNIGHT / line.speed(q) + 1 && q.line.jobs[0].made > 5);
});
test('an order on the line is never thrown away at the end of the night', () => {
  const s = shop(), j = ordinary(s, { due: 1 }); s.stock[j.family] = 0; line.assign(s, j.no); const page = jobs.endNight(s, mulberry(1)); assert.deepEqual(page.lost, []); s.stock[j.family] = 50; work(s, 120); assert.equal(jobs.jobOf(s, j.no).status, 'tray'); assert.ok(line.dispatch(s, j.no).pay > 0);
});
