// BlindBid: what is for sale tonight, what you own, and what it turned out to be worth. Fictional money, pure logic.
// What is inside is decided by the listing's own number when it is listed, and saved with it. Nothing about you changes it.
import { THINGS, BOXTYPES, DROP, thingById, boxById } from './items.js';
import { book, owns, itemById } from './economy.js';
import { fits, room as spare } from './layout.js';
import { levelOf, gainXp } from './levels.js';

export function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), between = (r, a, b) => a + r() * (b - a), pick = (r, a) => a[Math.floor(r() * a.length)];
const weigh = (r, pairs) => { let x = r() * pairs.reduce((n, p) => n + p[1], 0); return (pairs.find((p) => (x -= p[1]) < 0) || pairs[0])[0]; };

// ---------- the odds ----------
// How much of the price comes back. The clues on a listing lean on these, and the listing says so.
export const BANDS = [
  { id: 'bad', name: 'Disappointing', p: 0.30, k: [0.05, 0.45] },
  { id: 'under', name: 'Below the price', p: 0.30, k: [0.5, 0.96] },
  { id: 'fair', name: 'Modest profit', p: 0.25, k: [1.06, 1.5] },
  { id: 'good', name: 'Significant profit', p: 0.12, k: [1.7, 2.7] },
  { id: 'wow', name: 'Exceptional', p: 0.03, k: [4, 8] },
];
// Who sells. lean: how much luckier (or not) their boxes are. kinds: what they usually have. Say: how they describe themselves.
export const SELLERS = [
  { id: 'dockside', name: 'dockside_lost', lean: 0, say: 'Left luggage, as found. 214 sales.', kinds: ['suitcase', 'backpack', 'trunk', 'luxury', 'industrial'] },
  { id: 'attic', name: 'AunTilda', lean: 0.5, say: 'House clearances. Honest to a fault. 61 sales.', kinds: ['jewelry', 'casket', 'lunchbox', 'collector', 'trunk'] },
  { id: 'rust', name: 'rust&dust', lean: -0.5, say: 'Cheap because it is. No returns. 902 sales.', kinds: ['rustbox', 'toolbox', 'backpack', 'lunchbox', 'hotel'] },
  { id: 'night', name: 'n1ght_desk', lean: 0, wild: true, say: 'No questions answered. Feedback is mixed, and strong.', kinds: ['briefcase', 'doccase', 'hotel', 'private', 'blackbox'] },
  { id: 'surplus', name: 'Plant 9 Surplus', lean: 0.2, say: 'Trade lots. Mostly tools and parts. 130 sales.', kinds: ['toolbox', 'military', 'industrial', 'oldsafe'] },
  { id: 'estate', name: 'Calloway Estates', lean: 0.4, dear: 1.12, say: 'Executors’ sales. Dearer, and worth it more often. 38 sales.', kinds: ['casket', 'collector', 'oldsafe', 'private', 'luxury', 'briefcase'] },
];
const HOUSE = { id: 'blindbid', name: 'BlindBid', lean: 0, say: 'The house itself.', kinds: [] };
export const sellerById = (id) => (id === HOUSE.id ? HOUSE : SELLERS.find((s) => s.id === id));
const CONDITIONS = [
  { name: 'Untouched. The dust is even.', lean: 0.5, price: 1.08 }, { name: 'Sound, with honest wear', lean: 0, price: 1 }, { name: 'Dented. Somebody dropped it.', lean: -0.2, price: 0.95 },
  { name: 'Scratches round the lock', lean: -0.7, price: 0.86 }, { name: 'Wet at some point', lean: -0.5, price: 0.9 }, { name: 'Recently cleaned', lean: 0.1, price: 1.03 },
];
const ORIGINS = [
  { name: 'Estate of a watch repairer', lean: 0.5 }, { name: 'Railway lost property', lean: 0 }, { name: 'Flooded storage unit', lean: -0.5 }, { name: 'Closed hotel, third floor', lean: 0.1 }, { name: 'Storage unit, rent unpaid', lean: 0 },
  { name: 'Harbour auction, lot unsold', lean: -0.2 }, { name: 'Found behind a false wall', lean: 0.6 }, { name: 'Private seller, no story', lean: -0.3 }, { name: 'Theatre props store', lean: -0.4 }, { name: 'Bankrupt jeweller’s', lean: 0.5 },
];
export const leanOf = (lot) => sellerById(lot.seller).lean + CONDITIONS[lot.cond].lean + ORIGINS[lot.origin].lean;
// The lean shifts the five chances, never by more than about a third either way
export function oddsOf(lot) {
  const l = clamp(leanOf(lot), -1.6, 1.6) * 0.2, wild = sellerById(lot.seller).wild ? 1.25 : 1;
  const w = BANDS.map((b, i) => b.p * (1 + l * [-1, -0.45, 0.6, 1, 1][i]) * (i === 0 || i === 3 ? wild : 1)), sum = w.reduce((a, b) => a + b, 0);
  return w.map((x) => x / sum);
}
export const riskOf = (lot) => { const o = oddsOf(lot), lose = Math.round((o[0] + o[1]) * 20) * 5; return { lose, level: lose >= 65 ? 'High' : lose >= 58 ? 'Usual' : 'Lower', text: `About ${lose} in 100 like this are worth less than the price.` }; };
export const clues = (lot) => ({ cond: CONDITIONS[lot.cond].name, origin: ORIGINS[lot.origin].name });

