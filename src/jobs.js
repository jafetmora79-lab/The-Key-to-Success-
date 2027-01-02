// The life of a commission, from the first email to the last consequence. Pure logic on the saved state:
// no 3D, no DOM, so the tests and the pacing simulation play the same game you do.
import { ORDERS, owns, settle, payFor, book, net } from './economy.js';
import { levelOf, levelName, gainXp, unlocksAt, MAX } from './levels.js';
import { CLIENTS, clientById } from './clients.js';
import { STORY, storyById } from './story.js';
import { stockMarket } from './market.js';
import * as line from './line.js';
import { reopen, marks, price as vaultPrice, SEEN_LEVEL } from './vault.js';
import * as limitless from './limitless.js';
import { TECH_ORDERS, TECH_ASKS, productById, techXp } from './tech.js';
import { typeById } from './keytypes.js';
import { randomDepths } from './profile.js';
import * as aims from './aims.js';
import { NIGHT, FIRST_NIGHT, OPENS, HOURS, LAST_HOUR, LAST_QUARTER, RUSH_LAST, STORY_EVERY } from './balance.js';

const KINDS = [...ORDERS, ...TECH_ORDERS];
const pick = (a, r) => a[Math.floor(r() * a.length)];
// The one clock. s.clock is how much of the night has been worked, and only tick() moves it. s.night is the one counter:
// it goes up once, in endNight, and midnight has nothing to do with it. s.phase says what the clock is doing:
// 'prep' (stopped, before the shift), 'shift' (running), 'closing' (six o'clock: finish what is in your hands, start nothing)
export const lengthOf = (s) => (s.night <= 1 ? FIRST_NIGHT : NIGHT);
export const left = (s) => Math.max(0, lengthOf(s) - (s.clock || 0));
export const spent = (s) => Math.min(1, (s.clock || 0) / lengthOf(s));
export const working = (s) => s.phase === 'shift';
export function clockOf(s) { const m = OPENS + Math.min(HOURS * 60, Math.floor(spent(s) * HOURS * 60 + 1e-6)); return { night: s.night, h: Math.floor(m / 60) % 24, m: m % 60 }; }
export const stamp = (s) => { const c = clockOf(s); return `${String(c.h % 12 || 12).padStart(2, '0')}:${String(c.m).padStart(2, '0')} ${c.h < 12 ? 'AM' : 'PM'}`; };

export const slots = (s) => 1 + owns(s, 'slots2') + owns(s, 'slots3');
export const active = (s) => s.jobs.filter((j) => !['offered', 'done', 'declined'].includes(j.status));
export const inHand = (s) => active(s).filter((j) => !['line', 'tray'].includes(j.status)); // what the machines have is off your hands
export const offers = (s) => s.jobs.filter((j) => j.status === 'offered');
export const jobOf = (s, no) => s.jobs.find((j) => j.no === no);
// The board: ordinary commissions you can choose from. Whenever one is taken, turned down or gone, another is pinned up a few
// seconds later, without a sound and without a letter. The mail is for people with something to say.
export const boardSize = (s) => { const l = levelOf(s); return Math.min(6, (l <= 2 ? 2 : l <= 4 ? 3 : l <= 7 ? 4 : l <= 9 ? 5 : 6) + owns(s, 'computer2')); };
const written = (s) => offers(s).filter((j) => j.ref).length, pinned = (s) => offers(s).length - written(s);
export const room = (s) => pinned(s) < Math.max(2, boardSize(s) - written(s));
export const refill = (s) => (owns(s, 'computer2') ? 3 : 6); // seconds before a gap on the board is filled

export function mail(s, m) {
  const out = { id: (s.mailNo = (s.mailNo || 0) + 1), night: s.night, at: stamp(s), read: false, ...m };
  s.mail.unshift(out);
  // Old, read, finished business falls off the end
  while (s.mail.length > 60) { const i = s.mail.findLastIndex((x) => x.read && !(x.job && ['offered', 'on'].includes(jobOf(s, x.job)?.status))); if (i < 0) break; s.mail.splice(i, 1); }
  return out;
}
const later = (s, secs, what) => s.later.push({ at: s.t + secs, ...what });

export function raise(s, n) { s.heat = Math.max(0, Math.min(5, s.heat + n)); if (n > 0) s.tonight.hot = true; }
const like = (s, id, n) => { s.rel[id] = Math.max(-5, Math.min(10, (s.rel[id] || 0) + n)); };

