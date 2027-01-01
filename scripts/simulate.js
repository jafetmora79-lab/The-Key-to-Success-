// A rough player, to tune prices. Run: node scripts/simulate.js
import { freshState } from '../src/save.js';
import { CATALOG, PACK, order, unpack, owns } from '../src/economy.js';
import { levelOf } from '../src/levels.js';
import { storyById } from '../src/story.js';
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

// A player who works every night to the end, buys what helps most, and goes to bed. Everything happens through the same
// functions the game calls. until: minutes. Returns when things were bought, levels reached, and the state itself.
export const ROUTE = ['tri', 'needle', 'jig', 'slots2', 'hatch', 'polisher', 'duplicator', 'vise2', 'maglamp', 'premium', 'computer2', 'express', 'network', 'heavy', 'picks', 'stand', 'rotary', 'assist', 'slots3'];
export function simulate(seed, skill = 0, until = 100, list = ROUTE) {
  const r = mulberry(seed), s = freshState(), log = { level: { 1: 0 }, bought: {}, nights: [] };
  let n = 0;
  const min = () => +(s.t / 60).toFixed(1);
  const pass = (secs) => { for (let k = 0; k < secs; k += 2) for (const e of jobs.tick(s, 2)) if (e.parcel) { const o = unpack(s, e.parcel.no); if (o.kind === 'tool') log.bought[o.id] ??= { min: min(), night: s.night, job: n }; } const l = levelOf(s); for (let k = l; !log.level[k] && k > 1; k--) log.level[k] = { min: min(), night: s.night }; };
  const shop = () => {
    for (const f of s.families) if (s.stock[f] < 5 && !s.orders.some((o) => o.id === f)) { const o = order(s, 'blanks', f); if (o) jobs.ship(s, o); }
    for (const k of KEY_TYPES) if (s.money > k.price * 2.5) { const o = order(s, 'family', k.id); if (o) jobs.ship(s, o); }
    for (const id of list) { const i = CATALOG.find((c) => c.id === id); if (i && s.money >= i.price + PACK.price) { const o = order(s, 'tool', id); if (o) { jobs.ship(s, o); pass(20); } } }
  };
  jobs.begin(s, r);
  while (s.t < until * 60) {
    for (const m of s.mail) { m.read = true; if (storyById(m.ref)?.ask && !m.answered) jobs.answer(s, m.id, 0); }
    for (;;) {
      const best = jobs.offers(s).sort((a, b) => b.price * b.copies - a.price * a.copies).find((j) => jobs.accept(s, j.no));
      if (!best) break;
      pass(best.box ? 12 : s.done < 1 ? 30 : 14);
      const type = typeById(best.family);
      if (best.box) { pass(110); best.status = 'table'; jobs.finishBox(s, best.no, { looked: [], took: [] }); } else {
        const copies = []; let secs = 30;
        for (let c = 0; c < best.copies; c++) {
          secs += copySeconds(s, type, n) * (0.9 + r() * 0.25);
          const q = 80 + skill + 9 * (1 - Math.exp(-n / 5)) + (owns(s, 'jig') ? 2 : 0) + (owns(s, 'caliper') ? 2 : 0) + (r() - 0.5) * 14;
          copies.push({ match: Math.round(Math.min(100, q)), excess: 0.08, finish: owns(s, 'polisher') ? 0.92 : owns(s, 'needle') ? 0.68 : 0.5, clean: true });
          s.stock[best.family] = Math.max(0, s.stock[best.family] - 1);
        }
        pass(secs); best.status = 'bench'; jobs.finish(s, best.no, copies, secs);
      }
      n++; pass(8); shop();
    }
    shop(); pass(20);
    log.nights.push(jobs.endNight(s, r)); s.page = null; pass(10);
  }
  return Object.assign(log, { state: s });
}
const mid = (a) => a.sort((x, y) => x - y)[a.length >> 1];
if (process.argv[1]?.endsWith('simulate.js')) {
  const hours = +process.argv[2] || 2, runs = Array.from({ length: 30 }, (_, i) => simulate(i + 1, ((i % 5) - 2) * 3, hours * 60));
  const line = (name, xs) => { xs = xs.filter(Boolean); if (xs.length) console.log(name.padEnd(13), `${String(Math.round(mid(xs.map((x) => x.min)))).padStart(4)} min, night ${mid(xs.map((x) => x.night))}`, xs.length < runs.length ? `(${xs.length}/${runs.length})` : ''); };
  for (const id of ROUTE) line(id, runs.map((r) => r.bought[id]));
  for (let l = 2; l <= 12; l++) line(`level ${l}`, runs.map((r) => r.level[l]));
  const m = (f) => Math.round(mid(runs.map(f))); console.log(`after ${hours} h: $${m((r) => r.state.money)}, earned $${m((r) => r.state.earned)}, rep ${m((r) => r.state.rep)}, ${m((r) => r.state.done)} jobs, night ${m((r) => r.state.night)}`);
}
