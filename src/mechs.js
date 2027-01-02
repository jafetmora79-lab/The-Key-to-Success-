// More made-up mechanisms, on the same plate as those in containers.js: each works in the plate's own space, -1 to 1.
import * as THREE from '../vendor/three.module.js';
import { mat, metal, box, rod, add, slab } from './build.js';
import { Mechanism, sub, brass, steel, dark } from './containers.js';

const LAMP = (c) => new THREE.MeshBasicMaterial({ color: c });
// Stuck catches. Drag each one up; old grease gives a little at a time.
export class Latches extends Mechanism {
  constructor(plate, o) {
    super(plate, o); this.n = o.hard ? 3 : 2;
    this.list = Array.from({ length: this.n }, (_, i) => { const x = (i - (this.n - 1) / 2) * 0.72; box(this.g, 0.4, 1.5, 0.05, dark(), x, 0, 0.05); const g = sub(this.g, x, -0.45, 0.14); box(g, 0.46, 0.42, 0.14, brass(), 0, 0, 0); for (let k = 0; k < 3; k++) box(g, 0.36, 0.04, 0.04, steel(), 0, -0.1 + k * 0.1, 0.08); return { g, x, k: 0, free: 0 }; });
  }
  down(e) { const p = this.at(e); this.hold = this.list.findIndex((l) => Math.abs(p.x - l.x) < 0.3); this.y = p.y; }
  move(e) {
    const l = this.list[this.hold]; if (!l || this.over || l.k >= 1) return; const y = this.at(e).y, d = y - this.y; this.y = y;
    l.free = Math.min(1, l.free + Math.abs(d) * (this.help ? 0.35 : 0.2)); const was = l.k; l.k = Math.max(0, Math.min(l.free >= 1 ? 1 : l.free * 0.7, l.k + d * 1.1));
    if (Math.floor(l.k * 6) !== Math.floor(was * 6)) this.sfx.ratchet(); if (l.k >= 1) { this.sfx.tumbler(this.hold + 2); if (this.list.every((q) => q.k >= 1)) this.solved(); }
  }
  up() { this.hold = -1; }
  update(dt) { super.update(dt); for (const l of this.list) { if (l.k < 1 && this.list[this.hold] !== l) l.k = Math.max(0, l.k - dt * 0.6); l.g.position.y += (-0.45 + l.k * 0.9 - l.g.position.y) * Math.min(1, dt * 20); l.g.rotation.x = l.k >= 1 ? -0.3 : 0; } }
}
// A dial with three dead spots. The gauge climbs as you come near one; let go when it is full.
export class Dial extends Mechanism {
  constructor(plate, o) {
    super(plate, o); this.need = o.hard ? 4 : 3; this.done = 0; this.a = 0; const s = (o.seed || 1) * 1.7;
    this.spots = Array.from({ length: this.need }, (_, i) => ((Math.sin(s + i * 4.1) * 0.5 + 0.5) * 4.6 + 0.8 + i * 1.3) % 6.283);
    this.d = sub(this.g, -0.18, 0, 0.1); rod(this.d, 0.74, 0.78, 0.12, 24, dark(), 0, 0, 0); rod(this.d, 0.34, 0.4, 0.2, 14, brass(), 0, 0, 0.08); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; box(this.d, 0.02, i % 6 ? 0.07 : 0.14, 0.02, mat(0xe6dcc0), Math.cos(a) * 0.64, Math.sin(a) * 0.64, 0.07, false).rotation.z = a - Math.PI / 2; } box(this.d, 0.05, 0.3, 0.04, mat(0xc23a1e), 0, 0.22, 0.2, false);
    slab(this.g, [[-0.06, 0], [0.06, 0], [0, -0.1]], 0.04, mat(0xe0a51c), { at: [-0.18, 0.96, 0.1], bevel: 0 });
    box(this.g, 0.2, 1.6, 0.05, dark(), 0.84, 0, 0.04); this.fill = box(this.g, 0.12, 1, 0.03, LAMP(0xe08a1a), 0.84, 0, 0.08, false); this.lamps = this.spots.map((_, i) => add(this.g, new THREE.SphereGeometry(0.05, 7, 6), LAMP(0x3a2a18), 0.62, 0.3 - i * 0.2, 0.06, false));
  }
  lit() { this.lamps.forEach((l, i) => { l.material = LAMP(i < this.done ? 0x6dff5a : 0x3a2a18); }); }
  near() { const t = this.spots[this.done]; if (t === undefined) return 0; let d = Math.abs(((this.a - t) % 6.283 + 9.425) % 6.283 - Math.PI); return Math.max(0, 1 - d / 1.1); }
  get ok() { return this.near() > (this.help ? 0.83 : 0.89); }
  down(e) { const p = this.at(e); this.hold = true; this.last = Math.atan2(p.y, p.x + 0.18); }
  move(e) { if (!this.hold || this.over) return; const p = this.at(e), a = Math.atan2(p.y, p.x + 0.18); let d = a - this.last; if (d > Math.PI) d -= 6.283; if (d < -Math.PI) d += 6.283; this.last = a; this.spin(d); }
  spin(d) { const t = Math.floor(this.a / 0.2618); this.a += d; if (Math.floor(this.a / 0.2618) !== t) this.sfx.ratchet(); this.moved = true; }
  wheel(e) { if (!this.over) { this.spin(e.delta > 0 ? -0.09 : 0.09); this.settle = this.time + 0.5; } }
  up() { this.hold = false; if (this.moved) this.check(); this.moved = false; }
  check() { if (this.over || !this.ok) return; this.lamps[this.done].material = LAMP(0x6dff5a); this.sfx.tumbler(this.done); this.done++; if (this.done === this.need) this.solved(); }
  update(dt) { super.update(dt); if (this.settle && this.time > this.settle) { this.settle = 0; this.check(); } this.d.rotation.z = this.a; const k = this.over ? 1 : this.near(); this.fill.scale.y = 0.02 + k * 1.45; this.fill.position.y = -0.74 + k * 0.725; this.fill.material.color.set(this.ok ? 0x6dff5a : 0xe08a1a); }
}
// Bars with a hole each. Moving one drags the bar below it. All holes in the middle lets the rod drop.
export class Sliders extends Mechanism {
  constructor(plate, o) {
    super(plate, o); this.n = o.hard ? 5 : 4; const H = 1.6 / this.n; this.H = H; const tint = [0xa8884a, 0x7f868b, 0x8a4f33, 0xa8884a, 0x7f868b];
    this.bars = Array.from({ length: this.n }, (_, i) => { const y = 0.62 - i * H, g = sub(this.g, 0, y, 0.1), m = metal(tint[i], 0.4, { rust: 0.15 }); for (const s of [-1, 1]) { box(g, 0.66, H * 0.82, 0.1, m, s * 0.46, 0, 0); box(g, 0.05, H * 0.5, 0.05, dark(), s * 0.66, 0, 0.06); } box(this.g, 2, 0.02, 0.05, dark(), 0, y - H / 2, 0.05); return { g, y, p: 0 }; });
    this.rod = box(this.g, 0.15, 1.5, 0.08, metal(0xb7bcc0, 0.3, { rust: 0 }), 0, 1.62, 0.12); for (const s of [-1, 1]) box(this.g, 0.03, 1.7, 0.03, mat(0xe0a51c), s * 0.14, 0, 0.17, false);
    const k = o.seed || 1; for (let i = 0; i < this.n; i++) this.shift(i, [2, -1, 1, -2, 1][(i + k) % 5]); if (this.bars.every((b) => !b.p)) this.shift(0, 1);
  }
  shift(i, d) { const go = (j, q) => { const b = this.bars[j]; if (!b) return; b.p = Math.max(-3, Math.min(3, b.p + q)); }; go(i, d); go(i + 1, d); }
  down(e) { const p = this.at(e); this.hold = this.bars.findIndex((b) => Math.abs(p.y - b.y) < this.H / 2); this.x = p.x; }
  move(e) { if (this.hold === undefined || this.hold < 0 || this.over) return; const x = this.at(e).x; while (Math.abs(x - this.x) > 0.13) { const s = Math.sign(x - this.x); this.x += s * 0.17; this.step(this.hold, s); } }
  step(i, s) { const was = this.home(); this.shift(i, s); this.home() > was ? this.sfx.tumbler(this.home()) : this.sfx.ratchet(); }
  wheel(e) { const p = this.at(e), i = this.bars.findIndex((b) => Math.abs(p.y - b.y) < this.H / 2); if (i >= 0 && !this.over) { this.step(i, e.delta > 0 ? 1 : -1); this.up(); } }
  home() { return this.bars.filter((b) => !b.p).length; }
  up() { this.hold = -1; if (this.home() === this.n) this.solved(); }
  update(dt) { super.update(dt); const k = Math.min(1, dt * 16); this.bars.forEach((b) => { b.g.position.x += (b.p * 0.17 - b.g.position.x) * k; }); this.rod.position.y += ((this.over ? 0.1 : 1.62) - this.rod.position.y) * Math.min(1, dt * 8); }
  next() { const i = this.bars.findIndex((b) => b.p); return i < 0 ? null : { i, d: -Math.sign(this.bars[i].p) }; } // from the top down always works
}
