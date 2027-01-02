// Three people who play every night, to see whether the numbers hold up. Nothing is drawn: this calls the same functions as the
// game (jobs, line, market, economy, vault), with a seeded dice, so the same seed always gives the same story.
//   node scripts/simulate.js            a table for each player, medians over several seeds
//   node scripts/simulate.js 60 12      nights to play at most, and how many seeds
// What is assumed about people is all in PLAYERS. How long work takes comes from src/pace.js, which the game shows too.
import { freshState } from '../src/save.js';
import { CATALOG, packOf, order, unpack, owns, blocked, net } from '../src/economy.js';
import { levelOf } from '../src/levels.js';
import { storyById } from '../src/story.js';
import * as line from '../src/line.js';
import * as market from '../src/market.js';
import * as vault from '../src/vault.js';
import * as pace from '../src/pace.js';
import { productById, takeParts } from '../src/tech.js';
import * as jobs from '../src/jobs.js';
import { KEY_TYPES, typeById } from '../src/keytypes.js';

export function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// slow: hand work against the times in pace.js. idle: share of the night spent looking round. match: a practised copy, and how much it varies.
// oops: chance of spoiling a blank and starting again. pick: how the next commission is chosen. queue: how full the line is kept.
// lots: containers bought a night. risk: the most of their cash one may cost. nerve: the worst odds of losing, in 100, they will take. save: holds money back for machines that matter.
export const PLAYERS = {
  casual: { slow: 1.5, idle: 0.22, match: 82, vary: 16, oops: 0.1, pick: 'first', buys: 'cheapest', queue: 0.5, lots: 0.5, risk: 0.15, nerve: 100 },
  average: { slow: 1.15, idle: 0.12, match: 88, vary: 12, oops: 0.04, pick: 'pay', buys: 'route', queue: 0.8, lots: 1, risk: 0.2, nerve: 62 },
  optimized: { slow: 0.9, idle: 0.04, match: 94, vary: 8, oops: 0.01, pick: 'rate', buys: 'save', queue: 1, lots: 1, risk: 0.1, nerve: 55 },
};
export const ROUTE = ['tri', 'needle', 'jig', 'slots2', 'caliper', 'vise2', 'hatch', 'half', 'deburr', 'premium', 'polisher', 'duplicator', 'computer2', 'express', 'network', 'rotary', 'slots3', 'annex', 'semi', 'heavy', 'picks', 'vac', 'packer', 'autobench', 'auto', 'elecbench', 'feeder', 'restock', 'assembly', 'finisher', 'cabinet', 'fitout', 'assistant', 'line2', 'fitout2', 'maglamp', 'stand', 'display', 'organizer', 'mpress', 'assist', 'flat', 'display2'];
const KEYSTONES = ['duplicator', 'annex', 'semi', 'packer', 'autobench', 'auto', 'elecbench', 'feeder', 'assembly', 'assistant', 'line2'];

