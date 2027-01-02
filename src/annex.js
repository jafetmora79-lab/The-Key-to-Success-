// The room next door: the production line along the north wall, electronics bench to the east, vehicle bench to the south.
// In metres, like the apartment. Only drawn while you are in it.
import * as THREE from '../vendor/three.module.js';
import { box, cyl, rod, add, mat, metal, painted, slab, pipe, bake, sign, unseen, contactShadows, instanced } from './build.js';
import { wallGeometry, keyMaterial, plasticMaterial } from './keys.js';
import { typeById } from './keytypes.js';
import { KEY } from './dims.js';
import { GAP } from './apartment.js';
import * as line from './line.js';
import { lamp, chatter, drawer, tremble } from './life.js';
import { damp } from './rig.js';

const W0 = 2.25, W1 = 6.05, N = -1.8, S = 1.75, H = 2.5, V = (x, y, z) => new THREE.Vector3(x, y, z);
const live = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.live = true; p.add(g); return g; };
const glow = (c) => new THREE.MeshBasicMaterial({ color: c });
const DECKS = [0.82, 1.5], LZ = -1.46; // heights of the two decks, and how far from you they are
export const ELEC = { x: 5.72, y: 0.84, z: -0.1 }, AUTO = { x: 3.75, y: 0.84, z: 1.42 }, VAULT = { x: 5.5, z: 1.28 };
const steel = () => metal(0x7d8387, 0.45, { rust: 0.15 }), dark = () => painted(0x24282c, 0x5d6266, { chip: 0.3, rust: 0.2, cell: 0.004 }), paint = (c) => painted(c, 0x7b8084, { chip: 0.35, rust: 0.2, cell: 0.004 }), black = () => mat(0x141618, { roughness: 0.7 });
const glass = () => new THREE.MeshStandardMaterial({ color: 0xbfe3e0, transparent: true, opacity: 0.16, roughness: 0.08, depthWrite: false });

function shell(g) {
  const f = new THREE.Group(); g.add(f);
  const c = mat(0x565a58, { roughness: 0.95, wear: { cell: 0.012, grain: 0.9, chip: 0.25, under: 0x3b3c39, rust: 0.08 } }), band = mat(0x39483f, { roughness: 0.9, wear: { cell: 0.01, grain: 0.8, chip: 0.3, under: 0x4b4e4d } }), X = (W0 + W1) / 2, L = W1 - W0, D = S - N;
  for (const [w, h, d, x, y, z] of [[L, H, 0.1, X, H / 2, N - 0.05], [L, H, 0.1, X, H / 2, S + 0.05], [0.1, H, D, W1 + 0.05, H / 2, (N + S) / 2]]) box(f, w, h, d, c, x, y, z);
  for (const [a, b] of [[N, GAP.z0], [GAP.z1, S]]) box(f, 0.02, H, b - a, c, W0 + 0.01, H / 2, (a + b) / 2); box(f, 0.02, H - GAP.h, GAP.z1 - GAP.z0, c, W0 + 0.01, (H + GAP.h) / 2, (GAP.z0 + GAP.z1) / 2);
  box(f, L, 0.95, 0.012, band, X, 0.475, N + 0.006); box(f, L, 0.95, 0.012, band, X, 0.475, S - 0.006); box(f, 0.012, 0.95, D, band, W1 - 0.006, 0.475, (N + S) / 2);
  box(f, L + 0.2, 0.06, D, mat(0x3b3e40, { roughness: 0.95, wear: { cell: 0.02, grain: 0.8 } }), X - 0.1, -0.03, (N + S) / 2); box(f, L, 0.06, D, mat(0x2f3236), X, H + 0.03, (N + S) / 2);
  const yellow = mat(0xa8821e, { wear: { cell: 0.006, grain: 0.8, chip: 0.4, under: 0x3b3e40 } }); box(f, 3.4, 0.003, 0.05, yellow, X, 0.002, -0.98);
  const iron = painted(0x3b3f40, 0x4a3628, { chip: 0.5, rust: 0.6, cell: 0.004 }); pipe(f, [W0, H - 0.1, 0.9], [W1, H - 0.1, 0.9], 0.035, iron); pipe(f, [W0, H - 0.16, 1.02], [W1, H - 0.16, 1.02], 0.02, iron);
  for (const x of [3.1, 5.0]) { box(f, 1.1, 0.05, 0.1, dark(), x, H - 0.22, -0.55); rod(f, 0.016, 0.016, 1, 8, glow(0xfff2d6), x, H - 0.255, -0.55, 'x'); for (const s of [-1, 1]) pipe(f, [x + s * 0.4, H - 0.2, -0.55], [x + s * 0.4, H, -0.55], 0.004, iron, 4); }
  // What the last tenant left
  box(f, 0.5, 0.36, 0.4, mat(0x8a6238, { wear: { cell: 0.006, grain: 0.7 } }), 2.62, 0.18, 1.45); box(f, 0.4, 0.28, 0.34, mat(0x7a5530, { wear: { cell: 0.006, grain: 0.7 } }), 2.66, 0.5, 1.46).rotation.y = 0.2;
  sign(f, 0.5, 0.2, [['MIND THE', 0.42], ['MACHINES', 0.48]], { bg: '#b58a1e', fg: '#16130c' }, 4.6, 1.3, S - 0.02).rotation.y = Math.PI;
  bake(f);
}
function bench(g, x, y, z, w, d, turn = 0) {
  const o = new THREE.Group(); o.position.set(x, 0, z); o.rotation.y = turn; g.add(o); box(o, w, 0.045, d, metal(0x565b5e, 0.5, { rust: 0.25 }), 0, y - 0.0225, 0); const c = dark();
  for (const a of [-1, 1]) for (const b of [-1, 1]) box(o, 0.05, y - 0.04, 0.05, c, a * (w / 2 - 0.05), (y - 0.04) / 2, b * (d / 2 - 0.05)); box(o, w - 0.1, 0.03, d - 0.12, c, 0, 0.18, 0); return o;
}
const lampPost = (p, x, y, z) => { const l = live(p, x, y, z); cyl(l, 0.006, 0.006, 0.1, 6, steel(), 0, 0.05, 0); const m = ['0x6dff5a', '0xffb52e', '0xff4a30'].map((c, i) => add(l, new THREE.CylinderGeometry(0.014, 0.014, 0.022, 8), glow(+c), 0, 0.11 + i * 0.024, 0, false)); return (on) => m.forEach((q, i) => { q.material.color.set(i === on ? [0x6dff5a, 0xffb52e, 0xff4a30][i] : 0x1b2018); }); };

