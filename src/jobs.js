// The life of a commission, from the first email to the last consequence. Pure logic on the saved state:
// no 3D, no DOM, so the tests and the pacing simulation play the same game you do.
import { ORDERS, LEVELS, levelOf, owns, settle, payFor } from './economy.js';
import { CLIENTS, clientById } from './clients.js';
import { STORY, storyById } from './story.js';
import { typeById } from './keytypes.js';
import { randomDepths } from './profile.js';

const pick = (a, r) => a[Math.floor(r() * a.length)];
export const NIGHT = 2400; // seconds of play from ten in the evening to six in the morning
export function clockOf(t) { const m = 22 * 60 + Math.floor(((t % NIGHT) / NIGHT) * 480); return { night: Math.floor(t / NIGHT) + 1, h: Math.floor(m / 60) % 24, m: m % 60 }; }
export const stamp = (s) => { const c = clockOf(s.t); return `${String(c.h).padStart(2, '0')}:${String(c.m).padStart(2, '0')}`; };

export const slots = (s) => 1 + owns(s, 'slots2') + owns(s, 'slots3');
export const active = (s) => s.jobs.filter((j) => !['offered', 'done', 'declined'].includes(j.status));
export const offers = (s) => s.jobs.filter((j) => j.status === 'offered');
export const jobOf = (s, no) => s.jobs.find((j) => j.no === no);
const offerTarget = (s) => 2 + owns(s, 'computer2') + owns(s, 'network');

export function mail(s, m) {
  const out = { id: (s.mailNo = (s.mailNo || 0) + 1), night: clockOf(s.t).night, at: stamp(s), read: false, ...m };
  s.mail.unshift(out);
  // Old, read, finished business falls off the end
  while (s.mail.length > 60) { const i = s.mail.findLastIndex((x) => x.read && !(x.job && ['offered', 'on'].includes(jobOf(s, x.job)?.status))); if (i < 0) break; s.mail.splice(i, 1); }
  return out;
}
const later = (s, secs, what) => s.later.push({ at: s.t + secs, ...what });

export function raise(s, n) { s.heat = Math.max(0, Math.min(5, s.heat + n)); if (n > 0) s.cool = 0; }
const like = (s, id, n) => { s.rel[id] = Math.max(-5, Math.min(10, (s.rel[id] || 0) + n)); };

// ---------- what may be written next ----------
export function eligible(s, e) {
  const w = e.when || {};
  if (s.used.includes(e.id)) return false;
  if (w.n && s.done < w.n) return false;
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
  const family = part.family && s.families.includes(part.family) ? part.family : pick(fresh.length ? fresh : pool, r);
  const level = levelOf(s.rep), job = { no: (s.no = (s.no || 0) + 1), status: 'offered', copies: 1, needs: null, rush: 0, worn: r() < 0.35, made: [], ...part, family };
  job.depths ||= randomDepths(typeById(family), r, Math.min(1, 0.35 + 0.2 * level));
  s.jobs.push(job);
  return job;
}

// The best piece of writing that is ready, letters before new work
export function offerStory(s, r = Math.random, id = null) {
  const open = STORY.filter((e) => (id ? e.id === id : eligible(s, e)));
  const busy = offers(s).filter((j) => j.ref).length >= 2;
  const e = open.find((x) => !x.job && !x.box) || (!busy && (open.find((x) => x.first) || open.find((x) => x.box) && r() < 0.6 && open.find((x) => x.box) || open.find((x) => x.job) || open.find((x) => x.box)));
  if (!e) return null;
  s.used.push(e.id);
  const m = { from: e.from, subject: e.subject, body: e.body, ref: e.id };
  if (e.job) { const { pay, heat, ...j } = e.job, job = makeJob(s, r, { ...j, ref: e.id, client: e.from, kind: 'special', heat: heat || 0, price: Math.round(pay / (j.copies || 1)) }); m.job = job.no; }
  if (e.box) { const job = makeJob(s, r, { ref: e.id, client: e.from, kind: 'box', name: e.box.name, box: e.box.kind, heat: e.box.heat || 0, price: e.box.pay, large: !!e.box.large, family: e.box.key?.family, depths: e.box.key?.depths.slice(), looked: [], taken: [], lid: 'shut' }); m.job = job.no; }
  if (e.gift) { s.money += e.gift; s.earned += e.gift; m.cash = e.gift; }
  return mail(s, m);
}

