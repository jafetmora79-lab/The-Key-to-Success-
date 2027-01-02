// A rough player, to tune prices. Run: node scripts/simulate.js
import { freshState } from '../src/save.js';
import { CATALOG, PACK, order, unpack, owns } from '../src/economy.js';
import { levelOf } from '../src/levels.js';
import { storyById } from '../src/story.js';
import * as line from '../src/line.js';
import * as market from '../src/market.js';
import * as vault from '../src/vault.js';
import { productById, takeParts } from '../src/tech.js';
import { boxById } from '../src/items.js';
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
export const ROUTE = ['tri', 'needle', 'jig', 'slots2', 'hatch', 'polisher', 'duplicator', 'vise2', 'maglamp', 'premium', 'computer2', 'express', 'network', 'heavy', 'picks', 'stand', 'rotary', 'assist', 'slots3', 'display', 'fitout', 'annex', 'semi', 'autobench', 'elecbench', 'packer', 'display2', 'assembly', 'auto', 'feeder', 'restock', 'finisher', 'assistant', 'fitout2', 'line2'];
export function simulate(seed, skill = 0, until = 100, list = ROUTE) {
  const r = mulberry(seed), s = freshState(), log = { level: { 1: 0 }, bought: {}, nights: [] };
  let n = 0;
  const min = () => +(s.t / 60).toFixed(1);
  const pass = (secs) => { for (let k = 0; k < secs; k += 2) for (const e of jobs.tick(s, 2, r)) if (e.parcel) { const o = unpack(s, e.parcel.no); if (o.kind === 'tool') log.bought[o.id] ??= { min: min(), night: s.night, job: n }; } const l = levelOf(s); for (let k = l; !log.level[k] && k > 1; k--) log.level[k] = { min: min(), night: s.night }; };
  const shop = () => {
    for (const f of s.families) if (s.stock[f] < (line.has(s) ? 20 : 5) && !s.orders.some((o) => o.id === f)) { const o = order(s, 'blanks', f); if (o) jobs.ship(s, o); }
    for (const k of KEY_TYPES) if (s.money > k.price * 2.5) { const o = order(s, 'family', k.id); if (o) jobs.ship(s, o); }
    for (const id of list) { const i = CATALOG.find((c) => c.id === id); if (i && s.money >= i.price + PACK.price) { const o = order(s, 'tool', id); if (o) { jobs.ship(s, o); pass(20); } } }
  };
  const tend = () => { if (!line.has(s)) return; for (const x of [...s.line.out]) { line.dispatch(s, x.no); pass(3); } while (s.bulk.length && line.waitingRoom(s) > 0) { const b = s.bulk.slice().sort((a, c) => line.bulkPay(c) - line.bulkPay(a))[0]; if (!line.takeBulk(s, b.no)) break; pass(3); } };
  jobs.begin(s, r);
  while (s.t < until * 60) {
    jobs.startNight(s);
    for (const m of s.mail) { m.read = true; if (storyById(m.ref)?.ask && !m.answered) jobs.answer(s, m.id, 0); }
    while (jobs.working(s)) {
      const best = jobs.offers(s).sort((a, b) => b.price * b.copies - a.price * a.copies).find((j) => jobs.accept(s, j.no));
      if (!best) { if (s.more && jobs.inHand(s).length < jobs.slots(s)) { pass(6); continue; } break; }
      if (!line.unfit(s, Object.assign(best, { status: 'bench' })) && best.price * best.copies < 400) { line.assign(s, best.no); pass(8); tend(); continue; }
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
        if (best.tech) { const p = productById(best.tech); takeParts(s, p); copies[0] = { match: 90 + Math.round(r() * 10), finish: 0.9, clean: true }; secs = (p.blade ? 60 + copySeconds(s, type, n) * 0.9 : 25) + 10 * p.fit.length + 8 * p.screws + 32 * (!!p.puzzle + !!p.second) + (p.out ? 15 : 0); }
        pass(secs); best.status = 'bench'; jobs.finish(s, best.no, copies, secs);
      }
      n++; pass(8); shop(); tend();
    }
    // Salvage: one or two lots a night, at a price that would not hurt to lose
    for (let k = 0; k < 2 && market.open(s); k++) { const lot = s.market.lots.filter((l) => !l.sold && !market.lotBlocked(s, l) && l.price < s.money * 0.2).sort((a, b) => b.price - a.price)[0]; if (!lot) break; const x = market.buyLot(s, lot.no); if (!x) break; x.at = 'table'; pass(boxById(x.kind).large ? 120 : 90); market.opened(s, x); for (const it of [...x.items]) { if (it.inner) { x.items = x.items.filter((q) => q !== it); continue; } market.takeItem(s, x, it.uid); } market.clearCrate(s, x.no); market.sell(s, s.salvage.filter((q) => !market.keeps(q)).map((q) => q.uid)); tend(); }
    if (vault.ready(s)) { log.ready ??= { min: min(), night: s.night }; if (vault.buy(s)) { log.bought.vault = { min: min(), night: s.night }; break; } }
    shop(); tend(); pass(20);
    log.nights.push(jobs.endNight(s, r)); s.page = null; pass(10);
  }
  return Object.assign(log, { state: s });
}
const mid = (a) => a.sort((x, y) => x - y)[a.length >> 1];
if (process.argv[1]?.endsWith('simulate.js')) {
  const hours = +process.argv[2] || 2, runs = Array.from({ length: +process.argv[3] || 30 }, (_, i) => simulate(i + 1, ((i % 5) - 2) * 3, hours * 60));
  const row = (name, xs) => { xs = xs.filter(Boolean); if (xs.length) console.log(name.padEnd(13), `${String(Math.round(mid(xs.map((x) => x.min)))).padStart(4)} min, night ${mid(xs.map((x) => x.night))}`, xs.length < runs.length ? `(${xs.length}/${runs.length})` : ''); };
  for (const id of ROUTE) row(id, runs.map((r) => r.bought[id]));
  for (let l = 2; l <= 12; l++) row(`level ${l}`, runs.map((r) => r.level[l]));
  row('vault ready', runs.map((r) => r.ready)); row('vault', runs.map((r) => r.bought.vault));
  const m = (f) => Math.round(mid(runs.map(f))); console.log(`after ${hours} h: $${m((r) => r.state.money)}, earned $${m((r) => r.state.earned)}, rep ${m((r) => r.state.rep)}, ${m((r) => r.state.done)} jobs, night ${m((r) => r.state.night)}`);
}
