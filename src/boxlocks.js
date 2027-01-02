// The mechanisms on the containers you buy, one sort for each: what you see and put your hands on. The rules are in puzzles.js.
// Everything works in the plate's own space, -1 to 1. All of it is made up.
import * as THREE from '../vendor/three.module.js';
import { mat, metal, painted, box, rod, slab, add, pipe } from './build.js';
import { Mechanism, Rings, arcShape, sub, brass, steel, dark, wood, leather, cloth } from './containers.js';
import { print, fill, disc, text } from './things.js';
import * as P from './puzzles.js';

const PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lamps = new Map(), lamp = (c) => { if (!lamps.has(c)) lamps.set(c, new THREE.MeshBasicMaterial({ color: c })); return lamps.get(c); };
const GREEN = 0x6dff5a, AMBER = 0xe08a1a, OFF = 0x33281c, RED = 0xc23a1e, BLUE = 0x4aa8ff, ALIKE = [0xe0662a, 0x4aa8ff, 0x8fdc4a, 0xe6c24a, 0xc86ae0];
const bulb = (g, x, y, z = 0.07, r = 0.045, c = OFF) => add(g, new THREE.SphereGeometry(r, 8, 6), lamp(c), x, y, z, false), gold = () => metal(0xb08a42, 0.3, { rust: 0 }), plane = (g, key, w, px, draw, x, y, z) => print(g, key, w, w, px, draw, x, y, z, 0, false);
const smooth = (a, b, dt, k = 14) => a + (b - a) * Math.min(1, dt * k), round = (g, r, h, m, x, y, z, n = 20) => rod(g, r, r, h, n, m, x, y, z);

// Little pictures nobody has a trademark on: each drawn on a 32-wide square
const PIC = {
  bird: (c) => { disc(c, c.ink, 15, 17, 7); disc(c, c.ink, 22, 11, 4); fill(c, c.ink, 25, 11, 5, 2); c.beginPath(); c.moveTo(9, 15); c.lineTo(1, 9); c.lineTo(4, 20); c.fill(); fill(c, c.ink, 14, 23, 1, 6); fill(c, c.ink, 18, 23, 1, 6); },
  moon: (c) => { disc(c, c.ink, 16, 16, 12); disc(c, c.bg, 21, 13, 10); }, umbrella: (c) => { c.beginPath(); c.arc(16, 16, 12, PI, 0); c.fill(); fill(c, c.ink, 15, 14, 2, 13); fill(c, c.ink, 10, 26, 6, 2); for (const x of [8, 16, 24]) disc(c, c.bg, x, 17, 3.4); fill(c, c.ink, 15, 14, 2, 12); },
  ship: (c) => { c.beginPath(); c.moveTo(3, 20); c.lineTo(29, 20); c.lineTo(24, 27); c.lineTo(8, 27); c.fill(); fill(c, c.ink, 15, 4, 2, 15); c.beginPath(); c.moveTo(18, 5); c.lineTo(27, 17); c.lineTo(18, 17); c.fill(); c.beginPath(); c.moveTo(14, 8); c.lineTo(6, 17); c.lineTo(14, 17); c.fill(); },
  key: (c) => { disc(c, c.ink, 9, 16, 7); disc(c, c.bg, 9, 16, 3); fill(c, c.ink, 14, 14, 16, 4); fill(c, c.ink, 22, 17, 3, 6); fill(c, c.ink, 27, 17, 3, 5); }, rain: (c) => { disc(c, c.ink, 11, 11, 6); disc(c, c.ink, 20, 10, 7); fill(c, c.ink, 7, 11, 18, 6); for (let i = 0; i < 4; i++) fill(c, c.ink, 8 + i * 5, 20 + (i % 2) * 3, 2, 6); },
  cat: (c) => { disc(c, c.ink, 16, 18, 9); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(16 + s * 9, 17); c.lineTo(16 + s * 8, 4); c.lineTo(16 + s * 1, 11); c.fill(); fill(c, c.bg, 16 + s * 4 - 1, 15, 3, 3); } fill(c, c.bg, 15, 21, 2, 2); }, star: (c) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 5.5 : 14; c.lineTo(16 + Math.cos(a) * r, 16 + Math.sin(a) * r); } c.fill(); },
  eye: (c) => { c.beginPath(); c.moveTo(2, 16); c.quadraticCurveTo(16, 2, 30, 16); c.quadraticCurveTo(16, 30, 2, 16); c.fill(); disc(c, c.bg, 16, 16, 6); disc(c, c.ink, 16, 16, 3); }, crown: (c) => { c.beginPath(); c.moveTo(4, 25); c.lineTo(3, 9); c.lineTo(10, 16); c.lineTo(16, 5); c.lineTo(22, 16); c.lineTo(29, 9); c.lineTo(28, 25); c.fill(); fill(c, c.bg, 6, 21, 20, 1); },
  shell: (c) => { c.beginPath(); c.arc(16, 20, 13, PI, 0); c.lineTo(19, 27); c.lineTo(13, 27); c.fill(); c.strokeStyle = c.bg; c.lineWidth = 1.5; for (let i = 1; i < 6; i++) { const a = PI + i * PI / 6; c.beginPath(); c.moveTo(16, 26); c.lineTo(16 + Math.cos(a) * 13, 20 + Math.sin(a) * 13); c.stroke(); } }, anchor: (c) => { disc(c, c.ink, 16, 6, 4); disc(c, c.bg, 16, 6, 1.6); fill(c, c.ink, 15, 9, 3, 18); fill(c, c.ink, 9, 13, 14, 2); c.strokeStyle = c.ink; c.lineWidth = 3; c.beginPath(); c.arc(16, 17, 10, 0.35, PI - 0.35); c.stroke(); },
};
const NAMES = Object.keys(PIC), pic = (g, name, w, ink, x, y, z, { bg = null, px = 70 } = {}) => plane(g, `pic-${name}-${ink}-${bg}`, w, Math.max(32 / w, px / w), (c, W) => { c.clearRect(0, 0, W, W); if (bg) fill(c, bg, 0, 0, W, W); c.save(); c.scale(W / 32, W / 32); c.ink = ink; c.bg = bg || 'rgba(0,0,0,0)'; if (!bg) { const t = c.fillStyle; void t; } c.fillStyle = ink; PIC[name](new Proxy(c, { get: (o, k) => (typeof o[k] === 'function' ? o[k].bind(o) : k === 'bg' ? bg || '#3a3128' : o[k]), set: (o, k, v) => { o[k] = v; return true; } })); c.restore(); }, x, y, z);

// What they share: a plate of their own sort, state as plain numbers, and a way to put it back
class Lock extends Mechanism {
  base() { this.ground(); }
  ground(m = metal(0x4b5054, 0.55, { rust: 0.3 }), s = steel()) { if (this.bare) return; box(this.g, 2.1, 2.1, 0.12, m, 0, 0, -0.02); for (const a of [-1, 1]) for (const b of [-1, 1]) round(this.g, 0.06, 0.06, s, a * 0.96, b * 0.96, 0.05, 7); }
  save() { return { k: this.constructor.id, v: this.state() }; }
  load(v) { void v; }
  hitAt(e, list, r) { const p = this.at(e); let best = -1, d = r; list.forEach((q, i) => { const k = Math.hypot(p.x - q[0], p.y - q[1]); if (k < d) { d = k; best = i; } }); return best; }
  move() {} up() {} wheel() {}
}

// 01 Rusty cash box. The needle leans on one spring; push the other, and keep taking turns.
export class Springs extends Lock {
  static id = 'springs';
  constructor(plate, o) {
    super(plate, o); this.p = P.springs(this.seed, 3); this.k = 0; this.lean = 0; const r = painted(0x6a3a24, 0x8b6a4a, { chip: 0.6, rust: 0.9, cell: 0.05 });
    this.c = [-1, 1].map((s, i) => { box(this.g, 0.5, 1.5, 0.04, dark(), s * 0.66, -0.06, 0.05); for (let n = 0; n < 7; n++) { const t = add(this.g, new THREE.TorusGeometry(0.13, 0.022, 5, 12), steel(), s * 0.66, -0.7 + n * 0.1, 0.1); t.rotation.x = 1.25; } const g = sub(this.g, s * 0.66, 0.42, 0.14); box(g, 0.44, 0.34, 0.16, r, 0, 0, 0); for (let n = 0; n < 3; n++) box(g, 0.34, 0.035, 0.03, steel(), 0, -0.08 + n * 0.08, 0.09); const l = [0, 1, 2].map((n) => bulb(this.g, s * 0.66 + (n - 1) * 0.14, 0.83, 0.07, 0.04)); return { g, l, n: 0, y: 0, i }; });
    add(this.g, arcShape(0.02, 0.34, 0.5, PI - 0.5), mat(0xb9ae90), 0, 0.06, 0.02).scale.z = 0.4; this.needle = sub(this.g, 0, 0.06, 0.1); box(this.needle, 0.03, 0.34, 0.02, lamp(0xb03020), 0, 0.15, 0, false); round(this.g, 0.06, 0.08, brass(), 0, 0.06, 0.08, 10); this.count();
  }
  count() { const n = [0, 0]; this.p.side.slice(0, this.k).forEach((s) => n[s]++); this.c.forEach((c, i) => { c.n = n[i]; c.l.forEach((l, q) => { l.material = lamp(q < n[i] ? GREEN : OFF); }); }); }
  down(e) { const p = this.at(e); this.hold = p.x < 0 ? 0 : 1; if (Math.abs(Math.abs(p.x) - 0.66) > 0.36) this.hold = -1; this.t = 0; }
  up() { this.hold = -1; }
  state() { return [this.k]; }
  load([k]) { this.k = clamp(Math.floor(k), 0, 5); this.count(); }
  next() { return this.p.side[this.k]; }
  update(dt) {
    super.update(dt); const soft = this.p.side[this.k]; this.lean = smooth(this.lean, this.over ? 0 : (soft ? 1 : -1) * 0.75, dt, 5); this.needle.rotation.z = this.lean + Math.sin(this.time * 7) * 0.03;
    if (this.hold >= 0 && !this.over) { if (this.hold !== soft) { if (!this.t) this.sfx.slip(); this.t = 0.01; } else if (this.t >= 0) { this.t += dt; if (this.t > (this.help ? 0.28 : 0.42)) { this.k++; this.count(); this.sfx.tumbler(this.k); this.t = -1; if (this.k === 6) this.solved(); } } }
    for (const c of this.c) { const hold = this.hold === c.i, give = hold ? (c.i === soft || this.t < 0 ? 0.3 : 0.07) : 0; c.y = smooth(c.y, c.n * 0.17 + give * (this.over ? 0 : 1), dt, hold ? 9 : 14); c.g.position.y = 0.42 - c.y; }
  }
}