// ---------- what is inside ----------
let made = 0;
const uid = (r) => `${Math.floor(r() * 1e9).toString(36)}${(made++ % 1296).toString(36)}`;
function thing(r, def, value, extra = {}) {
  const v = Math.round(value); // mid: what it looks like it is worth, before anybody checks
  const fake = !!def.fake && def.lo > 0 && v < def.lo * 0.7, seems = fake ? between(r, def.lo, def.lo * 2.2) : v;
  return { uid: uid(r), id: def.id, value: v, seems: Math.max(1, Math.round(def.exact ? v : seems * between(r, 0.82, 1.22))), cond: fake ? 0.9 : +clamp(between(r, 0.35, 1), 0, 1).toFixed(2), fake, known: !!def.exact || def.cat === 'junk', ...extra };
}
const HIDES = ['socks', 'wallet', 'redscarf', 'papers', 'coupons', 'leftshoe', 'ringbox', 'sealed'], SMALL = ['ring', 'gem', 'coin', 'chain', 'necklace', 'locket', 'stamp', 'oldkey'];
// Fill a container so that it adds up to what was rolled. Junk is always possible; something has to carry the value.
export function fillBox(type, total, r, depth = 0) {
  const n = Math.round(between(r, type.n[0], type.n[1])), list = [], used = new Set(); let left = Math.round(total);
  const pool = (cat, ok) => THINGS.filter((t) => (!cat || t.cat === cat) && t.use !== 'open' && !used.has(t.id) && fits(type.id, t) && ok(t)), put = (def, v) => { used.add(def.id); v = clamp(Math.round(v), 0, def.hi); list.push(thing(r, def, v)); left = Math.max(0, left - v); };
  const cats = Object.entries(type.mix);
  // Now and then there is another box in the box
  if (depth === 0 && type.cost >= 50 && r() < 0.07 && fits(type.id, thingById('smallbox'))) { const inner = boxById(pick(r, ['rustbox', 'jewelry', 'casket'])), v = Math.round(left * between(r, 0.3, 0.6)); left -= v; list.push({ ...thing(r, thingById('smallbox'), 0, { known: true }), inner: { kind: inner.id, items: fillBox(inner, v, r, 1) } }); }
  const hero = pool(weigh(r, cats.filter(([c]) => c !== 'junk')), (t) => t.lo <= left * 0.95 && t.hi >= left * 0.4); const any = hero.length ? hero : pool(null, (t) => t.cat !== 'junk' && t.lo <= left * 0.95 && t.hi >= left * 0.4);
  if (any.length && left > 6) put(pick(r, any), left * between(r, 0.5, 0.85));
  // A good copy of something better, now and then, in place of the real thing
  if (left >= 4 && r() < 0.16) { const copy = pool(null, (t) => t.fake && t.lo > left * 0.6 && t.lo < type.cost * 3); if (copy.length) put(pick(r, copy), Math.min(left * 0.5, 30)); }
  while (list.length < n) {
    const ok = (t) => spare(type.id, [...list.map((x) => thingById(x.id)), t]), some = pool(weigh(r, cats), (t) => t.lo <= Math.max(1, left) && ok(t)), from = some.length ? some : pool('junk', ok); if (!from.length) break;
    const def = pick(r, from); put(def, def.cat === 'junk' ? Math.min(left, between(r, def.lo, def.hi)) : left * between(r, 0.25, 0.7));
  }
  // What is left over is folded into the piece that can carry it, or it is money
  if (left > 0) { const host = list.filter((x) => thingById(x.id).hi >= x.value + left && !x.fake && thingById(x.id).cat !== 'junk').sort((a, b) => b.value - a.value)[0]; if (host) { const def = thingById(host.id); host.value += left; host.seems = Math.max(1, Math.round(def.exact ? host.value : host.value * between(r, 0.82, 1.22))); host.known = !!def.exact; left = 0; } else while (left > 0) { const def = left > 2000 ? thingById('goldbar') : thingById('cash'), v = Math.min(left, def.hi); list.push(thing(r, def, v)); left -= v; } }
  // Once in a while the good thing is folded into something nobody would look at twice
  const host = list.find((x) => HIDES.includes(x.id)), small = list.find((x) => SMALL.includes(thingById(x.id).m) && x.value >= 20 && !x.inner); if (host && small && r() < 0.3) { host.hid = small; list.splice(list.indexOf(small), 1); }
  return list.sort(() => r() - 0.5);
}
export function rollLot(lot) {
  const r = mulberry(lot.seed), type = boxById(lot.kind), odds = oddsOf(lot); let x = r(), i = 0; while (i < 4 && (x -= odds[i]) > 0) i++;
  const k = between(r, ...BANDS[i].k) * (type.cost >= 1000 && i >= 3 ? 0.85 : 1);
  return { band: BANDS[i].id, items: fillBox(type, lot.price * k, r) };
}
export const worth = (items) => items.reduce((n, x) => n + x.value + (x.inner ? worth(x.inner.items) : 0) + (x.hid ? x.hid.value : 0), 0);

