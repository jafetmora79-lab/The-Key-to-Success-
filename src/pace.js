// How long things take. One source for the times shown on the computer, the comparisons in the catalogue and the pacing
// simulation. Hand work is an estimate for somebody who knows the job; what machines do comes from their own settings.
import { owns, FILES_FROM } from './economy.js';
import { TOOLS } from './profile.js';
import { typeById } from './keytypes.js';
import { productById } from './tech.js';
import { boxById } from './items.js';
import { storyById } from './story.js';
import * as line from './line.js';

// Seconds to bring one notch down with the best file you own, from how much metal that file really takes: 8.3 s of rubbing
// with the worn one, and a couple to move on to the next. A rough file costs a few finishing strokes; a caliper saves second looks.
const rub = (t) => t.push + t.pull, METAL = 8.3 * rub(TOOLS.worn);
export function bestFile(s) { let best = 'worn', k = Infinity; for (const [id, fs] of Object.entries(FILES_FROM)) if (id === 'worn' || owns(s, id)) for (const f of fs) { const n = notchWith(f); if (n < k) { k = n; best = f; } } return best; }
export const notchWith = (f) => { const t = TOOLS[f]; return t.power ? (t.guided ? 3.4 : 4.6) : 1.6 + METAL / rub(t) + (t.rough > 0.6 ? 0.9 : 0); };
export const notchSeconds = (s) => notchWith(bestFile(s)) + (owns(s, 'caliper') || owns(s, 'jig') || owns(s, 'mpress') ? 0.6 : 1.4);
export const markSeconds = (s, type) => (owns(s, 'mpress') ? 4 : owns(s, 'jig') ? 3 + 1.1 * type.cuts.length : 3 + 2.1 * type.cuts.length);
export const clampSeconds = (s) => (owns(s, 'vise2') ? 3 : 8);
export const cleanSeconds = (s) => (owns(s, 'deburr') ? 3 : owns(s, 'vac') ? 1 : 5) + (owns(s, 'polisher') ? 6 : 0);
// One copy, from an empty bench to a finished key. first: false when the set-up is already done
export function copySeconds(s, type, first = true) {
  if (owns(s, 'duplicator')) return (first ? 30 : 17) + cleanSeconds(s);
  return (first ? 14 : 5) + 2 * clampSeconds(s) + markSeconds(s, type) + notchSeconds(s) * type.cuts.length + cleanSeconds(s);
}
export const HANDLING = 24; // fetch the envelope, open it, look, pack, post, and take the money
const techSeconds = (s, p) => 30 + (owns(s, 'assembly') ? 5 : 8) * p.fit.length + 6 * p.screws + (owns(s, 'assembly') ? 18 : 26) * (!!p.puzzle + !!p.second) + (p.out ? 10 : 0);
// A whole commission by hand, with what you own now
export function jobSeconds(s, j) {
  if (j.box) { const b = storyById(j.ref)?.box; return 55 + lockSeconds(s, b?.lock, b?.hard); }
  const type = typeById(j.family), p = j.tech && productById(j.tech);
  if (p) return HANDLING + techSeconds(s, p) + (p.blade ? copySeconds(s, type) : 0);
  return HANDLING + copySeconds(s, type) + copySeconds(s, type, false) * (j.copies - 1);
}
// Opening something locked: [easy, hard] for each kind of lock, unhurried, then a quarter less with the listening tools
const LOCK = { latches: [14, 22], sweep: [22, 32], dial: [32, 60], sliders: [34, 64], rings: [34, 66], cells: [46, 78], key: [110, 110] };
export const lockSeconds = (s, lock, hard) => (LOCK[lock] || LOCK.dial)[hard ? 1 : 0] * (owns(s, 'picks') ? 0.75 : 1);
export const unpackSeconds = (b) => 8 + 4 * ((b.n[0] + b.n[1]) / 2) + (b.large ? 12 : 0);
export const boxSeconds = (s, kind) => { const b = boxById(kind); return lockSeconds(s, b.lock, b.hard) + unpackSeconds(b); };
export const hardness = (b) => (b.hard ? (b.large ? 'Hard, and heavy' : 'Hard') : ['latches', 'sweep'].includes(b.lock) ? 'Easy' : 'Moderate');
// On the line: seconds of machine time, none of yours
export const lineSeconds = (s, j) => line.speed(s) * j.copies;
export function difficulty(j) {
  if (j.box) return 'A locked object'; const p = j.tech && productById(j.tech); if (p) return p.second ? 'Expert' : p.puzzle ? 'Hard' : 'Moderate';
  const n = typeById(j.family).cuts.length + (j.needs?.match ? 2 : 0) + (j.needs?.finish ? 1 : 0) + (j.copies > 2 ? 1 : 0); return n <= 5 ? 'Easy' : n <= 7 ? 'Moderate' : 'Hard';
}
export const say = (secs) => { const n = secs < 60 ? Math.max(5, Math.round(secs / 5) * 5) : Math.round(secs / 10) * 10; return n < 60 ? `about ${n} seconds` : `about ${Math.floor(n / 60)} min${n % 60 ? ` ${n % 60} s` : ''}`; };