// 02 Forgotten backpack. A zip with cloth caught in its teeth.
export class Zip extends Lock {
  static id = 'zip';
  ground() { super.ground(cloth(0x2b2f25), cloth(0x46503a)); }
  constructor(plate, o) {
    super(plate, o); this.p = P.zip(this.seed); this.t = 0; this.free = this.p.folds.map(() => 0); const pts = this.p.points, L = []; let sum = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push([sum, l]); sum += l; } this.len = sum;
    this.pos = (t) => { const d = clamp(t) * sum; let i = L.findIndex(([a, l]) => d <= a + l); if (i < 0) i = L.length - 1; const k = (d - L[i][0]) / L[i][1], a = pts[i], b = pts[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[1] - a[1], b[0] - a[0])]; };
    for (let i = 1; i < pts.length; i++) { const [x, y, a] = this.pos((L[i - 1][0] + L[i - 1][1] / 2) / sum), b = sub(this.g, x, y, 0.05); b.rotation.z = a; box(b, L[i - 1][1] + 0.1, 0.24, 0.03, cloth(0x1b1d18), 0, 0, 0); }
    const n = Math.round(sum / 0.07), geo = new THREE.BoxGeometry(0.035, 0.07, 0.035); this.teeth = Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n, [x, y, a] = this.pos(t), g = sub(this.g, x, y, 0.08); g.rotation.z = a; const u = add(g, geo, i % 2 ? steel() : metal(0xa8adb1, 0.35, { rust: 0 }), 0, 0.03, 0, false), v = add(g, geo, steel(), 0.018, -0.03, 0, false); return { t, u, v }; });
    this.folds = this.p.folds.map((f, i) => { const [x, y, a] = this.pos(f.t), g = sub(this.g, x, y, 0.12); g.rotation.z = a; const q = sub(g), m = cloth([0x5a6444, 0x6a5a40, 0x4a5a5a][i % 3]); slab(q, [[-0.13, -0.16], [0.11, -0.2], [0.15, 0.14], [0.02, 0.2], [-0.15, 0.15]], 0.05, m, { bevel: 0.015 }); slab(q, [[-0.07, -0.13], [0.03, -0.16], [0.06, 0.1], [-0.05, 0.12]], 0.05, m, { bevel: 0.015, at: [0.01, 0, 0.035] }); const s = sub(g, 0, f.dir * 0.02, 0.09); slab(s, [[-0.05, 0], [0, 0.06], [0.05, 0]], 0.01, lamp(0xe0a51c), { bevel: 0 }).rotation.z = f.dir > 0 ? 0 : PI; return { q, s, x, y, a, dir: f.dir, t: f.t }; });
    this.pull = sub(this.g, 0, 0, 0.16); slab(this.pull, [[-0.11, -0.1], [0.06, -0.12], [0.12, 0], [0.06, 0.12], [-0.11, 0.1]], 0.1, brass(), { bevel: 0.015 }); const tag = sub(this.pull, -0.08, 0, 0.08); box(tag, 0.2, 0.06, 0.03, brass(), -0.11, 0, 0); round(tag, 0.05, 0.035, leather(0x6a3a22), -0.22, 0, 0, 10);
  }
  stop() { const i = this.free.findIndex((f) => f < 1); return i < 0 ? 1 : this.p.folds[i].t - 0.06; }
  down(e) { const p = this.at(e), [x, y] = this.pos(this.t), i = this.hitAt(e, this.folds.map((f, k) => (this.free[k] < 1 ? [f.x, f.y] : [9, 9])), 0.27), far = Math.hypot(p.x - x, p.y - y); this.fold = i; this.hold = far < 0.34 && (i < 0 || far < Math.hypot(p.x - this.folds[i].x, p.y - this.folds[i].y)); if (this.hold) this.fold = -1; this.last = p; }
  move(e) {
    const p = this.at(e); if (this.over) return;
    if (this.fold >= 0) { const f = this.folds[this.fold], d = (-(p.x - this.last.x) * Math.sin(f.a) + (p.y - this.last.y) * Math.cos(f.a)) * f.dir, was = this.free[this.fold]; this.free[this.fold] = clamp(was + d * 2.6, 0, 1); if (this.free[this.fold] >= 1 && was < 1) { (this.sfx.fabric || this.sfx.click)(); this.fold = -1; } }
    else if (this.hold) { const near = (t) => { const [x, y] = this.pos(t); return Math.hypot(p.x - x, p.y - y); }; let t = this.t, d = near(t); for (let k = 1; k < 19; k++) { const q = clamp(this.t + k * 0.01, 0, this.stop()); if (near(q) < d) { t = q; d = near(q); } } if (Math.floor(t * 26) !== Math.floor(this.t * 26)) this.sfx.ratchet(); if (t >= this.stop() - 0.001 && this.stop() < 1 && !this.stuck) { this.stuck = true; this.sfx.slip(); } if (t < this.stop() - 0.03) this.stuck = false; this.t = t; if (t > 0.985) { this.t = 1; this.solved(); } }
    this.last = p;
  }
  up() { this.hold = false; this.fold = -1; }
  state() { return [Math.round(this.t * 1000) / 1000, ...this.free.map((f) => (f >= 1 ? 1 : 0))]; }
  load([t, ...f]) { this.free = this.free.map((_, i) => (f[i] ? 1 : 0)); this.t = clamp(t, 0, Math.min(0.97, this.stop())); }
  update(dt) { super.update(dt); const [x, y, a] = this.pos(this.t); this.pull.position.set(x, y, 0.16); this.pull.rotation.z = a; for (const q of this.teeth) { const k = q.t < this.t ? 1 : 0; q.u.position.y = smooth(q.u.position.y, 0.03 + k * 0.05, dt); q.v.position.y = smooth(q.v.position.y, -0.03 - k * 0.05, dt); } this.folds.forEach((f, i) => { const k = this.free[i]; f.q.position.y = smooth(f.q.position.y, f.dir * k * 0.33, dt); f.q.scale.y = smooth(f.q.scale.y, 1 - k * 0.6, dt); f.s.visible = k < 1; f.s.position.y = f.dir * (0.03 + 0.04 * (1 + Math.sin(this.time * 5)) * (this.help ? 1.6 : 1)); }); }
}

// 03 Small jewelry box. A rose whose petals turn; the engraved vine should run right round it.
export class Petals extends Lock {
  static id = 'petals';
  ground() { super.ground(mat(0x4a1422, { roughness: 0.5, wear: { cell: 0.03, grain: 0.6 } }), gold()); }
  constructor(plate, o) {
    super(plate, o); this.p = P.petals(this.seed); this.v = this.p.start.slice(); const b = gold(); add(this.g, new THREE.TorusGeometry(0.96, 0.03, 6, 40), b, 0, 0, 0.05);
    this.at6 = this.v.map((_, i) => { const a = PI / 2 - i * PI / 3; return [Math.cos(a) * 0.61, Math.sin(a) * 0.61, a]; }); this.list = this.at6.map(([x, y, a], i) => { round(this.g, 0.31, 0.03, dark(), x, y, 0.05, 24); const g = sub(this.g, x, y, 0.09); round(g, 0.285, 0.08, metal(0xb9934a, 0.35, { rust: 0 }), 0, 0, 0, 28); add(g, new THREE.TorusGeometry(0.275, 0.018, 5, 26), b, 0, 0, 0.045); const q = plane(g, 'petal', 0.52, 250, (c, W) => { c.clearRect(0, 0, W, W); c.strokeStyle = '#3a1410'; c.lineWidth = W * 0.085; c.beginPath(); c.arc(W / 2, W * 1.08, W * 0.72, PI * 1.13, PI * 1.87); c.stroke(); c.fillStyle = '#8a1f2a'; for (const [u, v, r] of [[0.5, 0.2, 0.13], [0.36, 0.28, 0.1], [0.64, 0.28, 0.1]]) { c.beginPath(); c.arc(W * u, W * v, W * r, 0, 7); c.fill(); } c.fillStyle = '#2f5a3a'; c.beginPath(); c.ellipse(W * 0.5, W * 0.62, W * 0.05, W * 0.14, 0, 0, 7); c.fill(); }, 0, 0, 0.046); q.rotation.z = a - PI / 2; const l = bulb(this.g, x * 1.5, y * 1.5, 0.05, 0.03, GREEN); l.visible = false; return { g, l, show: this.v[i], i }; });
    round(this.g, 0.27, 0.09, b, 0, 0, 0.08, 6); this.c = sub(this.g, 0, 0, 0.14); for (let i = 0; i < 6; i++) { const q = add(this.c, new THREE.SphereGeometry(0.1, 8, 6), mat(0x9a1f2e, { roughness: 0.25 }), Math.cos(i * PI / 3) * 0.1, Math.sin(i * PI / 3) * 0.1, 0); q.scale.z = 0.5; } add(this.c, new THREE.SphereGeometry(0.07, 8, 6), b, 0, 0, 0.04);
  }
  down(e) { if (this.over) return; const i = this.hitAt(e, this.at6, 0.33); if (i < 0) return; this.v[i] = (this.v[i] + 1) % 4; this.list[i].show++; this.v[i] ? this.sfx.ratchet() : this.sfx.tumbler(this.v.filter((x) => !x).length); if (this.p.done(this.v)) this.solved(); }
  next() { return this.v.findIndex(Boolean); }
  state() { return this.v; }
  load(v) { if (v.some((x) => x % 4)) { this.v = v.map((x) => ((Math.floor(x) % 4) + 4) % 4); this.list.forEach((l, i) => { l.show = this.v[i]; l.r = undefined; }); } }
  update(dt) { super.update(dt); for (const l of this.list) { l.r = smooth(l.r ?? l.show, l.show, dt); l.g.rotation.z = -l.r * PI / 2; l.l.visible = !!this.help && !this.v[l.i]; } if (this.over) { this.c.rotation.z += dt * 2; this.c.position.z = smooth(this.c.position.z, 0.24, dt, 6); } }
}