export function simulate(seed, who = 'average', most = 60) {
  const p = typeof who === 'string' ? PLAYERS[who] : who, r = mulberry(seed), s = freshState();
  const log = { who, level: { 1: { night: 1, min: 0 } }, bought: {}, nights: [], dry: 0, salvage: { spent: 0, got: 0, boxes: 0, secs: 0 } };
  let skill = 0, lots = 0;
  const now = () => ({ min: +(s.t / 60).toFixed(1), night: s.night, job: s.done });
  const pass = (secs) => {
    for (let k = 0; k < secs && jobs.working(s); k += 2) for (const e of jobs.tick(s, Math.min(2, secs - k), r)) if (e.parcel) { const o = unpack(s, e.parcel.no); if (o?.kind === 'tool') log.bought[o.id] ??= now(); }
    for (let l = levelOf(s); l > 1 && !log.level[l]; l--) log.level[l] = now();
  };
  const buy = (kind, id) => { const o = order(s, kind, id); if (!o) return false; jobs.ship(s, o); if (jobs.working(s)) pass(4); return true; };
  const shop = () => {
    const floor = line.has(s) ? (owns(s, 'auto') ? 60 : 30) : 6, pack = packOf(s).price, comes = (f) => s.orders.filter((o) => o.id === f).reduce((n, o) => n + o.size, 0);
    for (const f of s.families) for (let i = 0; i < 4 && (s.stock[f] || 0) + comes(f) < floor && (i === 0 || s.money > 40 * pack); i++) if (!buy('blanks', f)) break;
    for (const t of KEY_TYPES) if (s.money > t.price * 3) buy('family', t.id);
    const list = ROUTE.map((id) => CATALOG.find((c) => c.id === id)).filter((c) => !owns(s, c.id) && !blocked(s, c)), spare = () => s.money - pack * 2;
    if (p.buys === 'cheapest') list.sort((a, b) => a.price - b.price);
    const goal = p.buys === 'save' && list.find((c) => KEYSTONES.includes(c.id)), wait = goal && goal.price < 4 * Math.max(60, log.nights.at(-1)?.gross || 0);
    for (const c of list) { if (c.price > spare()) continue; if (wait && c !== goal && goal.price > spare() - c.price && c.price > goal.price * 0.05) continue; buy('tool', c.id); }
  };
  const tend = () => {
    if (!line.has(s) || !jobs.working(s)) return;
    for (const x of [...s.line.out]) { line.dispatch(s, x.no); pass(2); }
    while (line.waitingRoom(s) > line.capacity(s) * (1 - p.queue)) {
      const b = [...s.bulk].sort((a, c) => c.price - a.price)[0], j = jobs.offers(s).filter((x) => !line.suits(s, x) && !x.heat && (!b || x.price > b.price)).sort((a, c) => c.price - a.price)[0];
      if (!(j ? jobs.acceptToLine(s, j.no) : b && line.takeBulk(s, b.no))) break; pass(4);
    }
  };
  const copy = (finish) => ({ match: Math.round(Math.max(40, Math.min(100, p.match - 12 * Math.exp(-skill / 5) + (owns(s, 'caliper') ? 2 : 0) + (owns(s, 'duplicator') ? 3 : 0) + (r() - 0.5) * p.vary))), excess: 0.08, finish, clean: true });
  const box = (x) => { const secs = pace.boxSeconds(s, x.kind) * p.slow; pass(secs); log.salvage.secs += secs; if (!jobs.working(s)) return; market.opened(s, x); for (const it of [...x.items]) { if (it.inner) { x.items = x.items.filter((q) => q !== it); continue; } market.takeItem(s, x, it.uid); } market.clearCrate(s, x.no); log.salvage.got += market.sell(s, s.salvage.filter((q) => !market.keeps(q)).map((q) => q.uid)) || 0; log.salvage.boxes++; };
  const value = (j) => j.price * j.copies, rate = (j) => value(j) / pace.jobSeconds(s, j);
  const choose = () => {
    const can = jobs.offers(s).filter((j) => !(j.box && jobs.active(s).some((x) => x.box))), keen = (j) => (vault.MARKS.some((m) => m.id === j.ref) ? 9 : j.ref ? 1 : 0); // Vey's pieces always come first
    if (p.pick === 'first') return can.sort((a, b) => keen(b) - keen(a) || a.no - b.no)[0];
    return can.sort((a, b) => (p.pick === 'rate' ? rate(b) * (1 + 0.5 * keen(b)) - rate(a) * (1 + 0.5 * keen(a)) : value(b) * (1 + keen(b)) - value(a) * (1 + keen(a))))[0];
  };
  jobs.begin(s, r);
  while (s.night <= most) {
    const night = s.night, gross0 = s.earned, sal = log.salvage.got, made0 = s.done, short = { secs: 0 };
    jobs.startNight(s); shop();
    for (const m of s.mail) { m.read = true; if (storyById(m.ref)?.ask && !m.answered) jobs.answer(s, m.id, 0); }
    if (night === 1) pass(60); // reading, and finding things
    lots += market.open(s) ? p.lots : 0;
    const crates = []; for (; lots >= 1; lots--) { const lot = s.market.lots.filter((l) => !l.sold && !market.lotBlocked(s, l) && l.price < s.money * p.risk && market.riskOf(l).lose <= p.nerve).sort((a, b) => b.price - a.price)[0]; if (!lot) { lots = Math.min(lots, 1); break; } const x = market.buyLot(s, lot.no); if (!x) break; log.salvage.spent += lot.price; x.at = 'table'; crates.push(x); }
    while (jobs.working(s)) {
      tend(); const was = s.clock, j = choose();
      if (!j || !jobs.accept(s, j.no)) { short.secs += 4; pass(4); continue; }
      pass(4); skill++;
      if (j.box) { pass(pace.jobSeconds(s, j) * p.slow); j.status = 'table'; if (s.phase !== 'prep') jobs.finishBox(s, j.no, { looked: [], took: [] }); } else {
        const type = typeById(j.family), tech = j.tech && productById(j.tech); let secs = pace.jobSeconds(s, j) * p.slow * (0.9 + r() * 0.2) * (1 + 0.5 * Math.exp(-skill / 4));
        if (r() < p.oops) { secs += pace.copySeconds(s, type) * p.slow * 0.6; s.stock[j.family] = Math.max(0, (s.stock[j.family] || 0) - 1); }
        const shine = owns(s, 'polisher') ? 0.95 : owns(s, 'deburr') ? 0.78 : owns(s, 'premium') || owns(s, 'needle') ? 0.72 : 0.5;
        const made = Array.from({ length: j.copies }, () => copy(tech ? 0.9 : shine)); if (!tech || tech.blade) s.stock[j.family] = Math.max(0, (s.stock[j.family] || 0) - j.copies);
        if (tech) takeParts(s, tech);
        // cut across the working steps so that the machines are looked after now and then
        for (let k = 0; k < 3; k++) { pass(secs / 3); tend(); }
        j.status = 'bench'; jobs.finish(s, j.no, made, secs); // six o'clock lets you finish what is in your hands
      }
      pass((s.clock - was) * p.idle); shop(); if (crates.length && jobs.left(s) > pace.boxSeconds(s, crates[0].kind) * p.slow) box(crates.shift());
    }
    if (vault.ready(s)) log.ready ??= now();
    const page = jobs.endNight(s, r), b = page.books, gross = s.earned - gross0;
    log.nights.push({ night, gross, jobs: s.done - made0, auto: (b.auto || 0), work: b.work || 0, sal: log.salvage.got - sal, cost: -((b.materials || 0) + (b.fees || 0) + (b.rent || 0) + (b.crates || 0)), tools: -(b.tools || 0), net: net(b), cash: s.money, level: levelOf(s), rep: s.rep, over: page.machines.pay, idle: short.secs });
    s.page = null; log.dry = Math.max(log.dry, short.secs);
    if (vault.ready(s) && s.money >= vault.price(s) && vault.buy(s)) { log.bought.vault = { ...now(), night }; break; }
  }
  return Object.assign(log, { state: s });
}

