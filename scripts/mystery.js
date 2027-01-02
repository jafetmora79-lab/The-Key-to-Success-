// The Mystery Drop, measured: what 200,000 of them hold, and what buying them all evening does to your money. Run: node scripts/mystery.js
import { DROPS, rollDrop, mulberry } from '../src/market.js';
import { DROP } from '../src/items.js';
export function study(n = 200000, seed = 1) {
  const count = Object.fromEntries(DROPS.map((b) => [b.id, 0])), ids = new Set(); let back = 0, win = 0, top = 0, run = 0, worst = 0, bad = 0;
  for (let i = 0; i < n; i++) { const { band, items } = rollDrop((seed * 104729 + i * 7919) % 2 ** 31), v = items[0].value, b = DROPS.find((x) => x.id === band); count[band]++; ids.add(items[0].id); back += v; top = Math.max(top, v); if (v > DROP.cost) { win++; run = 0; } else worst = Math.max(worst, ++run); if (items.length !== 1 || v < b.lo || v > b.hi || items[0].fake) bad++; }
  return { n, share: Object.fromEntries(Object.entries(count).map(([k, v]) => [k, v / n])), mean: back / n, win: win / n, top, worst, kinds: ids.size, bad };
}
// So many evenings of buying k of them: what is left over at the end of each
export function evenings(k = 10, n = 20000, seed = 3) { const r = mulberry(seed), net = Array.from({ length: n }, () => { let t = 0; for (let i = 0; i < k; i++) t += rollDrop(Math.floor(r() * 2 ** 31)).items[0].value - DROP.cost; return t; }).sort((a, b) => a - b); const at = (q) => net[Math.floor(q * n)]; return { k, low: at(0.1), middle: at(0.5), high: at(0.9), ahead: net.filter((x) => x > 0).length / n, mean: net.reduce((a, b) => a + b, 0) / n }; }
if (process.argv[1]?.endsWith('mystery.js')) {
  const s = study(), pc = (x) => `${(x * 100).toFixed(2)}%`; console.log(`${s.n.toLocaleString('en')} drops at $${DROP.cost}, ${s.kinds} different things\n`); for (const b of DROPS) console.log(b.name.padEnd(22), `$${b.lo}-${b.hi}`.padEnd(12), 'listed', pc(b.p).padStart(7), ' found', pc(s.share[b.id]).padStart(7));
  console.log(`\nAverage resale $${s.mean.toFixed(1)} (${Math.round(s.mean)}% of the price). Worth more than the price: ${pc(s.win)}. Best $${s.top}. Longest run without: ${s.worst}. Out of range or copies: ${s.bad}.`);
  for (const k of [1, 5, 10, 50]) { const e = evenings(k, 20000); console.log(`Buying ${String(k).padStart(2)}: average ${e.mean.toFixed(0).padStart(6)}, middle ${String(e.middle).padStart(6)}, one in ten below ${String(e.low).padStart(6)}, one in ten above ${String(e.high).padStart(6)}, ahead ${Math.round(e.ahead * 100)}%`); }
}