// One duplicating machine. set(k): progress through a key, 0..1. Two looks: open and hand-built, or enclosed.
function cutter(p, auto) {
  const g = live(p), body = paint(auto ? 0x2f5d73 : 0x4d5a42), b = new THREE.Group(); g.add(b);
  slab(b, [[-0.19, 0], [0.19, 0], [0.19, 0.1], [0.14, 0.14], [-0.19, 0.14]], 0.62, body, { plane: 'zy', bevel: 0.008, at: [0, 0.01, 0] }); box(b, 0.62, 0.2, 0.15, body, 0, 0.24, -0.11); rod(b, 0.055, 0.055, 0.2, 14, body, -0.12, 0.36, -0.11, 'x'); for (let i = 0; i < 5; i++) rod(b, 0.057, 0.057, 0.005, 14, black(), -0.19 + i * 0.035, 0.36, -0.11, 'x');
  box(b, 0.13, 0.07, 0.02, black(), 0.2, 0.07, 0.19); for (const [x, c] of [[0.17, 0xb8433b], [0.2, 0x3f9a4a], [0.23, 0xc79a2e]]) cyl(b, 0.01, 0.01, 0.012, 8, mat(c), x, 0.07, 0.203).rotation.x = Math.PI / 2;
  sign(b, 0.2, 0.04, [[auto ? 'TWINCUT AUTO' : 'TWINCUT SEMI', 0.8]], { bg: '#c9bf9d', fg: '#1c2a30' }, -0.14, 0.07, 0.1995).userData.keep = true;
  const wheels = (auto ? [-0.08, 0.1] : [0.06]).map((x) => { const w = live(g, x, 0.215, -0.005); rod(w, 0.045, 0.045, 0.006, 24, metal(0xc0c5c9, 0.3), 0, 0, 0, 'x'); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; box(w, 0.007, 0.01, 0.006, black(), 0, Math.cos(a) * 0.041, Math.sin(a) * 0.041, false); } rod(w, 0.009, 0.009, 0.1, 8, steel(), 0, 0, 0, 'x'); return w; });
  const slide = live(g, 0, 0.16, 0.085); box(slide, auto ? 0.34 : 0.2, 0.02, 0.09, steel(), 0, 0, 0); for (const x of auto ? [-0.08, 0.1] : [0.06]) { box(slide, 0.03, 0.03, 0.05, mat(0xb8433b), x - 0.04, 0.025, 0); } box(b, 0.56, 0.012, 0.012, steel(), 0, 0.155, 0.06); box(b, 0.56, 0.012, 0.012, steel(), 0, 0.155, 0.11);
  const lever = auto ? null : live(g, 0.33, 0.2, 0.06); if (lever) { pipe(lever, [0, 0, 0], [0.03, 0.14, 0.05], 0.007, steel()); add(lever, new THREE.SphereGeometry(0.016, 10, 8), black(), 0.03, 0.145, 0.052); }
  if (auto) { const q = add(g, new THREE.BoxGeometry(0.6, 0.2, 0.21), glass(), 0, 0.25, 0.075, false); q.userData.keep = true; for (const x of [-0.3, 0.3]) box(b, 0.012, 0.21, 0.22, steel(), x, 0.245, 0.07); box(b, 0.62, 0.014, 0.22, steel(), 0, 0.355, 0.07); }
  bake(b); const lamp = lampPost(g, -0.27, 0.34, -0.1), sparks = Array.from({ length: 7 }, () => { const s = add(g, new THREE.BoxGeometry(0.004, 0.004, 0.004), glow(0xffd680), 0, 0, 0, false); s.visible = false; return { s, v: V(0, 0, 0), t: 0 }; }); let run = 0, still = null;
  return { g, lamp, update(dt, t, on, k) {
    run = damp(run, on ? 1 : 0, 3, dt); still ||= g.position.clone(); tremble(g, still, run, t, 0.0007); for (const w of wheels) w.rotation.x += dt * 34 * run; slide.position.x = on ? Math.sin(k * Math.PI * 2) * 0.05 : slide.position.x * (1 - dt * 3); if (lever) lever.rotation.x = on ? Math.sin(k * Math.PI * 2) * 0.25 : 0;
    for (const p2 of sparks) { p2.t -= dt; if (p2.t <= 0) { p2.s.visible = on; if (!on) continue; const w = wheels[Math.floor(Math.random() * wheels.length)].position; p2.s.position.set(w.x, w.y - 0.03, 0.04); p2.v.set((Math.random() - 0.5) * 0.3, Math.random() * 0.3, 0.25 + Math.random() * 0.3); p2.t = 0.1 + Math.random() * 0.25; } p2.v.y -= dt * 2; p2.s.position.addScaledVector(p2.v, dt); }
  } };
}
function feeder(p) { const g = live(p), b = new THREE.Group(); g.add(b); box(b, 0.24, 0.16, 0.26, paint(0x6a5a30), 0, 0.08, 0); slab(b, [[-0.05, 0.16], [0.05, 0.16], [0.12, 0.42], [-0.12, 0.42]], 0.18, steel(), { bevel: 0.004 }); box(b, 0.12, 0.05, 0.03, black(), 0, 0.1, 0.14); bake(b); const key = wallGeometry(typeById('larch')), heap = instanced(g, key, keyMaterial('nickel'), Array.from({ length: 16 }, (_, i) => ({ p: [(i % 4 - 1.5) * 0.045, 0.41 + Math.floor(i / 8) * 0.012, (i % 3 - 1) * 0.045], r: [1.4 + i, i * 2.1, i * 0.7], s: KEY * 0.9 })), false); const drum = live(g, 0, 0.1, 0.16); rod(drum, 0.03, 0.03, 0.1, 6, steel(), 0, 0, 0, 'x'); for (let i = 0; i < 3; i++) box(drum, 0.1, 0.066, 0.006, dark(), 0, 0, 0).rotation.x = i * 1.047;
  // The hopper shakes, and every so often the drum turns a notch and lets one blank fall towards the jaws
  const drop = live(g), blank = new THREE.Mesh(key, keyMaterial('nickel')); blank.scale.setScalar(KEY * 0.9); drop.add(blank); drop.visible = false; let t = 0, run = 0;
  return { g, heap, update(dt, on) { run = damp(run, on ? 1 : 0, 4, dt); t += dt * (on ? 1 : 0); heap.position.set(Math.sin(t * 61) * 0.0016 * run, Math.abs(Math.sin(t * 47)) * 0.003 * run, 0); heap.rotation.y = Math.sin(t * 53) * 0.012 * run; const k = (t / 1.6) % 1, n = Math.floor(t / 1.6); drum.rotation.x = (n + Math.min(1, k * 4)) * 1.047; drop.visible = on && k > 0.12 && k < 0.5; const f = (k - 0.12) / 0.38; drop.position.set(0.02 + f * 0.17, 0.1 - f * f * 0.06, 0.17); drop.rotation.set(-1.2, 0, f * 2.4); } }; }
