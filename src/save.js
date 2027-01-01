// Versioned progress in localStorage. Anything unreadable falls back to a fresh start, never a crash.
import { KEY_TYPES, typeById } from './keytypes.js';
import { CATALOG, filesOwned, itemById } from './economy.js';
import { storyById } from './story.js';
import { clockOf, stamp } from './jobs.js';

export const SAVE_KEY = 'key-to-success';
export const VERSION = 2;

export const VOL = { all: 0.8, work: 1, room: 0.7, ui: 0.8 };

export function freshState() {
  const families = KEY_TYPES.filter((t) => t.level === 0).map((t) => t.id);
  return {
    v: VERSION, money: 12, rep: 0, done: 0, perfect: 0, earned: 0,
    tools: ['worn'], equipped: 'worn', families, stock: Object.fromEntries(families.map((f) => [f, 8])),
    lastFamily: null, seen: {}, 
    // v2: the life of the apartment
    t: 0, heat: 0, cool: 0, no: 0, mailNo: 0, parcel: 0, boxes: 0, mail: [], jobs: [], later: [], orders: [], rel: {}, flags: {}, used: [], finished: [], recent: [], booted: false,
    settings: { muted: false, quick: false, solid: false, noLens: false, left: false, full: false, quality: 'retro', vol: { ...VOL } },
  };
}

// Older versions are upgraded one step at a time: MIGRATE[1] turns a v1 save into v2, and so on.
const MIGRATE = {
  // v1 was the shop in the mall. Money, standing, tools, blanks and settings all come along; the inbox starts fresh.
  1: (raw) => ({ ...raw, v: 2 }),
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
  for (const k of ['t', 'heat', 'cool', 'no', 'mailNo', 'parcel', 'boxes']) s[k] = num(raw[k], 0, k === 'heat' ? 5 : 1e9);
  const objs = (a, ok) => (Array.isArray(a) ? a.filter((x) => x && typeof x === 'object' && ok(x)) : []), map = (o, ok) => Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).filter(([, v]) => ok(v)));
  const strings = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string'))] : []);
  s.used = strings(raw.used); s.finished = strings(raw.finished); s.recent = strings(raw.recent); s.booted = !!raw.booted;
  s.rel = map(raw.rel, Number.isFinite); s.flags = map(raw.flags, Boolean);
  s.jobs = objs(raw.jobs, (j) => Number.isInteger(j.no) && s.families.includes(j.family) && typeof j.status === 'string' && Array.isArray(j.depths) && Number.isFinite(j.price) && (!j.ref || storyById(j.ref)))
    .map((j) => ({ ...j, copies: Math.max(1, j.copies | 0), made: Array.isArray(j.made) ? j.made.slice(0, j.copies) : [] }));
  s.mail = objs(raw.mail, (m) => typeof m.subject === 'string' && typeof m.body === 'string' && typeof m.from === 'string').map((m) => (typeof m.at === 'number' ? { ...m, night: clockOf(m.at).night, at: stamp({ t: m.at }) } : m));
  s.orders = objs(raw.orders, (o) => Number.isInteger(o.no) && ((o.kind === 'tool' && itemById(o.id) && !s.tools.includes(o.id)) || (['family', 'blanks'].includes(o.kind) && typeById(o.id)))).map((o) => ({ ...o, size: num(o.size, 24, 96) }));
  s.later = objs(raw.later, (x) => Number.isFinite(x.at) && typeof x.do === 'string');
  // Nothing may be lost between two saves: whatever was on its way is sent again
  for (const o of s.orders) if (!o.here && !s.later.some((x) => x.do === 'parcel' && x.no === o.no)) s.later.push({ at: s.t + 3, do: 'parcel', no: o.no });
  for (const j of s.jobs) if (j.status === 'coming' && !s.later.some((x) => x.do === 'arrive' && x.no === j.no)) s.later.push({ at: s.t + 3, do: 'arrive', no: j.no });
  const vol = Object.fromEntries(Object.entries(VOL).map(([k, d]) => [k, num(raw.settings?.vol?.[k], d, 1)]));
  s.settings = { vol, muted: !!raw.settings?.muted, quick: !!raw.settings?.quick, solid: !!raw.settings?.solid, noLens: !!raw.settings?.noLens, left: !!raw.settings?.left, full: !!raw.settings?.full, quality: ['retro', 'balanced', 'sharp'].includes(raw.settings?.quality) ? raw.settings.quality : 'retro' };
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
export function reset() {
  try { store()?.removeItem(SAVE_KEY); } catch { /* nothing to clear */ }
  return freshState();
}
