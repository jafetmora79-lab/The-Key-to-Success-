import test from 'node:test';
import assert from 'node:assert/strict';
import { TOOLS, BLADE, HeightProfile, cutProfile, randomDepths, scoreKey } from '../src/profile.js';
import { KEY_TYPES, typeById } from '../src/keytypes.js';
import * as eco from '../src/economy.js';
import { freshState, readState, load, save, reset, SAVE_KEY, VERSION } from '../src/save.js';
import { LEVELS } from '../src/levels.js';
import { simulate, mulberry } from '../scripts/simulate.js';

const rub = (tool, strokes = 30, x = 5) => { const p = new HeightProfile(BLADE.n, typeById('penny').blade); for (let i = 0; i < strokes * 20; i++) p.file(x, 0.6 * tool.push, tool); return p; };
const removed = (p) => p.base.reduce((s, b, i) => s + b - p.h[i], 0);

test('no tool ever puts metal back, whatever you do with it', () => {
  const r = mulberry(5), p = new HeightProfile(BLADE.n, typeById('larch').blade), kinds = Object.values(TOOLS);
  for (let i = 0; i < 1500; i++) {
    const before = p.h.slice();
    const x = r() * 10, tool = kinds[Math.floor(r() * kinds.length)];
    if (i % 50 === 0) p.nick(x); else if (i % 7 === 0) p.smooth(x, 1, 0.5); else p.file(x, r() * 0.05, tool);
    for (let k = 0; k < p.n; k++) assert.ok(p.h[k] <= before[k] + 1e-9);
  }
  assert.ok(Math.min(...p.h) >= Math.min(BLADE.floor, ...p.base) - 1e-6, 'never cuts right through the spine');
});

test('each file behaves differently', () => {
  const cut = Object.fromEntries(Object.entries(TOOLS).map(([k, t]) => [k, rub(t, 12)]));
  const m = Object.fromEntries(Object.entries(cut).map(([k, p]) => [k, removed(p)]));
  assert.ok(m.tri > m.worn * 1.3, 'a new file is clearly faster than the worn one');
  assert.ok(m.coarse > m.tri && m.needle < m.worn);
  assert.ok(cut.needle.finish() > cut.worn.finish() + 0.25 && cut.premium.finish() > cut.coarse.finish() + 0.4);
  assert.ok(TOOLS.premium.pull / TOOLS.premium.push > TOOLS.worn.pull / TOOLS.worn.push, 'the premium file bites on the way back too');
  // Any file, used to the right depth, makes a notch that scores full marks for shape: none is a trap
  const t = typeById('penny'), depths = [1.2, 0.7, 1.2, 0.95, 1.2], target = cutProfile(t, depths);
  for (const [k, tool] of Object.entries(TOOLS)) {
    const p = new HeightProfile(BLADE.n, t.blade);
    t.cuts.forEach((x) => { for (let n = 0; n < 5000 && p.heightAt(x) > target.heightAt(x) + 0.02; n++) p.file(x, 0.01, tool); });
    assert.ok(scoreKey(t, target, p).match >= 97, `${k} ${scoreKey(t, target, p).match}`);
  }
  // ...and a few strokes of the needle file make a rough notch smooth without really deepening it
  const q = new HeightProfile(BLADE.n, t.blade); for (let n = 0; n < 40; n++) q.file(t.cuts[1], 0.02, TOOLS.flat);
  const rough = q.finish(), deep = q.heightAt(t.cuts[1]); for (let n = 0; n < 12; n++) q.file(t.cuts[1], 0.006, TOOLS.needle);
  assert.ok(q.finish() > rough + 0.4 && deep - q.heightAt(t.cuts[1]) < 0.1, `${rough} ${q.finish()} ${deep - q.heightAt(t.cuts[1])}`);
});

test('the assisted filer stops at the original depth, other tools do not', () => {
  const t = typeById('penny'), target = cutProfile(t, [1.2, 0.7, 1.2, 0.7, 1.2]), x = t.cuts[0];
  const stop = target.restY(x, TOOLS.assist);
  const a = new HeightProfile(BLADE.n, t.blade), b = new HeightProfile(BLADE.n, t.blade);
  for (let i = 0; i < 4000; i++) { a.file(x, 0.02, TOOLS.assist, stop); b.file(x, 0.02, TOOLS.tri); }
  assert.ok(Math.abs(a.heightAt(x) - target.heightAt(x)) < 0.02);
  assert.ok(b.heightAt(x) < target.heightAt(x) - 0.3);
});

test('over-filing lowers the grade and polishing raises the finish', () => {
  const t = typeById('bell'), target = cutProfile(t, [0.7, 1.2, 0.7, 0.95]);
  const good = cutProfile(t, [0.7, 1.2, 0.7, 0.95]), deep = cutProfile(t, [1.5, 1.7, 1.5, 1.6]);
  const g = scoreKey(t, target, good), d = scoreKey(t, target, deep);
  assert.ok(eco.gradeCopy({ ...g, finish: 0.6 }).points > eco.gradeCopy({ ...d, finish: 0.6 }).points + 25);
  const p = rub(TOOLS.worn), before = p.finish();
  for (let i = 0; i < 10; i++) p.smooth(5, 1.2, 0.3);
  assert.ok(p.finish() > before + 0.3);
});