function finisher(p) { const g = live(p), b = new THREE.Group(); g.add(b); box(b, 0.36, 0.12, 0.34, paint(0x6b2f22), 0, 0.06, 0); for (const s of [-1, 1]) box(b, 0.03, 0.26, 0.2, paint(0x6b2f22), s * 0.165, 0.24, -0.05); box(b, 0.36, 0.04, 0.24, paint(0x6b2f22), 0, 0.37, -0.05); bake(b); const ws = [-0.07, 0.07].map((x) => { const w = live(g, x, 0.25, -0.03); rod(w, 0.065, 0.065, 0.05, 16, mat(0xcbb98d, { roughness: 1 }), 0, 0, 0, 'x'); rod(w, 0.012, 0.012, 0.14, 8, steel(), 0, 0, 0, 'x'); for (let i = 0; i < 5; i++) box(w, 0.052, 0.008, 0.008, mat(0x9a8a62), 0, Math.cos(i * 1.257) * 0.063, Math.sin(i * 1.257) * 0.063, false); return w; }); const post = lampPost(g, 0.15, 0.39, -0.1); let t = 0, run = 0, still = null;
  return { g, update(dt, on) { t += dt; run = damp(run, on ? 1 : 0, 3, dt); still ||= g.position.clone(); tremble(g, still, run, t, 0.0006); ws.forEach((w, i) => { w.rotation.x += dt * run * (i ? -26 : 26); w.position.y = 0.25 - run * (0.5 + 0.5 * Math.sin(t * 2.6 + i * 3.1)) * 0.03; }); post(on ? 0 : 1); } }; }