export function offerOrdinary(s, r = Math.random) {
  const level = levelOf(s.rep), pool = stocked(s).length ? stocked(s) : s.families, list = [];
  for (const c of CLIENTS) {
    // Some people only write again once they have introduced themselves
    const first = STORY.find((e) => e.from === c.id && e.job);
    if (s.rep < c.rep || (first && !s.finished.includes(first.id)) || (c.heat && s.heat >= 4) || (s.rel[c.id] || 0) <= -4) continue;
    c.asks.forEach((a, i) => {
      const o = ORDERS.find((x) => x.id === a[0]);
      if (o.level > level || (o.family && !pool.includes(o.family)) || (o.tool && !owns(s, o.tool)) || s.recent.includes(`${c.id}${i}`)) return;
      list.push({ c, o, a, key: `${c.id}${i}`, w: o.weight * (1 + 0.3 * o.level) * (1 + 0.12 * Math.max(0, s.rel[c.id] || 0)) });
    });
  }
  if (!list.length) { s.recent = []; const c = clientById('miles'); list.push({ c, o: ORDERS[0], a: c.asks[0], key: 'miles0', w: 1 }); }
  let roll = r() * list.reduce((n, x) => n + x.w, 0);
  const { c, o, a, key } = list.find((x) => (roll -= x.w) < 0) || list[0];
  s.recent = [...s.recent, key].slice(-5);
  const job = makeJob(s, r, { client: c.id, kind: o.id, name: o.name, copies: o.copies || 1, needs: o.needs || null, rush: o.rush || 0, family: o.family });
  job.price = payFor(o, level, typeById(job.family), c.pay);
  return mail(s, { from: c.id, subject: a[1], body: a[2], job: job.no });
}

// Never an empty inbox: with nothing on the bench there is always something to accept.
export function refill(s, r = Math.random) {
  const out = [];
  while (offers(s).filter((j) => !j.ref).length < offerTarget(s) - (s.done < 2 ? 1 : 0)) out.push(offerOrdinary(s, r));
  return out;
}
export function begin(s, r = Math.random) { return s.used.length || s.mail.length ? null : offerStory(s, r, 'miles-1'); }

// ---------- saying yes and no ----------
export function accept(s, no) {
  const j = jobOf(s, no);
  if (!j || j.status !== 'offered' || active(s).length >= slots(s)) return false;
  if (j.box && active(s).some((x) => x.box)) return false; // one table, one object
  j.status = 'coming';
  if (j.heat) raise(s, j.heat);
  later(s, j.box ? 2 : 0, { do: 'arrive', no });
  return true;
}
export function decline(s, no) {
  const j = jobOf(s, no);
  if (!j || j.status !== 'offered') return false;
  j.status = 'declined';
  if (j.ref) { s.flags[`no:${j.ref}`] = true; if (j.heat) raise(s, 0); }
  later(s, 15, { do: 'refill' });
  return true;
}

// ---------- time ----------
// Returns what the room should show: { mail }, { slot: job }, { visit: job }, { left: job }, { parcel: order }
export function tick(s, dt, r = Math.random) {
  s.t += dt;
  const due = s.later.filter((x) => x.at <= s.t), out = [];
  if (!due.length) return out;
  s.later = s.later.filter((x) => x.at > s.t);
  for (const x of due) {
    if (x.do === 'mail') out.push({ mail: mail(s, x.mail) });
    if (x.do === 'refill') refill(s, r).forEach((m) => out.push({ mail: m }));
    if (x.do === 'story') { const m = offerStory(s, r); if (m) { out.push({ mail: m }); if (!m.job) later(s, 20, { do: 'story' }); } }
    if (x.do === 'arrive') { const j = jobOf(s, x.no); if (j?.status === 'coming') { j.status = j.box ? (j.large ? 'left' : 'visiting') : 'slot'; out.push(j.box ? { [j.large ? 'left' : 'visit']: j } : { slot: j }); } }
    if (x.do === 'parcel') { const o = s.orders.find((p) => p.no === x.no); if (o && !o.here) { o.here = true; out.push({ parcel: o }); } }
  }
  return out;
}
export const ship = (s, order) => later(s, owns(s, 'express') ? 4 : 22, { do: 'parcel', no: order.no });

