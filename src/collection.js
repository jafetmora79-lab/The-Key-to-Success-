// The display cabinet: what may stand in it, and what a shelf is worth when it fills up. Pure logic.
import { THINGS, thingById } from './items.js';
import { PRODUCTS } from './tech.js';
import { book, owns } from './economy.js';
import { gainXp } from './levels.js';

// cash: for half a shelf; a full one pays four times that
export const SETS = [
  { id: 'watch', name: 'Watches', cash: 60 }, { id: 'coin', name: 'Coins', cash: 90 }, { id: 'key', name: 'Antique keys', cash: 150 }, { id: 'jewel', name: 'Jewelry', cash: 220 },
  { id: 'artifact', name: 'Artifacts', cash: 260 }, { id: 'tech', name: 'Old machines', cash: 120 }, { id: 'odd', name: 'Odd discoveries', cash: 140 }, { id: 'made', name: 'Your own best work', cash: 400 },
].map((c) => ({ ...c, items: c.id === 'made' ? ['motorcycle', 'flip', 'premiumfob', 'card', 'sequencer', 'timelock'] : THINGS.filter((t) => t.set === c.id).map((t) => t.id) }));
export const LARGE = ['artifact', 'tech', 'odd', 'made']; // these shelves come with the second case
export const setOf = (id) => SETS.find((c) => c.items.includes(id));
export const shelfOpen = (s, set) => owns(s, LARGE.includes(set) ? 'display2' : 'display');
export const madeName = (id) => PRODUCTS.find((p) => p.id === id).name;
export const count = (s, set) => set.items.filter((id) => s.shown[id]).length;
export const total = (s) => SETS.reduce((n, c) => n + count(s, c), 0);
// Pays each milestone once, however often things are moved about
function reward(s, set) {
  const n = count(s, set), out = { cash: 0, xp: 0, full: false };
  for (const [name, need, k] of [['half', Math.ceil(set.items.length / 2), 1], ['full', set.items.length, 4]]) { const f = `set:${set.id}:${name}`; if (n < need || s.flags[f]) continue; s.flags[f] = true; out.cash += book(s, 'other', set.cash * k); out.xp += 40 * k; out.full = name === 'full'; }
  if (out.xp) { out.up = gainXp(s, out.xp); s.rep += out.full ? 4 : 1; } return out;
}
export const canShow = (s, it) => { const d = thingById(it.id), set = d?.set && setOf(it.id); return !!set && !it.fake && !it.inner && !s.shown[it.id] && shelfOpen(s, set.id); };
export function show(s, uid) { const i = s.salvage.findIndex((x) => x.uid === uid), it = s.salvage[i]; if (!it || !canShow(s, it)) return null; s.salvage.splice(i, 1); s.shown[it.id] = it; return reward(s, setOf(it.id)); }
export function takeBack(s, id) { const it = s.shown[id]; if (!it?.uid) return false; delete s.shown[id]; s.salvage.push(it); return true; }
// A perfect one of your own: a second copy goes behind the glass
export function keepBest(s, product) { const set = SETS.find((c) => c.id === 'made'); if (!set.items.includes(product) || s.shown[product]) return null; s.shown[product] = { made: true }; return reward(s, set); }
// Old keys that turn out to fit something
const FITS = { casket: 'oldkey', collector: 'silverkey', oldsafe: 'goldkey', blackbox: 'bonekey' };
export const keyFor = (s, kind) => { const id = FITS[kind]; return id && (s.shown[id] || s.salvage.some((x) => x.id === id)) ? thingById(id) : null; };
export const readShown = (raw) => Object.fromEntries(Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}).filter(([id, x]) => x && typeof x === 'object' && setOf(id) && (setOf(id).id === 'made' ? x.made === true : x.id === id && typeof x.uid === 'string' && Number.isFinite(x.value) && Number.isFinite(x.seems))));
