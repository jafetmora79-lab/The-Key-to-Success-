// Six o'clock with things half done: machines running, a lock half open, an offer on the board, a reload at the worst moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as jobs from '../src/jobs.js';
import * as line from '../src/line.js';
import * as market from '../src/market.js';
import { freshState, readState } from '../src/save.js';
import { LEVELS } from '../src/levels.js';
import { mulberry } from '../scripts/simulate.js';

const shop = (tools, level = 9, seed = 4) => { const s = freshState(); Object.assign(s, { money: 5000, rep: 40, done: 30, night: 15, xp: LEVELS[level - 1].xp, used: ['miles-1'], finished: ['miles-1'] }); s.tools.push(...tools); for (const f of s.families) s.stock[f] = 400; jobs.begin(s, mulberry(seed)); jobs.startNight(s); return s; };
const toSix = (s, r) => { const out = []; for (let i = 0; i < 5000 && s.phase === 'shift'; i++) out.push(...jobs.tick(s, 1, r)); return out; };
const copy = (s) => readState(JSON.stringify(s));

test('closing with the line running: the order goes on tomorrow, every blank and dollar accounted for', () => {
  const s = shop(['annex', 'semi', 'auto', 'feeder', 'packer']), b = s.bulk[0], r = mulberry(7); b.count = 90; assert.ok(line.takeBulk(s, b.no)); const start = s.stock[b.family], x = s.line.jobs[0];
  toSix(s, r); assert.equal(s.phase, 'closing'); const made = x.made, page = jobs.endNight(s, r); assert.ok(made > 0 && made < 90); assert.ok(page.machines.secs <= 90); assert.equal(x.made, made + page.machines.keys); assert.equal(start - s.stock[b.family], x.made + (x.cut ? 1 : 0)); assert.equal(page.books.auto, undefined, 'nothing is paid before the order is done');
  const t = copy(s); assert.equal(t.line.jobs[0].made, x.made); let paid = 0; for (let n = 0; n < 3; n++) { jobs.startNight(t); for (const e of toSix(t, r)) if (e.line?.sent) paid += e.line.sent.pay; paid += jobs.endNight(t, r).machines.pay; } assert.equal(paid, line.bulkPay(b), 'paid once, in full');
});
test('a container of your own, half open, waits as long as it takes and never changes what is in it', () => {
  const s = shop([]), r = mulberry(3), lot = s.market.lots.find((l) => !market.lotBlocked(s, l)), x = market.buyLot(s, lot.no); assert.ok(x); x.at = 'table'; x.lock = { pins: [1, 2], at: 3 }; const inside = JSON.stringify(x.items);
  let t = s; for (let n = 0; n < 12; n++) { toSix(t, r); t = copy(t); jobs.endNight(t, r); t = copy(t); jobs.startNight(t); }
  const y = t.crates.find((c) => c.no === x.no); assert.ok(y, 'still there'); assert.equal(JSON.stringify(y.items), inside); assert.deepEqual(y.lock, x.lock); assert.equal(market.opened(t, y) >= 0, true); const xp = t.xp; market.opened(t, y); assert.equal(t.xp, xp, 'opened once');
});
test('going to bed again and again earns nothing but rent', () => {
  const s = shop(['annex', 'semi', 'auto', 'feeder', 'packer', 'assistant', 'restock']), r = mulberry(8), cash = s.money, keys = s.tonight.auto; for (let n = 0; n < 20; n++) { const p = jobs.endNight(s, r); assert.equal(p.machines.keys, 0); assert.equal(p.gross, 0); jobs.startNight(s); } assert.ok(s.money < cash); assert.equal(keys, 0);
});
test('reading the summary twice pays once', () => {
  const s = shop([]), r = mulberry(2); toSix(s, r); const a = copy(s), page = jobs.endNight(a, r), b = copy(a); assert.equal(jobs.endNight(b, r), null); assert.equal(b.money, a.money); assert.equal(b.night, 16); assert.deepEqual(b.page, page); assert.equal(b.phase, 'prep');
});
