// Eight things that arrive locked, what may be inside them, and four made-up mechanisms.
// None of it resembles how a real lock works, on purpose. Metres; origin under the middle, front towards +z.
import * as THREE from '../vendor/three.module.js';
import { mat, metal, painted, box, cyl, rod, slab, add, pipe, bake } from './build.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const sub = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
export const brass = () => metal(0xa8884a, 0.4, { rust: 0.1 }), steel = () => metal(0x8b9094, 0.4), dark = () => mat(0x1a1b1d);
export const wood = (c) => mat(c, { roughness: 0.85, wear: { cell: 0.004, grain: 0.75 } });
export const leather = (c) => mat(c, { roughness: 0.65, wear: { cell: 0.003, grain: 0.7, chip: 0.25, under: 0x6b4a30, rust: 0 } });
export const cloth = (c) => mat(c, { roughness: 1, wear: { cell: 0.005, grain: 0.5 } });

// An open-topped box with a lining
export function tub(g, w, h, d, t, m, lining) {
  box(g, w, t, d, m, 0, t / 2, 0);
  for (const s of [-1, 1]) { box(g, t, h, d, m, s * (w - t) / 2, h / 2, 0); box(g, w, h, t, m, 0, h / 2, s * (d - t) / 2); }
  box(g, w - 2 * t, 0.003, d - 2 * t, lining, 0, t + 0.002, 0, false);
  for (const s of [-1, 1]) { box(g, 0.002, h - t, d - 2 * t, lining, s * (w / 2 - t - 0.001), h / 2 + t / 2, 0, false); box(g, w - 2 * t, h - t, 0.002, lining, 0, h / 2 + t / 2, s * (d / 2 - t - 0.001), false); }
}
// Lid that turns on its back edge. The shell is closed on top and hollow underneath.
export function lidOn(g, w, h, d, top, t, m, lining) {
  const l = sub(g, 0, h, -d / 2);
  box(l, w, t, d, m, 0, top - t / 2, d / 2);
  for (const s of [-1, 1]) { box(l, t, top, d, m, s * (w - t) / 2, top / 2, d / 2); box(l, w, top, t, m, 0, top / 2, d / 2 + s * (d - t) / 2); }
  box(l, w - 2 * t, 0.003, d - 2 * t, lining, 0, top - t - 0.002, d / 2, false);
  for (const s of [-1, 1]) rod(l, 0.005, 0.005, w * 0.16, 7, steel(), s * w * 0.32, 0, 0, 'x');
  return l;
}
export const corners = (g, w, h, d, r, m) => { for (const a of [-1, 1]) for (const b of [-1, 1]) for (const y of [r / 2, h - r / 2]) box(g, r, r, r, m, a * (w / 2 - r / 2 + 0.002), y, b * (d / 2 - r / 2 + 0.002)); };
// size, height of lid, height of the lock plate, plate half-size, and the build
export const KINDS = {
  jewelry: { w: 0.22, d: 0.16, h: 0.085, top: 0.045, plate: 0.034, turn: 1.75, sound: 'light', make(g, c) {
    const m = mat(0x4a1f22, { roughness: 0.35, wear: { cell: 0.003, grain: 0.5 } }), v = cloth(0x1f2b4d), b = brass();
    tub(g, c.w, c.h, c.d, 0.009, m, v); const l = lidOn(g, c.w, c.h, c.d, c.top, 0.009, m, v);
    for (const s of [-1, 1]) for (const q of [-1, 1]) add(g, new THREE.SphereGeometry(0.011, 7, 6), b, s * 0.095, 0.004, q * 0.064);
    slab(l, [[-0.07, 0], [0, -0.045], [0.07, 0], [0, 0.045]], 0.003, b, { plane: 'xz', bevel: 0.001, at: [0, c.top + 0.001, c.d / 2] });
    for (const s of [-1, 1]) box(g, 0.005, c.h, 0.005, b, s * (c.w / 2), c.h / 2, c.d / 2); box(g, c.w + 0.004, 0.005, 0.005, b, 0, c.h - 0.004, c.d / 2); for (const s of [-1, 1]) hasp(g, 0.014, 0.022, 0.005, b, s * 0.07, c.h, c.d / 2 + 0.004); return l; } },
  cashbox: { w: 0.29, d: 0.21, h: 0.075, top: 0.032, plate: 0.03, turn: 1.9, sound: 'metal', make(g, c) {
    const m = painted(0x8c2a20, 0x8a8f93, { chip: 0.35, rust: 0.2, cell: 0.004 }), v = mat(0x24282a); tub(g, c.w, c.h, c.d, 0.004, m, v);
    const l = lidOn(g, c.w + 0.004, c.h, c.d + 0.004, c.top, 0.004, m, v); pipe(l, [-0.05, c.top, c.d / 2], [-0.045, c.top + 0.022, c.d / 2], 0.004, steel()); pipe(l, [0.05, c.top, c.d / 2], [0.045, c.top + 0.022, c.d / 2], 0.004, steel()); rod(l, 0.005, 0.005, 0.09, 8, steel(), 0, c.top + 0.022, c.d / 2, 'x');
    box(l, 0.07, 0.001, 0.03, mat(0xb0a684), 0.08, c.top + 0.001, 0.05, false); return l; } },
  briefcase: { w: 0.42, d: 0.3, h: 0.07, top: 0.034, plate: 0.032, turn: 1.8, sound: 'light', make(g, c) {
    const m = leather(0x3a2317), v = cloth(0x3f4a3c), b = brass(), edge = leather(0x22140d); tub(g, c.w, c.h, c.d, 0.008, m, v); const l = lidOn(g, c.w, c.h, c.d, c.top, 0.008, m, v);
    corners(g, c.w, c.h + c.top, c.d, 0.022, b); for (const s of [-1, 1]) { hasp(g, 0.05, 0.02, 0.008, b, s * 0.145, c.h, c.d / 2 + 0.004); box(l, 0.014, 0.001, c.d, edge, s * 0.12, c.top + 0.0006, c.d / 2, false); pipe(g, [s * 0.06, 0.04, c.d / 2 + 0.002], [s * 0.05, 0.035, c.d / 2 + 0.036], 0.005, b); }
    rod(g, 0.009, 0.009, 0.11, 8, edge, 0, 0.035, c.d / 2 + 0.036, 'x'); return l; } },
  chest: { w: 0.5, d: 0.32, h: 0.22, top: 0.03, floor: 0.15, plate: 0.05, turn: 1.9, sound: 'wood', make(g, c) {
    const m = wood(0x4b2f1a), v = wood(0x2e1d11), iron = metal(0x3a3c3e, 0.6, { rust: 0.6 }); tub(g, c.w, c.h, c.d, 0.018, m, v); const l = lidOn(g, c.w, c.h, c.d, c.top, 0.016, m, v);
    for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI, r = c.d / 2; box(l, c.w, 0.014, 0.09, m, 0, c.top + Math.sin(a) * 0.07, r - Math.cos(a) * (r - 0.03)).rotation.x = Math.PI / 2 - a; }
    for (const s of [-1, 1]) { slab(l, [[-r0(c), 0], [r0(c), 0], [r0(c) * 0.72, 0.055], [0, 0.085], [-r0(c) * 0.72, 0.055]], 0.014, m, { at: [s * (c.w / 2 - 0.008), c.top, c.d / 2], bevel: 0 }).rotation.y = Math.PI / 2; for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI, r = c.d / 2; box(l, 0.035, 0.016, 0.085, iron, s * 0.17, c.top + 0.004 + Math.sin(a) * 0.072, r - Math.cos(a) * (r - 0.027)).rotation.x = Math.PI / 2 - a; } box(g, 0.035, c.h, 0.004, iron, s * 0.17, c.h / 2, c.d / 2 + 0.002); pipe(g, [s * (c.w / 2 + 0.012), 0.13, -0.05], [s * (c.w / 2 + 0.012), 0.13, 0.05], 0.007, iron); }
    box(g, c.w - 0.036, 0.13, c.d - 0.036, cloth(0x4a3f34), 0, 0.083, 0); for (const s of [-1, 1]) box(g, 0.2, 0.012, 0.11, cloth(s > 0 ? 0x2f3d4c : 0x5c3a30), s * 0.12, 0.143, -s * 0.03).rotation.y = s * 0.15;
    corners(g, c.w, c.h, c.d, 0.035, iron); for (const y of [0.075, 0.145]) box(g, c.w + 0.001, 0.002, c.d + 0.001, mat(0x1b110a), 0, y, 0, false); return l; } },
  suitcase: { w: 0.56, d: 0.38, h: 0.12, top: 0.07, plate: 0.042, turn: 1.8, sound: 'light', make(g, c) {
    const m = painted(0x2f4a52, 0xb9b2a0, { chip: 0.18, rust: 0, cell: 0.005 }), v = cloth(0x6b4636), b = steel(); tub(g, c.w, c.h, c.d, 0.008, m, v); const l = lidOn(g, c.w, c.h, c.d, c.top, 0.008, m, v);
    for (let i = 0; i < 5; i++) { box(l, 0.018, 0.006, c.d * 0.9, m, -0.2 + i * 0.1, c.top + 0.002, c.d / 2); } box(g, c.w + 0.006, 0.01, c.d + 0.006, b, 0, c.h - 0.004, 0, false).visible = false; for (const s of [-1, 1]) { box(g, c.w + 0.004, 0.008, 0.004, b, 0, c.h - 0.004, s * c.d / 2); box(g, 0.004, 0.008, c.d, b, s * c.w / 2, c.h - 0.004, 0); hasp(g, 0.055, 0.03, 0.01, b, s * 0.19, c.h, c.d / 2 + 0.005); pipe(g, [s * 0.07, 0.06, c.d / 2], [s * 0.06, 0.05, c.d / 2 + 0.035], 0.006, b); }
    rod(g, 0.01, 0.01, 0.13, 8, dark(), 0, 0.05, c.d / 2 + 0.036, 'x'); corners(g, c.w, c.h + c.top, c.d, 0.03, mat(0x1b2224)); box(l, 0.1, 0.001, 0.06, mat(0xa98d52), 0.13, c.top + 0.001, 0.1, false).rotation.y = 0.2; box(l, 0.07, 0.001, 0.07, mat(0x8a3b2c), -0.1, c.top + 0.001, 0.25, false).rotation.y = -0.3; return l; } },
  case: { w: 0.4, d: 0.28, h: 0.13, top: 0.055, plate: 0.042, turn: 1.8, sound: 'metal', make(g, c) {
    const m = painted(0x4a4f36, 0x22241c, { chip: 0.25, rust: 0.05, cell: 0.004 }), v = mat(0x17181a, { roughness: 1 }), y = mat(0xb58a1e); tub(g, c.w, c.h, c.d, 0.012, m, v); const l = lidOn(g, c.w, c.h, c.d, c.top, 0.012, m, v);
    for (let i = 0; i < 4; i++) { box(g, 0.02, c.h * 0.86, 0.008, m, -0.165 + i * 0.11, c.h * 0.45, c.d / 2 + 0.004); box(g, 0.02, c.h * 0.86, 0.008, m, -0.165 + i * 0.11, c.h * 0.45, -c.d / 2 - 0.004); } for (const s of [-1, 1]) { hasp(g, 0.045, 0.045, 0.014, dark(), s * 0.13, c.h, c.d / 2 + 0.008); box(l, 0.02, 0.001, c.d * 0.94, y, s * 0.17, c.top + 0.001, c.d / 2, false); }
    cyl(l, 0.014, 0.014, 0.01, 8, steel(), -0.11, c.top + 0.004, 0.05); corners(g, c.w, c.h, c.d, 0.034, dark()); return l; } },
  safe: { w: 0.36, d: 0.34, h: 0.42, top: 0, plate: 0.07, turn: 2.0, front: true, sound: 'heavy', make(g, c) {
    const m = painted(0x2e3a40, 0x7d8387, { chip: 0.3, rust: 0.25, cell: 0.005 }), v = mat(0x3a3226, { roughness: 1 }), t = 0.035, b = steel();
    box(g, c.w, t, c.d, m, 0, t / 2 + 0.02, 0); box(g, c.w, t, c.d, m, 0, c.h - t / 2, 0); box(g, c.w, c.h - 0.02, t, m, 0, c.h / 2 + 0.01, -(c.d - t) / 2); for (const s of [-1, 1]) { box(g, t, c.h - 0.02, c.d, m, s * (c.w - t) / 2, c.h / 2 + 0.01, 0); for (const q of [-1, 1]) cyl(g, 0.02, 0.02, 0.02, 8, dark(), s * 0.14, 0.01, q * 0.12); rod(g, 0.012, 0.012, 0.05, 8, b, -c.w / 2 - 0.004, 0.1 + (s + 1) * 0.12, c.d / 2 - 0.004, 'y'); }
    box(g, c.w - 2 * t, 0.006, c.d - 2 * t, v, 0, t + 0.022, 0, false); box(g, c.w - 2 * t, 0.008, c.d - 2 * t, steel(), 0, 0.245, -0.02);
    const l = sub(g, -c.w / 2 + 0.012, 0, c.d / 2); box(l, c.w - 0.024, c.h - 0.05, 0.034, m, c.w / 2 - 0.012, c.h / 2 + 0.01, 0.018); box(l, c.w - 0.09, c.h - 0.12, 0.012, b, c.w / 2 - 0.012, c.h / 2 + 0.01, -0.006); for (const y of [0.12, 0.21, 0.3]) rod(l, 0.01, 0.01, 0.03, 8, b, c.w - 0.06, y, -0.004, 'x'); pipe(l, [c.w - 0.065, 0.13, 0.05], [c.w - 0.065, 0.06, 0.05], 0.009, b); return l; } },
  puzzle: { w: 0.19, d: 0.19, h: 0.12, top: 0.05, plate: 0.046, turn: 1.7, sound: 'wood', make(g, c) {
    const a = wood(0x6a4021), b = wood(0x2f1b10), v = cloth(0x5b1f24), m = brass(); tub(g, c.w, c.h, c.d, 0.014, a, v); const l = lidOn(g, c.w, c.h, c.d, c.top, 0.014, a, v);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const u = -0.066 + i * 0.044; slab(g, [[-0.016, 0], [0, -0.016], [0.016, 0], [0, 0.016]], 0.003, i % 2 ? b : m, { at: [s * (c.w / 2 + 0.001), 0.06, u], bevel: 0 }).rotation.y = Math.PI / 2; }
    for (let i = 0; i < 9; i++) box(l, 0.05, 0.004, 0.05, [b, a, m][(i * 2 + Math.floor(i / 3)) % 3], -0.055 + (i % 3) * 0.055, c.top + 0.001, c.d / 2 - 0.055 + Math.floor(i / 3) * 0.055); corners(g, c.w, c.h, c.d, 0.018, m); return l; } },
};
const r0 = (c) => c.d / 2 - 0.006;

