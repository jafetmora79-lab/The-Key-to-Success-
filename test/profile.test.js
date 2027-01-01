import test from 'node:test';
import assert from 'node:assert/strict';
import { HeightProfile, cutProfile, scoreKey, payFor, randomDepths, BLADE } from '../src/profile.js';
import { KEY_TYPES } from '../src/keytypes.js';

const type = KEY_TYPES[0];
const depths = [0.95, 0.45, 1.45, 0.7, 1.2];

// File by hand at x until the metal there is `depth` down; returns total rubbing distance.
function fileTo(p, x, depth, k = 0.02) {
  let dist = 0;
  while (p.heightAt(x) > BLADE.height - depth + 0.01 && dist < 2000) { p.file(x, k * 0.25); dist += 0.25; }
  return dist;
}

test('filing only ever lowers metal, and never below the floor', () => {
  const p = new HeightProfile();
  for (let s = 0; s < 4000; s++) {
    const before = p.h.slice();
    p.file(0.5 + Math.random() * 9, 0.02);
    for (let i = 0; i < p.n; i++) assert.ok(p.h[i] <= before[i]);
  }
  for (let i = 0; i < p.n; i++) assert.ok(p.h[i] >= Math.min(p.base[i], BLADE.floor) - 1e-6);
});

test('deeper notches take disproportionately more rubbing', () => {
  const a = fileTo(new HeightProfile(), 4, 0.5);
  const b = fileTo(new HeightProfile(), 4, 1);
  assert.ok(b > a * 2.1, `${a} ${b}`);
  assert.ok(b > 30 && b < 120, `a 1.0 notch took ${b} units`);
});

test('a careful copy scores perfect, a blank scores zero', () => {
  for (const t of KEY_TYPES) {
    const d = t.cuts.map((_, i) => depths[i % 5]);
    const target = cutProfile(t, d);
    assert.equal(scoreKey(t, target, target).match, 100);
    assert.equal(scoreKey(t, target, new HeightProfile()).match, 0);
    const copy = new HeightProfile();
    t.cuts.forEach((x, i) => fileTo(copy, x + 0.06 * (i % 2 ? 1 : -1), d[i] + 0.03));
    assert.ok(scoreKey(t, target, copy).match >= 90);
  }
});

test('wrong depths, wrong places and hogging everything out all fail', () => {
  const target = cutProfile(type, depths);
  const flipped = cutProfile(type, [...depths].map((d) => 1.9 - d));
  assert.ok(scoreKey(type, target, flipped).match < 75);
  const shifted = cutProfile({ cuts: type.cuts.map((x) => x + 0.7) }, depths);
  assert.ok(scoreKey(type, target, shifted).match < 65);
  const hogged = new HeightProfile();
  for (let x = 0.5; x < 9.5; x += 0.1) hogged.press(x, 1.5);
  assert.ok(scoreKey(type, target, hogged).match < 55);
});

test('pay tiers and random bitting', () => {
  assert.equal(payFor(95).total, 8);
  assert.equal(payFor(80, 1).total, 5.5);
  assert.equal(payFor(10).total, 0);
  const d = randomDepths(type);
  assert.equal(d.length, type.cuts.length);
  for (let i = 1; i < d.length; i++) assert.notEqual(d[i], d[i - 1]);
});

test('the low-detail wall key keeps the blade shape', () => {
  const p = new HeightProfile(23);
  assert.equal(p.heightAt(5), BLADE.height);
  assert.ok(p.h[22] < BLADE.height && p.h[0] > BLADE.height);
});
