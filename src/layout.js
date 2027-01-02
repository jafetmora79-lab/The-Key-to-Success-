// How things lie in a box. Real sizes, real room inside, and the same untidiness every time you open it. Pure: no drawing.
// Width, depth and height of each model lying down, in metres (checked against the models by the tests)
export const DIMS = { spoon: [0.149, 0.03, 0.01], wallet: [0.175, 0.086, 0.046], glasses: [0.125, 0.113, 0.035], coupons: [0.092, 0.099, 0.013], sock: [0.122, 0.181, 0.026], caps: [0.1, 0.073, 0.015], toy: [0.099, 0.048, 0.042], watchcase: [0.09, 0.107, 0.121], calculator: [0.073, 0.121, 0.017], figurine: [0.075, 0.052, 0.103], toothbrush: [0.18, 0.013, 0.015], skate: [0.161, 0.068, 0.102], snowglobe: [0.071, 0.072, 0.078], chicken: [0.207, 0.056, 0.037], photo: [0.1, 0.075, 0.012], shoe: [0.202, 0.063, 0.067], dino: [0.092, 0.029, 0.066], ringbox: [0.052, 0.067, 0.074], ticket: [0.101, 0.126, 0.015], remote: [0.046, 0.158, 0.018], cash: [0.149, 0.092, 0.041], watch: [0.073, 0.088, 0.011], ring: [0.049, 0.046, 0.022], camera: [0.135, 0.065, 0.069], phone: [0.049, 0.153, 0.021], coins: [0.122, 0.072, 0.004], pen: [0.15, 0.013, 0.016], lighter: [0.068, 0.081, 0.012], gadget: [0.125, 0.038, 0.077], cards: [0.129, 0.104, 0.006], wrist: [0.056, 0.192, 0.017], compass: [0.06, 0.088, 0.071], bell: [0.06, 0.061, 0.088], opera: [0.163, 0.06, 0.036], cardcase: [0.094, 0.066, 0.056], chain: [0.113, 0.061, 0.007], coin: [0.05, 0.05, 0.007], necklace: [0.108, 0.095, 0.008], bar: [0.112, 0.05, 0.025], gem: [0.06, 0.06, 0.018], musicbox: [0.131, 0.08, 0.105], mask: [0.084, 0.136, 0.03], egg: [0.046, 0.046, 0.079], stamp: [0.086, 0.062, 0.003], book: [0.105, 0.169, 0.03], locket: [0.087, 0.085, 0.012], drivers: [0.132, 0.101, 0.016], file: [0.16, 0.017, 0.017], blanks: [0.068, 0.037, 0.022], gear: [0.101, 0.068, 0.018], board: [0.115, 0.088, 0.019], battery: [0.056, 0.049, 0.028], motor: [0.105, 0.04, 0.037], locksmith: [0.048, 0.036, 0.074], oldkey: [0.114, 0.04, 0.012], doc: [0.111, 0.146, 0.017], tape: [0.1, 0.065, 0.013], sealed: [0.124, 0.082, 0.009], map: [0.15, 0.11, 0.013], idol: [0.052, 0.043, 0.088], smallbox: [0.086, 0.065, 0.047], letter: [0.1, 0.112, 0.02], key: [0.085, 0.03, 0.01] };
// The room inside each container: width, depth, height, and where its floor is; then how far forward and to the side. A safe has two shelves, a toolbox three bays.
export const ROOM = {
  rustbox: [[0.24, 0.16, 0.081, 0.008]], backpack: [[0.244, 0.164, 0.092, 0.148]], jewelry: [[0.19, 0.13, 0.101, 0.013]], suitcase: [[0.532, 0.352, 0.096, 0.012]], lunchbox: [[0.22, 0.11, 0.09, 0.059]], toolbox: [[0.188, 0.18, 0.098, 0.065], [0.1, 0.18, 0.098, 0.065, 0, -0.156], [0.1, 0.18, 0.098, 0.065, 0, 0.156]],
  casket: [[0.208, 0.148, 0.061, 0.105]], doccase: [[0.372, 0.248, 0.046, 0.009]], trunk: [[0.524, 0.304, 0.135, 0.105]], briefcase: [[0.392, 0.272, 0.077, 0.012]], military: [[0.444, 0.224, 0.165, 0.016]], hotel: [[0.312, 0.27, 0.087, 0.149, 0.009], [0.312, 0.27, 0.082, 0.055, 0.009]], collector: [[0.396, 0.236, 0.08, 0.127]], luxury: [[0.484, 0.284, 0.124, 0.156]],
  oldsafe: [[0.312, 0.3, 0.157, 0.259, 0.014], [0.312, 0.3, 0.182, 0.065, 0.014]], private: [[0.322, 0.295, 0.132, 0.219, 0.017], [0.322, 0.295, 0.137, 0.07, 0.017]], industrial: [[0.58, 0.36, 0.113, 0.155]], blackbox: [[0.284, 0.284, 0.095, 0.096]], mystery: [[0.25, 0.19, 0.13, 0.008]],
};
const dims = (def) => DIMS[def.m] || [0.12, 0.1, 0.03], LIP = 0.004;
// Would it go in at all, lying down, one way round or the other?
export const fits = (kind, def) => { const r = ROOM[kind], [w, d, h] = dims(def); return !r || r.some(([W, D, H]) => h <= H - LIP && ((w <= W && d <= D) || (d <= W && w <= D))); };