// A catch that holds the lid down and springs off it, hinged along its lower edge
export const springs = (g, f) => { (g.userData.free ||= []).push(f); };
const hollow = mat(0x1a1714);
export const hasp = (g, w, h, t, m, x, y, z, to = 2.5) => { const p = sub(g, x, y - h / 2, z); box(p, w, h, t, m, 0, h / 2, 0); box(p, w * 0.5, h * 0.55, 0.003, hollow, 0, h * 0.52, -t / 2, false); rod(p, 0.0032, 0.0032, w * 1.25, 6, hollow, 0, 0.001, 0, 'x'); springs(g, (k) => { p.rotation.x = k * to; }); return p; };

export function makeContainer(kind) {
  const c = KINDS[kind], g = new THREE.Group(), lid = c.make(g, c);
  // The lock plate sits on the front (on the door of a safe). Its own space runs from -1 to 1.
  const plate = sub(c.front ? lid : g, c.front ? c.w / 2 - 0.012 : 0, c.front ? c.ph || 0.24 : c.ph || Math.min((c.h + c.top) / 2, c.h - 0.005), (c.front ? 0.036 : c.d / 2) + 0.004 + (c.out ?? (['briefcase', 'suitcase'].includes(kind) ? 0.046 : 0)));
  plate.scale.setScalar(c.plate);
  // Straps, ribs and boards run across the front of some: the plate is mounted on a block that stands clear of them
  if (c.out === undefined && !['briefcase', 'suitcase'].includes(kind)) { const p = plate.getWorldPosition(V(0, 0, 0)), q = c.plate * 1.04, b = new THREE.Box3(); let z = p.z; g.updateMatrixWorld(true); g.traverse((o) => { if (!o.isMesh) return; b.setFromObject(o); if (b.min.x < p.x + q && b.max.x > p.x - q && b.min.y < p.y + q && b.max.y > p.y - q) z = Math.max(z, b.max.z + 0.002); }); const d = z - p.z; if (d > 0.001) { plate.position.z += d; box(plate.parent, c.plate * 1.9, c.plate * 1.9, d + 0.01, dark(), plate.position.x, plate.position.y, plate.position.z - d / 2 - 0.005); } }
  const hit = box(g, c.w + 0.02, c.h + c.top + 0.02, c.d + 0.1, new THREE.MeshBasicMaterial({ visible: false }), 0, (c.h + c.top) / 2, 0.03, false);
  hit.userData.boxhit = true;
  const n = (i, k) => (k > 1 ? i / (k - 1) - 0.5 : 0);
  return {
    kind, group: g, lid, plate, hit, sound: c.sound, size: V(c.w, c.h + c.top, c.d),
    // What holds it shut lets go first, one after the other or all at once; then the lid
    free(k) { const l = [...(g.userData.free || []), ...(lid.userData.free || [])], s = c.seq ?? 0.25, n = 1 + (l.length - 1) * s; this.freed = k; l.forEach((f, i) => f(Math.max(0, Math.min(1, k * n - i * s)))); }, catches: (g.userData.free || lid.userData.free || []).length,
    open(k) { if (k > 0 && (this.freed || 0) < 1) this.free(Math.min(1, Math.max(this.freed || 0, k * 5))); lid.userData.sway?.(k); if (c.front) lid.rotation.y = -k * c.turn; else lid.rotation.x = -k * c.turn; },
    // Where item i of k lies. A safe has a shelf.
    spot: (i, k) => (c.front ? V(n(i % 2, Math.min(k, 2)) * 0.13 * (c.w / 0.36), i < 2 ? c.shelf || 0.25 : c.low || 0.06, 0.03) : V(n(i, k) * (c.w - Math.min(0.13, c.w * 0.5)), c.floor || 0.022, (i % 2 ? 0.14 : -0.1) * c.d)),
    room: c.front ? 0.12 : Math.min(c.d * 0.62, (c.w - 0.03) / 1.6),
  };
}

