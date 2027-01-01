// The duplicator and the machines, run without a browser.
import './dom-stub.js';
import test from 'node:test';
import assert from 'node:assert/strict';
const { MODELS } = await import('../src/machines.js');
const { Duplicating } = await import('../src/powered.js');
const { Key } = await import('../src/keys.js');
const { KEY_TYPES } = await import('../src/keytypes.js');
const { cutProfile, scoreKey } = await import('../src/profile.js');
const { measure } = await import('../src/build.js');

function duplicate(type, secondsPerPass, passes, on = true) {
  const m = MODELS.duplicator(), o = new Key(type, cutProfile(type, type.cuts.map((_, i) => [0.95, 0.45, 1.45, 0.7, 1.2, 0.5][i]))), b = new Key(type);
  const c = new Duplicating({ rig: { shake: 0 } }, m, o, b, { spawn() {} });
  if (on) c.setPower(true);
  for (let i = 0; i < 90; i++) c.update(1 / 60);
  for (let p = 0; p < passes; p++) for (let i = 0; i <= secondsPerPass * 60; i++) { const k = i / (secondsPerPass * 60); c.want = (p % 2 ? k : 1 - k) * c.end; c.update(1 / 60); }
  return { match: scoreKey(type, o.profile, b.profile).match, excess: scoreKey(type, o.profile, b.profile).excess, c };
}

test('duplicator: a steady pass copies every family, and never overcuts', () => {
  for (const t of KEY_TYPES) { const r = duplicate(t, 9, 2); assert.ok(r.match >= 95, `${t.id} ${r.match}`); assert.ok(r.excess < 0.02); }
});
test('duplicator: rushing leaves the copy worse than a steady pass, and switched off it cuts nothing', () => {
  const t = KEY_TYPES[0];
  assert.ok(duplicate(t, 0.8, 1).match < duplicate(t, 9, 1).match);
  assert.equal(duplicate(t, 5, 1, false).match < 20, true);
});
test('machines are believable bench sizes (mm)', () => {
  const size = { maglamp: [100, 330], caliper: [120, 190], jig: [60, 120], polisher: [150, 300], rotary: [60, 180], deburr: [110, 220], mpress: [120, 340], assist: [110, 260], duplicator: [250, 380] };
  for (const [id, [lo, hi]] of Object.entries(size)) { const s = measure(MODELS[id]().group); const big = Math.max(s.x, s.y, s.z); assert.ok(big >= lo && big <= hi, `${id} ${big.toFixed(0)}`); }
});
