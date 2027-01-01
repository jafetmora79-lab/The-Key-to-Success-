// Versioned progress in localStorage. Anything unreadable falls back to a fresh start, never a crash.
import { KEY_TYPES } from './keytypes.js';
import { CATALOG, filesOwned } from './economy.js';

export const SAVE_KEY = 'key-to-success';
export const VERSION = 1;

export function freshState() {
  const families = KEY_TYPES.filter((t) => t.level === 0).map((t) => t.id);
  return {
    v: VERSION, money: 0, rep: 0, done: 0, perfect: 0, earned: 0,
    tools: ['worn'], equipped: 'worn', families, stock: Object.fromEntries(families.map((f) => [f, 24])),
    lastOrder: null, lastFamily: null, seen: {}, settings: { muted: false, quick: false, solid: false, noLens: false, left: false, quality: 'retro' },
  };
}

// Older versions are upgraded one step at a time: MIGRATE[1] turns a v1 save into v2, and so on.
const MIGRATE = {};

const num = (v, d, max = 1e9) => (Number.isFinite(v) && v >= 0 ? Math.min(v, max) : d);
export function readState(text) {
  const base = freshState();
  let raw;
  try { raw = JSON.parse(text); } catch { return base; }
  if (!raw || typeof raw !== 'object' || !Number.isInteger(raw.v) || raw.v > VERSION) return base;
  while (raw.v < VERSION && MIGRATE[raw.v]) raw = MIGRATE[raw.v](raw);
  const s = base;
  for (const k of ['money', 'rep', 'done', 'perfect', 'earned']) s[k] = num(raw[k], base[k]);
  const list = (a, ok) => (Array.isArray(a) ? [...new Set(a.filter((x) => ok.includes(x)))] : []);
  s.tools = [...new Set(['worn', ...list(raw.tools, CATALOG.map((i) => i.id))])];
  s.families = [...new Set([...base.families, ...list(raw.families, KEY_TYPES.map((t) => t.id))])];
  s.stock = Object.fromEntries(s.families.map((f) => [f, Math.floor(num(raw.stock?.[f], 0, 9999))]));
  s.equipped = filesOwned(s).includes(raw.equipped) ? raw.equipped : 'worn';
  s.lastOrder = typeof raw.lastOrder === 'string' ? raw.lastOrder : null;
  s.lastFamily = s.families.includes(raw.lastFamily) ? raw.lastFamily : null;
  s.seen = raw.seen && typeof raw.seen === 'object' && !Array.isArray(raw.seen) ? { ...raw.seen } : {};
  s.settings = { muted: !!raw.settings?.muted, quick: !!raw.settings?.quick, solid: !!raw.settings?.solid, noLens: !!raw.settings?.noLens, left: !!raw.settings?.left, quality: ['retro', 'balanced', 'sharp'].includes(raw.settings?.quality) ? raw.settings.quality : 'retro' };
  return s;
}

// Storage can be missing or blocked (private windows, sandboxed frames); the game plays on without it.
const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
export function load() {
  try { const t = store()?.getItem(SAVE_KEY); return t ? readState(t) : freshState(); } catch { return freshState(); }
}
export function save(state) {
  try { store()?.setItem(SAVE_KEY, JSON.stringify(state)); return true; } catch { return false; }
}
export function reset() {
  try { store()?.removeItem(SAVE_KEY); } catch { /* nothing to clear */ }
  return freshState();
}