// 04 Lost suitcase. Picture wheels, and a luggage tag that says what they should show.
export class Symbols extends Lock {
  static id = 'symbols';
  ground() { super.ground(metal(0x5d5340, 0.5, { rust: 0.25 }), brass()); }
  constructor(plate, o) {
    super(plate, o); this.p = P.symbols(this.seed, o.hard ? 5 : 4); this.v = this.p.start.slice(); const n = this.v.length, w = 1.84 / n; this.w = w; this.xs = this.v.map((_, i) => (i - (n - 1) / 2) * w);
    const tag = sub(this.g, 0, 0.66, 0.07); tag.rotation.z = 0.012; slab(tag, [[-0.94, -0.19], [0.86, -0.19], [0.95, 0], [0.86, 0.19], [-0.94, 0.19]], 0.02, mat(0xb8a878, { roughness: 1 }), { bevel: 0.006 }); this.p.tag.forEach((s, i) => pic(tag, NAMES[s], 0.27, '#5a2018', -0.66 + i * (1.22 / (n - 1)), 0.02, 0.022)); const ar = sub(tag, 0, -0.145, 0.024); box(ar, 1.2, 0.014, 0.004, lamp(0x8a2a1e), 0, 0, 0, false); slab(ar, [[0, -0.045], [0.1, 0], [0, 0.045]], 0.004, lamp(0x8a2a1e), { bevel: 0, at: [this.p.back ? -0.6 : 0.58, 0, 0] }).rotation.z = this.p.back ? PI : 0;
    this.wheels = this.v.map((v, i) => { const x = this.xs[i]; box(this.g, w * 0.88, 1.16, 0.04, dark(), x, -0.3, 0.05); const f = sub(this.g, x, -0.3, 0.02), R = 0.46, m = metal(0xb0a582, 0.5, { rust: 0 }); const drum = sub(f, 0, 0, -0.18); for (let k = 0; k < 8; k++) { const a = k * PI / 4, s = sub(drum); s.rotation.x = -a; box(s, w * 0.74, 0.37, 0.03, m, 0, 0, R); pic(s, NAMES[k], Math.min(0.3, w * 0.66), '#241c14', 0, 0, R + 0.017); } const l = bulb(this.g, x, -0.97, 0.06, 0.035, GREEN); l.visible = false; return { drum, l, show: v }; });
    for (const y of [-0.02, -0.58]) box(this.g, 1.94, 0.02, 0.03, brass(), 0, y, 0.33, false); for (const s of [-1, 1]) box(this.g, 0.05, 1.2, 0.34, brass(), s * 0.97, -0.3, 0.16);
  }
  step(i, d) { if (this.over || i < 0) return; this.v[i] = (this.v[i] + d + 8) % 8; this.wheels[i].show += d; this.sfx.ratchet(); }
  down(e) { const p = this.at(e); this.i = p.y < 0.35 ? this.xs.findIndex((x) => Math.abs(x - p.x) < this.w / 2) : -1; this.y = p.y; this.moved = 0; this.py = p.y; }
  move(e) { if (!(this.i >= 0)) return; const y = this.at(e).y; while (Math.abs(y - this.y) > 0.2) { const s = Math.sign(y - this.y); this.y += s * 0.2; this.moved = 1; this.step(this.i, s); } }
  up() { if (this.i >= 0 && !this.moved) this.step(this.i, this.py > -0.3 ? -1 : 1); this.i = -1; this.check(); }
  wheel(e) { const p = this.at(e); this.step(this.xs.findIndex((x) => Math.abs(x - p.x) < this.w / 2), e.delta > 0 ? 1 : -1); this.check(); }
  check() { if (this.p.done(this.v)) this.solved(); }
  next() { const i = this.v.findIndex((x, k) => x !== this.p.goal[k]); return i < 0 ? null : [i, 1]; }
  state() { return this.v; }
  load(v) { const q = v.map((x) => ((Math.floor(x) % 8) + 8) % 8); if (!this.p.done(q)) { this.v = q; this.wheels.forEach((w, i) => { w.show = q[i]; w.r = undefined; }); } }
  update(dt) { super.update(dt); this.wheels.forEach((w, i) => { w.r = smooth(w.r ?? w.show, w.show, dt); w.drum.rotation.x = w.r * PI / 4; w.l.visible = !!this.help && this.v[i] === this.p.goal[i]; }); }
}

// 05 Old lunchbox. Two clasps; the pressure in one leaks while you work on the other.
export class Balance extends Lock {
  static id = 'balance';
  ground() { super.ground(painted(0x2f5d74, 0x8a8f93, { chip: 0.4, rust: 0.3, cell: 0.03 })); }
  constructor(plate, o) {
    super(plate, o); this.p = P.balance(this.seed, 2); this.n = 0; this.v = [0.1, 0.1]; this.t = 0; this.s = [-1, 1].map((s) => { const x = s * 0.56; box(this.g, 0.3, 1.24, 0.04, dark(), x, 0.3, 0.05); const band = box(this.g, 0.28, 1, 0.02, lamp(0x2f6a2a), x, 0, 0.075, false), bar = box(this.g, 0.17, 1, 0.03, lamp(AMBER), x, 0, 0.09, false), g = sub(this.g, x, -0.64, 0.12); slab(g, [[-0.28, -0.2], [0.28, -0.2], [0.24, 0.18], [-0.24, 0.18]], 0.14, steel(), { bevel: 0.02 }); box(g, 0.34, 0.06, 0.03, mat(0xb04a2a), 0, 0.02, 0.09); return { x, band, bar, g }; });
    this.ring = Array.from({ length: 10 }, (_, i) => bulb(this.g, 0, -0.2 + i * 0.11, 0.06, 0.036)); this.pin = this.p.stages.map((_, i) => bulb(this.g, (i - 0.5) * 0.18, -0.9, 0.07, 0.05)); this.mark();
  }
  mark() { const st = this.p.stages[this.n]; if (st) this.s.forEach((s, i) => { const [a, b] = st[i], w = this.help ? 0.03 : 0; s.lo = a - w; s.hi = b + w; s.band.scale.y = (s.hi - s.lo) * 1.2; s.band.position.y = -0.3 + (s.lo + s.hi) * 0.6; }); this.pin.forEach((l, i) => { l.material = lamp(i < this.n ? GREEN : OFF); }); }
  down(e) { const p = this.at(e); this.hold = p.x < 0 ? 0 : 1; }
  up() { this.hold = undefined; }
  state() { return [this.n]; }
  load([n]) { this.n = clamp(Math.floor(n), 0, 1); this.mark(); }
  ok(i) { return this.v[i] >= this.s[i].lo && this.v[i] <= this.s[i].hi; }
  next() { const need = this.s.map((s, i) => (s.lo + s.hi) / 2 - this.v[i]); return Math.max(...need) < 0.01 ? undefined : need[0] > need[1] ? 0 : 1; }
  update(dt) {
    super.update(dt); if (this.live && !this.over) { this.v = this.v.map((v, i) => clamp(v + (this.hold === i ? 0.62 : -0.075) * dt)); const both = this.ok(0) && this.ok(1); this.t = clamp(this.t + (both ? dt : -dt * 0.5), 0, 1.5); if (both && Math.floor(this.t * 5) !== Math.floor((this.t - dt) * 5)) this.sfx.ratchet(); if (this.t >= 1.5) { this.t = 0; this.n++; this.sfx.tumbler(this.n + 1); this.mark(); if (this.n === 2) this.solved(); else this.v = [0.1, 0.1]; } }
    this.s.forEach((s, i) => { const v = this.over ? 0.9 : this.v[i]; s.bar.scale.y = Math.max(0.01, v * 1.2); s.bar.position.y = -0.3 + v * 0.6; s.bar.material = lamp(this.ok(i) || this.over ? GREEN : AMBER); s.g.position.y = -0.64 - (this.hold === i ? 0.06 : 0); s.g.position.z = this.hold === i ? 0.07 : 0.12; }); this.ring.forEach((l, i) => { l.material = lamp(this.over || i < (this.t / 1.5) * 10 ? GREEN : OFF); });
  }
}

// 06 Abandoned toolbox. Eight steel tiles and a gap. Slide them until the channel runs from one side to the other.
export class Tiles extends Lock {
  static id = 'tiles';
  constructor(plate, o) {
    super(plate, o); this.p = P.tiles(this.seed, o.hard ? 16 : 9); this.v = this.p.start.slice(); const U = 0.58; this.U = U; this.xy = (i) => [((i % 3) - 1) * U, (1 - Math.floor(i / 3)) * U]; box(this.g, 1.84, 1.84, 0.04, dark(), 0, 0, 0.05); const port = (x, y, c) => { box(this.g, 0.14, 0.17, 0.12, lamp(c), x, y, 0.09, false); }; port(-0.98, this.xy(this.p.from * 3)[1], AMBER); this.end = box(this.g, 0.14, 0.17, 0.12, lamp(OFF), 0.98, this.xy(this.p.to * 3)[1], 0.09, false);
    this.t = this.p.masks.map((m, i) => { if (i === this.p.gap) return null; const g = sub(this.g, 0, 0, 0.11); slab(g, [[-0.265, -0.265], [0.265, -0.265], [0.265, 0.265], [-0.265, 0.265]], 0.1, metal(i % 2 ? 0x8b6a4a : 0x7f868b, 0.45, { rust: 0.3 }), { bevel: 0.015 }); const ch = []; for (const [d, x, y, w, h] of [[1, 0, 0.14, 0.12, 0.28], [2, 0.14, 0, 0.28, 0.12], [4, 0, -0.14, 0.12, 0.28], [8, -0.14, 0, 0.28, 0.12]]) if (m & d) { box(g, w + (h > w ? 0.06 : 0), h + (w > h ? 0.06 : 0), 0.01, dark(), x, y, 0.057, false); ch.push(box(g, w, h, 0.014, lamp(OFF), x, y, 0.062, false)); } ch.push(box(g, 0.13, 0.13, 0.016, lamp(OFF), 0, 0, 0.063, false)); return { g, ch, i }; });
    if (this.help) this.p.goal.forEach((t) => { if (t === this.p.gap) return; }); this.place(1);
  }
  place(k) { this.v.forEach((t, at) => { const q = this.t[t]; if (!q) return; const [x, y] = this.xy(at); q.g.position.x += (x - q.g.position.x) * k; q.g.position.y += (y - q.g.position.y) * k; }); }
  flow() { const r = this.p.trace(this.v); this.t.forEach((t) => { if (!t) return; const on = r.on.includes(this.v.indexOf(t.i)); t.ch.forEach((c) => { c.material = lamp(on ? AMBER : 0x4a3a26); }); }); this.end.material = lamp(r.out ? GREEN : OFF); return r; }
  down(e) { if (this.over) return; const p = this.at(e), x = Math.round(p.x / this.U) + 1, y = 1 - Math.round(p.y / this.U); if (x < 0 || y < 0 || x > 2 || y > 2) return; if (this.p.slide(this.v, y * 3 + x)) { this.sfx.clunk ? this.sfx.ratchet() : 0; const was = this.len || 0, r = this.flow(); this.len = r.on.length; if (r.on.length > was) this.sfx.tumbler(r.on.length); if (r.out) this.solved(); } else this.sfx.slip(); }
  state() { return this.v; }
  load(v) { if (new Set(v).size === 9 && v.every((x) => Number.isInteger(x) && x >= 0 && x < 9) && !this.p.done(v)) { this.v = v.slice(); this.place(1); } }
  update(dt) { super.update(dt); this.place(Math.min(1, dt * 16)); if (!this.lit || this.live) { this.lit = true; this.flow(); } if (this.over) this.end.scale.setScalar(1 + Math.sin(this.time * 12) * 0.08); }
}

