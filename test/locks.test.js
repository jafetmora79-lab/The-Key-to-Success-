import './dom-stub.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeContainer, Rings, Sweep, Cells, Force, bend } from '../src/containers.js';
import '../src/crates.js';
import { Latches, Dial, Sliders } from '../src/mechs.js';
import { lockState, setLock } from '../src/keep.js';

test('a container has one lock: the same one before, during and after you work on it', () => {
  for (const M of [Rings, Sweep, Cells, Latches, Dial, Sliders]) {
    const b = makeContainer('suitcase'), m = new M(b.plate, { seed: 7, rig: {} }); m.update(0.5); const g = m.g, parts = g.children.length, pose = g.children.map((o) => o.position.toArray().join());
    assert.equal(b.plate.children.length, 1); let done = 0; m.wake({ finish: () => done++ }); assert.equal(m.g, g); assert.equal(g.parent, b.plate); assert.equal(g.children.length, parts); assert.deepEqual(g.children.map((o) => o.position.toArray().join()), pose, 'nothing moves when you put your hands on it');
    m.dispose(); assert.equal(g.parent, b.plate, 'it is still there when you step back'); assert.equal(m.live, false); m.finish('open'); assert.equal(done, 0);
  }
});
test('the hammer bends the plate the lock is on, and that is remembered', () => {
  const b = makeContainer('rustbox'), m = new Latches(b.plate, { seed: 1, rig: {} }), f = new Force(b.plate, { finish() {}, sfx: new Proxy({}, { get: () => () => {} }) }); f.hitAt = 0.6; f.strike(); const s = lockState(f); assert.deepEqual(s, { k: 'seals', v: [2, 0] }); assert.ok(b.plate.rotation.z < 0); f.dispose(); assert.equal(m.g.parent, b.plate);
  const c = makeContainer('rustbox'), h = new Force(c.plate, { finish() {} }); assert.ok(setLock(h, s)); assert.equal(c.plate.rotation.z, b.plate.rotation.z); bend(c.plate, 0); assert.equal(c.plate.rotation.z, 0);
});