const rnd = (seed) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const half = (w, d, a) => { const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return [(w * c + d * s) / 2, (w * s + d * c) / 2]; };
const corners = (p) => { const c = Math.cos(p.a), s = Math.sin(p.a); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, k]) => [p.x + (i * p.w / 2) * c + (k * p.d / 2) * s, p.z - (i * p.w / 2) * s + (k * p.d / 2) * c]); };
// Is there still room for another? A box is never packed solid.
const vol = (def) => dims(def).reduce((a, b) => a * (b + 0.006), 1);
export const room = (kind, defs) => { const z = ROOM[kind]; return !z || defs.reduce((n, d) => n + vol(d), 0) <= z.reduce((n, [w, d, h]) => n + w * d * h, 0) * 0.46; };
// Two turned rectangles seen from above
export function touch(p, q) {
  const A = corners(p), B = corners(q);
  for (const r of [p, q]) for (const a of [r.a, r.a + Math.PI / 2]) { const u = Math.cos(a), v = -Math.sin(a), on = (c) => c.map(([x, z]) => x * u + z * v), P = on(A), Q = on(B); if (Math.max(...P) <= Math.min(...Q) + 0.002 || Math.max(...Q) <= Math.min(...P) + 0.002) return false; }
  return true;
}
// Where everything lies: { uid: [x, z, turn, shelf] }. Big things first, small things wherever there is room, or on top.
export function arrange(kind, list, seed = 1) {
  const r = rnd(seed * 7919 + 13), zones = ROOM[kind], lay = {}, put = []; if (!zones) return null;
  for (const { uid, def } of [...list].sort((a, b) => dims(b.def)[0] * dims(b.def)[1] - dims(a.def)[0] * dims(a.def)[1])) {
    const [w, d, h] = dims(def); let best = null;
    for (let i = 0; i < 420; i++) {
      const zi = Math.floor(r() * zones.length), [W, D, H, , oz = 0, ox = 0] = zones[zi], loose = i < 220 ? 0.34 : 0.05, a = (r() < 0.5 ? 0 : Math.PI / 2) + (r() < 0.25 ? Math.PI : 0) + (r() - 0.5) * 2 * loose, [hw, hd] = half(w, d, a); if (hw > W / 2 || hd > D / 2) continue;
      const p = { uid, w, d, h, a, zi, x: ox + (r() * 2 - 1) * (W / 2 - hw), z: oz + (r() * 2 - 1) * (D / 2 - hd) }; p.y = 0; for (const q of put) if (q.zi === zi && touch(p, q)) p.y = Math.max(p.y, q.y + q.h);
      const cost = p.y + (p.y + h > H ? 1 + p.y + h - H : 0) + Math.abs(p.x - ox) * 0.004; if (!best || cost < best.cost) best = { ...p, cost }; if (best.cost < 0.003) break;
    }
    if (!best) { const [, , , , oz = 0, ox = 0] = zones[0]; best = { uid, w, d, h, a: 0, zi: 0, x: ox, z: oz, y: 0 }; for (const q of put) if (q.zi === 0 && touch(best, q)) best.y = Math.max(best.y, q.y + q.h); }
    put.push(best); lay[uid] = [+best.x.toFixed(4), +best.z.toFixed(4), +best.a.toFixed(3), best.zi];
  }
  return lay;
}
// How high each one lies with what is still there. Take out the lower one and the upper one comes down.
export function heights(kind, list, lay) {
  const order = Object.keys(lay), on = [], out = {};
  for (const uid of order) { const it = list.find((x) => x.uid === uid); if (!it) continue; const [w, d, h] = dims(it.def), [x, z, a, zi] = lay[uid], p = { x, z, a, w, d, h, zi, y: 0 }; for (const q of on) if (q.zi === zi && touch(p, q)) p.y = Math.max(p.y, q.y + q.h); on.push(p); out[uid] = ROOM[kind][zi][3] + p.y + 0.0008; }
  return out;
}
// What a box is filled out with. Not every box is filled out.
export const FILLING = { rustbox: ['news', null, 'news'], backpack: ['clothes'], jewelry: ['velvet'], suitcase: ['clothes', 'clothes', 'kraft'], lunchbox: ['hanky', 'news'], toolbox: ['canvas', null], casket: ['velvet', 'silk'], doccase: ['kraft', null], trunk: ['clothes', 'news'], briefcase: ['kraft', 'hanky', null], military: ['foam'], hotel: [null], collector: ['shred'], luxury: ['silk'], oldsafe: [null], private: [null], industrial: ['foam', 'shred'], blackbox: ['velvet'], mystery: ['kraft', 'news', 'shred'] };
export const fillingOf = (kind, seed) => { const f = FILLING[kind] || ['news']; return f[Math.abs(Math.floor(seed)) % f.length]; };
