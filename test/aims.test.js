// Small aims for the night, round numbers, and the three ways the night's money is counted.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as jobs from '../src/jobs.js';
import * as aims from '../src/aims.js';
import { freshState, readState } from '../src/save.js';
import { book, order, unpack } from '../src/economy.js';
import { mulberry } from '../scripts/simulate.js';

const night = (n, seed = 1) => { const s = freshState(); Object.assign(s, { night: n, used: ['miles-1'], finished: ['miles-1'], done: 9 }); jobs.begin(s, mulberry(seed)); jobs.startNight(s); return s; };
const copy = (s) => readState(JSON.stringify(s));

test('one aim early on, two later, none on the first night, and no repeats the next night', () => {
  assert.equal(night(1).aims.length, 0); assert.equal(night(3).aims.length, 1); const s = night(9); assert.equal(s.aims.length, 2);
  const was = s.aims.map((a) => a.id); jobs.endNight(s, mulberry(2)); assert.ok(s.aims.every((a) => !was.includes(a.id))); assert.deepEqual(copy(s).aims, s.aims);
});
test('an aim pays once, and missing it costs nothing', () => {
  const s = night(6); s.aims = [{ id: 'sharp', n: 1, done: false }, { id: 'careful', n: 1, done: false }]; const cash = s.money;
  assert.equal(jobs.tick(s, 1).filter((e) => e.aim).length, 0); s.tonight.sharp = 1;
  assert.equal(jobs.tick(s, 1).filter((e) => e.aim).length, 1); const paid = s.money - cash; assert.ok(paid > 0 && paid < 50); jobs.tick(s, 1); const t = copy(s); jobs.tick(t, 1); assert.equal(t.money, cash + paid, 'nor again after a reload');
  s.tonight.done = 2; jobs.tick(s, 1); assert.equal(s.aims[1].done, false, 'the whole night has to go by first'); const page = jobs.endNight(s, mulberry(3)); assert.ok(page.aims.every((a) => a.done));
  const u = night(6); u.aims = [{ id: 'careful', n: 1, done: false }]; u.tonight.done = 3; u.tonight.spoiled = 1; const before = u.money, p = jobs.endNight(u, mulberry(3)); assert.equal(p.aims[0].done, false); assert.equal(u.money - before, p.net);
});
test('round numbers are passed once each, and old saves do not pass them again', () => {
  const s = night(4); book(s, 'work', 1200); assert.deepEqual(jobs.tick(s, 1).filter((e) => e.mile).map((e) => e.mile), [100, 1000]); assert.equal(jobs.tick(s, 1).filter((e) => e.mile).length, 0);
  const page = jobs.endNight(s, mulberry(1)); assert.deepEqual(page.miles, [100, 1000]);
  const old = JSON.parse(JSON.stringify(s)); delete old.mile; delete old.invested; old.earned = 20000; old.tools = ['worn', 'tri', 'jig']; const t = readState(JSON.stringify(old)); assert.equal(t.mile, 3); assert.equal(t.invested, 90); assert.equal(t.earned, 20000);
});
test('equipment is counted apart from profit, and the cash adds up', () => {
  const s = night(5); s.money = 500; book(s, 'work', 300); book(s, 'materials', -40); const o = order(s, 'tool', 'tri'); assert.ok(o); o.here = true; unpack(s, o.no);
  assert.equal(s.invested, 20); assert.equal(s.earned, 300, 'buying is not earning'); const before = s.money, page = jobs.endNight(s, mulberry(1)), late = s.money - before;
  assert.equal(page.tools, 20); assert.equal(page.profit, page.gross - page.costs); assert.equal(page.net, page.profit - page.tools); assert.equal(page.net, 260 - 20 + late); assert.equal(s.history.at(-1).profit, page.profit); assert.equal(s.best, page.profit);
  assert.equal(page.last, null); jobs.startNight(s); book(s, 'work', 1000); const next = jobs.endNight(s, mulberry(2)); assert.equal(next.last, page.profit); assert.ok(next.profit > next.best && next.best === page.profit);
});