function packer(p) { const g = live(p), b = new THREE.Group(); g.add(b); box(b, 0.36, 0.1, 0.34, paint(0x3a444e), 0, 0.05, 0); for (const s of [-1, 1]) box(b, 0.03, 0.32, 0.05, steel(), s * 0.15, 0.25, -0.1); box(b, 0.33, 0.05, 0.08, paint(0x3a444e), 0, 0.4, -0.1); bake(b); const roll = live(g, 0, 0.47, -0.1); rod(roll, 0.05, 0.05, 0.16, 12, mat(0x9a7340), 0, 0, 0, 'x'); for (const a of [0, 2.1, 4.2]) box(roll, 0.162, 0.008, 0.008, dark(), 0, Math.cos(a) * 0.046, Math.sin(a) * 0.046, false); const ready = lamp(g, [0.016, 0.016, 0.006], 0.12, 0.4, -0.057, 0xffb52e, () => hit > 0); const head = live(g, 0, 0.32, -0.05); box(head, 0.24, 0.03, 0.16, mat(0xa83c28), 0, 0, 0); rod(head, 0.014, 0.014, 0.1, 8, steel(), 0, 0.05, -0.02, 'y'); const env = live(g, 0, 0.11, 0); box(env, 0.19, 0.012, 0.12, mat(0x9a7340), 0, 0, 0); let hit = 0; return { g, press() { hit = 1; }, update(dt) { hit = Math.max(0, hit - dt * 1.4); ready(); if (hit > 0.5) roll.rotation.x += dt * 9; head.position.y = 0.32 - Math.sin(Math.PI * hit) * 0.18; env.position.x = hit > 0 && hit < 0.5 ? (0.5 - hit) * 0.5 : 0; env.visible = hit > 0.04; } }; }
function outTray(p) { const g = live(p), b = new THREE.Group(); g.add(b); box(b, 0.34, 0.01, 0.3, steel(), 0, 0.005, 0); for (const s of [-1, 1]) { box(b, 0.008, 0.06, 0.3, steel(), s * 0.17, 0.03, 0); box(b, 0.34, 0.06, 0.008, steel(), 0, 0.03, s * 0.15); } sign(b, 0.1, 0.03, [['OUT', 0.9]], { bg: '#c9bf9d', fg: '#1c2a30' }, 0, 0.035, 0.156); bake(b); const e = mat(0x9a7340, { roughness: 1, wear: { cell: 0.003, grain: 0.6 } }), list = Array.from({ length: 6 }, (_, i) => { const m = box(g, 0.2, 0.022, 0.13, e, (i % 2 - 0.5) * 0.03, 0.022 + i * 0.024, 0); m.rotation.y = (i * 7 % 5 - 2) * 0.08; return m; }); return { g, hit: box(g, 0.44, 0.34, 0.4, unseen, 0, 0.12, 0, false), set(n, dt = 0) { list.forEach((m, i) => { const on = i < n; if (on && !m.visible) m.userData.fall = m.userData.ever ? 1 : 0; m.visible = on; m.userData.ever = true; const f = (m.userData.fall = Math.max(0, (m.userData.fall || 0) - dt * 3)); m.position.y = 0.022 + i * 0.024 + f * f * 0.3; m.rotation.z = f * 0.3; }); } }; }
function belt(p) { const g = live(p), b = new THREE.Group(); g.add(b); box(b, 2.3, 0.03, 0.1, black(), 0, 0.035, 0); for (const s of [-1, 1]) box(b, 2.3, 0.05, 0.012, steel(), 0, 0.03, s * 0.058); bake(b); const rolls = Array.from({ length: 9 }, (_, i) => { const r = live(g, -1.1 + i * 0.275, 0.03, 0.066); rod(r, 0.015, 0.015, 0.006, 8, steel(), 0, 0, 0); box(r, 0.026, 0.005, 0.008, dark(), 0, 0, 0, false); return r; }), cleat = mat(0x3a3d40), cleats = Array.from({ length: 20 }, () => box(live(g), 0.008, 0.003, 0.096, cleat, 0, 0, 0, false).parent); let way = 0; const keys = Array.from({ length: 8 }, (_, i) => { const k = live(g); k.userData.at = i / 8; k.visible = false; return k; }); let mesh = null;
  return { g, dress(family) { if (mesh === family) return; mesh = family; const t = typeById(family), geo = wallGeometry(t); for (const k of keys) { k.clear(); const m = new THREE.Mesh(geo, keyMaterial(t.finish)); m.scale.setScalar(KEY * 1.15); m.rotation.x = -Math.PI / 2; k.add(m); if (geo.userData.plastic) { const q = new THREE.Mesh(geo.userData.plastic, plasticMaterial(t.plastic)); q.scale.copy(m.scale); q.rotation.copy(m.rotation); k.add(q); } } }, update(dt, on) { if (on) way = (way + dt * 0.055) % 1; cleats.forEach((c, i) => c.position.set(-1.12 + ((way + i / 20) % 1) * 2.24, 0.051, 0)); for (const r of rolls) r.rotation.z = -way * 2.24 / 0.015; for (const k of keys) { if (on) k.userData.at = (k.userData.at + dt * 0.055) % 1; k.visible = on; k.position.set(-1.1 + k.userData.at * 2.2, 0.056, 0); } } }; }