// ---------- what may be written next ----------
export function eligible(s, e) {
  const w = e.when || {};
  if (s.used.includes(e.id)) return false;
  if ((w.n && s.done < w.n) || (w.lvl && levelOf(s) < w.lvl) || (w.tool && !owns(s, w.tool))) return false;
  if (w.rep && s.rep < w.rep) return false;
  if (w.heat && s.heat < w.heat) return false;
  if (w.after && !w.after.every((id) => s.finished.includes(id))) return false;
  if (w.flag && !s.flags[w.flag]) return false;
  if (w.not && w.not.some((f) => s.flags[f])) return false;
  if (w.hatch && !owns(s, 'hatch')) return false;
  if (w.noHatch && owns(s, 'hatch')) return false;
  if (w.tool && !owns(s, w.tool)) return false;
  if ((e.job?.heat || e.box?.heat) && s.heat >= 4) return false; // lie low
  return true;
}
const stocked = (s) => s.families.filter((f) => (s.stock[f] || 0) > 0);

function makeJob(s, r, part) {
  const pool = stocked(s).length ? stocked(s) : s.families, fresh = pool.filter((f) => f !== s.lastFamily);
  const family = part.tech ? productById(part.tech).blade || s.families[0] : part.family && s.families.includes(part.family) ? part.family : pick(fresh.length ? fresh : pool, r);
  const level = levelOf(s), job = { no: (s.no = (s.no || 0) + 1), status: 'offered', copies: 1, needs: null, rush: 0, worn: r() < 0.35, made: [], ...part, family };
  job.depths ||= randomDepths(typeById(family), r, Math.min(1, 0.45 + 0.1 * level));
  s.jobs.push(job);
  return job;
}

// The best piece of writing that is ready. want: 'letter', 'job' or 'box'
export function offerStory(s, r = Math.random, id = null, want = null) {
  const kind = (e) => (e.job ? 'job' : e.box ? 'box' : 'letter'), open = STORY.filter((e) => (id ? e.id === id : eligible(s, e) && (!want || kind(e) === want)));
  const e = open.find((x) => x.first) || open[0];
  if (!e) return null;
  s.used.push(e.id);
  const m = { from: e.from, subject: e.subject, body: e.body, ref: e.id };
  if (e.job) { const { pay, heat, ...j } = e.job, job = makeJob(s, r, { ...j, ...(j.tech && { blade: !!productById(j.tech).blade }), ref: e.id, client: e.from, kind: 'special', heat: heat || 0, price: Math.round(pay / (j.copies || 1)) }); m.job = job.no; }
  if (e.box) { const job = makeJob(s, r, { ref: e.id, client: e.from, kind: 'box', name: e.box.name, box: e.box.kind, heat: e.box.heat || 0, price: e.box.pay, large: !!e.box.large, family: e.box.key?.family, depths: e.box.key?.depths.slice(), looked: [], taken: [], lid: 'shut' }); m.job = job.no; }
  if (e.gift) m.cash = book(s, 'other', e.gift);
  return mail(s, m);
}

// Two letters with work at a time, unless it is the kind the whole story waits for
const roomForStory = (s) => written(s) < 2 || STORY.some((e) => e.first && e.job && eligible(s, e));
// An ordinary commission, pinned to the board with what the client wrote on it. Returns the job
export function offerOrdinary(s, r = Math.random, again = false) {
  const level = levelOf(s), here = new Set(again ? [] : offers(s).map((j) => j.client)), up = new Set(offers(s).map((j) => j.kind)), hurry = s.phase !== 'shift' || left(s) > RUSH_LAST, pool = stocked(s).length ? stocked(s) : s.families, list = [];
  for (const c of CLIENTS) {
    // Some people only write again once they have introduced themselves
    const first = STORY.find((e) => e.from === c.id && e.job);
    if (s.rep < c.rep || (first && !s.finished.includes(first.id)) || (c.heat && s.heat >= 4) || (s.rel[c.id] || 0) <= -4 || here.has(c.id)) continue;
    [...c.asks, ...(TECH_ASKS[c.id] || [])].forEach((a, i) => {
      const o = KINDS.find((x) => x.id === a[0]);
      if (o.lvl > level || (o.rush && !hurry) || (o.rep || 0) > s.rep || (o.family && !pool.includes(o.family)) || (o.tool && !owns(s, o.tool)) || s.recent.includes(`${c.id}${i}`)) return;
      list.push({ c, o, a, key: `${c.id}${i}`, w: (up.has(o.id) ? 0.25 : 1) * (level - o.lvl > 3 ? 0.3 : 1) * o.weight * (1 + 0.2 * o.lvl) * (1 + 0.12 * Math.max(0, s.rel[c.id] || 0)) });
    });
  }
  if (!list.length && !again) { s.recent = []; return offerOrdinary(s, r, true); } // everybody has written lately: start over
  if (!list.length) { const c = clientById('miles'); list.push({ c, o: ORDERS[0], a: c.asks[0], key: 'miles0', w: 1 }); }
  let roll = r() * list.reduce((n, x) => n + x.w, 0);
  const { c, o, a, key } = list.find((x) => (roll -= x.w) < 0) || list[0];
  s.recent = [...s.recent, key].slice(-5);
  const job = makeJob(s, r, { client: c.id, kind: o.id, name: o.name, copies: o.copies || 1, needs: o.needs || null, rush: o.rush || 0, family: o.family, ...(o.tech && { tech: o.tech, blade: !!productById(o.tech).blade }) });
  job.price = payFor(o, o.tech ? 1 + (level - o.lvl) / 2 : level, typeById(job.family), c.pay);
  limitless.raise(s, job, r);
  job.subject = a[1]; job.note = a[2];
  return job;
}