// ---------- contents ----------
export const paper = (c = 0xb9ae90) => mat(c, { roughness: 1, side: THREE.DoubleSide, wear: { cell: 0.003, grain: 0.35 } });
export const ITEMS = {
  cash(g) { for (let i = 0; i < 4; i++) { const b = sub(g, (i % 2) * 0.008 - 0.004, 0.008 + i * 0.012, (i % 2) * 0.004); b.rotation.y = (i % 2) * 0.12 - 0.05; box(b, 0.12, 0.0105, 0.055, paper(0x6f8265), 0, 0, 0); box(b, 0.022, 0.0115, 0.0565, paper(0xc2a45c), 0, 0, 0, false); } },
  photo(g) { box(g, 0.1, 0.0015, 0.075, paper(0xc9c0a6), 0, 0.001, 0); box(g, 0.086, 0.001, 0.06, mat(0x3c3a36), 0, 0.0022, 0, false); box(g, 0.02, 0.001, 0.034, mat(0x8b8471), -0.015, 0.0028, 0.006, false); box(g, 0.014, 0.001, 0.028, mat(0x6d6758), 0.012, 0.0028, 0.01, false); },
  letter(g) { const a = box(g, 0.1, 0.001, 0.05, paper(), 0, 0.006, -0.024); a.rotation.x = -0.2; const b = box(g, 0.1, 0.001, 0.05, paper(), 0, 0.006, 0.024); b.rotation.x = 0.2; for (let i = 0; i < 5; i++) { const l = box(g, 0.07, 0.0006, 0.002, mat(0x3a3630), 0, 0.0112 - i * 0.0018, 0.008 + i * 0.008, false); l.rotation.x = 0.2; } },
  sealed(g) { box(g, 0.12, 0.004, 0.08, paper(0xc3b184), 0, 0.002, 0); slab(g, [[-0.058, -0.038], [0.058, -0.038], [0, 0.012]], 0.001, paper(0xa8966a), { plane: 'xz', bevel: 0, at: [0, 0.0045, 0] }); cyl(g, 0.011, 0.012, 0.004, 9, mat(0x8a1f1c, { roughness: 0.35 }), 0, 0.007, 0.01); },
  watch(g) { const b = brass(); cyl(g, 0.026, 0.026, 0.01, 16, b, 0, 0.005, 0); cyl(g, 0.022, 0.022, 0.001, 16, paper(0xd8cfb4), 0, 0.011, 0, false); box(g, 0.002, 0.001, 0.016, dark(), 0, 0.012, -0.006, false); box(g, 0.011, 0.001, 0.002, dark(), 0.005, 0.012, 0, false); add(g, new THREE.TorusGeometry(0.007, 0.0018, 5, 10), b, 0, 0.005, -0.032).rotation.x = Math.PI / 2; for (let i = 0; i < 9; i++) add(g, new THREE.TorusGeometry(0.0038, 0.0012, 4, 7), b, 0.008 + i * 0.006, 0.0025, -0.038 + Math.sin(i) * 0.006).rotation.x = Math.PI / 2; },
  key(g) { const m = metal(0xb09355, 0.35, { rust: 0 }); add(g, new THREE.TorusGeometry(0.01, 0.003, 6, 12), m, -0.022, 0.004, 0).rotation.x = Math.PI / 2; box(g, 0.042, 0.003, 0.006, m, 0.01, 0.004, 0); for (const x of [0.014, 0.021, 0.028]) box(g, 0.004, 0.003, 0.005, m, x, 0.004, 0.005); box(g, 0.03, 0.001, 0.018, paper(), -0.046, 0.002, 0.008).rotation.y = 0.4; },
  ring(g) { add(g, new THREE.TorusGeometry(0.0105, 0.0022, 6, 18), metal(0xc79b3c, 0.25, { rust: 0 }), 0, 0.006, 0).rotation.x = 1.25; box(g, 0.05, 0.004, 0.05, cloth(0x1f2b4d), 0, 0.002, 0); },
  necklace(g) { const b = brass(), s = mat(0x7a1420, { roughness: 0.15, emissive: 0x2a0408 }); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, x = Math.cos(a) * 0.048, z = Math.sin(a) * 0.034; add(g, new THREE.SphereGeometry(0.0026, 5, 4), b, x, 0.004, z); if (i > 2 && i < 10) add(g, new THREE.OctahedronGeometry(i === 6 ? 0.009 : 0.0055), s, x * 1.1, 0.006, z * 1.15 + 0.003); } },
  tape(g) { box(g, 0.1, 0.011, 0.063, mat(0x26282b), 0, 0.006, 0); box(g, 0.084, 0.0008, 0.034, paper(0xc8b98a), 0, 0.012, -0.007, false); for (const s of [-1, 1]) cyl(g, 0.0075, 0.0075, 0.001, 8, mat(0xd6cfbb), s * 0.021, 0.0128, -0.004, false); box(g, 0.05, 0.001, 0.0025, mat(0x3a3630), 0, 0.0128, -0.018, false); },
  coins(g) { const m = metal(0xc0963a, 0.3, { rust: 0 }); for (let i = 0; i < 11; i++) cyl(g, 0.0125, 0.0125, 0.0024, 12, m, (i % 4) * 0.021 - 0.03 + Math.floor(i / 4) * 0.009, 0.0014 + Math.floor(i / 4) * 0.0025, ((i * 7) % 3) * 0.016 - 0.014); },
  doc(g) { for (let i = 0; i < 4; i++) { const p = box(g, 0.1, 0.0012, 0.135, paper(0xb0a88e - i * 0x020202), i * 0.002, 0.001 + i * 0.0015, i * 0.001); p.rotation.y = i * 0.03; } for (let i = 0; i < 9; i++) box(g, i % 4 === 3 ? 0.04 : 0.076, 0.0006, 0.0025, mat(0x3a3630), i % 4 === 3 ? -0.016 : 0.004, 0.0068, -0.05 + i * 0.011, false); box(g, 0.03, 0.0008, 0.016, mat(0x8a1f1c), 0.026, 0.0068, 0.056, false).rotation.y = 0.2; },
  smallbox(g) { const m = wood(0x3b2213), b = brass(); box(g, 0.075, 0.045, 0.06, m, 0, 0.0225, 0); box(g, 0.077, 0.003, 0.062, b, 0, 0.032, 0); for (const s of [-1, 1]) box(g, 0.006, 0.046, 0.062, b, s * 0.03, 0.0225, 0); },
};
export function makeItem(item) {
  const g = new THREE.Group(); ITEMS[item.m](g, item.c ?? undefined, item);
  const b = new THREE.Box3().setFromObject(g, true), mid = b.getCenter(V(0, 0, 0)), size = b.getSize(V(0, 0, 0)); for (const o of g.children) { o.position.x -= mid.x; o.position.y -= b.min.y; o.position.z -= mid.z; } bake(g); // it lies on the ground, in the middle
  g.userData.hit = box(g, size.x + 0.016, Math.max(0.03, size.y + 0.006), size.z + 0.016, new THREE.MeshBasicMaterial({ visible: false }), 0, size.y / 2, 0, false);
  g.userData.size = size; return g;
}

