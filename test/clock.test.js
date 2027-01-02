import test from 'node:test';
import assert from 'node:assert/strict';
import * as jobs from '../src/jobs.js';
import * as line from '../src/line.js';
import * as market from '../src/market.js';
import { NIGHT, FIRST_NIGHT } from '../src/balance.js';
import { freshState, readState, VERSION } from '../src/save.js';
import { LEVELS } from '../src/levels.js';
import { HeightProfile } from '../src/profile.js';
import { partOf, partOk, putPart } from '../src/keep.js';
import { Key } from '../src/keys.js';
import { typeById } from '../src/keytypes.js';
const { mulberry } = market, copy = (s) => readState(JSON.stringify(s));
const fresh = () => { const s = freshState(); jobs.begin(s, mulberry(1)); return s; };
const pass = (s, secs, step = 0.1) => { const out = []; for (let k = 0; k < secs - 1e-9; k += step) out.push(...jobs.tick(s, Math.min(step, secs - k), mulberry(3))); return out; };

test('the clock: stopped at ten, midnight a quarter of the way, six exactly at the end, once', () => {
  const s = fresh(); pass(s, 300); assert.equal(s.clock, 0, 'preparing takes no time'); assert.equal(jobs.stamp(s), '10:00 PM');
  assert.equal(jobs.startNight(s), true); assert.equal(jobs.startNight(s), false); assert.equal(jobs.lengthOf(s), FIRST_NIGHT);
  pass(s, FIRST_NIGHT / 4); assert.equal(jobs.stamp(s), '12:00 AM'); assert.equal(s.night, 1, 'midnight is not a new night');
  const ev = pass(s, FIRST_NIGHT); assert.deepEqual(ev.filter((e) => e.warn).map((e) => e.warn), ['hour', 'quarter']); assert.equal(ev.filter((e) => e.closing).length, 1);
  assert.equal(jobs.stamp(s), '06:00 AM'); assert.equal(s.phase, 'closing'); assert.equal(s.clock, FIRST_NIGHT); assert.equal(s.night, 1);
  assert.deepEqual(pass(s, 50), []); assert.equal(s.clock, FIRST_NIGHT, 'and no further');
});
test('slow frames lose nothing and gain nothing', () => {
  const end = (step) => { const s = fresh(); jobs.startNight(s); pass(s, 200, step); return Math.round(s.clock * 1e6) / 1e6; };
  assert.equal(end(1 / 64), 200); assert.equal(end(0.25), 200);
});
test('a shift ends once, whatever presses the button', () => {
  const r = mulberry(2), s = fresh(); assert.equal(jobs.endNight(s, r), null, 'there is nothing to end before the shift');
  jobs.startNight(s); pass(s, 60); const page = jobs.endNight(s, r); assert.equal(page.night, 1); assert.equal(page.worked, 60); assert.equal(s.night, 2); assert.equal(s.phase, 'prep'); assert.equal(jobs.lengthOf(s), NIGHT);
  const cash = s.money; assert.equal(jobs.endNight(s, r), null); const t = copy(s); assert.equal(jobs.endNight(t, r), null); assert.deepEqual(jobs.begin(t, r), []); assert.equal(t.night, 2); assert.equal(t.money, cash);
  for (let n = 2; n < 9; n++) { assert.equal(s.night, n); jobs.startNight(s); pass(s, NIGHT + 5, 1); assert.equal(jobs.endNight(s, r).night, n); } assert.equal(s.history.length, 8); assert.deepEqual(s.history.map((h) => h.night), [1, 2, 3, 4, 5, 6, 7, 8]);
});
test('closing the page during the shift, at six, and on the morning page', () => {
  const r = mulberry(2), s = fresh(); jobs.startNight(s); pass(s, 100); let t = copy(s); assert.equal(t.phase, 'shift'); assert.equal(t.clock, s.clock); pass(t, 1); assert.ok(t.clock > s.clock);
  pass(s, FIRST_NIGHT); t = copy(s); assert.equal(t.phase, 'closing'); assert.ok(jobs.endNight(t, r)); assert.equal(t.night, 2); t = copy(t); assert.equal(t.phase, 'prep'); assert.equal(t.page.night, 1, 'the page is still there to read'); assert.equal(jobs.endNight(t, r), null);
});
test('before the shift nothing can be earned: no work, no machines, no new listings', () => {
  const r = mulberry(4), s = freshState(); s.xp = LEVELS[9].xp; s.done = 9; s.money = 9000; s.tools.push('annex', 'semi', 'auto', 'feeder', 'assistant'); for (const f of s.families) s.stock[f] = 99; jobs.begin(s, r);
  const lots = JSON.stringify(s.market), money = s.money; assert.equal(jobs.accept(s, jobs.offers(s)[0].no), false); assert.equal(line.takeBulk(s, s.bulk[0].no), false); pass(s, 200);
  assert.equal(s.money, money); assert.equal(JSON.stringify(s.market), lots); assert.equal(s.line.jobs.length, 0);
  for (let i = 0; i < 20; i++) { jobs.startNight(s); jobs.endNight(s, r); } assert.ok(s.money <= money, 'starting and ending nights over and over is never worth anything'); assert.equal(s.books.auto || 0, 0);
});
test('a save from the forty-minute night keeps its place', () => {
  const s = fresh(), old = { ...JSON.parse(JSON.stringify(s)), v: 4, night: 6, opened: 6, clock: 1200 }; delete old.phase; const t = readState(JSON.stringify(old)); assert.equal(t.v, VERSION); assert.equal(t.phase, 'shift'); assert.equal(t.clock, 300); assert.equal(t.night, 6);
  const late = readState(JSON.stringify({ ...old, clock: 2390 })); assert.ok(jobs.left(late) >= 100, 'nobody is thrown out the moment they load');
});
test('a half-filed key and a half-opened lock survive the save', () => {
  const key = new Key(typeById('penny')); key.profile.h[40] -= 1.25; key.profile.rough[40] = 0.5; const part = partOf(key, { marks: [{ x: 3, nicked: true }], filed: 2 }, 'file', 'vise'); assert.ok(partOk(part));
  const s = fresh(), j = jobs.offers(s)[0]; jobs.startNight(s); jobs.accept(s, j.no); j.status = 'bench'; j.part = part; const back = copy(s).jobs.find((x) => x.no === j.no); assert.deepEqual(back.part, JSON.parse(JSON.stringify(part)));
  const again = new Key(typeById('penny')); putPart(again.profile, back.part); assert.ok(again.profile.h.every((v, i) => Math.abs(v - key.profile.h[i]) < 1e-3)); assert.ok(HeightProfile);
  j.part = { family: 'penny', h: [1, 2] }; assert.equal(copy(s).jobs.find((x) => x.no === j.no).part, undefined, 'a damaged record is dropped, the job is not');
});