// ---------- the market ----------
export const MARKET_LEVEL = 4;
const TOP = { 4: 100, 5: 250, 6: 750, 7: 1500, 8: 2500, 9: 5000 }; // dearest kind somebody of each level is shown
export const open = (s) => levelOf(s) >= MARKET_LEVEL;
export function makeLot(r, kinds, no) {
  const type = pick(r, kinds), who = SELLERS.filter((x) => x.kinds.includes(type.id)), seller = pick(r, who), cond = Math.floor(r() * CONDITIONS.length), origin = Math.floor(r() * ORIGINS.length);
  const raw = type.cost * CONDITIONS[cond].price * (seller.dear || 1) * between(r, 0.92, 1.1), step = raw < 100 ? 1 : raw < 1000 ? 5 : 50;
  return { no, kind: type.id, seller: seller.id, cond, origin, price: Math.max(5, Math.round(raw / step) * step), age: Math.floor(between(r, 4, 70)), kg: +(type.kg * between(r, 0.9, 1.25)).toFixed(1), seed: Math.floor(r() * 2 ** 31), sold: false };
}
// New listings once a night. Called with the night's own chance, so a reload shows the same page.
export function stockMarket(s, r = Math.random) {
  if (!open(s) || s.market.night === s.night) return false;
  const level = levelOf(s), top = TOP[level] || 1e9, n = 6 + Math.floor(r() * 5), fits = BOXTYPES.filter((b) => b.cost <= top), beyond = BOXTYPES.filter((b) => b.cost > top).slice(0, 2);
  const lots = Array.from({ length: n }, (_, i) => { const near = fits.filter((b) => b.cost >= Math.min(top, 10000) / 12); return makeLot(r, i === n - 1 && beyond.length ? beyond : r() < 0.7 ? near : fits, s.night * 100 + i); });
  s.market = { night: s.night, lots: lots.sort((a, b) => a.price - b.price) };
  return true;
}
export const room = (s) => 2 + owns(s, 'fitout') + owns(s, 'fitout2'); // unopened containers that fit inside the door
export const waiting = (s) => s.crates.filter((c) => ['coming', 'here'].includes(c.at));
export function lotBlocked(s, lot) {
  const type = boxById(lot.kind);
  if (lot.sold) return 'Sold'; if ((TOP[levelOf(s)] || 1e9) < type.cost) return `Level ${Object.keys(TOP).find((l) => TOP[l] >= type.cost) || 10}`;
  if (type.needs && !owns(s, type.needs)) return `Needs ${itemById(type.needs).name.toLowerCase()}`;
  return waiting(s).length >= room(s) ? 'No room by the door' : null;
}
// Money, listing and contents change together, in one save
export function buyLot(s, no) {
  const lot = s.market.lots.find((l) => l.no === no); if (!lot || lotBlocked(s, lot) || s.money < lot.price) return null;
  book(s, 'crates', -lot.price); lot.sold = true;
  const { band, items } = rollLot(lot), { seed, sold, ...about } = lot; void seed; void sold;
  const crate = { ...about, price: lot.price, band, items, took: [], at: 'coming', packed: true, open: false, broke: false, night: s.night };
  s.crates.push(crate); return crate;
}
// ---------- the Mystery Drop ----------
// One thing, and these are the chances, for everybody, every time: not what you lost last time, not what you own.
export const DROPS = [
  { id: 'junk', name: 'Junk', p: 0.35, lo: 0, hi: 10 }, { id: 'plain', name: 'Something ordinary', p: 0.35, lo: 15, hi: 60 }, { id: 'decent', name: 'A decent find', p: 0.2, lo: 80, hi: 150 },
  { id: 'good', name: 'Something valuable', p: 0.08, lo: 200, hi: 400 }, { id: 'rare', name: 'A rare find', p: 0.018, lo: 500, hi: 1500 }, { id: 'wow', name: 'Extraordinary', p: 0.002, lo: 2000, hi: 5000 },
];
// Nothing is ever worth more than that sort of thing can be: the value first, then something that really fetches it
export function rollDrop(seed) {
  const r = mulberry(seed); r(); let x = r(), i = 0; while (i < DROPS.length - 1 && (x -= DROPS[i].p) >= 0) i++; const b = DROPS[i];
  if (b.id === 'junk') { const def = pick(r, THINGS.filter((t) => t.cat === 'junk' && fits(DROP.id, t))); return { band: b.id, items: [thing(r, def, Math.min(b.hi, between(r, def.lo, def.hi)), { known: true })] }; }
  let v, pool; do { v = Math.round(between(r, b.lo, b.hi)); pool = THINGS.filter((t) => t.cat !== 'junk' && t.use !== 'open' && t.lo <= v && t.hi >= v && fits(DROP.id, t)); } while (!pool.length);
  const it = thing(r, pick(r, pool), v, { known: true }); it.seems = it.value; return { band: b.id, items: [it] };
}
export const dropBlocked = (s) => (!open(s) ? `Level ${MARKET_LEVEL}` : waiting(s).length >= room(s) ? 'No room by the door' : null);
// Paid for, packed and written down in one go. The next one is already settled before you pay, so there is nothing to gain by loading again.
export function buyDrop(s, chance = Math.random) {
  if (dropBlocked(s) || s.money < DROP.cost) return null;
  s.drop ||= { seed: Math.floor(chance() * 2 ** 31), n: 0 }; const n = s.drop.n++, seed = (s.drop.seed + n * 7919) % 2 ** 31, r = mulberry(seed ^ 0x55aa); book(s, 'crates', -DROP.cost); const { band, items } = rollDrop(seed);
  const crate = { no: 5000000 + n, kind: DROP.id, seller: HOUSE.id, cond: Math.floor(r() * CONDITIONS.length), origin: 1, age: 1, kg: DROP.kg, price: DROP.cost, band, items, took: [], at: 'coming', packed: true, open: false, broke: false, night: s.night };
  s.crates.push(crate); return crate;
}
// One thing out of the box and into your hands. Counts as found the first time you ever see one.
export function takeItem(s, crate, uidOf) {
  const i = crate.items.findIndex((x) => x.uid === uidOf); if (i < 0) return null;
  const [it] = crate.items.splice(i, 1), def = thingById(it.id), first = !s.found[it.id];
  s.found[it.id] = (s.found[it.id] || 0) + 1; crate.took.push({ id: it.id, value: it.value + (it.inner ? worth(it.inner.items) : 0) });
  const hid = it.hid; if (hid) { delete it.hid; s.found[hid.id] = (s.found[hid.id] || 0) + 1; crate.took.push({ id: hid.id, value: hid.value }); s.salvage.push({ ...hid, from: boxById(crate.kind).name }); }
  if (it.inner) { const no = (s.boxNo = (s.boxNo || 0) + 1); s.crates.push({ no: -no, kind: it.inner.kind, seller: crate.seller, cond: crate.cond, origin: crate.origin, price: 0, kg: 1, age: crate.age, band: 'inner', items: it.inner.items, took: [], at: 'here', packed: false, open: false, broke: false, night: s.night }); } else s.salvage.push({ ...it, from: boxById(crate.kind).name });
  return { item: it, hid, first, up: first ? gainXp(s, 8 + def.rar * 6) : 0 };
}
export const ruin = (crate) => { for (const it of crate.items.flatMap((x) => (x.hid ? [x, x.hid] : [x]))) if (thingById(it.id).frag && !it.hurt) { it.hurt = true; it.value = Math.round(it.value * 0.4); it.seems = Math.max(1, Math.round(it.seems * 0.4)); it.cond = +(it.cond * 0.4).toFixed(2); } };
export const opened = (s, crate) => { if (crate.counted) return 0; crate.counted = true; s.tonight.boxes++; s.opens = (s.opens || 0) + 1; return gainXp(s, crate.kind === DROP.id ? 12 : 22 + Math.round(9 * Math.log2(1 + boxById(crate.kind).cost / 12))); };
// An empty box is broken up for scrap. Returns how the purchase went.
export function clearCrate(s, no) {
  const c = s.crates.find((x) => x.no === no); if (!c || c.items.length) return null;
  s.crates = s.crates.filter((x) => x !== c); const resale = c.took.reduce((n, x) => n + x.value, 0);
  return { price: c.price, count: c.took.length, resale, profit: resale - c.price };
}

