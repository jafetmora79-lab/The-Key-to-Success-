// Workshop level: what you can do, as opposed to reputation, which is what people think of you.
// Pure logic. Equipment gets its level from the catalog; this file holds the ladder and the experience.
import { price, marks, SEEN_LEVEL } from './vault.js';
import { CATALOG } from './economy.js';
import * as limitless from './limitless.js';

// xp: needed in all to stand here. open: work and activities that start at this level.
export const LEVELS = [
  { name: 'Amateur', xp: 0, open: ['House keys'] },
  { name: 'Apprentice', xp: 60, open: ['Mailbox and padlock keys', 'Pairs and rush jobs'] },
  { name: 'Locksmith', xp: 180, open: ['Apartment commissions', 'Multi-copy orders', 'Show keys'] },
  { name: 'Salvager', xp: 390, open: ['BlindBid, a market for locked containers', 'Precision jobs'] },
  { name: 'Underground Locksmith', xp: 640, open: ['Personal deliveries at the hatch', 'Locked objects from clients'] },
  { name: 'Mechanical Specialist', xp: 1150, open: ['Antique mechanisms', 'Safes', 'Four-key contracts'] },
  { name: 'Automotive Apprentice', xp: 2500, open: ['Scooter, motorcycle and car keys'] },
  { name: 'Electronics Technician', xp: 4200, open: ['Remote repairs, batteries and housings'] },
  { name: 'Automotive Specialist', xp: 6300, open: ['Flip keys and smart fobs', 'Premium fobs'] },
  { name: 'Access Technician', xp: 9000, open: ['Garage remotes and gate controllers', 'Access cards and panels'] },
  { name: 'Security Specialist', xp: 12500, open: ['Vault sequencers and clockwork relays', 'Plant keys for industry'] },
  { name: 'Master Locksmith', xp: 17000, open: ['Lot 000, the Black Vault'] },
];
export const MAX = LEVELS.length;
export const levelAt = (xp) => LEVELS.filter((l) => xp >= l.xp).length;
export const levelOf = (s) => levelAt(s.xp || 0);
export const levelName = (n) => LEVELS[Math.min(MAX, Math.max(1, n)) - 1].name;
// How far from this level to the next, 0 to 1
export function progress(s) { const n = levelOf(s), a = LEVELS[n - 1].xp, b = LEVELS[n]?.xp; return b ? { k: (s.xp - a) / (b - a), left: b - s.xp, next: n + 1 } : { k: 1, left: 0, next: null }; }
// The one way to gain experience. Returns the new level if this crossed a line.
export function gainXp(s, n) { const was = levelOf(s); n = Math.max(0, Math.round(n)); s.xp += n; s.tonight.xp += n; const now = levelOf(s); return now > was ? now : 0; }
// What level n brings: activities first, then equipment you could order
export const unlocksAt = (n) => [...(LEVELS[n - 1]?.open || []).map((name) => ({ name, activity: true })), ...CATALOG.filter((c) => c.lvl === n).map((c) => ({ name: c.name, id: c.id, price: c.price }))];

// What to aim for: soon, in a while, and one day. Each: [label, text, 0..1 or null]
export const LANDMARKS = [[4, 'BlindBid: locked containers, sold unopened'], [5, 'A service hatch in your own front door'], [6, 'Machines that work while you do'], [7, 'Vehicle keys, at a bench of their own'], [8, 'Electronics: remotes, and what’s in them'], [9, 'Flip keys and smart fobs'], [10, 'Gates, garages and passes'], [12, 'Master Locksmith']];
export function goals(s, { blocked, owns, pending }) {
  const n = levelOf(s), p = progress(s), out = [];
  const buy = CATALOG.filter((c) => !owns(s, c.id) && !pending(s, 'tool', c.id) && !blocked(s, c)).sort((a, b) => a.price - b.price), next = buy.find((c) => c.price > s.money) || buy[0];
  if (next) out.push(['Next purchase', `${next.name}, $${next.price.toLocaleString('en-US')}`, s.money / next.price]);
  if (p.next) out.push(['Next level', `${p.next}, ${levelName(p.next)}`, p.k]);
  if (limitless.on(s)) { out.push([`Rank ${limitless.rank(s) + 1}`, 'Every job pays 5% more', limitless.toNext(s)]); return out; }
  if (s.flags.end) { out.push(['After hours', 'There will always be keys to cut', null]); return out; }
  if (n >= SEEN_LEVEL) { out.push(s.vault ? ['One day', 'Open the Black Vault', s.vault.stage / 5] : ['One day', `The Black Vault, $${price(s).toLocaleString('en-US')}`, Math.min(1, marks(s) * 0.1 + 0.5 * s.money / price(s))]); return out; }
  const far = LANDMARKS.find(([l]) => l > n); if (far) out.push([`Level ${far[0]}`, far[1], null]);
  return out;
}
