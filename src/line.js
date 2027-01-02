// The production line: machines that make ordinary keys while you do something else. Pure logic, no 3D.
// Every key eats a blank from your own rack. An order is paid once, when it leaves the out tray.
import { owns, book, packOf } from './economy.js';
import { levelOf, gainXp } from './levels.js';
import { typeById } from './keytypes.js';
import * as jobs from './jobs.js';
import { OVERNIGHT } from './balance.js';

export const LINE_LEVEL = 6;
export const has = (s) => owns(s, 'semi') || owns(s, 'auto');
export const workers = (s) => (!has(s) ? 0 : owns(s, 'line2') ? 2 : 1);
export const capacity = (s) => (!has(s) ? 0 : (owns(s, 'auto') ? 3 : 2) + (owns(s, 'feeder') ? 3 : 0) + (owns(s, 'line2') ? 2 : 0));
export const speed = (s) => ((owns(s, 'auto') ? 15 : 26) - (owns(s, 'feeder') ? 4 : 0)) * (owns(s, 'fitout2') ? 0.9 : 1); // seconds a key
export const waitingRoom = (s) => capacity(s) - s.line.jobs.length;
// What comes off it, as grading sees it
export const quality = (s) => ({ match: owns(s, 'auto') ? 94 : 86, excess: 0.06, finish: owns(s, 'finisher') ? 0.92 : 0.58, right: true, clean: owns(s, 'finisher') || owns(s, 'vac') });
const BUYERS = ['Harbour Lettings', 'Night Bus Depot', 'Ferrow Supply', 'Hotel Meridian', 'The Cold Store', 'City Lockers', 'Marrow & Sons', 'Plant 9 Canteen'];

// Why this kind of commission is not for machines, or null. Written, valuable and delicate work stays in your hands.
export function suits(s, j) {
  if (!has(s)) return 'No machine'; if (j.ref || j.box || j.tech || j.kind === 'plant' || j.kind === 'antique') return 'By hand only';
  if (j.needs?.match && !owns(s, 'auto')) return 'Needs the automatic duplicator'; if (j.needs?.finish && !owns(s, 'finisher')) return 'Needs the finishing station'; return null;
}
// Why this one can't go on the line now, or null
export function unfit(s, j) {
  const why = suits(s, j); if (why && ['No machine', 'By hand only'].includes(why)) return why;
  if (!['slot', 'bench'].includes(j.status)) return j.status === 'coming' ? 'Not here yet' : 'Not in hand'; if (j.made.length || j.part) return 'Already started';
  return why || (waitingRoom(s) < 1 ? 'The queue is full' : null);
}
export function assign(s, no) {
  const j = jobs.jobOf(s, no); if (!j || !jobs.working(s) || unfit(s, j)) return false;
  j.status = 'line'; s.line.jobs.push({ no, family: j.family, name: j.name, count: j.copies, made: 0, k: 0, cut: false, price: j.price }); return true;
}
// A commission that hasn't been touched yet can come back to the bench
export function recall(s, no) {
  const i = s.line.jobs.findIndex((x) => x.no === no && !x.bulk), x = s.line.jobs[i]; if (!x || x.made || x.cut) return false;
  s.line.jobs.splice(i, 1); jobs.jobOf(s, no).status = 'bench'; return true;
}
// ---------- wholesale: nothing but quantity. New every night.
export function stockBulk(s, r = Math.random) {
  if (!has(s)) { s.bulk = []; return; }
  const level = levelOf(s), n = 2 + (level >= 8) + (level >= 10), fams = s.families.map(typeById).sort((a, b) => b.level - a.level).slice(0, 5), big = owns(s, 'auto');
  s.bulk = Array.from({ length: n }, (_, i) => { const t = fams[Math.floor(r() * fams.length)], count = Math.round((big ? 14 + r() * 22 : 6 + r() * 7) * (owns(s, 'line2') ? 1.5 : 1)); return { no: s.night * 10 + i, name: BUYERS[Math.floor(r() * BUYERS.length)], family: t.id, count, price: bulkPrice(level, t, r) }; });
}
const bulkPrice = (level, t, r) => Math.round((1 + level * level * 0.1 + Math.max(0, level - 8) * 9) * (1 + 0.06 * t.level) * (0.9 + r() * 0.25) * 2) / 2;
export const bulkPay = (b) => Math.round(b.price * b.count);
export function takeBulk(s, no) {
  const i = s.bulk.findIndex((b) => b.no === no); if (i < 0 || !jobs.working(s) || waitingRoom(s) < 1) return false;
  const [b] = s.bulk.splice(i, 1); s.line.jobs.push({ no: b.no, bulk: true, family: b.family, name: b.name, count: b.count, made: 0, k: 0, cut: false, price: b.price }); return true;
}
// ---------- the out tray
// Seals it, posts it, gets paid. An entry is taken off the tray first, so nothing can be paid for twice.
export function dispatch(s, no) {
  const i = s.line.out.findIndex((x) => x.no === no); if (i < 0 || s.phase === 'prep') return null;
  const [x] = s.line.out.splice(i, 1);
  if (x.bulk) { const pay = book(s, 'auto', bulkPay(x)); return { name: x.name, pay, up: gainXp(s, Math.round(3 + x.count * 0.3)) }; }
  const pay = jobs.finish(s, no, Array.from({ length: x.count }, () => quality(s)), 60, 'auto'); return pay && { name: x.name, pay: pay.total, up: pay.up };
}
// What a machine is waiting for, or ''
export const waitsFor = (s, x) => (x.cut || (s.stock[x.family] || 0) > 0 ? '' : `Waiting for ${typeById(x.family).name} blanks`);
function restock(s, family) { const p = packOf(s); if (!owns(s, 'restock') || s.money < p.price || !s.families.includes(family)) return false; book(s, 'materials', -p.price); s.stock[family] = (s.stock[family] || 0) + p.size; return true; }