// ---------- finished work ----------
function close(s, j, rep) {
  j.status = 'done'; j.made = [];
  s.rep = Math.max(0, s.rep + rep); s.done++;
  if (j.ref) s.finished.push(j.ref);
  if (!j.heat && s.heat > 0 && (s.cool = (s.cool || 0) + 1) >= 5) { s.cool = 0; s.heat--; }
  s.jobs = s.jobs.filter((x) => !['done', 'declined'].includes(x.status) || x.no > s.no - 12);
  later(s, 11, { do: 'refill' });
  later(s, s.done < 4 ? 7 : 16, { do: 'story' });
  if (s.done % 8 === 0) {
    const rent = 24 + 6 * levelOf(s.rep), paid = Math.min(rent, s.money);
    s.money -= paid;
    later(s, 24, { do: 'mail', mail: { from: 'odessa', subject: paid < rent ? 'Rent, short' : 'Rent, received', cash: -paid, body: paid < rent ? `You’re $${rent - paid} short this time. We’ll call it square. Don’t tell 2A.\n\nOdessa` : `Got the $${rent}. You’re the only one in the building who pays without being chased.\n\nOdessa` } });
  }
}
// copies: grading inputs, one per key. Pays once: a job that is not open any more is left alone.
export function finish(s, no, copies, seconds) {
  const j = jobOf(s, no);
  if (!j || j.box || !['slot', 'bench'].includes(j.status)) return null;
  const pay = settle(j, copies, seconds), c = clientById(j.client);
  s.money += pay.total; s.earned += pay.total;
  if (pay.grade === 'perfect') s.perfect++;
  s.lastFamily = j.family;
  like(s, j.client, pay.voice === 'ok' ? 1 : pay.voice === 'bad' ? -1 : 0);
  if (j.ref) s.flags[`${pay.voice === 'bad' ? 'bad' : 'ok'}:${j.ref}`] = true;
  close(s, j, pay.rep);
  later(s, 4, { do: 'mail', mail: { from: j.client, subject: `Re: ${j.name}`, body: c[pay.voice][0], cash: pay.total } });
  return pay;
}
// out: { broke, looked: [names], took: [{ name, value }], read }
export function finishBox(s, no, out) {
  const j = jobOf(s, no);
  if (!j?.box || j.status !== 'table') return null;
  const e = storyById(j.ref), broke = !!out.broke, total = Math.round(j.price * (broke && e.box.preserve ? 0.5 : out.ruined ? 0.75 : 1));
  const stolen = out.took.reduce((n, x) => n + x.value, 0);
  s.money += total + stolen; s.earned += total + stolen;
  if (broke && e.box.preserve) { s.flags[`broke:${j.ref}`] = true; like(s, j.client, -2); }
  if (out.took.length) { s.flags[`took:${j.ref}`] = true; raise(s, 1); like(s, j.client, -1); }
  if (out.read) { s.flags[`read:${j.ref}`] = true; raise(s, 1); }
  s.flags[`ok:${j.ref}`] = true;
  if (!broke && !out.took.length && !out.read) like(s, j.client, 2);
  const rep = broke && e.box.preserve ? 0 : 4;
  j.looked = out.looked; s.boxes = (s.boxes || 0) + 1;
  close(s, j, rep);
  later(s, 5, { do: 'mail', mail: { from: j.client, subject: `Re: ${e.subject}`, body: clientById(j.client)[broke && e.box.preserve ? 'bad' : 'ok'][0], cash: total } });
  return { total, stolen, rep, halved: broke && !!e.box.preserve, ruined: !!out.ruined };
}
// Hand a locked object back without finishing it
export function giveBack(s, no) {
  const j = jobOf(s, no);
  if (!j?.box || j.status !== 'table') return false;
  j.status = 'declined'; s.flags[`no:${j.ref}`] = true; s.finished.push(j.ref);
  later(s, 10, { do: 'refill' }); later(s, 16, { do: 'story' });
  return true;
}
export function answer(s, mailId, i) {
  const m = s.mail.find((x) => x.id === mailId), a = m && !m.answered && storyById(m.ref)?.ask?.[i];
  if (!a) return false;
  if (a.cash && s.money < -a.cash) return false;
  m.answered = a.label;
  if (a.cash) s.money += a.cash;
  if (a.heat) raise(s, a.heat);
  if (a.rep) s.rep = Math.max(0, s.rep + a.rep);
  if (a.rel) like(s, m.from, a.rel);
  for (const [id, n] of Object.entries(a.relTo || {})) like(s, id, n);
  if (a.flag) s.flags[a.flag] = true;
  later(s, 9, { do: 'mail', mail: { from: m.from, subject: `Re: ${m.subject}`, body: a.reply } });
  later(s, 22, { do: 'story' });
  return true;
}
export const nextLevel = (s) => LEVELS[levelOf(s.rep) + 1] || null;