// ---------- mechanisms ----------
// Each is a controller for hands(): down/move/up, update, hint. Everything happens in the plate's own space, -1..1.
// A container has one, for as long as it is shut. It is built with the container and never replaced: wake() puts your
// hands on it, sleep() takes them off again, and what you see stays where it was.
const mute = new Proxy({}, { get: () => () => {} });
export class Mechanism {
  constructor(plate, o) { this.plate = plate; this.help = o.help; this.camera = o.rig?.camera; this.seed = Math.abs(o.seed || 1); this.sleep(); if (o.finish) this.wake(o); this.g = sub(plate); this.ray = new THREE.Raycaster(); this.base(); this.time = 0; }
  wake({ finish, sfx, help, rig }) { this.finish = finish; this.sfx = sfx || mute; this.help = help; if (rig) this.camera = rig.camera; this.live = true; if (this.over) setTimeout(() => this.finish('open'), 200); return this; }
  sleep() { if (this.live) this.up?.(); this.finish = () => {}; this.sfx = mute; this.live = false; }
  base() { const m = metal(0x4b5054, 0.55, { rust: 0.3 }); box(this.g, 2.1, 2.1, 0.12, m, 0, 0, -0.02); for (const a of [-1, 1]) for (const b of [-1, 1]) { rod(this.g, 0.09, 0.09, 0.06, 7, steel(), a * 0.92, b * 0.92, 0.06); } }
  at(e) { // pointer on the plate
    this.ray.setFromCamera(new THREE.Vector2(e.nx, e.ny), this.camera); this.plate.updateWorldMatrix(true, false);
    const r = this.ray.ray.clone().applyMatrix4(this.plate.matrixWorld.clone().invert()), k = (0.1 - r.origin.z) / r.direction.z; return r.at(k, V(0, 0, 0));
  }
  solved() { if (this.over) return; this.over = true; this.sfx.unlock(); setTimeout(() => this.finish('open'), 650); }
  update(dt) { this.time += dt; }
  dispose() { this.sleep(); }
}
export const arcShape = (r, R, a0, a1) => { const s = new THREE.Shape(); s.absarc(0, 0, R, a0, a1, false); s.absarc(0, 0, r, a1, a0, true); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 28 }); };

