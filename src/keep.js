// What is left half done, written down so it can go in the save and be picked up where it was. Nothing here draws or plays.
import { BLADE } from './profile.js';

// ---------- a half-filed key ----------
const fine = (a, k) => Array.from(a, (v) => Math.round(v * k) / k);
// key: the blank. marks: [{ x, nicked }]. stage: 'file' or 'finish'. route: 'vise', 'press' or 'dup'
export const partOf = (key, piece, stage, route) => ({ family: key.type.id, h: fine(key.profile.h, 1e4), rough: fine(key.profile.rough, 100), marks: piece.marks.map((m) => ({ x: Math.round(m.x * 1e3) / 1e3, nicked: !!m.nicked })), filed: Math.round((piece.filed || 0) * 100) / 100, stage, route });
export const partOk = (p) => !!p && typeof p.family === 'string' && ['h', 'rough'].every((k) => Array.isArray(p[k]) && p[k].length === BLADE.n && p[k].every(Number.isFinite)) && Array.isArray(p.marks) && p.marks.every((m) => Number.isFinite(m?.x)) && ['file', 'finish'].includes(p.stage);
export function putPart(profile, p) { profile.h.set(p.h); profile.rough.set(p.rough); return profile; }
export const touched = (piece) => piece.marks.length > 0 || piece.filed > 0;

// ---------- a half-opened lock ----------
// Each mechanism says what it has given so far in a few plain numbers. A lock that is open, or not begun, keeps nothing.
const KINDS = {
  list: (m) => m.list.map((l) => (l.k >= 1 ? 1 : 0)), bars: (m) => m.bars.map((b) => b.p), rings: (m) => m.rings.map((r) => r.p), seals: (m) => [m.left, m.ruin], pegs: (m) => [m.m], spots: (m) => [m.done], pins: (m) => [m.done],
};
const kindOf = (m) => Object.keys(KINDS).find((k) => m?.[k]);
export function lockState(m) { if (m?.save) return m.over ? null : m.save(); const k = kindOf(m); return !k || m.over ? null : { k, v: KINDS[k](m) }; }
export function setLock(m, s) {
  if (m.save) { const o = s && s.k === m.constructor.id && Array.isArray(s.v) && s.v.length && s.v.every(Number.isFinite) && (m.constructor.vary || s.v.length === m.state().length); if (o) m.load(s.v); return !!o; }
  const k = kindOf(m); if (!s || s.k !== k || !Array.isArray(s.v) || !s.v.every(Number.isFinite) || s.v.length !== KINDS[k](m).length) return false;
  const v = s.v, n = Math.max(0, Math.floor(v[0]));
  if (k === 'list') m.list.forEach((l, i) => { if (v[i] && !v.every(Boolean)) l.k = l.free = 1; });
  if (k === 'bars' && v.some(Boolean)) m.bars.forEach((b, i) => { b.p = v[i]; });
  if (k === 'rings' && v.some(Boolean)) m.rings.forEach((r, i) => { r.p = r.show = v[i]; });
  if (k === 'pegs' && n) m.m = n & 511;
  if (k === 'spots') { m.done = Math.min(m.need - 1, n); m.lit?.(); }
  if (k === 'pins') { m.done = Math.min(m.need - 1, n); m.place(); }
  if (k === 'seals' && n > 0) { m.left = Math.min(3, n); m.settle?.(); m.ruin = Math.max(0, v[1]); m.seals.forEach((q, i) => { q.visible = i >= 3 - m.left; }); }
  return true;
}