// ---------- what you do with it ----------
const has = (s, id) => s.salvage.find((x) => x.uid === id);
export const estimate = (it) => (it.known ? it.value : it.seems); // what it is worth as far as you know
export const keeps = (it) => !!it.keep || !!thingById(it.id).story;
export function sell(s, ids) {
  const list = ids.map((id) => has(s, id)).filter((it) => it && !keeps(it)); if (!list.length) return 0;
  s.tonight.sold += list.length; s.salvage = s.salvage.filter((x) => !list.includes(x)); return book(s, 'salvage', list.reduce((n, x) => n + x.value, 0));
}
export const junkOf = (s) => s.salvage.filter((x) => thingById(x.id).cat === 'junk' && !keeps(x));
export const appraiseFee = (it) => Math.max(1, Math.round(it.seems * 0.03));
export function appraise(s, id) { const it = has(s, id); if (!it || it.known || s.money < appraiseFee(it)) return null; book(s, 'fees', -appraiseFee(it)); it.known = true; return it; }
// Cleaning and repair: needs one of the two wheels, costs a fifth of the value and adds more than it costs. Polishing adds the most
export const mendable = (s, it) => !!thingById(it.id).mend && it.cond < 0.95 && !it.fake && it.known && it.value >= 8;
export const mendFee = (it) => Math.max(2, Math.round(it.value * 0.2));
export const canMend = (s) => owns(s, 'deburr') || owns(s, 'polisher');
export function mend(s, id) { const it = has(s, id); if (!it || !mendable(s, it) || !canMend(s) || s.money < mendFee(it)) return null; book(s, 'fees', -mendFee(it)); it.value = Math.round(it.value * (1.25 + (1 - it.cond) * (owns(s, 'polisher') ? 0.45 : 0.25))); it.seems = it.value; it.cond = 1; it.hurt = false; gainXp(s, 6); return it; }
export function useItem(s, id, r = Math.random) {
  const it = has(s, id), def = it && thingById(it.id); if (!def?.use) return null;
  s.salvage = s.salvage.filter((x) => x !== it);
  if (def.use === 'blanks') { const f = pick(r, s.families); s.stock[f] = (s.stock[f] || 0) + def.n; return { blanks: f, n: def.n }; }
  s.parts = (s.parts || 0) + def.n; return { parts: def.n };
}
export const toggleKeep = (s, id) => { const it = has(s, id); if (!it) return false; it.keep = !it.keep; return true; };
