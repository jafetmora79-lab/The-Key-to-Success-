import test from 'node:test';
import assert from 'node:assert/strict';
import './dom-stub.js';
import { freshState, readState, fromFile } from '../src/save.js';
import * as limitless from '../src/limitless.js';
import * as jobs from '../src/jobs.js';
import { epilogue } from '../src/film.js';

const over = () => { const s = freshState(); Object.assign(s, { xp: 18000, rep: 90, done: 300, night: 60, money: 5000, used: ['miles-1'], finished: ['miles-1'] }); s.flags.end = true; return s; };

test('limitless mode opens only after the end, and survives a save', () => {
  const s = freshState(); assert.equal(limitless.start(s), false);
  const t = over(); assert.equal(limitless.start(t), true); assert.equal(limitless.start(t), false);
  assert.equal(limitless.rank(t), 1); t.xp += limitless.STEP * 2 + 10; assert.equal(limitless.rank(t), 3);
  assert.deepEqual(readState(JSON.stringify(t)).endless, t.endless);
  const cheat = JSON.parse(JSON.stringify(freshState())); cheat.endless = { night: 1, done: 0, xp: 0 }; assert.equal(readState(JSON.stringify(cheat)).endless, null);
});
test('in limitless mode commissions never run out and there is no rent', () => {
  const s = over(); limitless.start(s); jobs.begin(s); assert.equal(jobs.rentOf(s), 0);
  for (let i = 0; i < 200; i++) { const m = jobs.next(s); assert.ok(m, `commission ${i}`); for (const j of jobs.offers(s)) jobs.decline(s, j.no); }
});
test('ranks pay more and ask for more, but never for the impossible', () => {
  const s = over(); limitless.start(s); const at = (n) => { s.xp = s.endless.xp + limitless.STEP * (n - 1); return limitless.raise(s, { price: 100 }, () => 0); };
  assert.ok(at(10).price > at(1).price); assert.ok(at(5).needs.match > at(1).needs.match); assert.equal(at(500).needs.match, 97);
  const plain = { price: 100 }; assert.equal(limitless.raise(freshState(), plain).price, 100);
});
test('the ending remembers what you did, and a stranger’s file is refused', () => {
  const a = over(), b = over(); a.flags.honest = true; b.flags['lied-odessa'] = true; assert.notDeepEqual(epilogue(a), epilogue(b)); assert.equal(epilogue(a).length, 5);
  assert.equal(fromFile('{"v":1e9}'), null); assert.equal(fromFile('hello'), null); assert.equal(fromFile(JSON.stringify(a)).done, 300);
});