export const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
// Everything worth knowing about one kind of player, as medians over the seeds
export function study(who, most, seeds) {
  const runs = Array.from({ length: seeds }, (_, i) => simulate(i + 1, who, most)), got = (f) => { const xs = runs.map(f).filter(Boolean); return xs.length > runs.length / 2 ? mid(xs.map((x) => x.night)) : null; };
  const nights = []; for (let n = 1; n <= most; n++) { const xs = runs.map((q) => q.nights[n - 1]).filter(Boolean); if (xs.length <= runs.length / 2) break; nights.push(Object.fromEntries(Object.keys(xs[0]).map((k) => [k, Math.round(mid(xs.map((x) => x[k])))]))); }
  return { who, runs, nights, got, tool: (id) => got((q) => q.bought[id]), level: (l) => got((q) => q.level[l]), ready: got((q) => q.ready), vault: got((q) => q.bought.vault), hours: mid(runs.map((q) => q.state.t / 3600)) };
}
if (process.argv[1]?.endsWith('simulate.js')) {
  const most = +process.argv[2] || 60, seeds = +process.argv[3] || 9, all = Object.keys(PLAYERS).map((w) => study(w, most, seeds)), d = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
  for (const a of all) {
    console.log(`\n${a.who.toUpperCase()}  ${seeds} seeds, medians${a.vault ? `. Vault bought on night ${a.vault}, after ${a.hours.toFixed(1)} h` : `. No vault in ${most} nights`}`);
    console.log('night  level  rep  jobs    gross   by hand  machines  salvage  costs  tools      cash  waiting');
    for (const n of a.nights) if (n.night <= 6 || n.night % 4 === 0 || n === a.nights.at(-1)) console.log([String(n.night).padStart(5), String(n.level).padStart(5), String(n.rep).padStart(5), String(n.jobs).padStart(4), ...[n.gross, n.work, n.auto, n.sal, n.cost, n.tools, n.cash].map((x, i) => d(x).padStart([9, 8, 9, 8, 7, 7, 9][i])), `${n.idle}s`.padStart(6)].join('  '));
    const t = a.runs.map((q) => q.salvage); console.log(`salvage: paid ${d(mid(t.map((x) => x.spent)))}, sold for ${d(mid(t.map((x) => x.got)))}, ${mid(t.map((x) => x.boxes))} boxes`);
  }
  const row = (name, f) => console.log(name.padEnd(14), ...all.map((a) => String(f(a) ?? '-').padStart(10)));
  console.log(`\n${'on night'.padEnd(14)}`, ...all.map((a) => a.who.padStart(10)));
  for (let l = 2; l <= 12; l++) row(`level ${l}`, (a) => a.level(l));
  for (const id of [...ROUTE].sort((x, y) => (all[1].tool(x) ?? 99) - (all[1].tool(y) ?? 99))) row(id, (a) => a.tool(id));
  row('vault ready', (a) => a.ready); row('vault bought', (a) => a.vault); row('hours played', (a) => a.hours.toFixed(1));
}
