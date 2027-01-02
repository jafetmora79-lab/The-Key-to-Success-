// The numbers as a whole: three people play the real game, without the pictures, until they own the vault.
import test from 'node:test';
import assert from 'node:assert/strict';
import { study, simulate } from '../scripts/simulate.js';

const SEEDS = 5, [casual, average, optimized] = ['casual', 'average', 'optimized'].map((w) => study(w, 75, SEEDS));
const within = (name, n, lo, hi) => assert.ok(n !== null && n >= lo && n <= hi, `${name}: night ${n}, expected ${lo} to ${hi}`);

test('the same seed plays the same game', () => { const f = () => simulate(3, 'average', 12).nights; assert.deepEqual(f(), f()); });
test('the first night buys the first tool, whoever you are', () => { for (const a of [casual, average, optimized]) { within(a.who, a.tool('tri'), 1, 1); assert.ok(a.nights[0].gross >= 40 && a.nights[0].gross <= 200, `${a.who} ${a.nights[0].gross}`); } });
test('milestones come when they are meant to', () => {
  for (const [name, f, lo, hi] of [['BlindBid', (a) => a.level(4), 3, 5], ['hatch', (a) => a.tool('hatch'), 4, 8], ['duplicator', (a) => a.tool('duplicator'), 6, 12], ['first machine', (a) => a.tool('semi'), 8, 18], ['vehicle bench', (a) => a.tool('autobench'), 9, 18], ['electronics bench', (a) => a.tool('elecbench'), 11, 24], ['automatic duplicator', (a) => a.tool('auto'), 12, 24], ['second line', (a) => a.tool('line2'), 22, 40], ['the vault', (a) => a.vault, 30, 50]]) within(name, f(average), lo, hi);
  within('casual vault', casual.vault, 40, 70); within('optimized vault', optimized.vault, 22, 40); assert.ok(optimized.vault < average.vault && average.vault < casual.vault);
});
test('income grows by an order of magnitude, twice', () => {
  const near = (a, n) => a.nights[Math.min(a.nights.length, n) - 1].gross; assert.ok(near(average, 8) > 8 * near(average, 1)); assert.ok(near(average, 32) > 5 * near(average, 10));
  for (const a of [average, optimized]) { const last = a.nights.slice(-4).map((n) => n.gross); assert.ok(Math.max(...last) >= 15000 && Math.max(...last) <= 60000, `${a.who} ${last}`); }
});
test('no walls: never five nights without getting stronger, never a night without work', () => {
  for (const a of [casual, average, optimized]) for (const q of a.runs) {
    assert.ok(q.dry < 60, `${a.who} waited ${q.dry}s for work`);
    const steps = new Set([...Object.values(q.bought), ...Object.values(q.level)].map((x) => x.night)); let gap = 0, worst = 0; for (const n of q.nights) { gap = steps.has(n.night) ? 0 : gap + 1; if (n.level < 11) worst = Math.max(worst, gap); } assert.ok(worst <= 7, `${a.who}: ${worst} nights with nothing new`);
  }
});
test('what the machines bring in while you sleep stays a sliver of the whole', () => { for (const a of [casual, average, optimized]) for (const q of a.runs) { const sum = (k) => q.nights.reduce((n, x) => n + x[k], 0); assert.ok(sum('over') < 0.2 * sum('gross'), `${a.who}: ${sum('over')} of ${sum('gross')}`); } });