function restocker(p) { const g = live(p), c = paint(0x46543f); const b = new THREE.Group(); g.add(b); box(b, 0.42, 1.9, 0.42, c, 0, 0.95, 0); for (let r = 0; r < 6; r++) for (let k = 0; k < 2; k++) { box(b, 0.17, 0.22, 0.012, steel(), -0.095 + k * 0.19, 0.4 + r * 0.24, 0.215); box(b, 0.14, 0.05, 0.01, mat(0xa09274), -0.095 + k * 0.19, 0.46 + r * 0.24, 0.222, false); } box(b, 0.3, 0.12, 0.04, black(), 0, 0.17, 0.2); bake(b); const post = lampPost(g, 0.14, 1.9, 0.1), turned = live(g); turned.rotation.y = -Math.PI / 2; const d = drawer(turned, [0.3, 0.22, 0.17], steel(), (q) => { box(q, 0.012, 0.22, 0.17, steel(), 0, 0, 0); box(q, 0.01, 0.05, 0.14, mat(0xa09274), 0.007, 0.06, 0, false); }); let had = null, busy = 0;
  const run = [0, 1, 2, 3].map((i) => lamp(g, [0.03, 0.012, 0.004], -0.075 + i * 0.05, 0.17, 0.221, 0x6dff5a, (t) => busy > 0 ? Math.floor(t * 8) % 4 === i : i === 0));
  // When a box of blanks has been bought, the lamps run and that family's drawer comes out
  return { g, update(dt, t, stock) { const ids = Object.keys(stock), i = had ? ids.findIndex((id) => stock[id] - (had[id] || 0) > 11) : -1; had = { ...stock }; if (i >= 0) { busy = 2; d.call(0.212, 0.4 + (i % 6) * 0.24, 0.095 - (Math.floor(i / 6) % 2) * 0.19); } busy -= dt; post(busy > 0 ? 1 : 0); d.run(dt); run.forEach((l) => l(t)); } }; }
