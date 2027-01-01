// A rough player, to tune prices. Run: node scripts/simulate.js
import { freshState } from '../src/save.js';
import { CATALOG, PACK, makeOrder, settle, buy, owns, buyFamily, restock, levelOf } from '../src/economy.js';
import { KEY_TYPES, typeById } from '../src/keytypes.js';

export function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Seconds for one copy. Hands-on estimates: picking, clamping, marking, filing each notch, finishing.
function copySeconds(s, type, n) {
  const learn = 1 + 0.4 * Math.exp(-n / 3);
  if (owns(s, 'duplicator')) return 46 * learn;
  const has = (id) => owns(s, id);
  const perNotch = has('assist') ? 4.5 : has('rotary') ? 5.5 : has('premium') ? 6 : has('tri') ? 7.5 : 10.5;
  const mark = has('mpress') ? 5 : has('jig') ? 9 : 14;
  return (16 + (has('vise2') ? 6 : 10) + mark + perNotch * type.cuts.length + 12) * learn;
}

// skip: items this player never bothers with
export const FOCUSED = ['flat', 'half', 'caliper', 'premium', 'rotary', 'mpress', 'deburr', 'assist'];
export const DIRECT = [...FOCUSED, 'needle', 'maglamp', 'jig'];
export const COLLECTOR = ['mpress', 'deburr', 'assist'];
export function simulate(seed, skill = 0, skip = FOCUSED) {
  const r = mulberry(seed), s = freshState(), log = {};
  let t = 0, n = 0;
  while (t < 120 * 60 && !owns(s, 'duplicator')) {
    const o = makeOrder(s, r), type = typeById(o.family), copies = [];
    let secs = 14 + 10;
    for (let c = 0; c < o.copies; c++) {
      secs += copySeconds(s, type, n) * (0.9 + r() * 0.25);
      const q = 80 + skill + 9 * (1 - Math.exp(-n / 5)) + (owns(s, 'jig') ? 2 : 0) + (owns(s, 'caliper') ? 2 : 0) + (r() - 0.5) * 14;
      copies.push({ match: Math.round(Math.min(100, q)), excess: 0.08, finish: owns(s, 'polisher') ? 0.92 : owns(s, 'needle') ? 0.68 : 0.5, clean: true });
      s.stock[o.family]--;
    }
    const res = settle(o, copies, secs, r);
    t += secs; n++;
    s.money += res.total; s.rep = Math.max(0, s.rep + res.rep); s.lastOrder = o.kind; s.lastFamily = o.family;
    for (const f of s.families) if (s.stock[f] < 4) restock(s, f);
    for (const k of KEY_TYPES) if (s.money > k.price * 2.2 && !s.families.includes(k.id)) buyFamily(s, k.id);
      const next = CATALOG.find((i) => !owns(s, i.id) && !skip.includes(i.id));
    if (next && s.money >= next.price + PACK.price && buy(s, next.id)) { log[next.id] = { min: +(t / 60).toFixed(1), order: n, level: levelOf(s.rep) }; }
  }
  return log;
}

if (process.argv[1]?.endsWith('simulate.js')) {
  for (const [name, skip] of Object.entries({ DIRECT, FOCUSED, COLLECTOR })) {
    console.log(name);
    const runs = Array.from({ length: 200 }, (_, i) => simulate(i + 1, ((i % 5) - 2) * 3, skip));
    for (const { id, price } of CATALOG) {
      const m = runs.map((x) => x[id]).filter(Boolean).sort((a, b) => a.min - b.min);
      if (m.length) console.log(' ', id.padEnd(11), `$${price}`.padEnd(7), `median ${m[m.length >> 1].min} min (order ${m[m.length >> 1].order}), 10-90% ${m[Math.floor(m.length * 0.1)].min}-${m[Math.floor(m.length * 0.9)].min}, ${m.length}/200`);
    }
  }
}