// 07 Antique jewelry case. Engraved rings; each one drags the ring inside it the other way.
export class Engraved extends Rings {
  static id = 'rings';
  base() { const m = wood(0x4a2413); box(this.g, 2.1, 2.1, 0.12, m, 0, 0, -0.02); for (const a of [-1, 1]) for (const b of [-1, 1]) pic(this.g, 'shell', 0.26, '#c79b3c', a * 0.88, b * 0.88, 0.045); }
  constructor(plate, o) { super(plate, o); const names = ['bird', 'moon', 'star', 'rain', 'cat']; this.rings.forEach((r, i) => { for (let k = 0; k < 5 - i; k++) { const a = -PI / 2 + (k - (4 - i) / 2) * (0.95 - i * 0.04); const q = pic(r.g, names[(k + i) % 5], (r.R - r.r) * 0.78, '#2a180c', Math.cos(a) * (r.r + r.R) / 2, Math.sin(a) * (r.r + r.R) / 2, 0.106); q.rotation.z = a + PI / 2; } }); }
}

// 08 Locked document case. Seals that light in an order. Watch, then press them back.
export class Seals extends Lock {
  static id = 'sequence';
  ground() { super.ground(metal(0x3a4046, 0.4, { rust: 0 })); }
  constructor(plate, o) {
    super(plate, o); this.p = P.sequence(this.seed, o.hard ? [3, 4, 5, 6] : [3, 4, 5]); this.n = 0; this.pos = []; this.at6 = [...Array(6).keys()].map((i) => [((i % 3) - 1) * 0.6, i < 3 ? 0.42 : -0.24]); const names = ['eye', 'anchor', 'crown', 'key', 'moon', 'shell'];
    this.list = this.at6.map(([x, y], i) => { round(this.g, 0.28, 0.05, dark(), x, y, 0.05, 8); const g = sub(this.g, x, y, 0.1), face = round(g, 0.235, 0.09, lamp(0x3a2420), 0, 0, 0, 8); pic(g, names[i], 0.3, '#d8c38a', 0, 0, 0.048); add(g, new THREE.TorusGeometry(0.235, 0.018, 5, 8), gold(), 0, 0, 0.045); return { g, face, on: 0 }; });
    this.dots = this.p.lens.map((_, i) => bulb(this.g, (i - (this.p.lens.length - 1) / 2) * 0.17, 0.87, 0.06, 0.04)); this.eye = sub(this.g, 0, -0.78, 0.09); slab(this.eye, [[-0.34, -0.12], [0.34, -0.12], [0.34, 0.12], [-0.34, 0.12]], 0.06, brass(), { bevel: 0.01 }); print(this.eye, 'again', 0.6, 0.2, 130, (c, W, H) => { c.clearRect(0, 0, W, H); text(c, 'AGAIN', W / 2, H * 0.55, Math.round(H * 0.72), '#241a10'); }, 0, 0, 0.034, 0, false); this.mark();
  }
  mark() { this.dots.forEach((d, i) => { d.material = lamp(i < this.n ? GREEN : OFF); }); }
  get seq() { return this.p.list.slice(0, this.p.lens[this.n]); }
  wake(o) { super.wake(o); if (!this.over) this.play(0.7); return this; }
  play(wait = 0.4) { this.pos = []; this.show = { t: -wait, k: -1 }; }
  down(e) {
    if (this.over) return; const p = this.at(e); if (p.y < -0.62) { this.play(0.25); this.sfx.click?.(); return; } if (this.show) return; const i = this.hitAt(e, this.at6, 0.3); if (i < 0) return; this.list[i].on = 0.28; this.list[i].press = 1;
    if (i !== this.seq[this.pos.length]) { this.sfx.slip(); this.wrong = 0.6; this.play(0.9); return; } this.pos.push(i); this.sfx.tumbler(i); if (this.pos.length === this.seq.length) { this.n++; this.pos = []; this.mark(); if (this.n === this.p.lens.length) this.solved(); else this.play(0.8); }
  }
  next() { return this.show ? null : this.seq[this.pos.length]; }
  state() { return [this.n]; }
  load([n]) { this.n = clamp(Math.floor(n), 0, this.p.lens.length - 1); this.mark(); }
  update(dt) { super.update(dt); const s = this.show; if (s && this.live) { s.t += dt; const gap = this.help ? 0.62 : 0.5, k = Math.floor(s.t / gap); if (s.t >= 0 && k !== s.k) { s.k = k; if (k < this.seq.length) { this.list[this.seq[k]].on = gap * 0.72; this.sfx.tumbler(this.seq[k]); } else this.show = null; } } this.wrong = Math.max(0, (this.wrong || 0) - dt); for (const l of this.list) { l.on = Math.max(0, l.on - dt); l.press = smooth(l.press || 0, 0, dt, 7); l.g.position.z = 0.1 - l.press * 0.05; l.face.material = lamp(this.over ? 0x3a8a3a : this.wrong ? 0x8a2a1e : l.on ? 0xe0a040 : 0x3a2420); } }
}

// 09 Vintage travel trunk. Six spring latches joined by rods: lift one and those it is joined to move as well.
export class Linked extends Lock {
  static id = 'links';
  ground() { super.ground(leather(0x3a2114), brass()); }
  constructor(plate, o) {
    super(plate, o); this.p = P.links(this.seed); this.m = this.p.start; this.at6 = [...Array(6).keys()].map((i) => { const a = PI / 2 - i * PI / 3; return [Math.cos(a) * 0.66, Math.sin(a) * 0.66]; }); this.wires = [];
    this.p.wire.forEach((o2, i) => o2.forEach((j) => { const a = this.at6[i], b = this.at6[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]), g = sub(this.g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.055); g.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); const w = box(g, l, 0.045, 0.02, brass(), 0, 0, 0, false); slab(g, [[-0.05, -0.05], [0.06, 0], [-0.05, 0.05]], 0.03, brass(), { bevel: 0, at: [l / 2 - 0.33, 0, 0] }); this.wires.push({ w, i }); }));
    this.list = this.at6.map(([x, y]) => { round(this.g, 0.235, 0.05, dark(), x, y, 0.07, 16); const g = sub(this.g, x, y, 0.1); box(g, 0.14, 0.34, 0.07, brass(), 0, 0, 0.02); round(g, 0.055, 0.05, steel(), 0, 0.12, 0.06, 8); const l = add(this.g, new THREE.TorusGeometry(0.215, 0.02, 5, 20), lamp(AMBER), x, y, 0.1, false); return { g, l }; }); round(this.g, 0.18, 0.1, brass(), 0, 0, 0.08, 8);
  }
  down(e) { if (this.over) return; const i = this.hitAt(e, this.at6, 0.27); if (i < 0) return; this.m ^= this.p.mask[i]; this.from = i; this.glow = 0.5; this.m ? this.sfx.ratchet() : this.sfx.tumbler(5); if (!this.m) this.solved(); }
  next() { return this.p.way(this.m)?.[0]; }
  state() { return [this.m]; }
  load([m]) { if (m > 0 && m < 64) this.m = Math.floor(m); }
  update(dt) { super.update(dt); this.glow = Math.max(0, (this.glow || 0) - dt); const hint = this.help && this.live && !this.over && this.time % 4 > 3.1 ? this.next() : -1; this.list.forEach((l, i) => { const shut = !!(this.m & (1 << i)); l.g.rotation.z = smooth(l.g.rotation.z, shut ? PI / 2 : 0, dt); l.l.material = lamp(hint === i ? 0xfff0c0 : shut ? AMBER : GREEN); }); for (const w of this.wires) w.w.material = this.glow && w.i === this.from ? lamp(0xffd070) : brass(); }
}