// ---------- the night ----------
// Lays out the next night, once: the listings, the post, the wholesale. The clock stands at ten and waits for startNight.
// Safe to call again after a reload.
export function begin(s, r = Math.random) {
  if (s.opened === s.night) return [];
  s.opened = s.night; s.clock = 0; s.phase = 'prep'; stockMarket(s, r); line.stockBulk(s, r); reopen(s); aims.setAims(s, r);
  const out = [], put = (m) => { if (m) out.push(m); return m; };
  for (let i = 0; i < 2; i++) if (!put(offerStory(s, r, null, 'letter'))) break;
  s.more = 2; // written commissions still to come tonight, one at a time
  if (!s.used.includes('miles-1') && !s.done) { put(offerStory(s, r, 'miles-1')); s.more = 1; return out; }
  if (!offers(s).some((j) => j.box) && !active(s).some((j) => j.box) && (s.night % 2 === 0 || !s.boxes)) put(offerStory(s, r, null, 'box'));
  if (roomForStory(s)) put(offerStory(s, r, null, 'job'));
  while (room(s)) next(s, r); // something to choose from, whatever was carried over
  later(s, STORY_EVERY, { do: 'letter' });
  return out;
}
// Ten o'clock. True if this call is what started the shift
export function startNight(s) { if (s.phase !== 'prep' || s.opened !== s.night) return false; s.phase = 'shift'; return true; }
export const next = (s, r = Math.random) => offerOrdinary(s, r);
export const rentOf = (s) => (s.night < 3 || limitless.on(s) ? 0 : 5 * levelOf(s));
// What ending now would mean for the work you have accepted
export const unfinished = (s) => active(s).map((job) => ({ job, lost: job.due <= s.night && !['line', 'tray'].includes(job.status), nights: job.due - s.night }));
export const freshNight = (s) => ({ done: 0, rep: 0, xp: 0, level: levelOf(s), hot: false, start: s.money, miles: 0, ...aims.COUNTS });
// The night's money, three ways. gross: all that came in. costs: what it took to work. profit: the difference.
// Equipment is counted apart, because it stays; net is what the cash in the tin really changed by.
export function accounts(books) {
  const sum = (keys, ok) => keys.reduce((n, k) => n + (ok(books[k] || 0) ? books[k] : 0), 0), gross = sum(['work', 'auto', 'salvage', 'other'], (v) => v > 0), costs = Math.abs(sum(['work', 'auto', 'salvage', 'other', 'materials', 'crates', 'fees', 'rent'], (v) => v < 0));
  return { gross, costs, profit: gross - costs, tools: Math.abs(books.tools || 0), net: net(books) };
}

