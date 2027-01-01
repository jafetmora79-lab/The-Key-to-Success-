// The odds of BlindBid, measured: thousands of purchases of every kind. Run: node scripts/blindbid.js
import { BOXTYPES, boxById } from '../src/items.js';
import { makeLot, rollLot, worth, mulberry, leanOf } from '../src/market.js';

export function study(id, n = 4000, seed = 5, only = () => true) {
  const r = mulberry(seed), type = boxById(id), ratios = []; let paid = 0, back = 0, top = 0;
  for (let i = 0; ratios.length < n && i < n * 30; i++) { const lot = makeLot(r, [type], i); if (!only(lot)) continue; const v = worth(rollLot(lot).items); paid += lot.price; back += v; top = Math.max(top, v); ratios.push(v / lot.price); }
  ratios.sort((a, b) => a - b); const m = ratios.length, share = (f) => ratios.filter(f).length / m;
  return { price: paid / m, resale: back / m, median: ratios[m >> 1], loss: share((x) => x < 1), wow: share((x) => x >= 3.3), ratio: back / paid, max: ratios[m - 1], top };
}
if (process.argv[1]?.endsWith('blindbid.js')) {
  const pc = (x) => `${Math.round(x * 100)}%`.padStart(5), row = (...a) => console.log(a[0].padEnd(29), ...a.slice(1).map((x) => String(x).padStart(9)));
  row('4,000 purchases each', 'price', 'resale', 'return', 'median', 'loss', 'x3.3+', 'best');
  for (const b of BOXTYPES) { const s = study(b.id); row(b.name, `$${Math.round(s.price)}`, `$${Math.round(s.resale)}`, pc(s.ratio), pc(s.median), pc(s.loss), pc(s.wow), `$${s.top}`); }
  const good = study('suitcase', 4000, 9, (l) => leanOf(l) >= 0.8), bad = study('suitcase', 4000, 9, (l) => leanOf(l) <= -0.8);
  console.log(`\nReading the clues (suitcase): best-looking lots return ${pc(good.ratio)}, worst-looking ${pc(bad.ratio)}`);
}