// 10 Briefcase. Two hands at different speeds. Hold one still, and let the other come round to it.
export class Sync extends Lock {
  static id = 'sync';
  ground() { super.ground(metal(0x2e2a28, 0.4, { rust: 0 }), gold()); }
  constructor(plate, o) {
    super(plate, o); this.need = o.pins || 4; this.p = P.sync(this.seed, this.need, o.quick || 1); this.n = 0; this.a = [1.2, 4]; this.at2 = [[-0.49, 0.06], [0.49, 0.06]];
    this.list = this.at2.map(([x, y], i) => { round(this.g, 0.46, 0.05, gold(), x, y, 0.05, 30); round(this.g, 0.43, 0.06, mat(0xb9ae90), x, y, 0.055, 30); for (let k = 0; k < 24; k++) { const a = k * PI / 12; box(this.g, 0.012, k % 6 ? 0.04 : 0.08, 0.01, dark(), x + Math.cos(a) * 0.38, y + Math.sin(a) * 0.38, 0.09, false).rotation.z = a - PI / 2; } const arc = add(this.g, arcShape(0.3, 0.43, PI / 2 - 0.36, PI / 2 + 0.36), lamp(AMBER), x, y, 0.06, false); arc.scale.z = 0.3; const g = sub(this.g, x, y, 0.11); slab(g, [[-0.03, -0.08], [0.03, -0.08], [0.012, 0.37], [-0.012, 0.37]], 0.02, lamp(i ? 0x1f4a7a : 0x8a2a1e), { bevel: 0 }); round(g, 0.065, 0.06, gold(), 0, 0, 0.01, 12); return { g, arc }; });
    this.pins = this.p.pins.map((_, i) => { const x = (i - (this.need - 1) / 2) * 0.3; round(this.g, 0.1, 0.05, dark(), x, -0.72, 0.05, 12); return round(this.g, 0.07, 0.2, gold(), x, -0.72, 0.16, 12); });
  }
  off(i) { return Math.abs(((this.a[i] + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI); }
  down(e) { const i = this.hitAt(e, this.at2, 0.5); this.hold = i; if (i >= 0) this.sfx.click?.(); }
  up() { this.hold = -1; }
  state() { return [this.n]; }
  load([n]) { this.n = clamp(Math.floor(n), 0, this.need - 1); }
  next() { const w = this.win; if (this.off(0) < w * 0.7) return 0; if (this.off(1) < w * 0.7) return 1; return -1; }
  get win() { return this.help ? 0.44 : 0.36; }
  update(dt) {
    super.update(dt); const sp = this.p.pins[this.n]; if (this.live && !this.over && sp) { this.a = this.a.map((a, i) => (this.hold === i ? a : a + sp[i] * dt)); const ok = [0, 1].map((i) => this.off(i) < this.win); if (ok[0] && ok[1]) { this.n++; this.sfx.tumbler(this.n); this.glow = 0.5; if (this.n === this.need) this.solved(); else this.a = [2.1, 4.2]; this.hold = -1; } }
    this.glow = Math.max(0, (this.glow || 0) - dt); this.list.forEach((l, i) => { l.g.rotation.z = -this.a[i]; l.arc.material = lamp(this.glow || this.over || this.off(i) < this.win ? GREEN : AMBER); }); this.pins.forEach((p, i) => { p.position.z = smooth(p.position.z, i < this.n ? 0.05 : 0.16, dt); });
  }
}

// 11 Military-style case. A removable board: join the sockets of each colour. The lines may not cross.
export class Paths extends Lock {
  static id = 'paths';
  ground() { super.ground(mat(0x16301f, { roughness: 0.5, wear: { cell: 0.03, grain: 0.5 } }), gold()); }
  constructor(plate, o) {
    super(plate, o); const n = o.size || 5; this.p = P.paths(this.seed, n, o.colours || (n > 5 ? 5 : 4)); this.n = n; this.U = 1.86 / n; this.v = this.p.ends.map(() => []); const U = this.U; this.xy = (z) => [((z % n) - (n - 1) / 2) * U, ((n - 1) / 2 - Math.floor(z / n)) * U];
    for (let z = 0; z < n * n; z++) { const [x, y] = this.xy(z); box(this.g, U * 0.9, U * 0.9, 0.015, mat(0x0d1a12), x, y, 0.045, false); round(this.g, 0.03, 0.02, gold(), x, y, 0.055, 6); } const mark = [(g, r) => round(g, r, 0.04, dark(), 0, 0, 0.05, 20), (g, r) => box(g, r * 1.5, r * 1.5, 0.04, dark(), 0, 0, 0.05), (g, r) => slab(g, [[0, r * 1.1], [r, -r * 0.7], [-r, -r * 0.7]], 0.04, dark(), { bevel: 0, at: [0, 0, 0.05] }), (g, r) => slab(g, [[0, r * 1.15], [r * 1.15, 0], [0, -r * 1.15], [-r * 1.15, 0]], 0.04, dark(), { bevel: 0, at: [0, 0, 0.05] }), (g, r) => { box(g, r * 1.8, r * 0.6, 0.04, dark(), 0, 0, 0.05); box(g, r * 0.6, r * 1.8, 0.04, dark(), 0, 0, 0.05); }];
    this.p.ends.forEach((e, c) => e.forEach((z) => { const [x, y] = this.xy(z), g = sub(this.g, x, y, 0.07); round(g, U * 0.38, 0.06, lamp(ALIKE[c]), 0, 0, 0, 22); mark[c](g, U * 0.17); })); this.lines = sub(this.g); this.draw();
  }
  cell(e) { const p = this.at(e), x = Math.round(p.x / this.U + (this.n - 1) / 2), y = Math.round((this.n - 1) / 2 - p.y / this.U); return x < 0 || y < 0 || x >= this.n || y >= this.n ? -1 : y * this.n + x; }
  ok(c) { const p = this.v[c], e = this.p.ends[c]; return p.length > 1 && p[0] !== p[p.length - 1] && e.includes(p[0]) && e.includes(p[p.length - 1]); }
  draw() { this.lines.clear(); this.v.forEach((p, c) => { const m = lamp(ALIKE[c]), w = this.U * (this.ok(c) ? 0.26 : 0.18); p.forEach((z, i) => { const [x, y] = this.xy(z); round(this.lines, w / 2, 0.03, m, x, y, 0.075, 10); if (i) { const [u, v] = this.xy(p[i - 1]); box(this.lines, Math.abs(x - u) + w * 0.9, Math.abs(y - v) + w * 0.9, 0.03, m, (x + u) / 2, (y + v) / 2, 0.075, false); } }); }); }
  down(e) { if (this.over) return; const z = this.cell(e); if (z < 0) return; let c = this.p.ends.findIndex((q) => q.includes(z)); if (c >= 0) { this.v[c] = [z]; this.sfx.click?.(); } else { c = this.v.findIndex((p) => p.includes(z)); if (c < 0) return; this.v[c] = this.v[c].slice(0, this.v[c].indexOf(z) + 1); } this.c = c; this.draw(); }
  move(e) {
    if (this.over || this.c === undefined || this.c < 0) return; const z = this.cell(e), p = this.v[this.c]; if (z < 0 || z === p[p.length - 1]) return; if (p.includes(z)) { this.v[this.c] = p.slice(0, p.indexOf(z) + 1); this.draw(); return; } if (this.ok(this.c)) return;
    const last = p[p.length - 1], n = this.n, go = (q) => { if (!P.near(q, p[p.length - 1], n)) return false; const o = this.p.ends.findIndex((w) => w.includes(q)); if (o >= 0 && o !== this.c) return false; const k = this.v.findIndex((w, i) => i !== this.c && w.includes(q)); if (k >= 0) this.v[k] = this.v[k].slice(0, this.v[k].indexOf(q)); p.push(q); return true; };
    if (!go(z)) { const dx = Math.sign((z % n) - (last % n)), dy = Math.sign(Math.floor(z / n) - Math.floor(last / n)); if (!(dx && go(last + dx)) && dy) go(last + dy * n); } this.sfx.ratchet(); if (this.ok(this.c)) { this.sfx.tumbler(this.v.filter((_, i) => this.ok(i)).length); if (this.p.done(this.v)) this.solved(); } this.draw();
  }
  up() { if (!this.over && this.c >= 0 && this.v[this.c].length === 1) { this.v[this.c] = []; this.draw(); } this.c = -1; }
  state() { return this.v.flatMap((p) => [p.length, ...p]); }
  static vary = true;
  load(v) { const out = []; let i = 0; while (i < v.length && out.length < this.v.length) { const l = v[i]; out.push(v.slice(i + 1, i + 1 + l)); i += 1 + l; } if (out.length === this.v.length && new Set(out.flat()).size === out.flat().length && out.every((p, c) => p.every((z, k) => Number.isInteger(z) && z >= 0 && z < this.n ** 2 && (!k || P.near(z, p[k - 1], this.n))) && (!p.length || this.p.ends[c].includes(p[0]))) && !this.p.done(out)) { this.v = out; this.draw(); } }
  update(dt) { super.update(dt); if (this.help && !this.hinted && !this.v.some((p) => p.length)) { this.hinted = true; const c = this.p.way.reduce((b, w, i, a) => (w.length > a[b].length ? i : b), 0); for (const z of this.p.way[c].slice(1, -1)) { const [x, y] = this.xy(z); round(this.g, 0.05, 0.02, lamp(new THREE.Color(ALIKE[c]).multiplyScalar(0.45).getHex()), x, y, 0.06, 8); } } }
}

// 12 Abandoned hotel safe. Rooms with the light on. Remember which; later the building is seen from another side.
export class Memory extends Lock {
  static id = 'memory';
  ground() { super.ground(painted(0x6a6758, 0x3a3d3e, { chip: 0.35, rust: 0.35, cell: 0.03 })); }
  constructor(plate, o) {
    super(plate, o); this.p = P.memory(this.seed, o.counts || [4, 5, 5, 6]); this.n = 0; this.on = []; const n = 4, U = 0.4; this.xy = [...Array(n * n).keys()].map((z) => [((z % n) - 1.5) * U, (1.5 - Math.floor(z / n)) * U + 0.16]); box(this.g, 1.72, 1.72, 0.04, dark(), 0, 0.16, 0.05); this.list = this.xy.map(([x, y], i) => { const g = sub(this.g, x, y, 0.09); box(g, 0.33, 0.33, 0.07, brass(), 0, 0, -0.01); const f = box(g, 0.27, 0.27, 0.02, lamp(0x1c2430), 0, 0, 0.035, false); box(g, 0.02, 0.27, 0.01, dark(), 0, 0, 0.048, false); box(g, 0.27, 0.02, 0.01, dark(), 0, 0.03, 0.048, false); return { f, i }; });
    this.dots = this.p.stages.map((_, i) => bulb(this.g, -0.84 + i * 0.13, -0.88, 0.06, 0.038)); this.turn = sub(this.g, 0.06, -0.87, 0.08); add(this.turn, new THREE.TorusGeometry(0.075, 0.016, 5, 16, PI * 1.5), lamp(BLUE), 0, 0, 0, false); slab(this.turn, [[-0.045, 0], [0.045, 0], [0, 0.07]], 0.02, lamp(BLUE), { bevel: 0, at: [0.075, -0.02, 0] }).rotation.z = PI; this.again = sub(this.g, 0.64, -0.87, 0.08); slab(this.again, [[-0.27, -0.09], [0.27, -0.09], [0.27, 0.09], [-0.27, 0.09]], 0.05, brass(), { bevel: 0.01 }); print(this.again, 'again2', 0.48, 0.16, 150, (c, W, H) => { c.clearRect(0, 0, W, H); text(c, 'AGAIN', W / 2, H * 0.55, Math.round(H * 0.74), '#241a10'); }, 0, 0, 0.028, 0, false); this.mark();
  }
  mark() { this.dots.forEach((d, i) => { d.material = lamp(i < this.n ? GREEN : OFF); }); const t = this.st?.turn || 0; this.turn.visible = !!t; this.turn.scale.x = t === 3 ? 1 : -1; }
  get st() { return this.p.stages[this.n]; }
  wake(o) { super.wake(o); if (!this.over) this.play(0.6); return this; }
  play(w = 0.3) { this.on = []; this.show = { t: -w }; }
  down(e) { if (this.over) return; const p = this.at(e); if (p.y < -0.72) { this.play(); this.sfx.click?.(); return; } if (this.show) return; const i = this.hitAt(e, this.xy, 0.22); if (i < 0 || this.on.includes(i)) return; if (!this.st.goal.includes(i)) { this.sfx.slip(); this.bad = { i, t: 0.7 }; this.play(0.9); return; } this.on.push(i); this.sfx.tumbler(this.on.length); if (this.on.length === this.st.goal.length) { this.n++; this.mark(); if (this.n === this.p.stages.length) this.solved(); else this.play(0.9); } }
  next() { return this.show ? null : this.st?.goal.find((i) => !this.on.includes(i)); }
  state() { return [this.n]; }
  load([n]) { this.n = clamp(Math.floor(n), 0, this.p.stages.length - 1); this.mark(); }
  update(dt) {
    super.update(dt); const s = this.show, long = this.help ? 2.6 : 1.9, spin = this.st?.turn ? 1.1 : 0; if (s && this.live) { s.t += dt; if (s.t > long + spin) { this.show = null; } } if (this.bad) { this.bad.t -= dt; if (this.bad.t <= 0) this.bad = null; }
    const lit = s && s.t > 0 && s.t < long ? this.st.cells : []; const q = s && s.t > long ? (s.t - long) / Math.max(0.01, spin) : 0; this.turn.rotation.z = -Math.sign(this.turn.scale.x || 1) * -q * PI / 2; for (const l of this.list) l.f.material = lamp(this.over ? 0xf0c860 : this.bad?.i === l.i ? RED : lit.includes(l.i) ? 0xf0c860 : this.on.includes(l.i) ? 0x8fdc4a : 0x1c2430);
  }
}

// 13 Collector's chest. Nine pieces of a family emblem. Drag to swap them, tap to turn them.
export class Emblem extends Lock {
  static id = 'emblem';
  ground() { super.ground(wood(0x1f1613), gold()); }
  constructor(plate, o) {
    super(plate, o); this.p = P.emblem(this.seed); this.v = this.p.start.slice(); const U = 0.6; this.U = U; this.xy = (i) => [((i % 3) - 1) * U, (1 - Math.floor(i / 3)) * U]; box(this.g, 1.86, 1.86, 0.04, dark(), 0, 0, 0.05); const d = this.p.design, tint = [['#7a1f2a', '#c79b3c'], ['#1f3f5a', '#c9c0a4'], ['#2a4a32', '#d0a84a'], ['#3a2a4a', '#c4b070']][d];
    const art = (c, S) => { const [bg, fg] = tint; fill(c, bg, 0, 0, S, S); c.strokeStyle = fg; c.lineWidth = S * 0.02; c.strokeRect(S * 0.03, S * 0.03, S * 0.94, S * 0.94); c.fillStyle = fg; c.beginPath(); c.moveTo(S * 0.18, S * 0.14); c.lineTo(S * 0.82, S * 0.14); c.lineTo(S * 0.82, S * 0.55); c.quadraticCurveTo(S * 0.78, S * 0.8, S * 0.5, S * 0.93); c.quadraticCurveTo(S * 0.22, S * 0.8, S * 0.18, S * 0.55); c.fill(); c.fillStyle = bg; c.beginPath(); c.moveTo(S * 0.22, S * 0.18); c.lineTo(S * 0.78, S * 0.18); c.lineTo(S * 0.78, S * 0.55); c.quadraticCurveTo(S * 0.74, S * 0.77, S * 0.5, S * 0.88); c.quadraticCurveTo(S * 0.26, S * 0.77, S * 0.22, S * 0.55); c.fill(); fill(c, fg, S * 0.22, S * 0.49, S * 0.56, S * 0.05); const put = (n, x, y, w) => { c.save(); c.translate(S * (x - w / 2), S * (y - w / 2)); c.scale((S * w) / 32, (S * w) / 32); c.fillStyle = fg; PIC[n](new Proxy(c, { get: (o2, k) => (typeof o2[k] === 'function' ? o2[k].bind(o2) : k === 'ink' ? fg : k === 'bg' ? bg : o2[k]), set: (o2, k, v) => { o2[k] = v; return true; } })); c.restore(); }; put(['crown', 'ship', 'bird', 'moon'][d], 0.5, 0.33, 0.26); put(['key', 'anchor', 'key', 'star'][d], 0.5, 0.67, 0.22); for (const x of [0.1, 0.9]) for (const y of [0.1, 0.9]) put('star', x, y, 0.1); put('rain', 0.1, 0.5, 0.11); put('shell', 0.9, 0.5, 0.11); };
    this.t = this.v.map((_, i) => { const g = sub(this.g, 0, 0, 0.11); slab(g, [[-0.28, -0.28], [0.28, -0.28], [0.28, 0.28], [-0.28, 0.28]], 0.09, gold(), { bevel: 0.012 }); print(g, `emblem${d}-${i}`, 0.545, 0.545, 240, (c, W) => { c.save(); c.translate(-(i % 3) * W, -Math.floor(i / 3) * W); art(c, W * 3); c.restore(); }, 0, 0, 0.0585, 0, false); const l = bulb(g, 0.21, 0.21, 0.06, 0.028, GREEN); l.visible = false; return { g, l, r: 0 }; }); this.v.forEach((q, at) => { const t = this.t[q >> 2]; t.show = q & 3; t.r = t.show; [t.g.position.x, t.g.position.y] = this.xy(at); });
  }
  where(e) { const p = this.at(e), x = Math.round(p.x / this.U) + 1, y = 1 - Math.round(p.y / this.U); return x < 0 || y < 0 || x > 2 || y > 2 ? -1 : y * 3 + x; }
  down(e) { if (this.over) return; this.from = this.where(e); this.p0 = this.at(e); this.off = [0, 0]; this.far = 0; if (this.from >= 0) this.sfx.click?.(); }
  move(e) { if (!(this.from >= 0)) return; const p = this.at(e); this.off = [p.x - this.p0.x, p.y - this.p0.y]; this.far = Math.max(this.far, Math.hypot(...this.off)); }
  up(e) { const f = this.from; this.from = -1; if (!(f >= 0) || this.over) return; if (this.far < 0.1) { const q = this.v[f]; this.v[f] = (q & ~3) | ((q + 1) & 3); this.t[q >> 2].show++; this.sfx.ratchet(); } else { const [x, y] = this.xy(f), to = [Math.round((x + this.off[0]) / this.U) + 1, 1 - Math.round((y + this.off[1]) / this.U)], z = to[1] * 3 + to[0]; if (to.every((k) => k >= 0 && k < 3) && z !== f) { [this.v[f], this.v[z]] = [this.v[z], this.v[f]]; this.sfx.tumbler(this.v.filter((q, i) => q === i * 4).length); } } void e; if (this.p.done(this.v)) this.solved(); }
  next() { const i = this.v.findIndex((q, k) => q !== k * 4); if (i < 0) return null; return (this.v[i] >> 2) === i ? { turn: i } : { from: this.v.findIndex((q) => (q >> 2) === i), to: i }; }
  state() { return this.v; }
  load(v) { if (new Set(v.map((q) => q >> 2)).size === 9 && v.every((q) => Number.isInteger(q) && q >= 0 && q < 36) && !this.p.done(v)) { this.v = v.slice(); this.v.forEach((q, at) => { const t = this.t[q >> 2]; t.show = t.r = q & 3; [t.g.position.x, t.g.position.y] = this.xy(at); }); } }
  update(dt) { super.update(dt); const k = Math.min(1, dt * 15); this.v.forEach((q, at) => { const t = this.t[q >> 2], [x, y] = this.xy(at), held = this.from === at && this.far >= 0.1; t.g.position.x += (x + (held ? this.off[0] : 0) - t.g.position.x) * (held ? 1 : k); t.g.position.y += (y + (held ? this.off[1] : 0) - t.g.position.y) * (held ? 1 : k); t.g.position.z = smooth(t.g.position.z, held ? 0.24 : 0.11, dt); t.r = smooth(t.r, t.show, dt); t.g.rotation.z = -t.r * PI / 2; t.l.visible = !!this.help && q === at * 4; }); }
}

// 14 Luxury trunk. Press the ornaments in the order of the stitched bands, then bring them all upright.
export class Ornaments extends Lock {
  static id = 'ornaments';
  ground() { super.ground(leather(0x5a3a22), gold()); }
  constructor(plate, o) {
    super(plate, o); this.p = P.ornaments(this.seed); this.stage = 0; this.pos = 0; this.v = this.p.start.slice(); this.at5 = [[-0.62, 0.24], [0, 0.34], [0.62, 0.24], [-0.34, -0.42], [0.34, -0.42]]; const names = ['crown', 'bird', 'umbrella', 'key', 'ship'], c = ['#a8322a', '#2f6a9a', '#3f8a4a', '#b0913a', '#7a4a9a'];
    box(this.g, 1.8, 0.2, 0.03, leather(0x3a2114), 0, 0.82, 0.05); this.bands = this.p.order.map((i, k) => { const b = box(this.g, 0.26, 0.15, 0.02, mat(new THREE.Color(c[i]).getHex(), { roughness: 0.7 }), (k - 2) * 0.33, 0.82, 0.075, false); for (const s of [-1, 1]) for (let q = 0; q < 5; q++) box(this.g, 0.025, 0.01, 0.01, mat(0xd8c38a), (k - 2) * 0.33 - 0.09 + q * 0.045, 0.82 + s * 0.06, 0.088, false); if (k < 4) slab(this.g, [[-0.02, -0.03], [0.025, 0], [-0.02, 0.03]], 0.01, mat(0xd8c38a), { bevel: 0, at: [(k - 1.5) * 0.33, 0.82, 0.07] }); return b; });
    for (let i = 0; i < 4; i++) { const a = this.at5[i], b = this.at5[i + 1]; pipe(this.g, [a[0], a[1], 0.05], [b[0], b[1], 0.05], 0.03, gold(), 7); }
    this.list = this.at5.map(([x, y], i) => { round(this.g, 0.29, 0.06, gold(), x, y, 0.07, 10); const g = sub(this.g, x, y, 0.13); round(g, 0.245, 0.08, mat(new THREE.Color(c[i]).getHex(), { roughness: 0.25, metalness: 0.2 }), 0, 0, 0, 24); add(g, new THREE.TorusGeometry(0.245, 0.02, 6, 24), gold(), 0, 0, 0.035); pic(g, names[i], 0.34, '#e6cf96', 0, 0, 0.043); const l = bulb(this.g, x, y - 0.335, 0.07, 0.032); return { g, l, show: this.v[i], r: 0 }; }); this.dots = [0, 1].map((i) => bulb(this.g, -0.9 + i * 1.8, -0.86, 0.06, 0.05));
  }
  down(e) { const i = this.hitAt(e, this.at5, 0.31), p = this.at(e); this.i = i; if (i < 0 || this.over) return; this.a = Math.atan2(p.y - this.at5[i][1], p.x - this.at5[i][0]); this.acc = 0; this.turned = false; if (this.stage === 0) { this.list[i].press = 1; if (this.p.order[this.pos] === i) { this.pos++; this.sfx.tumbler(this.pos); if (this.pos === 5) { this.stage = 1; this.sfx.clunk?.(); } } else if (!this.p.order.slice(0, this.pos).includes(i)) { this.pos = 0; this.sfx.slip(); } } }
  spin(i, d) { const was = this.v.filter((x) => !x).length; this.list[i].show += d; if (i < 4) this.list[i + 1].show -= d; this.p.turn(this.v, i, d); this.v.filter((x) => !x).length > was ? this.sfx.tumbler(2) : this.sfx.ratchet(); if (this.p.done(this.v)) this.solved(); }
  move(e) { if (!(this.i >= 0) || this.stage !== 1 || this.over) return; const p = this.at(e), a = Math.atan2(p.y - this.at5[this.i][1], p.x - this.at5[this.i][0]); let d = a - this.a; if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; this.a = a; this.acc -= d; if (Math.abs(this.acc) > 0.8) { const s = Math.sign(this.acc); this.acc = 0; this.turned = true; this.spin(this.i, s); } }
  up() { if (this.i >= 0 && this.stage === 1 && !this.turned && !this.over && this.armed) this.spin(this.i, 1); this.armed = this.stage === 1; this.i = -1; }
  next() { return this.stage ? this.p.way(this.v) : [this.p.order[this.pos]]; }
  state() { return [this.stage, ...this.v]; }
  load([s, ...v]) { if (s === 1 && v.some((x) => x % 4)) { this.stage = 1; this.armed = true; this.pos = 5; this.v = v.map((x) => ((Math.floor(x) % 4) + 4) % 4); this.list.forEach((l, i) => { l.show = this.v[i]; l.r = l.show; }); } }
  update(dt) { super.update(dt); this.list.forEach((l, i) => { l.press = smooth(l.press || 0, 0, dt, 7); const inn = this.stage === 0 && this.p.order.slice(0, this.pos).includes(i); l.g.position.z = smooth(l.g.position.z, 0.13 - (inn ? 0.045 : l.press * 0.04), dt); l.r = smooth(l.r, this.stage ? l.show : 0, dt, 9); l.g.rotation.z = -l.r * PI / 2; l.l.material = lamp(this.over || (this.stage ? !this.v[i] : inn) ? GREEN : this.help && !this.stage && this.p.order[this.pos] === i && this.live ? AMBER : OFF); }); this.dots.forEach((d, i) => { d.material = lamp(this.over || i < this.stage ? GREEN : OFF); }); }
}

// 15 Old mechanical safe. Put the loose wheels on the pegs until the drive turns the star.
const cog = (g, r, m, hub) => { const n = Math.round(r * 62), s = new THREE.Shape(); for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * 2 * PI, R = r + [-0.022, -0.022, 0.022, 0.022][i % 4]; i ? s.lineTo(Math.cos(a) * R, Math.sin(a) * R) : s.moveTo(Math.cos(a) * R, Math.sin(a) * R); } s.closePath(); const hs = []; if (r > 0.18) for (let i = 0; i < 4; i++) hs.push(new THREE.Path().absarc(Math.cos(i * PI / 2) * r * 0.55, Math.sin(i * PI / 2) * r * 0.55, r * 0.2, 0, 2 * PI, true)); slab(g, s, 0.06, m, { bevel: 0.006, holes: hs }); round(g, 0.05, 0.1, hub, 0, 0, 0.01, 10); };
export class Gears extends Lock {
  static id = 'gears';
  ground() { super.ground(painted(0x23302a, 0x6d7278, { chip: 0.2, rust: 0.2, cell: 0.03 }), brass()); }
  constructor(plate, o) {
    super(plate, o); this.p = P.gears(this.seed, o.train || 4); const n = this.p.wheels.length; this.v = Array(n).fill(-1); box(this.g, 1.96, 0.4, 0.05, dark(), 0, -0.76, 0.05); for (const y of [-0.55, -0.97]) box(this.g, 1.98, 0.03, 0.08, brass(), 0, y, 0.07); let x = -0.96; const sum = this.p.wheels.reduce((t, s) => t + P.SIZES[s] * 2, 0), gap = Math.min(0.04, (1.92 - sum) / n); this.tray = this.p.wheels.map((s) => { const r = Math.min(P.SIZES[s], 0.19); x += P.SIZES[s]; const q = [x * Math.min(1, 1.9 / (sum + gap * n)) + 0.02, -0.76]; x += P.SIZES[s] + gap; void r; return q; });
    this.pegs = this.p.pegs.map(([u, v]) => { round(this.g, 0.07, 0.03, brass(), u, v, 0.05, 12); return round(this.g, 0.032, 0.16, steel(), u, v, 0.1, 8); }); const d = this.p.drive, e = this.p.out; this.d = sub(this.g, ...d.at, 0.1); cog(this.d, P.SIZES[d.s], metal(0x9a4a22, 0.4, { rust: 0 }), dark()); box(this.d, 0.03, 0.14, 0.02, lamp(AMBER), 0, 0.09, 0.045, false); this.o = sub(this.g, ...e.at, 0.1); cog(this.o, P.SIZES[e.s], gold(), dark()); pic(this.o, 'star', 0.24, '#5a1f16', 0, 0, 0.065);
    this.list = this.p.wheels.map((s, i) => { const g = sub(this.g, ...this.tray[i], 0.14); cog(g, P.SIZES[s], metal([0xb09355, 0x8b9094, 0xa8884a, 0x7f868b, 0x94694a][i % 5], 0.4, { rust: 0.1 }), dark()); return { g, a: i, s }; }); this.a = 0;
  }
  spot(i) { return this.v[i] >= 0 ? this.p.pegs[this.v[i]] : this.tray[i]; }
  down(e) { if (this.over) return; const p = this.at(e); let b = -1, d = 9; this.list.forEach((l, i) => { const [x, y] = this.spot(i), k = Math.hypot(p.x - x, p.y - y); if (k < Math.max(0.17, P.SIZES[l.s]) && k < d) { d = k; b = i; } }); this.i = b; if (b >= 0) { this.was = this.v[b]; this.v[b] = -1; this.cur = [p.x, p.y]; this.sfx.click?.(); } }
  move(e) { if (!(this.i >= 0)) return; const p = this.at(e); this.cur = [p.x, p.y]; }
  up() { const i = this.i; this.i = -1; if (!(i >= 0)) return; let b = -1, d = 0.24; this.p.pegs.forEach(([x, y], k) => { const q = Math.hypot(this.cur[0] - x, this.cur[1] - y); if (q < d && !this.v.includes(k)) { d = q; b = k; } }); if (b >= 0) { if (this.p.clash(this.v, i, b)) { this.sfx.slip(); this.jam = 0.5; } else { this.v[i] = b; this.sfx.tumbler(this.v.filter((x) => x >= 0).length); } } if (this.p.done(this.v)) { this.sfx.ratchet(); this.solved(); } }
  next() { const i = this.p.goal.findIndex((g, k) => g >= 0 && this.v[k] !== g); return i < 0 ? null : [i, this.p.goal[i]]; }
  state() { return this.v; }
  load(v) { const q = Array(v.length).fill(-1); v.forEach((k, i) => { if (Number.isInteger(k) && k >= 0 && k < this.p.pegs.length && !q.includes(k) && !this.p.clash(q, i, k)) q[i] = k; }); if (!this.p.done(q)) this.v = q; }
  update(dt) { super.update(dt); this.a += dt * 1.1 * (this.live || this.over ? 1 : 0.35); const dir = this.p.turning(this.v), R = P.SIZES[this.p.drive.s], turn = (g, d, s) => { g.rotation.z = (d || 0) * this.a * (R / P.SIZES[s]) + (d ? 0 : g.rotation.z); }; this.d.rotation.z = this.a; if (dir[-1]) turn(this.o, dir[-1], this.p.out.s); const k = Math.min(1, dt * 15); this.list.forEach((l, i) => { const held = this.i === i, [x, y] = held ? this.cur : this.spot(i); l.g.position.x += (x - l.g.position.x) * (held ? 1 : k); l.g.position.y += (y - l.g.position.y) * (held ? 1 : k); l.g.position.z = smooth(l.g.position.z, held ? 0.26 : this.v[i] >= 0 ? 0.1 : 0.12, dt); if (dir[i]) turn(l.g, dir[i], l.s); }); const h = this.help && this.live && !this.over ? this.next() : null; this.pegs.forEach((q, i) => { q.material = h && h[1] === i && this.i === h[0] ? lamp(GREEN) : steel(); }); }
}

// 17 Industrial crate. A schematic of a machine nobody built: valves above, gauges below.
export class Energy extends Lock {
  static id = 'energy';
  ground() { super.ground(metal(0x565b5e, 0.5, { rust: 0.3 })); }
  constructor(plate, o) { super(plate, o); this.p = P.energy(this.seed, o.stages || [3, 4]); this.stage = 0; this.board = sub(this.g); this.dots = this.p.stages.map((_, i) => bulb(this.g, (i - (this.p.stages.length - 1) / 2) * 0.17, 0.95, 0.06, 0.04)); this.build(); }
  get st() { return this.p.stages[this.stage]; }
  build() {
    const g = this.board, s = this.st, n = s.n, U = 1.8 / n; g.clear(); this.v = Array(n).fill(0); this.U = U; this.xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * U); box(g, 1.94, 1.8, 0.02, mat(0x1a2430, { roughness: 0.8 }), 0, -0.02, 0.05); for (let i = 1; i < 9; i++) box(g, 1.92, 0.005, 0.004, lamp(0x24384a), 0, -0.9 + i * 0.2, 0.062, false);
    s.w.forEach((o, i) => o.forEach((w, j) => { if (!w) return; const a = this.xs[i], b = this.xs[j], dx = b - a, c = lamp(w < 0 ? 0xb0463a : ALIKE[i % 5]), y0 = 0.3, y1 = -0.16, t = Math.abs(w) * 0.022, ym = 0.16 - ((i * 2 + (w < 0 ? 1 : 0)) % 7) * 0.045, off = (w === 2 ? 0 : w < 0 ? 0.07 : -0.07) * (n > 3 ? 0.8 : 1); box(g, t, y0 - ym, 0.014, c, a + off, (y0 + ym) / 2, 0.07, false); box(g, Math.abs(dx) + t, t, 0.014, c, a + off + dx / 2, ym, 0.07, false); box(g, t, ym - y1, 0.014, c, b + off, (ym + y1) / 2, 0.07, false); slab(g, w < 0 ? [[-0.03, 0], [0.03, 0], [0.03, 0.02], [-0.03, 0.02]] : [[-0.035, 0.04], [0.035, 0.04], [0, 0]], 0.014, c, { bevel: 0, at: [b + off, y1 - 0.01, 0.07] }); }));
    this.knobs = this.xs.map((x, i) => { const r = Math.min(0.2, U * 0.36); round(g, r + 0.03, 0.04, dark(), x, 0.56, 0.06, 20); const q = sub(g, x, 0.56, 0.11); round(q, r, 0.09, metal(0xa83226, 0.5, { rust: 0 }), 0, 0, 0, 8); box(q, 0.035, r * 0.9, 0.03, lamp(0xe6dcc0), 0, r * 0.45, 0.055, false); round(q, r * 0.3, 0.12, steel(), 0, 0, 0.01, 10); const l = [0, 1, 2, 3, 4].map((k) => bulb(g, x + (k - 2) * Math.min(0.075, U * 0.13), 0.33, 0.07, 0.024, ALIKE[i % 5])); return { q, l, r: 0 }; });
    this.gauge = this.xs.map((x, j) => { const w = Math.min(0.3, U * 0.6); box(g, w, 0.66, 0.03, dark(), x, -0.54, 0.06); const top = 12, h = 0.6 / top; for (let k = 1; k < top; k++) box(g, w * 0.94, 0.004, 0.004, lamp(0x3a4a56), x, -0.84 + k * h, 0.1, false); const b = box(g, w * 0.6, 1, 0.02, lamp(AMBER), x, 0, 0.085, false), y = -0.84 + s.target[j] * h; for (const q of [-1, 1]) slab(g, [[0, 0], [q * 0.07, 0.035], [q * 0.07, -0.035]], 0.03, lamp(0xfff0c0), { bevel: 0, at: [x + q * w * 0.5, y, 0.09] }); box(g, w, 0.01, 0.01, lamp(0xfff0c0), x, y, 0.1, false); return { b, h, v: 0 }; }); this.dots.forEach((d, i) => { d.material = lamp(i < this.stage ? GREEN : OFF); });
  }
  step(i, d) { if (this.over || i < 0) return; const v = clamp(this.v[i] + d, 0, 4); if (v === this.v[i]) return this.sfx.slip(); this.v[i] = v; this.sfx.ratchet(); if (this.st.done(this.v)) { if (this.stage === this.p.stages.length - 1) this.solved(); else { this.sfx.tumbler(4); this.pause = 0.7; } } }
  which(e) { const p = this.at(e); return p.y > 0.2 ? this.xs.findIndex((x) => Math.abs(x - p.x) < this.U / 2) : -1; }
  down(e) { if (this.pause) return; const p = this.at(e); this.i = this.which(e); this.x = p.x; this.y = p.y; this.px = p.x; this.moved = false; }
  move(e) { if (!(this.i >= 0) || this.pause) return; const p = this.at(e), d = p.x - this.x + (p.y - this.y); if (Math.abs(d) > 0.13) { this.moved = true; this.x = p.x; this.y = p.y; this.step(this.i, Math.sign(d)); } }
  up() { if (this.i >= 0 && !this.moved && !this.pause) this.step(this.i, this.px < this.xs[this.i] - 0.02 ? -1 : 1); this.i = -1; }
  wheel(e) { if (!this.pause) this.step(this.which(e), e.delta > 0 ? -1 : 1); }
  next() { const i = this.v.findIndex((x, k) => x !== this.st.way[k]); return i < 0 ? null : [i, Math.sign(this.st.way[i] - this.v[i])]; }
  state() { return this.pause ? [this.stage + 1, ...Array(this.p.stages[this.stage + 1].n).fill(0)] : [this.stage, ...this.v]; }
  static vary = true;
  load([s, ...v]) { this.stage = clamp(Math.floor(s), 0, this.p.stages.length - 1); this.build(); if (v.length === this.st.n && v.every((x) => x >= 0 && x <= 4) && !this.st.done(v)) this.v = v.map(Math.floor); }
  update(dt) { super.update(dt); if (this.pause) { this.pause -= dt; if (this.pause <= 0) { this.pause = 0; this.stage++; this.build(); } } const r = this.st.read(this.v); this.knobs.forEach((k, i) => { k.r = smooth(k.r, this.v[i], dt); k.q.rotation.z = 2 - k.r; k.l.forEach((l, q) => { l.visible = q <= this.v[i] && (q > 0 || this.v[i] === 0); if (!this.v[i]) l.material = lamp(0x24384a); else l.material = lamp(ALIKE[i % 5]); }); }); this.gauge.forEach((q, j) => { q.v = smooth(q.v, clamp(r[j], 0, 12), dt, 9); q.b.scale.y = Math.max(0.006, q.v * q.h); q.b.position.y = -0.84 + (q.v * q.h) / 2; q.b.material = lamp(this.over || r[j] === this.st.target[j] ? GREEN : r[j] > this.st.target[j] ? RED : AMBER); }); }
}

