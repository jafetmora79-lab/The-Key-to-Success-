// Versioned progress in localStorage. Anything unreadable falls back to a fresh start, never a crash.
import { KEY_TYPES, ALL_TYPES, typeById } from './keytypes.js';
import { CATALOG, filesOwned, itemById } from './economy.js';
import { storyById } from './story.js';
import { stamp, freshNight, lengthOf } from './jobs.js';
import { LEVELS } from './levels.js';
import { readShown } from './collection.js';
import { productById } from './tech.js';
import { thingById, boxById } from './items.js';
import { sellerById } from './market.js';
import { partOk } from './keep.js';
import { AIMS, MILESTONES, passed } from './aims.js';

export const SAVE_KEY = 'key-to-success';
export const VERSION = 5;

export const VOL = { all: 0.8, work: 1, room: 0.7, ui: 0.8, music: 0.5 };

export function freshState() {
  const families = KEY_TYPES.filter((t) => t.level === 0).map((t) => t.id);
  const s = {
    v: VERSION, money: 12, rep: 0, done: 0, perfect: 0, earned: 0,
    tools: ['worn'], equipped: 'worn', families, stock: Object.fromEntries(families.map((f) => [f, 8])),
    lastFamily: null, seen: {},
    // v2: the life of the apartment
    t: 0, heat: 0, no: 0, mailNo: 0, parcel: 0, boxes: 0, mail: [], jobs: [], later: [], orders: [], rel: {}, flags: {}, used: [], finished: [], recent: [], booted: false,
    settings: { muted: false, quick: false, solid: false, noLens: false, left: false, full: false, blind: false, remain: true, quality: 'retro', vol: { ...VOL } },
    // v3: nights, experience and the ledger
    night: 1, clock: 0, phase: 'prep', opened: 0, more: 0, xp: 0, books: {}, history: [], page: null,
    // salvage: tonight's listings, containers you own, what came out of them, and every kind of thing you have ever found
    market: { night: 0, lots: [] }, crates: [], salvage: [], found: {}, parts: 0, opens: 0, boxNo: 0, drop: null,
    // the production line: orders queued and finished, and tonight's wholesale
    line: { jobs: [], out: [] }, bulk: [],
    // behind glass, and the last lot
    shown: {}, vault: null,
    // after the end: when limitless mode began
    endless: null,
    // tonight's small aims, the round numbers passed, the best night, and what has gone into the workshop
    aims: [], lastAims: [], mile: 0, best: 0, invested: 0,
  };
  s.tonight = freshNight(s);
  return s;
}

// Older versions are upgraded one step at a time: MIGRATE[1] turns a v1 save into v2, and so on.
const MIGRATE = {
  // v1 was the shop in the mall. Money, standing, tools, blanks and settings all come along; the inbox starts fresh.
  1: (raw) => ({ ...raw, v: 2 }),
  // v2 counted nights by the clock and had no experience. What you have done and what you own say what level you are.
  2: (raw) => {
    const t = Number(raw.t) || 0, lvl = Math.max(1, ...(Array.isArray(raw.tools) ? raw.tools : []).map((id) => itemById(id)?.lvl || 1));
    return { ...raw, v: 3, night: Math.floor(t / 2400) + 1, clock: t % 2400, opened: 0, xp: Math.max(LEVELS[lvl - 1].xp, Math.min(3000, Math.round((Number(raw.done) || 0) * 38))) };
  },
  // v3 had no back room, collection or vault. Nothing in it changes meaning.
  3: (raw) => ({ ...raw, v: 4 }),
  // v4's nights were four times as long and never ended by themselves. A night that had begun goes on from the same hour,
  // but never from so late that it would be over at once.
  4: (raw) => {
    const night = Math.max(1, Number(raw.night) || 1), length = lengthOf({ night }), was = Math.max(0, Number(raw.clock) || 0), on = raw.opened === night && was >= 5;
    return { ...raw, v: 5, phase: on ? 'shift' : 'prep', clock: on ? Math.min(length * 0.8, (was / 2400) * length) : 0 };
  },
};