// Closes the books, moves the calendar and lays out the next night. Returns the page for the night that ended.
// Only a shift can be ended, and it ends once: called again, in any way, it does nothing and returns null.
export function endNight(s, r = Math.random) {
  if (!['shift', 'closing'].includes(s.phase)) return null;
  s.phase = 'closing'; const machines = line.overnight(s);
  const rent = rentOf(s), paid = -book(s, 'rent', -rent), lost = unfinished(s).filter((u) => u.lost).map((u) => u.job);
  for (const j of lost) {
    j.status = 'declined'; s.tonight.rep -= Math.min(1, s.rep); s.rep = Math.max(0, s.rep - 1); like(s, j.client, -1);
    if (j.ref) s.used = s.used.filter((id) => id !== j.ref); // a written one comes back another night
  }
  for (const j of offers(s)) if (!j.ref) j.status = 'declined';
  if (s.heat > 0 && !s.tonight.hot) s.heat--;
  const extra = [...aims.check(s, true), ...aims.checkMilestones(s)], sum = accounts(s.books), before = s.history.at(-1), best = s.best || 0; s.best = Math.max(best, sum.profit);
  const t = s.tonight, level = levelOf(s), opened = []; for (let n = t.level + 1; n <= level; n++) opened.push(...unlocksAt(n));
  const next = unlocksAt(level + 1)[0], page = {
    night: s.night, done: t.done, books: s.books, ...sum, last: before ? before.profit ?? before.net : null, best, keys: t.keys, auto: t.auto, boxes: t.boxes, each: t.keys ? Math.round(t.hands / t.keys) : 0, aims: aims.view(s).map((a) => ({ text: a.text, done: a.done, prize: a.prize })), miles: aims.MILESTONES.slice(s.mile - t.miles, s.mile),
    vault: s.vault || limitless.on(s) || level < SEEN_LEVEL ? null : { price: vaultPrice(s), marks: marks(s), rep: s.rep }, rep: t.rep, xp: t.xp, from: t.level, to: level, name: levelName(level), cash: s.money, worked: Math.round(s.clock), length: lengthOf(s), machines, short: rent - paid, lost: lost.map((j) => j.name),
    unlocked: opened.map((u) => u.name), next: next && level < MAX ? { name: next.name, level: level + 1, price: next.price || 0 } : null,
  };
  s.history = [...s.history, { night: page.night, net: page.net, profit: page.profit, gross: page.gross, done: page.done, cash: page.cash }].slice(-60);
  s.page = page; s.books = {}; s.night++;
  s.jobs = s.jobs.filter((x) => !['done', 'declined'].includes(x.status));
  s.later = s.later.filter((x) => !['next', 'letter'].includes(x.do));
  s.mail = s.mail.filter((m) => !m.job || m.read || jobOf(s, m.job)); // an offer nobody opened is gone with the night
  s.tonight = freshNight(s);
  for (const j of lost) mail(s, { from: j.client, subject: `Re: ${j.name}`, body: 'I needed it by now. I have sent somebody for my things. Another time, maybe.' });
  if (paid < rent) mail(s, { from: 'odessa', subject: 'Rent, short', body: `You were $${rent - paid} short. We’ll call it square. Don’t tell 2A.\n\nOdessa` });
  for (const x of s.later) if (['parcel', 'crate'].includes(x.do)) x.at = s.t; // whatever was on the road is here by the evening
  begin(s, r);
  return page;
}

// ---------- saying yes and no ----------
export function accept(s, no) {
  const j = jobOf(s, no);
  if (!j || s.phase !== 'shift' || j.status !== 'offered' || inHand(s).length >= slots(s)) return false;
  if (j.box && active(s).some((x) => x.box)) return false; // one table, one object
  j.status = 'coming'; j.due = s.night + (j.rush ? 0 : j.ref ? 2 : 1);
  if (j.heat) raise(s, j.heat);
  later(s, j.box ? 2 : 0, { do: 'arrive', no });
  return true;
}
// Straight on to the machines: no envelope, no bench, and no tray taken up
export function acceptToLine(s, no) {
  const j = jobOf(s, no); if (!j || s.phase !== 'shift' || j.status !== 'offered' || line.suits(s, j) || line.waitingRoom(s) < 1) return false;
  j.status = 'bench'; j.due = s.night + 1; if (j.heat) raise(s, j.heat); return line.assign(s, no);
}
export function decline(s, no) {
  const j = jobOf(s, no);
  if (!j || j.status !== 'offered') return false;
  j.status = 'declined';
  if (j.ref) { s.flags[`no:${j.ref}`] = true; if (j.heat) raise(s, 0); }
  return true;
}

