// A rough player, to tune prices. Run: node scripts/simulate.js
import { freshState } from '../src/save.js';
import { CATALOG, PACK, order, unpack, owns, levelOf } from '../src/economy.js';
import * as jobs from '../src/jobs.js';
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

// A player with a wish list, in the order they buy. Everything happens through the same functions the game calls.
export const DIRECT = ['tri', 'polisher', 'vise2', 'hatch', 'slots2', 'duplicator'];
export const TINKER = ['tri', 'needle', 'maglamp', 'vac', 'jig', 'express', 'polisher', 'hatch', 'picks', 'computer2', 'stand', 'heavy', 'premium', 'network', 'duplicator', 'assist'];
export function simulate(seed, skill = 0, list = DIRECT, until = 100) {
  const r = mulberry(seed), s = freshState(), log = {}, count = {};
  let n = 0;
  const pass = (secs) => { for (let k = 0; k < secs; k += 2) for (const e of jobs.tick(s, 2, r)) if (e.parcel) { const o = unpack(s, e.parcel.no); if (o.kind === 'tool') log[o.id] = { min: +(s.t / 60).toFixed(1), order: n, level: levelOf(s.rep) }; } };
  jobs.begin(s, r);
  while (s.t < until * 60 && !list.every((id) => owns(s, id))) {
    // Read the mail, take the best-paid thing that fits
    const open = jobs.offers(s).sort((a, b) => b.price * b.copies - a.price * a.copies), best = open[0];
    if (!best || !jobs.accept(s, best.no)) { pass(4); if (s.t > until * 60) break; continue; }
    pass(best.box ? 12 : s.done < 1 ? 20 : 12);
    const secs0 = best.box ? 110 : 30, type = typeById(best.family);
    if (best.box) { pass(secs0); best.status = 'table'; jobs.finishBox(s, best.no, { looked: [], took: [] }); } else {
      const copies = []; let secs = secs0;
      for (let c = 0; c < best.copies; c++) {
        secs += copySeconds(s, type, n) * (0.9 + r() * 0.25);
        const q = 80 + skill + 9 * (1 - Math.exp(-n / 5)) + (owns(s, 'jig') ? 2 : 0) + (owns(s, 'caliper') ? 2 : 0) + (r() - 0.5) * 14;
        copies.push({ match: Math.round(Math.min(100, q)), excess: 0.08, finish: owns(s, 'polisher') ? 0.92 : owns(s, 'needle') ? 0.68 : 0.5, clean: true });
        s.stock[best.family]--;
      }
      pass(secs); best.status = 'bench'; jobs.finish(s, best.no, copies, secs);
    }
    n++; count[best.kind] = (count[best.kind] || 0) + 1;
    for (const f of s.families) if (s.stock[f] < 4 && !s.orders.some((o) => o.id === f)) { const o = order(s, 'blanks', f); if (o) jobs.ship(s, o); }
    for (const k of KEY_TYPES) if (s.money > k.price * 3) { const o = order(s, 'family', k.id); if (o) jobs.ship(s, o); }
    const next = CATALOG.find((i) => i.id === list.find((id) => !owns(s, id) && !s.orders.some((o) => o.id === id)));
    if (next && s.money >= next.price + PACK.price) { const o = order(s, 'tool', next.id); if (o) jobs.ship(s, o); }
  }
  log.end = { min: s.t / 60, order: n, count, heat: s.heat, rep: s.rep, money: s.money };
  return log;
}

if (process.argv[1]?.endsWith('simulate.js')) {
  for (const [name, list] of Object.entries({ DIRECT, TINKER })) {
    console.log(name);
    const runs = Array.from({ length: 100 }, (_, i) => simulate(i + 1, ((i % 5) - 2) * 3, list));
    for (const id of list) {
      const m = runs.map((x) => x[id]).filter(Boolean).sort((a, b) => a.min - b.min);
      if (m.length) console.log(' ', id.padEnd(11), `median ${m[m.length >> 1].min} min (job ${m[m.length >> 1].order}), 10-90% ${m[Math.floor(m.length * 0.1)].min}-${m[Math.floor(m.length * 0.9)].min}, ${m.length}/100`);
    }
  }
}