// Several, one after another, on the same plate: what is done sinks away and the next one rises. The plate never goes anywhere.
export class Stages extends Lock {
  static id = 'stages'; static vary = true;
  list() { return []; }
  constructor(plate, o) { super(plate, o); this.o = o; this.defs = this.list(); this.stage = 0; this.dots = this.defs.map((_, i) => bulb(this.g, 1.0, 0.5 - i * 0.2, 0.06, 0.04)); this.put(); }
  put() { this.holder = sub(this.g); const [M, more] = this.defs[this.stage], fake = this.holder; this.m = new M(fake, { rig: null, seed: this.seed * 3 + this.stage * 101 + 5, help: this.help, ...more, bareInside: true }); this.m.camera = this.camera; if (this.m.g.children[0]) this.strip(); this.dots.forEach((d, i) => { d.material = lamp(i < this.stage ? GREEN : i === this.stage ? AMBER : OFF); }); if (this.live) this.rouse(); }
  // The stage's own plate is left out: this one is already there
  strip() { const k = this.m.g.children.filter((o) => o.isMesh && o.geometry.parameters?.width === 2.1); k.forEach((o) => o.removeFromParent()); this.holder.scale.setScalar(0.95); this.holder.position.x = -0.03; }
  rouse() { this.m.wake({ finish: () => this.passed(), sfx: this.sfx, help: this.help, rig: { camera: this.camera } }); }
  wake(o) { super.wake(o); if (this.m && !this.over) this.rouse(); return this; }
  sleep() { super.sleep(); this.m?.sleep(); }
  passed() { if (this.stage === this.defs.length - 1) { this.over = true; this.sfx.unlock(); this.finish('open'); return; } this.sfx.clunk?.(); this.gone = this.holder; this.old = this.m; this.old.sleep(); this.t = 0; this.stage++; this.put(); this.holder.position.z = -0.3; }
  down(e) { if (!this.gone) this.m.down(e); } move(e) { if (!this.gone) this.m.move(e); } up(e) { if (!this.gone) this.m.up(e); } wheel(e) { if (!this.gone) this.m.wheel(e); }
  solved() { this.stage = this.defs.length - 1; this.over = true; this.sfx.unlock(); setTimeout(() => this.finish('open'), 650); }
  next() { return this.m.next?.(); }
  state() { return this.m.over && this.stage < this.defs.length - 1 ? [this.stage + 1] : [this.stage, ...this.m.state()]; }
  load([s, ...v]) { const k = clamp(Math.floor(s), 0, this.defs.length - 1); if (k !== this.stage) { this.holder.removeFromParent(); this.stage = k; this.put(); } if (v.length) try { if (this.m.constructor.vary || v.length === this.m.state().length) this.m.load(v); } catch { /* begins this stage again */ } }
  update(dt) { super.update(dt); this.m.help = this.help; this.m.update(dt); if (this.gone) { this.t += dt * 1.8; this.gone.position.z = -this.t * 0.35; this.gone.scale.z = Math.max(0.05, 0.95 - this.t); this.holder.position.z = -0.3 * Math.max(0, 1 - this.t); if (this.t >= 1) { this.gone.removeFromParent(); this.gone = this.old = null; this.holder.position.z = 0; } } }
}
// 16 Private collection safe: the clockwork first, then the board behind it
export class Private extends Stages { static id = 'private'; ground() { super.ground(metal(0x2a3038, 0.3, { rust: 0 }), metal(0xa4a9ad, 0.22, { rust: 0 })); } list() { return [[Sync, { pins: 4, quick: 1.15 }], [Paths, { size: 6, colours: 5 }]]; } }
// 18 Black vault: four things you have met before, in black glass
export class Vault extends Stages { static id = 'vault18'; ground() { super.ground(mat(0x0a0b0e, { roughness: 0.2, metalness: 0.5 }), metal(0x3a3f45, 0.25, { rust: 0 })); } list() { return [[Gears, { train: 3 }], [Sync, { pins: 3, quick: 1.2 }], [Memory, { counts: [5, 5, 6] }], [Energy, { stages: [4] }]]; } }

