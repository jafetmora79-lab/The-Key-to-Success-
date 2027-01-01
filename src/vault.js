// Lot 000, the Black Vault: what it costs, what it asks of you, and how far you have got with it. Pure logic.
import { book, owns } from './economy.js';
import { levelOf, MAX } from './levels.js';
import { gainXp } from './levels.js';

export const PRICE = 1000000, CLAIM = 180000, REP = 80, SEEN_LEVEL = 4;
// Five pieces of Anselm Vey's work, each through a client who knew them. The estate takes every one as proof of a claim.
export const MARKS = [
  { id: 'vey-1', name: 'The ring', text: 'Stamped on the clock-room key' }, { id: 'vey-2', name: 'The bar', text: 'Stamped on the key to the room below' }, { id: 'vey-3', name: 'The gate', text: 'Scratched inside a dead remote' },
  { id: 'vey-4', name: 'The cross', text: 'Printed under the skin of a card' }, { id: 'vey-5', name: 'The open hand', text: 'Cast into a clockwork relay' },
];
export const hasMark = (s, m) => !!s.flags[`ok:${m.id}`];
export const marks = (s) => MARKS.filter((m) => hasMark(s, m)).length;
export const price = (s) => PRICE - CLAIM * marks(s);
export const needs = (s) => [
  { text: 'Master Locksmith, level 12', ok: levelOf(s) >= MAX }, { text: `All five of Vey’s marks (${marks(s)} of 5)`, ok: marks(s) === 5 }, { text: 'An automatic duplicator, for the door’s forty matching pins', ok: owns(s, 'auto') },
  { text: 'An electronics workstation', ok: owns(s, 'elecbench') }, { text: `Reputation ${REP}`, ok: s.rep >= REP },
];
export const ready = (s) => !s.vault && needs(s).every((n) => n.ok);
export function buy(s) { if (!ready(s) || s.money < price(s)) return false; book(s, 'crates', -price(s)); s.vault = { stage: 0, made: [] }; return true; }
export const STAGES = [['rings', 'The outer rings'], ['wires', 'The board behind them'], ['tune', 'The listening plate'], ['dial', 'The dial'], ['key', 'The last lock']];
// One step at a time, in order; doing one again does nothing
export function pass(s, stage) { if (!s.vault || STAGES[s.vault.stage]?.[0] !== stage) return false; s.vault.stage++; return true; }
export function finish(s) { if (!s.vault || s.vault.stage < STAGES.length || s.flags.end) return null; s.flags.end = true; s.rep += 20; return { cash: book(s, 'other', 12), up: gainXp(s, 2000) }; }
// Nothing may block the story: a piece that was turned down, lost or spoiled is offered again another night
export function reopen(s) { const live = new Set(s.jobs.filter((j) => !['done', 'declined'].includes(j.status)).map((j) => j.ref)); for (const m of MARKS) if (s.used.includes(m.id) && !hasMark(s, m) && !live.has(m.id)) { s.used = s.used.filter((x) => x !== m.id); s.finished = s.finished.filter((x) => x !== m.id); } }
export const LETTER = 'If this is open, somebody has learned to do it all by hand, and then learned when not to.\n\nI didn’t disappear. I finished. There is a difference, and it took me thirty years to find out which I was doing.\n\nThere is nothing in here worth a million dollars. There is my first file, and there are twelve dollars, which is what I had in my pocket the night I started.\n\nThe five marks were never clues. They were the five people I would have liked to say goodbye to. You have been to see all of them now.\n\nLeave the light on. Somebody will need a key.\n\nAnselm Vey';