const num = (v, d, max = 1e9) => (Number.isFinite(v) && v >= 0 ? Math.min(v, max) : d);
export function readState(text) {
  const base = freshState();
  let raw;
  try { raw = JSON.parse(text); } catch { return base; }
  if (!raw || typeof raw !== 'object' || !Number.isInteger(raw.v) || raw.v > VERSION) return base;
  while (raw.v < VERSION && MIGRATE[raw.v]) raw = MIGRATE[raw.v](raw);
  const s = base;
  for (const k of ['money', 'rep', 'done', 'perfect', 'earned']) s[k] = num(raw[k], 0);
  const list = (a, ok) => (Array.isArray(a) ? [...new Set(a.filter((x) => ok.includes(x)))] : []);
  s.tools = [...new Set(['worn', ...list(raw.tools, CATALOG.map((i) => i.id))])];
  s.families = [...new Set([...base.families, ...list(raw.families, KEY_TYPES.map((t) => t.id))])];
  s.stock = Object.fromEntries(s.families.map((f) => [f, Math.floor(num(raw.stock?.[f], 0, 9999))]));
  s.equipped = filesOwned(s).includes(raw.equipped) ? raw.equipped : 'worn';
  s.lastFamily = s.families.includes(raw.lastFamily) ? raw.lastFamily : null;
  s.seen = raw.seen && typeof raw.seen === 'object' && !Array.isArray(raw.seen) ? { ...raw.seen } : {};
  for (const k of ['t', 'heat', 'night', 'clock', 'opened', 'xp', 'parts', 'opens', 'boxNo', 'no', 'mailNo', 'parcel', 'boxes']) s[k] = num(raw[k], 0, k === 'heat' ? 5 : 1e9);
  const objs = (a, ok) => (Array.isArray(a) ? a.filter((x) => x && typeof x === 'object' && ok(x)) : []), map = (o, ok) => Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).filter(([, v]) => ok(v)));
  const strings = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string'))] : []);
  s.used = strings(raw.used); s.finished = strings(raw.finished); s.recent = strings(raw.recent); s.booted = !!raw.booted;
  s.rel = map(raw.rel, Number.isFinite); s.flags = map(raw.flags, Boolean);
  s.jobs = objs(raw.jobs, (j) => Number.isInteger(j.no) && (s.families.includes(j.family) || (productById(j.tech) && typeById(j.family))) && typeof j.status === 'string' && Array.isArray(j.depths) && Number.isFinite(j.price) && (!j.ref || storyById(j.ref)))
    .map((j) => ({ ...j, copies: Math.max(1, j.copies | 0), made: Array.isArray(j.made) ? j.made.slice(0, j.copies) : [] })).map((j) => { if (j.part !== undefined && !(partOk(j.part) && typeById(j.part.family))) delete j.part; j.fit = fitOk(j); if (!j.fit) delete j.fit; return j; });
  s.mail = objs(raw.mail, (m) => typeof m.subject === 'string' && typeof m.body === 'string' && typeof m.from === 'string').map((m) => (typeof m.at === 'number' ? { ...m, night: Math.floor(m.at / 2400) + 1, at: stamp({ night: 2, clock: (m.at % 2400) / 4 }) } : m));
  s.night = Math.max(1, s.night);
  s.phase = s.opened === s.night && ['shift', 'closing'].includes(raw.phase) ? raw.phase : 'prep'; if (s.phase === 'prep') s.clock = 0; s.clock = Math.min(s.clock, lengthOf(s));
  for (const j of s.jobs) if (!['offered', 'done', 'declined'].includes(j.status) && !Number.isInteger(j.due)) j.due = s.night + 2;
  const numbers = (o) => map(o, Number.isFinite);
  s.books = numbers(raw.books); s.tonight = { ...freshNight(s), ...numbers(raw.tonight), hot: !!raw.tonight?.hot }; s.history = objs(raw.history, (x) => Number.isFinite(x.night) && Number.isFinite(x.net)); s.page = raw.page && Number.isFinite(raw.page.net) && raw.page.books ? raw.page : null;
  s.aims = objs(raw.aims, (a) => AIMS.some((x) => x.id === a.id) && Number.isFinite(a.n)).slice(0, 2).map((a) => ({ id: a.id, n: a.n, done: !!a.done })); s.lastAims = list(raw.lastAims, AIMS.map((a) => a.id));
  s.mile = Number.isInteger(raw.mile) ? num(raw.mile, 0, MILESTONES.length) : passed(s); s.best = num(raw.best, Math.max(0, ...s.history.map((x) => x.profit ?? x.net)));
  s.invested = num(raw.invested, CATALOG.filter((c) => s.tools.includes(c.id)).reduce((n, c) => n + c.price, 0)); // older saves: what is standing there
  s.orders = objs(raw.orders, (o) => Number.isInteger(o.no) && ((o.kind === 'tool' && itemById(o.id) && !s.tools.includes(o.id)) || (['family', 'blanks'].includes(o.kind) && typeById(o.id)))).map((o) => ({ ...o, size: num(o.size, 24, 96) }));
  const thing = (x) => typeof x.uid === 'string' && thingById(x.id) && Number.isFinite(x.value) && Number.isFinite(x.seems) && (!x.inner || (boxById(x.inner.kind) && Array.isArray(x.inner.items)));
  const lotOk = (l) => Number.isInteger(l.no) && boxById(l.kind) && sellerById(l.seller) && Number.isFinite(l.price);
  s.market = { night: num(raw.market?.night, 0), lots: objs(raw.market?.lots, (l) => lotOk(l) && Number.isInteger(l.seed)) };
  s.crates = objs(raw.crates, (x) => lotOk(x) && ['coming', 'here', 'table'].includes(x.at) && Array.isArray(x.items)).map((x) => ({ ...x, items: objs(x.items, thing), took: objs(x.took, (t) => thingById(t.id)) }));
  const lot = (x) => Number.isFinite(x.no) && ALL_TYPES.some((t) => t.id === x.family) && Number.isFinite(x.price) && x.count > 0, run = (x) => lot(x) && (x.bulk || s.jobs.some((j) => j.no === x.no && ['line', 'tray'].includes(j.status)));
  s.bulk = objs(raw.bulk, lot); s.line = { jobs: objs(raw.line?.jobs, run), out: objs(raw.line?.out, run) };
  for (const j of s.jobs) if (['line', 'tray'].includes(j.status) && ![...s.line.jobs, ...s.line.out].some((x) => x.no === j.no && !x.bulk)) j.status = 'bench';
  for (const x of s.crates) { for (const it of x.items) if (it.hid && !thing(it.hid)) delete it.hid; if (x.lay && !x.items.every((it) => Array.isArray(x.lay[it.uid]) && x.lay[it.uid].every(Number.isFinite))) { delete x.lay; delete x.bed; } if (x.bed && !(Array.isArray(x.bed) && x.bed.every((q) => Array.isArray(q) && q.every(Number.isFinite)))) delete x.bed; }
  s.drop = Number.isInteger(raw.drop?.seed) && Number.isInteger(raw.drop?.n) && raw.drop.n >= 0 ? { seed: raw.drop.seed, n: raw.drop.n } : null;
  s.salvage = objs(raw.salvage, thing); s.found = numbers(raw.found); s.shown = readShown(raw.shown); s.vault = raw.vault && Number.isInteger(raw.vault.stage) ? { stage: Math.min(5, Math.max(0, raw.vault.stage)), made: Array.isArray(raw.vault.made) ? raw.vault.made.slice(0, 1) : [] } : null;
  const en = raw.endless; s.endless = s.flags.end && en && ['night', 'done', 'xp'].every((k) => Number.isFinite(en[k])) ? { night: en.night, done: en.done, xp: en.xp } : null;
  s.later = objs(raw.later, (x) => Number.isFinite(x.at) && ['mail', 'arrive', 'parcel', 'crate', 'next', 'letter'].includes(x.do));
  s.more = Number.isFinite(raw.more) ? num(raw.more, 0, 2) : 2;
  // Nothing may be lost between two saves: whatever was on its way is sent again
  for (const o of s.orders) if (!o.here && !s.later.some((x) => x.do === 'parcel' && x.no === o.no)) s.later.push({ at: s.t + 3, do: 'parcel', no: o.no });
  for (const j of s.jobs) if (j.status === 'coming' && !s.later.some((x) => x.do === 'arrive' && x.no === j.no)) s.later.push({ at: s.t + 3, do: 'arrive', no: j.no });
  for (const x of s.crates) if (x.at === 'coming' && !s.later.some((l) => l.do === 'crate' && l.no === x.no)) s.later.push({ at: s.t + 3, do: 'crate', no: x.no });
  const vol = Object.fromEntries(Object.entries(VOL).map(([k, d]) => [k, num(raw.settings?.vol?.[k], d, 1)]));
  s.settings = { vol, muted: !!raw.settings?.muted, quick: !!raw.settings?.quick, solid: !!raw.settings?.solid, noLens: !!raw.settings?.noLens, left: !!raw.settings?.left, full: !!raw.settings?.full, blind: !!raw.settings?.blind, remain: raw.settings?.remain !== false, quality: ['retro', 'balanced', 'sharp'].includes(raw.settings?.quality) ? raw.settings.quality : 'retro' };
  return s;
}