export const LOCKS = { springs: Springs, zip: Zip, petals: Petals, symbols: Symbols, balance: Balance, tiles: Tiles, rings: Engraved, sequence: Seals, links: Linked, sync: Sync, paths: Paths, memory: Memory, emblem: Emblem, ornaments: Ornaments, gears: Gears, private: Private, energy: Energy, vault18: Vault };
// What to do, in a sentence: [name, the first times, after that]
export const TEXT = {
  springs: ['Two stiff catches', 'The needle leans on one spring. Push the other catch, hold it until it clicks, and watch the needle again.', 'Hold the catch the needle is pointing at.'],
  zip: ['A jammed zip', 'Drag the brass pull along the track. Where cloth is caught in it, drag the cloth out the way its arrow points.', 'Pull the cloth clear, then the zip.'],
  petals: ['A rose that turns', 'Tap a petal to turn it. Every rosebud belongs on the outside, so that the vine runs round the middle.', 'Buds outwards.'],
  symbols: ['Picture wheels', 'The luggage tag shows the pictures. Its arrow says which end to read it from. Tap above or below a picture, or drag the wheel.', 'Copy the tag, in the direction of its arrow.'],
  balance: ['Two leaking clasps', 'Press one side to fill it. The other leaks. Keep both in their green marks until the lights have climbed up the middle.', 'Both in the green, until the lights are up.'],
  tiles: ['Sliding tiles', 'Tap a tile next to the gap to slide it. Lead the glowing channel from the left to the socket on the right.', 'Lead the channel across.'],
  rings: ['Engraved rings', 'Turn each ring until its gap is under the arrow. A ring drags the next one in the other way. Start outside.', 'Gaps to the top. Outside first.'],
  sequence: ['Seals that light up', 'Watch the order, then press them in the same order. AGAIN shows it once more. Mistakes cost nothing but time.', 'Watch, then repeat.'],
  links: ['Latches on rods', 'Tap a latch to turn it. The ones its arrows point at turn as well. All six should stand upright and green.', 'All upright. Mind the arrows.'],
  sync: ['Two hands', 'Press on a dial to hold its hand still. Catch one in the coloured arc at the top, and keep it there until the other arrives.', 'Hold one at the top until the other gets there.'],
  paths: ['A board of sockets', 'Drag from a socket to the other one of its colour. Lines cannot cross. Drag back to shorten one.', 'Join each pair. No crossing.'],
  memory: ['Lit windows', 'Remember which windows are lit, then tap them. If a blue arrow shows, tap them as if the whole building had been turned that way.', 'Remember the windows. Mind the blue arrow.'],
  emblem: ['A broken emblem', 'Drag a piece onto another to swap them. Tap a piece to turn it. Put the family back together.', 'Drag to swap, tap to turn.'],
  ornaments: ['Five ornaments', 'Press them in the order of the coloured bands above. After that, turn them all upright. Each drags the next one along its rod the other way.', 'Order of the bands, then all upright.'],
  gears: ['Loose wheels', 'Put wheels from the tray on the pegs until the copper one on the left turns the star on the right. They have to touch, not overlap.', 'Join the drive to the star.'],
  private: ['Clockwork, then a board', 'First the two hands: hold one in the arc until the other arrives. Behind them there is a board of sockets to be joined.', 'Hands first, then the board.'],
  energy: ['A machine’s schematic', 'Turn the valves. Thick lines feed a gauge twice, thin ones once, red ones take away. Bring every gauge to its white mark.', 'Every gauge to its mark.'],
  vault18: ['It has four minds', 'Four mechanisms, one behind the other. You have seen each of them before. The lights on the right count them.', 'Four of them, one behind the other.'],
};