function arm(p) { const rail = live(p), b = new THREE.Group(); rail.add(b); box(b, 2.7, 0.06, 0.08, paint(0xa8821e), 0, 0, 0); for (const x of [-1.2, 0, 1.2]) box(b, 0.05, 0.16, 0.05, dark(), x, 0.1, 0); bake(b); const car = live(rail, 0, -0.05, 0); box(car, 0.16, 0.07, 0.14, dark(), 0, 0, 0); const a = live(car, 0, -0.05, 0); rod(a, 0.035, 0.035, 0.08, 10, steel(), 0, 0, 0, 'x'); box(a, 0.05, 0.36, 0.05, paint(0xa8821e), 0, -0.18, 0); const e = live(a, 0, -0.36, 0); rod(e, 0.03, 0.03, 0.07, 10, steel(), 0, 0, 0, 'x'); box(e, 0.04, 0.26, 0.04, paint(0xa8821e), 0, -0.13, 0); const h = live(e, 0, -0.27, 0); box(h, 0.09, 0.03, 0.05, dark(), 0, 0, 0); const fingers = [-1, 1].map((s) => { const f = live(h, s * 0.035, -0.01, 0); box(f, 0.012, 0.08, 0.03, steel(), 0, -0.035, 0); return f; }), eye = lamp(car, [0.02, 0.02, 0.008], 0, 0, 0.073, 0x6dff5a, (t) => t % 3 < 2.8), held = live(h, 0, -0.1, 0); box(held, 0.1, 0.07, 0.012, mat(0x9a7340), 0, 0, 0); held.visible = false; let run = 0, t0 = 0, x0 = null;
  return { g: rail, update(dt, t, on) {
    // Out to one end, down, grip, lift, over to the other end, down, let go: one round every nine seconds
    run = damp(run, on ? 1 : 0, 2, dt); if (on) t0 += dt; const k = (t0 / 4.5) % 2, leg = k % 1, there = k < 1 ? 1 : -1, slide = Math.min(1, leg / 0.55), q = slide * slide * (3 - 2 * slide), x = -there * 1.1 + there * 2.2 * q, r = Math.sin(Math.PI * Math.max(0, Math.min(1, (leg - 0.55) / 0.42))) * run;
    const was = car.position.x; car.position.x = damp(was, on ? x : 0.2, on ? 14 : 2, dt); const v = dt ? (car.position.x - was) / dt : 0; x0 = damp(x0 ?? 0, v, 8, dt);
    a.rotation.x = -0.25 - r * 0.3; e.rotation.x = 0.5 + r * 0.42; a.rotation.z = Math.max(-0.16, Math.min(0.16, -x0 * 0.12)); car.position.y = -0.05 - r * 0.03; // the arm lags behind the carriage
    const full = on && ((k >= 0.77 && k < 1.77)); held.visible = full; fingers.forEach((f, i) => { f.rotation.z = (i ? 1 : -1) * (full ? -0.08 : 0.38 * run); }); eye(t);
  } }; }

