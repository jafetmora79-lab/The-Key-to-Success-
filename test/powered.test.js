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

const { Buffing } = await import('../src/powered.js');
const filed = () => { const t = KEY_TYPES[0], p = cutProfile(t, t.cuts.map(() => 1)); p.rough.fill(0.6); return p; };
// Slides back and forth at `speed` units a second, lifting for `rest` seconds after each pass
function buff(p, speed, seconds, { soft = true, rest = 0 } = {}) { const b = new Buffing(p, soft), run = p.x1 / speed, cycle = run + rest; for (let t = 0; t < seconds; t += 1 / 60) { const k = Math.floor(t / cycle), at = (t % cycle) * speed; b.step(1 / 60, at > p.x1 ? null : k % 2 ? p.x1 - at : at); } return b; }
test('polishing: slow, even passes shine; racing does little; standing still scorches', () => {
  const good = filed(), b = buff(good, 2.6, 20, { rest: 0.8 }); assert.ok(good.finish() > 0.93, `steady ${good.finish()}`); assert.equal(b.burns, 0);
  const still = filed(), c = new Buffing(still), x = still.x1 / 2; for (let i = 0; i < 150; i++) c.step(1 / 60, x);
  assert.equal(c.burns, 1); assert.ok(still.rough[still.index(x)] > 0.6, 'worse than before'); const h = still.h.slice(); for (let i = 0; i < 400; i++) c.step(1 / 60); for (let i = 0; i < 50; i++) c.step(1 / 60, x);
  assert.ok(still.rough[still.index(x)] < 0.5, 'cooled down, it can be put right'); assert.deepEqual(still.h, h, 'the shape never changes');
  const fast = filed(); buff(fast, 30, 4); assert.ok(fast.finish() < good.finish() - 0.15, `racing ${fast.finish()}`);
});
test('a deburred key polishes in well under the time, and more safely', () => {
  const secs = (p, v) => { let t = 0; const b = new Buffing(p), run = p.x1 / v, cycle = run + 0.8; for (; t < 60 && p.finish() < 0.95; t += 1 / 60) { const k = Math.floor(t / cycle), at = (t % cycle) * v; b.step(1 / 60, at > p.x1 ? null : k % 2 ? p.x1 - at : at); } return t; };
  const clean = () => { const p = filed(); buff(p, 5, 6, { soft: false }); return p; };
  for (const [v, k] of [[1.8, 0.9], [2.6, 0.5], [4, 0.5]]) { const a = secs(filed(), v), b = secs(clean(), v); assert.ok(a < 30, `alone it still gets there: ${a}`); assert.ok(b < k * a, `${v}: ${b} against ${a}`); }
  const hold = (p) => { const b = new Buffing(p); let t = 0; while (!b.burns) { b.step(1 / 60, p.x1 / 2); t += 1 / 60; } return t; }; assert.ok(hold(clean()) > hold(filed()));
});
test('the duplicator leaves burrs for the wheel, and still passes for a show key', () => { const f = duplicate(KEY_TYPES[1], 9, 2).c.blank.profile.finish(); assert.ok(f >= 0.6 && f < 0.7, `${f}`); });
test('the deburring wheel is quick and safe, but never gives a mirror shine', () => {
  const p = filed(), b = buff(p, 5, 12, { soft: false }); assert.equal(b.burns, 0); assert.ok(b.done); assert.ok(p.finish() > 0.77 && p.finish() < 0.85, `${p.finish()}`);
});