// ---------- time ----------
// Returns what the room should show: { mail }, { slot: job }, { visit: job }, { left: job }, { parcel: order }
// Before the shift only a parcel you have just paid for can come. At six the night stops exactly on the hour: { closing }.
// { warn: 'hour' | 'quarter' } comes once each, as the clock passes five and a quarter to six.
export function tick(s, dt, r = Math.random) {
  if (s.phase === 'prep') return arrivals(s, r, (x) => x.do === 'parcel' || x.do === 'crate');
  if (s.phase !== 'shift') return [];
  const was = spent(s), end = left(s); dt = Math.min(dt, end); s.t += dt; s.clock += dt;
  if (s.opened === s.night && (s.done || s.night > 1) && room(s) && !s.later.some((x) => x.do === 'next')) later(s, refill(s), { do: 'next' });
  const out = [...line.run(s, dt).map((x) => ({ line: x })), ...arrivals(s, r), ...aims.check(s), ...aims.checkMilestones(s)], now = spent(s);
  for (const [k, at] of [['hour', LAST_HOUR], ['quarter', LAST_QUARTER]]) if (was < at && now >= at) out.push({ warn: k });
  if (dt >= end) { s.clock = lengthOf(s); s.phase = 'closing'; out.push({ closing: true }); }
  return out;
}
function arrivals(s, r, only = () => true) {
  const out = [], due = s.later.filter((x) => x.at <= s.t && only(x)); if (!due.length) return out;
  s.later = s.later.filter((x) => !due.includes(x));
  for (const x of due) {
    if (x.do === 'next' && room(s)) out.push({ board: next(s, r) });
    if (x.do === 'letter' && (s.more > 0 || limitless.on(s))) { // somebody writes, if they have something to say and you are not buried in it already
      const box = ![...offers(s), ...active(s)].some((j) => j.box) && offerStory(s, r, null, 'box'), m = box || (roomForStory(s) && offerStory(s, r, null, 'job')); if (m) { s.more--; out.push({ mail: m }); }
      later(s, STORY_EVERY, { do: 'letter' });
    }
    if (x.do === 'mail') out.push({ mail: mail(s, x.mail) });
    if (x.do === 'arrive') { const j = jobOf(s, x.no); if (j?.status === 'coming') { j.status = j.box ? (j.large ? 'left' : 'visiting') : 'slot'; out.push(j.box ? { [j.large ? 'left' : 'visit']: j } : { slot: j }); } }
    if (x.do === 'crate') { const c = s.crates.find((q) => q.no === x.no); if (c?.at === 'coming') { c.at = 'here'; out.push({ crate: c }); } }
    if (x.do === 'parcel') { const o = s.orders.find((p) => p.no === x.no); if (o && !o.here) { o.here = true; out.push({ parcel: o }); } }
  }
  return out;
}
export const ship = (s, order) => later(s, s.phase === 'prep' ? 0 : owns(s, 'express') ? 2 : 9, { do: 'parcel', no: order.no });
export const shipCrate = (s, c) => later(s, s.phase === 'prep' ? 0 : owns(s, 'express') ? 3 : 10, { do: 'crate', no: c.no });