// Workstations for hands-on electronics and vehicle work. Their tops are empty in the middle: that's where the job goes.
function electronics(g) {
  const o = bench(g, ELEC.x - 0.02, ELEC.y, ELEC.z, 1.7, 0.6, -Math.PI / 2), c = paint(0x3a444e);
  box(o, 0.62, 0.006, 0.4, mat(0x2b5a52, { roughness: 0.95, wear: { cell: 0.01, grain: 0.3 } }), 0, ELEC.y + 0.003, 0.06); for (let i = 1; i < 8; i++) box(o, 0.002, 0.0066, 0.4, mat(0x3c7268), -0.31 + i * 0.0775, ELEC.y + 0.003, 0.06, false);
  box(o, 1.6, 0.5, 0.02, c, 0, ELEC.y + 0.42, -0.28); for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) { box(o, 0.15, 0.075, 0.09, mat([0x9a3a28, 0x2f5d73, 0xb58a1e][r]), -0.68 + k * 0.17, ELEC.y + 0.28 + r * 0.14, -0.22); }
  box(o, 0.34, 0.22, 0.2, paint(0x8d8570), -0.56, ELEC.y + 0.11, -0.12); const scope = sign(o, 0.17, 0.12, [['', 1]], { bg: '#06230f', fg: '#6dff7c' }, -0.62, ELEC.y + 0.13, -0.017); scope.userData.keep = true; const trace = Array.from({ length: 30 }, (_, i) => box(live(o, -0.695 + i * 0.0052, ELEC.y + 0.13, -0.0155), 0.0046, 0.004, 0.001, glow(0x6dff7c), 0, 0, 0, false)); trace.forEach((m) => { m.userData.keep = true; }); for (let i = 0; i < 4; i++) rod(o, 0.011, 0.011, 0.012, 10, black(), -0.47 + (i % 2) * 0.04, ELEC.y + 0.16 - Math.floor(i / 2) * 0.05, -0.016);
  cyl(o, 0.03, 0.045, 0.02, 10, black(), 0.5, ELEC.y + 0.01, 0.02); rod(o, 0.008, 0.012, 0.16, 8, mat(0x2f5d73), 0.5, ELEC.y + 0.09, 0.03, 'y').rotation.x = 0.5; pipe(o, [0.74, ELEC.y, -0.2], [0.66, ELEC.y + 0.5, -0.1], 0.008, steel()); pipe(o, [0.66, ELEC.y + 0.5, -0.1], [0.3, ELEC.y + 0.62, 0.02], 0.008, steel()); cyl(o, 0.03, 0.08, 0.07, 12, paint(0xa83c28), 0.3, ELEC.y + 0.59, 0.02);
  const puffs = Array.from({ length: 4 }, () => box(live(o), 0.008, 0.008, 0.008, new THREE.MeshBasicMaterial({ color: 0x9aa3a0, transparent: true, opacity: 0.3, depthWrite: false }), 0, 0, 0, false)), hot = lamp(o, [0.01, 0.01, 0.004], 0.5, ELEC.y + 0.01, 0.066, 0xff6a30, (t) => t % 4 < 2.6); bake(o);
  // The trace wanders across the scope, and the iron smokes a little in its stand
  o.userData.life = (dt, t) => { const lead = (t * 22) % 34; trace.forEach((m, i) => { const beat = Math.exp(-(((i / 30 * 3 + t * 0.9) % 1 - 0.5) ** 2) * 90); m.position.y = Math.sin(i * 0.55 + t * 6) * 0.014 + beat * 0.03; m.material.color.setHex(i > lead && i < lead + 5 ? 0x0d4a1c : 0x6dff7c); }); puffs.forEach((m, i) => { const k = (t * 0.35 + i / 4) % 1; m.position.set(0.5 + Math.sin(k * 7 + i) * 0.012 * k, ELEC.y + 0.17 + k * 0.16, 0.07); m.scale.setScalar(0.5 + k * 1.3); m.material.opacity = 0.3 * (1 - k); }); hot(t); }; return o;
}
function automotive(g, pro) {
  const o = bench(g, AUTO.x, AUTO.y, AUTO.z, 1.9, 0.62, Math.PI);
  const rub = mat(0x4a5158, { roughness: 1, wear: { cell: 0.006, grain: 0.3 } }); box(o, 0.66, 0.008, 0.42, rub, 0, AUTO.y + 0.004, 0.06); for (let i = 0; i < 9; i++) box(o, 0.66, 0.0015, 0.004, mat(0x363c42), 0, AUTO.y + 0.0085, -0.12 + i * 0.045, false);
  box(o, 1.8, 0.62, 0.02, metal(0x4b5054, 0.55, { rust: 0.2 }), 0, AUTO.y + 0.42, -0.29); for (let i = 0; i < 6; i++) { const x = -0.78 + i * 0.1; rod(o, 0.011, 0.011, 0.07, 8, mat([0xb0452c, 0xc79a2e, 0x2f5d73][i % 3]), x, AUTO.y + 0.58, -0.26, 'y'); rod(o, 0.004, 0.004, 0.1, 6, steel(), x, AUTO.y + 0.5, -0.26, 'y'); }
  for (let r = 0; r < 2; r++) for (let k = 0; k < 5; k++) { box(o, 0.16, 0.05, 0.12, paint([0x3a444e, 0x5b2a20][r]), 0.1 + k * 0.17, AUTO.y + 0.24 + r * 0.16, -0.21); for (let q = 0; q < 3; q++) box(o, 0.03, 0.02, 0.05, mat([0x1b1d1f, 0x7a8084, 0x2f6f8f][(q + k) % 3]), 0.06 + k * 0.17 + q * 0.035, AUTO.y + 0.27 + r * 0.16, -0.2, false); }
  box(o, 0.3, 0.16, 0.18, paint(0x6a5a30), 0.68, AUTO.y + 0.08, -0.08); const lamps = [0, 1, 2].map((i) => lamp(o, [0.022, 0.022, 0.01], 0.6 + i * 0.07, AUTO.y + 0.11, 0.014, [0x6dff5a, 0xffb52e, 0xff4a30][i], (t) => { const k = t % 6; return i === 0 ? k > 2.4 : i === 1 ? k < 2.4 && chatter(4, 6)(t) : k < 0.25; })); sign(o, 0.18, 0.03, [['TEST SET', 0.85]], { bg: '#c9bf9d', fg: '#1c2a30' }, 0.68, AUTO.y + 0.045, 0.0125);
  if (pro) { const a = paint(0xa8821e); box(o, 0.05, 0.5, 0.05, a, -0.42, AUTO.y + 0.25, -0.2); box(o, 0.05, 0.05, 0.36, a, -0.42, AUTO.y + 0.49, -0.04); cyl(o, 0.03, 0.05, 0.06, 12, dark(), -0.42, AUTO.y + 0.45, 0.12); cyl(o, 0.04, 0.04, 0.004, 16, glass(), -0.42, AUTO.y + 0.415, 0.12, false); box(o, 0.24, 0.05, 0.2, steel(), -0.62, AUTO.y + 0.025, 0.06); }
  bake(o); o.userData.life = (dt, t) => lamps.forEach((l) => l(t)); return o;
}