// Storage can be missing or blocked (private windows, sandboxed frames); the game plays on without it.
const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
export function load() {
  try {
    const t = store()?.getItem(SAVE_KEY);
    if (!t) return freshState();
    // An older or unreadable save is set aside as it was before anything new is written over it
    let v = null; try { v = JSON.parse(t)?.v; } catch { /* damaged */ }
    if (v !== VERSION) try { store().setItem(`${SAVE_KEY}-backup`, t); } catch { /* full */ }
    return readState(t);
  } catch { return freshState(); }
}
export function save(state) {
  try { store()?.setItem(SAVE_KEY, JSON.stringify(state)); return true; } catch { return false; }
}
// A game out of a file somebody chose: null unless it really is one of ours
export function fromFile(text) { try { const v = JSON.parse(text); return v && Number.isInteger(v.v) && v.v <= VERSION && Number.isFinite(v.money) && Array.isArray(v.tools) ? readState(text) : null; } catch { return null; } }
export function reset() {
  try { store()?.removeItem(SAVE_KEY); } catch { /* nothing to clear */ }
  return freshState();
}
// How far a remote or vehicle key has got on its bench
function fitOk(j) {
  const p = j.tech && productById(j.tech), f = j.fit; if (!p || !f || typeof f !== 'object') return undefined;
  const parts = p.out ? p.fit.filter((id) => p.out.includes(id) || id === 'top').length : p.fit.length;
  return { out: !!f.out, n: num(f.n, 0, parts), slips: num(f.slips, 0, 40), shut: !!f.shut, tests: num(f.tests, 0, 2) };
}