// ---------- finished work ----------
// Experience for a job: harder work and work you have not done before teach more
const LESSON = { perfect: 1.3, good: 1.15, ok: 1, poor: 0.6, fail: 0.2 };
export function xpFor(s, j, grade = 'good') {
  const key = j.box ? `box:${j.box}` : `${j.kind}`, first = !s.seen[`did:${key}`] ? 25 : 0, easy = !j.box && !j.ref && !j.tech && levelOf(s) - (KINDS.find((o) => o.id === j.kind)?.lvl || 1) > 2 ? 0.5 : 1; // what you could do long ago teaches less
  return Math.round((j.box ? 110 : j.tech ? techXp(productById(j.tech)) * (LESSON[grade] || 1) : (28 + 7 * typeById(j.family).level + (j.needs?.match ? 14 : 0) + (j.needs?.finish ? 10 : 0) + 10 * (j.copies - 1) + (j.ref ? 12 : 0)) * easy * (LESSON[grade] || 1)) + first);
}
function close(s, j, rep, grade, share = 1) {
  const xp = Math.round(xpFor(s, j, grade) * share); s.seen[`did:${j.box ? `box:${j.box}` : j.kind}`] = 1;
  j.status = 'done'; j.made = [];
  s.tonight.rep += Math.max(-s.rep, rep); s.rep = Math.max(0, s.rep + rep); s.done++; s.tonight.done++;
  if (j.ref) s.finished.push(j.ref);
  if (!j.heat && s.heat > 0 && s.tonight.done % 4 === 0) s.heat--; // ordinary work makes you ordinary
  return { xp, up: gainXp(s, xp) };
}
// copies: grading inputs, one per key. Pays once: a job that is not open any more is left alone.
export function finish(s, no, copies, seconds, heading = 'work') {
  const j = jobOf(s, no);
  if (!j || s.phase === 'prep' || j.box || !['slot', 'bench', 'tray'].includes(j.status)) return null;
  const pay = settle(j, copies, seconds), c = clientById(j.client);
  book(s, heading, pay.total);
  if (pay.grade === 'perfect') s.perfect++;
  if (heading === 'work') { const t = s.tonight; t.keys += copies.length; t.hands += Math.max(0, seconds || 0); t.sharp += copies.filter((c) => c.match >= 95).length; if (j.tech && productById(j.tech).bench === 'elec') t.elec++; if (!j.tech || j.blade) aims.sawFamily(s, j.family); }
  s.lastFamily = j.family;
  like(s, j.client, pay.voice === 'ok' ? 1 : pay.voice === 'bad' ? -1 : 0);
  if (j.ref) s.flags[`${pay.voice === 'bad' ? 'bad' : 'ok'}:${j.ref}`] = true;
  Object.assign(pay, close(s, j, heading === 'auto' ? Math.min(1, pay.rep) : pay.rep, pay.grade, heading === 'auto' ? 0.2 : 1));
  pay.says = c[pay.voice][0]; pay.from = c.name; // tucked in with the money
  if (j.ref) later(s, 4, { do: 'mail', mail: { from: j.client, subject: `Re: ${j.name}`, body: pay.says, cash: pay.total } });
  return pay;
}
// out: { broke, looked: [names], took: [{ name, value }], read }
export function finishBox(s, no, out) {
  const j = jobOf(s, no);
  if (!j?.box || s.phase === 'prep' || j.status !== 'table') return null;
  const e = storyById(j.ref), broke = !!out.broke, total = Math.round(j.price * (broke && e.box.preserve ? 0.5 : out.ruined ? 0.75 : 1));
  const stolen = out.took.reduce((n, x) => n + x.value, 0);
  book(s, 'work', total); book(s, 'other', stolen);
  if (broke && e.box.preserve) { s.flags[`broke:${j.ref}`] = true; like(s, j.client, -2); }
  if (out.took.length) { s.flags[`took:${j.ref}`] = true; raise(s, 1); like(s, j.client, -1); }
  if (out.read) { s.flags[`read:${j.ref}`] = true; raise(s, 1); }
  s.flags[`ok:${j.ref}`] = true;
  if (!broke && !out.took.length && !out.read) like(s, j.client, 2);
  const rep = broke && e.box.preserve ? 0 : 4;
  s.tonight.boxes++; j.looked = out.looked; s.boxes = (s.boxes || 0) + 1;
  const got = close(s, j, rep, 'good');
  later(s, 5, { do: 'mail', mail: { from: j.client, subject: `Re: ${e.subject}`, body: clientById(j.client)[broke && e.box.preserve ? 'bad' : 'ok'][0], cash: total } });
  return { ...got, total, stolen, rep, halved: broke && !!e.box.preserve, ruined: !!out.ruined };
}
// Hand a locked object back without finishing it
export function giveBack(s, no) {
  const j = jobOf(s, no);
  if (!j?.box || j.status !== 'table') return false;
  j.status = 'declined'; s.flags[`no:${j.ref}`] = true; s.finished.push(j.ref);
  return true;
}
export function answer(s, mailId, i) {
  const m = s.mail.find((x) => x.id === mailId), a = m && !m.answered && storyById(m.ref)?.ask?.[i];
  if (!a) return false;
  if (a.cash && s.money < -a.cash) return false;
  m.answered = a.label;
  if (a.cash) book(s, 'other', a.cash);
  if (a.heat) raise(s, a.heat);
  if (a.rep) { s.tonight.rep += Math.max(-s.rep, a.rep); s.rep = Math.max(0, s.rep + a.rep); }
  if (a.rel) like(s, m.from, a.rel);
  for (const [id, n] of Object.entries(a.relTo || {})) like(s, id, n);
  if (a.flag) s.flags[a.flag] = true;
  later(s, 9, { do: 'mail', mail: { from: m.from, subject: `Re: ${m.subject}`, body: a.reply } });
  return true;
}