export function makeAnnex(scene) {
  const g = new THREE.Group(); scene.add(g); g.visible = false; shell(g);
  const light = new THREE.PointLight(0xffe0b0, 0, 6, 1.1); light.position.set(4.1, 2.0, -0.1); scene.add(light);
  const parts = {}; let t = 0, have = '';
  const put = (id, make, x, y, z) => { const m = make(g); m.g.position.set(x, y, z); return (parts[id] = m); };
  const hits = { line: box(g, 3.2, 1.3, 0.7, unseen, 4.1, 1.1, LZ, false), elec: box(g, 0.7, 1.0, 1.7, unseen, ELEC.x, 1.1, ELEC.z, false), auto: box(g, 1.9, 1.0, 0.7, unseen, AUTO.x, 1.1, AUTO.z, false) };
  return {
    group: g, light, parts, hits, box: (id) => new THREE.Box3().setFromObject(parts[id].g || parts[id]),
    // Put in whatever has been bought since last time
    sync(tools) {
      const own = (id) => tools.includes(id), key = tools.filter((id) => ['semi', 'auto', 'feeder', 'finisher', 'packer', 'restock', 'assistant', 'line2', 'autobench', 'elecbench', 'assembly', 'fitout2'].includes(id)).join(); if (key === have) return; have = key;
      if ((own('semi') || own('auto')) && !parts.deck) { parts.deck = bench(g, 4.15, DECKS[0], LZ, 3.1, 0.6); put('tray', outTray, 5.45, DECKS[0], LZ + 0.08); contactShadows(g, [[4.15, 0.004, LZ, 3.3, 0.9]]); }
      if (own('auto') && !parts.auto) { parts.semi?.g.removeFromParent(); delete parts.semi; put('auto', (p) => cutter(p, true), 3.62, DECKS[0], LZ); put('belt', belt, 4.35, DECKS[0], LZ + 0.24); } else if (own('semi') && !own('auto') && !parts.semi) put('semi', (p) => cutter(p, false), 3.62, DECKS[0], LZ);
      if (own('feeder') && !parts.feeder) put('feeder', feeder, 3.08, DECKS[0], LZ); if (own('finisher') && !parts.finisher) put('finisher', finisher, 4.3, DECKS[0], LZ - 0.04); if (own('packer') && !parts.packer) put('packer', packer, 4.9, DECKS[0], LZ);
      if (own('restock') && !parts.restock) put('restock', restocker, 2.55, 0, LZ - 0.08); if (own('assistant') && !parts.assistant) put('assistant', arm, 4.15, H - 0.3, LZ + 0.42);
      if (own('line2') && !parts.line2) { const d = (parts.deck2 = new THREE.Group()); g.add(d); box(d, 2.5, 0.04, 0.5, metal(0x565b5e, 0.5), 4.15, DECKS[1] - 0.02, LZ - 0.04); for (const x of [2.95, 5.35]) for (const z of [-0.26, 0.18]) box(d, 0.04, DECKS[1], 0.04, dark(), x, DECKS[1] / 2, LZ + z); bake(d); put('line2', (p) => cutter(p, true), 3.5, DECKS[1], LZ - 0.04); put('feeder2', feeder, 4.15, DECKS[1], LZ - 0.04); put('belt2', belt, 4.15, DECKS[1], LZ + 0.16); parts.belt2.g.scale.x = 0.95; }
      if (own('autobench') && (!parts.autobench || own('assembly') !== parts.pro)) { parts.autobench?.removeFromParent(); parts.pro = own('assembly'); parts.autobench = automotive(g, parts.pro); }
      if (own('elecbench') && !parts.elecbench) parts.elecbench = electronics(g);
      if (own('fitout2') && !parts.fit) { const f = (parts.fit = new THREE.Group()); g.add(f); const p = metal(0x646a6f, 0.5, { rust: 0.05 }); for (let i = 0; i < 6; i++) box(f, 0.6, 1.0, 0.014, p, 2.56 + i * 0.63, 1.72, N + 0.01); box(f, 3.7, 0.004, 0.75, mat(0x22302c, { wear: { cell: 0.02, grain: 0.3 } }), 4.15, 0.003, -0.55); bake(f); }
    },
    update(dt, s, shown) {
      g.visible = shown; light.intensity = shown ? 5.5 : 0; if (!shown || !s) return; t += dt;
      const q = s.line.jobs, sp = line.speed(s), on = (i) => !!q[i] && q[i].cut && i < line.workers(s), k = (i) => (q[i] ? q[i].k / sp : 0);
      const m = parts.auto || parts.semi; m?.update(dt, t, on(0), k(0)); m?.lamp(on(0) ? 0 : q[0] ? 2 : 1); parts.line2?.update(dt, t, on(1), k(1)); parts.line2?.lamp(on(1) ? 0 : q[1] ? 2 : 1);
      parts.feeder?.update(dt, on(0)); parts.feeder2?.update(dt, on(1)); parts.finisher?.update(dt, on(0)); parts.packer?.update(dt); parts.assistant?.update(dt, t, on(0));
      if (q[0]) parts.belt?.dress(q[0].family); parts.belt?.update(dt, on(0)); if (q[1]) parts.belt2?.dress(q[1].family); parts.belt2?.update(dt, on(1)); parts.tray?.set(s.line.out.length, dt); parts.restock?.update(dt, t, s.stock); parts.autobench?.userData.life(dt, t); parts.elecbench?.userData.life(dt, t);
    },
  };
}