test('a wrong blank fails, needs are enforced, and every grade says why', () => {
  const order = { price: 20, copies: 1, needs: null, rush: 0 }, top = { match: 100, excess: 0, finish: 1, right: true, clean: true };
  assert.equal(eco.settle(order, [top], 60).grade, 'perfect');
  const wrong = eco.settle(order, [{ ...top, right: false }], 60);
  assert.equal(wrong.grade, 'fail'); assert.equal(wrong.total, 0); assert.match(wrong.graded[0].parts[0].note, /wrong blank/);
  const fussy = eco.settle({ ...order, needs: { match: 90 } }, [{ ...top, match: 85 }], 60);
  assert.ok(fussy.total < 20 && fussy.notes.length === 1);
  const rush = { ...order, rush: 100 };
  assert.ok(eco.settle(rush, [top], 90).rush > 0); assert.equal(eco.settle(rush, [top], 110).rush, 0);
  const voices = [100, 85, 70, 50, 10].map((m) => { const r = eco.settle(order, [{ ...top, match: m }], 60); assert.ok(r.title && r.graded[0].parts.every((q) => q.note)); return r.voice; });
  assert.deepEqual(voices, ['ok', 'ok', 'meh', 'bad', 'bad']);
  const two = eco.settle({ ...order, copies: 2 }, [top, { ...top, match: 40 }], 60);
  assert.equal(two.worst, 1);
});

test('ordering: pays once, arrives in a carton, counts when unpacked', () => {
  const s = freshState(); s.money = 10;
  assert.equal(eco.order(s, 'tool', 'tri'), false);
  s.money = 50;
  const o = eco.order(s, 'tool', 'tri');
  assert.ok(o); assert.equal(s.money, 30); assert.equal(eco.owns(s, 'tri'), false);
  assert.equal(eco.order(s, 'tool', 'tri'), false, 'not twice while it is on its way'); assert.equal(eco.order(s, 'tool', 'nonsense'), false); assert.equal(s.money, 30);
  assert.equal(eco.unpack(s, o.no), null, 'not before it arrives');
  o.here = true;
  assert.ok(eco.unpack(s, o.no)); assert.equal(s.equipped, 'tri'); assert.equal(eco.unpack(s, o.no), null); assert.equal(eco.order(s, 'tool', 'tri'), false);
  s.money = 1000; s.xp = LEVELS[2].xp; const p = eco.order(s, 'tool', 'premium'); p.here = true; eco.unpack(s, p.no);
  assert.deepEqual(eco.filesOwned(s), ['worn', 'tri', 'premium', 'coarse']);
  assert.equal(eco.order(s, 'tool', 'hatch'), false, 'the hatch waits for your standing'); assert.equal(eco.order(s, 'tool', 'picks'), false);
  s.rep = 30; assert.equal(eco.order(s, 'tool', 'hatch'), false); s.xp = LEVELS[4].xp; assert.ok(eco.order(s, 'tool', 'hatch'));
});

test('patterns need standing, and nobody gets stuck without blanks', () => {
  const s = freshState(); s.money = 500;
  assert.equal(eco.order(s, 'family', 'octave'), false);
  s.xp = LEVELS[1].xp;
  const o = eco.order(s, 'family', 'octave'); o.here = true; eco.unpack(s, o.no);
  assert.equal(s.stock.octave, eco.PACK.size); assert.equal(s.money, 500 - typeById('octave').price);
  assert.equal(eco.order(s, 'family', 'bastion'), false);
  s.money = 0; s.stock.penny = 0;
  assert.equal(eco.order(s, 'blanks', 'penny'), false); assert.ok(eco.rescue(s, 'penny')); assert.ok(s.stock.penny > 0); assert.equal(eco.rescue(s, 'penny'), false);
  s.money = 100; s.tools.push('cabinet'); assert.equal(eco.order(s, 'blanks', 'penny').size, 48);
});

test('saving: round trip, damaged data, unknown items, future versions', () => {
  const box = new Map();
  globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) };
  const s = freshState(); Object.assign(s, { money: 321, rep: 14, done: 9 }); s.tools.push('tri'); s.stock.penny = 7; s.settings.quick = true;
  assert.ok(save(s)); assert.deepEqual(load(), s);
  for (const bad of ['', 'null', '[]', '{', '7', '{"v":"x"}', JSON.stringify({ ...s, v: VERSION + 1 })]) { assert.deepEqual(readState(bad), freshState()); }
  const odd = readState(JSON.stringify({ v: VERSION, money: -5, rep: 'lots', tools: ['tri', 'cheat', 'tri'], families: 3, stock: null, equipped: 'rotary', seen: [] }));
  assert.equal(odd.money, 0); assert.equal(odd.rep, 0); assert.deepEqual(odd.tools, ['worn', 'tri']); assert.equal(odd.equipped, 'worn'); assert.deepEqual(odd.families, freshState().families);
  box.set(SAVE_KEY, JSON.stringify({ v: 1, money: 5 })); assert.equal(load().money, 5); assert.equal(JSON.parse(box.get(`${SAVE_KEY}-backup`)).v, 1, 'the old save is kept');
  reset(); assert.equal(box.has(SAVE_KEY), false); assert.deepEqual(load(), freshState());
  globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.deepEqual(load(), freshState()); assert.equal(save(s), false);
  delete globalThis.localStorage;
});

test('pacing: first tool, first automation, hatch and duplicator arrive when planned', () => {
  const runs = Array.from({ length: 12 }, (_, i) => simulate(i + 1, ((i % 5) - 2) * 3, 100));
  const mid = (id) => runs.map((r) => r.bought[id]?.min ?? 1e9).sort((a, b) => a - b)[6];
  assert.ok(mid('tri') < 10, `file ${mid('tri')}`);
  assert.ok(mid('jig') >= 10 && mid('jig') <= 25, `jig ${mid('jig')}`);
  assert.ok(mid('hatch') >= 28 && mid('hatch') <= 52, `hatch ${mid('hatch')}`);
  assert.ok(mid('duplicator') >= 50 && mid('duplicator') <= 95, `duplicator ${mid('duplicator')}`);
});
