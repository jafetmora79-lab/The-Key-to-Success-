import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS, productById, takeParts, techScore, TECH_ASKS, TECH_ORDERS, BENCH } from '../src/tech.js';
import { settle, CATALOG } from '../src/economy.js';
import { typeById, AUTO_TYPES } from '../src/keytypes.js';
import * as jobs from '../src/jobs.js';
import { LEVELS } from '../src/levels.js';
import { freshState, readState } from '../src/save.js';
import { mulberry } from '../src/market.js';

test('every product has a bench to build it on, parts that exist, and two clients who want it', () => {
  const asks = Object.values(TECH_ASKS).flat();
  for (const p of PRODUCTS) { assert.ok(CATALOG.some((c) => c.id === BENCH[p.bench] && c.lvl <= p.lvl), p.id); assert.ok(p.fit.length >= 2 && ['top', 'cap'].includes(p.fit.at(-1)), p.id); assert.equal(p.fit.includes('blade'), !!p.blade, p.id); if (p.blade) assert.ok(AUTO_TYPES.includes(typeById(p.blade))); assert.equal(asks.filter((a) => a[0] === p.id).length, 2, p.id); for (const o of p.out || []) assert.ok(p.fit.includes(o), `${p.id} gets its ${o} back`); }
});
test('vehicle and electronics work arrives only with its level and its bench, and survives a reload', () => {
  const s = freshState(), r = mulberry(5); s.phase = 'shift'; s.xp = LEVELS[10].xp; s.rep = 80; s.done = 20; s.used = ['miles-1']; s.finished = ['miles-1', 'nina-1', 'chen-1', 'odessa-1', 'red-1'];
  for (let i = 0; i < 60; i++) jobs.offerOrdinary(s, r); assert.ok(!s.jobs.some((j) => j.tech)); s.jobs = []; s.mail = []; s.tools.push('annex', 'autobench', 'elecbench');
  for (let i = 0; i < 90; i++) { jobs.offerOrdinary(s, r); s.jobs.filter((j) => i % 3 === 0 && j.status === 'offered').forEach((j) => (j.status = 'done')); } const t = s.jobs.filter((j) => j.tech); assert.ok(t.length > 20 && new Set(t.map((j) => j.tech)).size > 5);
  for (const j of t) assert.ok(j.price >= productById(j.tech).pay * 0.9 && j.depths.length === typeById(j.family).cuts.length); const q = readState(JSON.stringify(s)); assert.equal(q.jobs.filter((j) => j.tech).length, t.length);
  const j = t.find((x) => x.status !== 'done') || t[0]; j.status = 'bench'; const cash = s.money, pay = jobs.finish(s, j.no, [{ match: 100, right: true }], 60); assert.ok(pay.total > 0 && s.money === cash + pay.total); assert.equal(jobs.finish(s, j.no, [{ match: 100, right: true }], 60), null);
});
test('parts are used first and bought if short, and nobody is stopped by an empty pocket', () => {
  const s = freshState(), p = productById('battery'); s.parts = 1; s.money = 500; takeParts(s, p); assert.equal(s.parts, 0); assert.ok(s.money < 500 && s.books.materials < 0); s.money = 0; takeParts(s, p); assert.equal(s.money, 0);
});
test('slips cost a little, never everything', () => {
  assert.equal(techScore(0), 100); assert.ok(techScore(3) > 80 && techScore(99) >= 40); const order = { price: 100, copies: 1 }; assert.equal(settle(order, [{ match: techScore(0) }], 10).grade, 'perfect'); assert.ok(settle(order, [{ match: techScore(99) }], 10).total > 0); assert.ok(TECH_ORDERS.length >= 16);
});