// Rings with a gap each. Turning one drags the next one in, the other way. Line the gaps up under the arrow.
export class Rings extends Mechanism {
  constructor(plate, o) {
    super(plate, o); this.n = o.hard ? 4 : 3; this.steps = 12; const T = (0.9 - 0.2) / this.n, tint = [0xa8884a, 0x7f868b, 0x8a4f33, 0xa8884a];
    this.rings = Array.from({ length: this.n }, (_, i) => { const R = 0.9 - i * T, r = R - T + 0.03, g = sub(this.g, 0, 0, 0.06); add(g, arcShape(r, R, Math.PI / 2 + 0.17 + i * 0.05, Math.PI * 2.5 - 0.17 - i * 0.05), metal(tint[i], 0.4, { rust: 0.15 })); for (let k = 1; k < 6; k++) { const a = Math.PI / 2 + k * Math.PI / 3; rod(g, 0.028, 0.028, 0.04, 6, dark(), Math.cos(a) * (r + R) / 2, Math.sin(a) * (r + R) / 2, 0.11); } const lamp = add(g, new THREE.SphereGeometry(0.04, 6, 5), new THREE.MeshBasicMaterial({ color: 0x6dff5a }), 0, -(r + R) / 2, 0.13, false); lamp.visible = false; return { g, r, R, lamp, p: 0, show: 0 }; });
    slab(this.g, [[-0.09, 1.06], [0.09, 1.06], [0, 0.93]], 0.05, mat(0xe0a51c, { emissive: 0x6a4700 }), { at: [0, 0, 0.1], bevel: 0 }); this.bolt = box(this.g, 0.13, 0.5, 0.05, metal(0xb7bcc0, 0.3, { rust: 0 }), 0, 1.28, 0.1); rod(this.g, 0.17, 0.17, 0.1, 12, dark(), 0, 0, 0.07);
    for (let k = 0; k < 9; k++) this.turn(k % this.n, 1 + ((k * 5 + (o.seed || 0)) % 7)); if (this.rings.every((r) => !r.p)) this.turn(0, 3); this.rings.forEach((r) => (r.show = r.p));
  }
  turn(i, d) { const r = this.rings, m = (x) => ((x % this.steps) + this.steps) % this.steps; r[i].p = m(r[i].p + d); r[i].show += d; if (r[i + 1]) { r[i + 1].p = m(r[i + 1].p - d); r[i + 1].show -= d; } }
  down(e) { const p = this.at(e), d = Math.hypot(p.x, p.y); this.hold = this.rings.findIndex((r) => d <= r.R + 0.03 && d > r.r - 0.03); this.a = Math.atan2(p.y, p.x); this.acc = 0; }
  move(e) {
    if (this.over || this.hold === undefined || this.hold < 0) return;
    const p = this.at(e), a = Math.atan2(p.y, p.x); let d = a - this.a; if (d > Math.PI) d -= 6.283; if (d < -Math.PI) d += 6.283; this.a = a; this.acc += d;
    const step = 6.283 / this.steps; while (Math.abs(this.acc) >= step * 0.75) { const s = Math.sign(this.acc); this.acc -= s * step; this.#step(this.hold, s); }
  }
  #step(i, s) { const was = this.home(); this.turn(i, s); this.home() > was ? this.sfx.tumbler(this.home()) : this.sfx.ratchet(); }
  wheel(e) { const p = this.at(e), d = Math.hypot(p.x, p.y), i = this.rings.findIndex((r) => d <= r.R && d > r.r); if (i >= 0 && !this.over) this.#step(i, e.delta > 0 ? -1 : 1); }
  up() { this.hold = -1; if (this.home() === this.n) this.solved(); }
  home() { return this.rings.filter((r) => r.p === 0).length; }
  update(dt) { super.update(dt); const k = Math.min(1, dt * 16); for (const r of this.rings) { r.v = (r.v ?? r.show) + (r.show - (r.v ?? r.show)) * k; r.g.rotation.z = r.v * 6.283 / this.steps; r.lamp.visible = !!this.help && r.p === 0; } if (this.over) this.bolt.position.y += (0.42 - this.bolt.position.y) * Math.min(1, dt * 9); if (this.hold < 0 && !this.over && this.home() === this.n) this.solved(); }
  next() { const i = this.rings.findIndex((r) => r.p); return i < 0 ? null : { i, d: this.rings[i].p > this.steps / 2 ? 1 : -1 }; } // outermost first always works
}
// A needle on a spring. Press while it is over the amber band; each of four catches needs a better ear.
export class Sweep extends Mechanism {
  constructor(plate, o) {
    super(plate, o); this.done = 0; this.need = o.hard ? 5 : 4; const face = add(this.g, arcShape(0.02, 1.36, 0.72, Math.PI - 0.72), mat(0xb9ae90), 0, -0.52, 0.04); face.scale.z = 0.4;
    for (let i = 0; i <= 10; i++) { const a = 0.78 + (i / 10) * (Math.PI - 1.56); box(this.g, 0.02, i % 5 ? 0.07 : 0.13, 0.02, dark(), Math.cos(a) * 1.27, Math.sin(a) * 1.27 - 0.52, 0.1, false).rotation.z = a - Math.PI / 2; }
    this.band = sub(this.g, 0, -0.52, 0.095); this.needle = sub(this.g, 0, -0.52, 0.14); box(this.needle, 0.035, 1.3, 0.025, mat(0xa3281c), 0, 0.6, 0); rod(this.g, 0.13, 0.13, 0.16, 12, brass(), 0, -0.52, 0.12);
    this.pins = Array.from({ length: this.need }, (_, i) => { const x = (i - (this.need - 1) / 2) * 0.32; rod(this.g, 0.1, 0.1, 0.05, 10, dark(), x, -0.82, 0.05); return rod(this.g, 0.07, 0.07, 0.2, 10, brass(), x, -0.82, 0.16); }); this.place();
  }
  place() { this.width = (0.34 - this.done * 0.045) * (this.help ? 1.45 : 1); this.mid = 0.95 + this.width / 2 + Math.abs(Math.sin((this.done + 1) * 2.4 + this.seed + (this.slips || 0))) * (Math.PI - 1.9 - this.width); this.band.clear(); const m = add(this.band, arcShape(0.95, 1.2, this.mid - this.width / 2, this.mid + this.width / 2), mat(0xd9901a, { emissive: 0x6a3d00 }), 0, 0, 0, false); m.scale.z = 0.25; }
  get angle() { return Math.PI / 2 + Math.sin(this.phase || 0) * (Math.PI / 2 - 0.8); }
  down() {
    if (this.over || this.time < (this.rest || 0)) return;
    if (Math.abs(this.angle - this.mid) < this.width / 2 + 0.025) { this.sfx.tumbler(this.done); this.done++; if (this.done === this.need) this.solved(); else this.place(); } else { this.sfx.slip(); this.slips = (this.slips || 0) + 1; this.done = Math.max(0, this.done - 1); this.rest = this.time + 0.45; }
  }
  update(dt) { super.update(dt); if (this.live && !this.over && this.time > (this.rest || 0)) this.phase = (this.phase || 0) + dt * (1.25 + this.done * 0.28); this.needle.rotation.z = this.angle - Math.PI / 2; this.pins.forEach((p, i) => { p.position.z += ((i < this.done ? 0.05 : 0.16) - p.position.z) * Math.min(1, dt * 14); }); }
}
// Nine pegs that share springs: pressing one moves its neighbours too. All of them want to be in.
export class Cells extends Mechanism {
  constructor(plate, o) {
    super(plate, o); this.m = 0; this.pegs = Array.from({ length: 9 }, (_, i) => { const x = (i % 3 - 1) * 0.58, y = (1 - Math.floor(i / 3)) * 0.58; rod(this.g, 0.25, 0.25, 0.05, 12, dark(), x, y, 0.05); const p = sub(this.g, x, y, 0.1); rod(p, 0.19, 0.2, 0.26, 12, brass(), 0, 0, 0); this.shape(p, i); const l = add(p, new THREE.TorusGeometry(0.15, 0.022, 5, 14), new THREE.MeshBasicMaterial({ color: 0x6dff5a }), 0, 0, 0.14, false); l.visible = false; const out = add(p, new THREE.TorusGeometry(0.19, 0.03, 5, 16), new THREE.MeshBasicMaterial({ color: 0xe08a1a }), 0, 0, 0.1, false); return { p, l, out }; });
    const seed = (o.seed || 1) * 37; for (let k = 0; k < (o.hard ? 6 : 4); k++) this.m ^= Cells.mask((seed + k * (4 + (seed % 2))) % 9); if (!this.m) this.m = Cells.mask(4);
  }
  shape(p, i) { const m = dark(), n = [0, 3, 4][i % 3]; if (n) rod(p, 0.07, 0.07, 0.01, n, m, 0, 0, 0.134); else box(p, 0.12, 0.03, 0.01, m, 0, 0, 0.134, false); }
  static mask(i) { const x = i % 3, y = Math.floor(i / 3); return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].reduce((b, [a, c]) => (x + a >= 0 && x + a < 3 && y + c >= 0 && y + c < 3 ? b | (1 << (x + a + (y + c) * 3)) : b), 0); }
  static solve(m) { let best = null; for (let s = 0; s < 512; s++) { let v = m; const list = []; for (let i = 0; i < 9; i++) if (s & (1 << i)) { v ^= Cells.mask(i); list.push(i); } if (!v && (!best || list.length < best.length)) best = list; } return best; }
  down(e) { const p = this.at(e), x = Math.round(p.x / 0.58) + 1, y = 1 - Math.round(p.y / 0.58); if (x >= 0 && x < 3 && y >= 0 && y < 3) this.press(x + y * 3); }
  press(i) { if (this.over) return; const was = this.m; this.m ^= Cells.mask(i); this.pegs[i].kick = 1; const count = (v) => v.toString(2).replace(/0/g, '').length; count(this.m) < count(was) ? this.sfx.tumbler(9 - count(this.m)) : this.sfx.click(); if (!this.m) this.solved(); }
  update(dt) { super.update(dt); const hint = this.help && !this.over ? Cells.solve(this.m)?.[0] : -1; this.pegs.forEach((q, i) => { q.kick = Math.max(0, (q.kick || 0) - dt * 6); const z = (this.m & (1 << i) ? 0.2 : 0.02) - q.kick * 0.06; q.p.position.z += (z - q.p.position.z) * Math.min(1, dt * 16); q.l.visible = hint === i; q.out.visible = !!(this.m & (1 << i)); }); }
}
// The plate after n of three blows: it bends a little more each time, and it is the same plate all along
export function bend(plate, n) { const r = (plate.userData.rest ||= { p: plate.position.clone(), r: plate.rotation.clone() }), k = n / 3; plate.position.copy(r.p); plate.position.y -= 0.008 * k; plate.rotation.set(r.r.x + 0.16 * k, r.r.y, r.r.z - 0.34 * k); }
// The blunt way. Hold to draw the hammer back, let go to strike. Three blows, straight at whatever lock is on there.
export class Force {
  constructor(plate, { finish, sfx, help }) {
    Object.assign(this, { plate, finish, sfx, help, left: 3, ruin: 0, k: 0, time: 0, bits: [] }); bend(plate, 0); const r = plate.userData.rest; this.g = sub(plate.parent, r.p.x, r.p.y, r.p.z); this.g.rotation.copy(r.r); this.g.scale.copy(plate.scale);
    this.gauge = sub(this.g, 0, -2.4, 0.3); box(this.gauge, 2, 0.42, 0.06, metal(0x3a3e42, 0.55, { rust: 0.3 }), 0, 0, -0.04); [[0xa, 0x6b7074, 0.8, -0.55], [0xb, 0xd9901a, 0.7, 0.2], [0xc, 0xa3281c, 0.3, 0.7]].forEach(([, c, w, x]) => box(this.gauge, w, 0.18, 0.03, mat(c, { emissive: c, emissiveIntensity: 0.15 }), x, -0.06, 0, false));
    this.seals = [-0.2, 0, 0.2].map((x) => rod(this.gauge, 0.05, 0.05, 0.05, 6, brass(), x, 0.13, 0.01)); this.mark = box(this.gauge, 0.05, 0.3, 0.05, mat(0xefe6cf), -0.92, -0.06, 0.03, false);
    this.hammer = sub(this.g, 0, 0.1, 1.6); rod(this.hammer, 0.16, 0.16, 0.5, 10, steel(), 0, 0, 0); const h = box(this.hammer, 0.12, 1.6, 0.14, wood(0x6a4021), 0.05, -0.86, 0.05); h.rotation.z = 0.05;
  }
  settle() { bend(this.plate, 3 - this.left); }
  down() { if (!this.over && !this.swing) { this.pull = 0; } }
  up() { if (this.pull === undefined || this.over) return; this.pull = undefined; this.swing = 1; this.hitAt = this.k; }
  strike() {
    const k = this.hitAt; if (k < 0.43) { this.sfx.clunk(); return; }
    const s = this.seals[3 - this.left], x = [-0.5, 0, 0.5][3 - this.left]; this.left--; s.visible = false; this.sfx.smash(k); bend(this.plate, 3 - this.left); if (k > 0.82) this.ruin++;
    for (let i = 0; i < 9; i++) { const b = box(this.g, 0.1, 0.07, 0.04, steel(), x, 0.1, 0.4, false); b.userData.v = V(Math.random() * 2 - 1, Math.random() * 2, 1 + Math.random() * 1.5); this.bits.push(b); }
    if (!this.left) { this.over = true; setTimeout(() => this.finish(this.ruin > (this.help ? 1 : 0) ? 'ruined' : 'forced'), 700); }
  }
  update(dt) {
    this.time += dt; this.gauge.position.y += ((this.over ? -2.4 : -1.28) - this.gauge.position.y) * Math.min(1, dt * 9);
    if (this.pull !== undefined) { this.pull += dt * 0.9; const u = this.pull % 2; this.k = u > 1 ? 2 - u : u; } this.mark.position.x = -0.92 + this.k * 1.75; this.hammer.position.x = [-0.5, 0, 0.5][Math.min(2, 3 - this.left)];
    if (this.swing) { const was = this.swing; this.swing = Math.max(0, this.swing - dt * 6); this.hammer.position.z = 0.6 + (0.4 + this.hitAt * 1.5) * this.swing; if (was && !this.swing) { this.strike(); this.k = 0; } } else this.hammer.position.z += ((this.over ? 5 : 1.05 + this.k * 1.5) - this.hammer.position.z) * Math.min(1, dt * (this.over ? 3 : 14));
    for (const b of this.bits) { const v = b.userData.v; v.y -= dt * 9; b.position.addScaledVector(v, dt * 1.6); b.rotation.x += dt * 9; b.visible = b.position.y > -4; }
  }
  dispose() { this.g.removeFromParent(); }
}
// A keyhole, for the locks that only want the right key
export function keyPlate(plate) {
  const g = sub(plate), b = brass(); box(g, 1.7, 1.9, 0.1, metal(0x4b5054, 0.55, { rust: 0.3 }), 0, 0, -0.02); for (const s of [-1, 1]) rod(g, 0.09, 0.09, 0.05, 7, steel(), 0, s * 0.75, 0.05); rod(g, 0.52, 0.56, 0.08, 16, b, 0, 0, 0.06);
  const rotor = sub(g, 0, 0, 0.1); rod(rotor, 0.36, 0.36, 0.06, 14, steel(), 0, 0, 0); box(rotor, 0.1, 0.5, 0.02, dark(), 0, 0, 0.035, false); return { g, rotor };
}
