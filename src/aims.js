// Small things to try for tonight, and the big round numbers you pass on the way. Pure logic.
// Nobody has to do any of it: an aim that is missed costs nothing and is never mentioned again.
import { book, owns } from './economy.js';
import { levelOf, gainXp } from './levels.js';
import { KEY_TYPES } from './keytypes.js';
import * as line from './line.js';

// What tonight has come to so far, in numbers. Kept in the save with the night.
export const COUNTS = { keys: 0, auto: 0, boxes: 0, hands: 0, sharp: 0, elec: 0, sold: 0, spoiled: 0, families: 0 };
const earned = (s) => ['work', 'auto', 'salvage'].reduce((n, k) => n + Math.max(0, s.books[k] || 0), 0);
const usual = (s) => { const h = s.history.slice(-3).map((x) => x.gross || 0).filter(Boolean); return h.length ? h.reduce((a, b) => a + b, 0) / h.length : 80; };
const round = (n) => { const step = n < 200 ? 10 : n < 2000 ? 50 : n < 20000 ? 500 : 1000; return Math.max(step, Math.round(n / step) * step); };
const bits = (n) => { let c = 0; for (; n; n >>>= 1) c += n & 1; return c; };
export const sawFamily = (s, id) => { const i = KEY_TYPES.findIndex((t) => t.id === id); if (i >= 0) s.tonight.families |= 1 << i; };

// of: how far along. n: how far to go, fixed when the night is laid out. late: only known when the night is over.
const A = (id, text, of, n, when = () => true, more = {}) => ({ id, text, of, n, when, ...more });
export const AIMS = [
  A('jobs', (n) => `Complete ${n} commissions`, (s) => s.tonight.done, (s) => (levelOf(s) < 5 ? 3 : levelOf(s) < 8 ? 4 : 5)),
  A('earn', (n) => `Earn $${n.toLocaleString('en-US')}`, earned, (s) => round(usual(s) * 1.1)),
  A('sharp', () => 'Match a key 95% or better', (s) => s.tonight.sharp, () => 1),
  A('families', () => 'Cut two different families of key', (s) => bits(s.tonight.families), () => 2),
  A('careful', () => 'Spoil no blanks, over two commissions or more', (s) => (s.tonight.spoiled || s.tonight.done < 2 ? 0 : 1), () => 1, () => true, { late: true }),
  A('quiet', () => 'Keep the heat down, over two commissions or more', (s) => (s.tonight.hot || s.tonight.done < 2 ? 0 : 1), () => 1, (s) => s.heat > 0, { late: true }),
  A('sell', () => 'Sell something you found', (s) => (s.tonight.sold > 0 ? 1 : 0), () => 1, (s) => s.salvage.length > 0 || s.crates.length > 0),
  A('open', () => 'Open a container', (s) => s.tonight.boxes, () => 1, (s) => s.crates.length > 0),
  A('elec', () => 'Finish an electronics job', (s) => s.tonight.elec, () => 1, (s) => owns(s, 'elecbench')),
  A('auto', (n) => `Make ${n} keys on the line`, (s) => s.tonight.auto, (s) => (owns(s, 'line2') ? 60 : owns(s, 'auto') ? 25 : 10), (s) => line.has(s)),
];
const byId = (id) => AIMS.find((a) => a.id === id);
// One the first few nights, two after that. The very first night is busy enough.
export function setAims(s, r = Math.random) {
  s.aims = []; if (s.night < 2) return;
  const last = s.lastAims || [], pool = AIMS.filter((a) => a.when(s) && !last.includes(a.id));
  for (let i = 0; i < (s.night < 5 ? 1 : 2) && pool.length; i++) { const [a] = pool.splice(Math.floor(r() * pool.length), 1); s.aims.push({ id: a.id, n: a.n(s), done: false }); }
  s.lastAims = s.aims.map((a) => a.id);
}
// What it is worth: a little cash, a little experience, and by turns some blanks or a good word
export const prize = (s, a) => { const l = levelOf(s), i = AIMS.findIndex((x) => x.id === a.id); return { cash: Math.round(2.5 * l * l), xp: 10 + 4 * l, ...(i % 3 === 0 ? { rep: 1 } : i % 3 === 1 ? { blanks: 6 } : {}) }; };
export const prizeText = (p) => [`$${p.cash.toLocaleString('en-US')}`, `${p.xp} XP`, p.rep && '1 reputation', p.blanks && `${p.blanks} blanks`].filter(Boolean).join(', ');
export const view = (s) => (s.aims || []).map((a) => { const d = byId(a.id), of = a.done ? a.n : Math.min(a.n, d.of(s)); return { ...a, text: d.text(a.n), of, late: !!d.late, prize: prizeText(prize(s, a)) }; });
// Pays what has been reached, once. closing: the night is over, so the ones about the whole night count too.
export function check(s, closing = false) {
  const out = [];
  for (const a of s.aims || []) {
    const d = byId(a.id); if (a.done || !d || (d.late && !closing) || d.of(s) < a.n) continue;
    a.done = true; const p = prize(s, a); book(s, 'other', p.cash); const up = gainXp(s, p.xp); if (p.rep) { s.rep += p.rep; s.tonight.rep += p.rep; }
    if (p.blanks) { const f = [...s.families].sort((x, y) => (s.stock[x] || 0) - (s.stock[y] || 0))[0]; s.stock[f] = (s.stock[f] || 0) + p.blanks; }
    out.push({ aim: { text: d.text(a.n), prize: prizeText(p) }, up });
  }
  return out;
}

// ---------- round numbers: everything ever earned, whatever became of it
export const MILESTONES = [100, 1000, 10000, 100000, 500000, 1000000];
export const passed = (s) => MILESTONES.filter((m) => s.earned >= m).length;
export function checkMilestones(s) { const n = passed(s), out = []; for (; (s.mile || 0) < n; s.mile = (s.mile || 0) + 1) { const m = MILESTONES[s.mile || 0]; (s.tonight.miles ||= 0, s.tonight.miles++); out.push({ mile: m }); } return out; }
