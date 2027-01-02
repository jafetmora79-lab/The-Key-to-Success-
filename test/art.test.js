import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { CATALOG, TIERS, FILE_NAMES } from '../src/economy.js';
import { STORE_ART, storePic, toolPic, ICON_FILES } from '../src/art.js';
import { freshState } from '../src/save.js';

globalThis.addEventListener ||= () => {}; globalThis.matchMedia ||= () => ({ matches: false });
const { gains, standing } = await import('../src/store.js');

const size = (f) => { const b = readFileSync(f); assert.equal(b.toString('latin1', 1, 4), 'PNG', f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('every one of the 43 things in the catalogue has its own illustration, and no picture is left over', () => {
  assert.equal(CATALOG.length, 43); assert.equal(Object.keys(STORE_ART).length, 43);
  for (const c of CATALOG) { const [w, h] = size(storePic(c.id)); assert.ok(w >= 120 && h >= 60, `${c.id} ${w}x${h}`); }
  assert.deepEqual(readdirSync('assets/store').map((f) => f.replace('.png', '')).sort(), CATALOG.map((c) => c.id).sort());
});
test('every file on the belt and every icon in the interface is drawn', () => {
  for (const id of Object.keys(FILE_NAMES)) assert.ok(existsSync(toolPic(id)), id);
  for (const n of ICON_FILES) size(`assets/ui/icons/${n}.png`);
});
test('every picture the page and the stylesheet ask for is there', () => {
  const text = readFileSync('style.css', 'utf8') + readFileSync('index.html', 'utf8');
  for (const [f] of text.matchAll(/assets\/[\w/.-]+\.(png|woff2)/g)) assert.ok(existsSync(f), f);
});
test('the catalogue says what each purchase changes, and where you stand with it', () => {
  const s = freshState(); assert.equal(Object.keys(TIERS).length, 8);
  for (const c of CATALOG) { const g = gains(s, c.id); assert.ok(g.length, `${c.id} says nothing`); for (const row of g) { assert.equal(row.length, 3); assert.ok(row.every(Boolean), c.id); } }
  s.money = 10; assert.equal(standing(s, CATALOG.find((c) => c.id === 'flat')).id, 'short'); s.money = 45; assert.equal(standing(s, CATALOG.find((c) => c.id === 'flat')).id, 'can');
  assert.deepEqual(standing(s, CATALOG.find((c) => c.id === 'hatch')), { id: 'locked', text: 'Level 5' }); s.tools.push('flat'); assert.equal(standing(s, CATALOG.find((c) => c.id === 'flat')).id, 'owned');
});