// Runs the machines. Returns what happened: { made }, { done }, { sent, pay }
export function run(s, dt, alone = false) {
  if (!has(s) || (!s.line.jobs.length && !owns(s, 'assistant'))) return [];
  const out = [];
  if (!alone && owns(s, 'assistant') && waitingRoom(s) > 0) { // whatever pays best for a key, off the board or off the wholesale list
    const j = s.jobs.filter((x) => x.status === 'offered' && !x.heat && !suits(s, x)).sort((a, c) => c.price - a.price)[0], b = [...s.bulk].sort((a, c) => c.price - a.price)[0];
    if (j && (!b || j.price > b.price)) { if (jobs.acceptToLine(s, j.no)) out.push({ took: j }); } else if (b && takeBulk(s, b.no)) out.push({ took: b });
  }
  for (const x of s.line.jobs.slice(0, workers(s))) {
    let left = dt;
    while (left > 0 && x.made < x.count) {
      if (!x.cut) { if (!(s.stock[x.family] > 0) && (alone || !restock(s, x.family))) break; s.stock[x.family]--; x.cut = true; x.k = 0; out.push({ blank: x }); }
      const need = speed(s) - x.k, go = Math.min(need, left); x.k += go; left -= go;
      if (x.k >= speed(s) - 1e-6) { x.made++; s.tonight.auto++; x.cut = false; x.k = 0; out.push({ made: x }); }
    }
    if (x.made >= x.count) { s.line.jobs = s.line.jobs.filter((q) => q !== x); s.line.out.push(x); if (!x.bulk) jobs.jobOf(s, x.no).status = 'tray'; out.push({ done: x }); }
  }
  if (owns(s, 'packer')) for (const x of [...s.line.out]) out.push({ sent: dispatch(s, x.no) });
  return out;
}
// With a feeder the machines go on for a little after you have gone to bed: a share of the hours you put in yourself, never more.
// Only what is already queued, and only with the blanks that are on the rack. Returns what came of it, for the morning's page.
export const overnightFor = (s) => (has(s) && owns(s, OVERNIGHT.needs) ? Math.min(OVERNIGHT.most, OVERNIGHT.share * s.clock) : 0);
export function overnight(s) { const secs = overnightFor(s), e = secs > 0 ? run(s, secs, true) : []; return { secs: Math.round(secs), keys: e.filter((x) => x.made).length, pay: e.reduce((n, x) => n + (x.sent?.pay || 0), 0) }; }
// The machines in one look, for the panel on the bench: one entry for each line
export const report = (s) => Array.from({ length: workers(s) }, (_, i) => {
  const x = s.line.jobs[i]; if (!x) return { name: 'Waiting for work', text: '', k: 0, wait: true };
  const t = Math.ceil(etaOf(s, x)), w = waitsFor(s, x), two = (n) => String(n).padStart(2, '0');
  return { name: x.name, text: w || `${x.made} / ${x.count} done, ${two(Math.floor(t / 60))}:${two(t % 60)} left, $${expected(x).toLocaleString('en-US')}`, k: (x.made + x.k / speed(s)) / x.count, wait: !!w };
});
export const expected = (x) => (x.bulk ? bulkPay(x) : x.price * x.count);
export const etaOf = (s, x) => Math.max(0, (x.count - x.made) * speed(s) - x.k);
