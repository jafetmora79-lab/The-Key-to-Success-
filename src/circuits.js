// Toy circuits for the test set: trace the wires, match the signs, tune the wave, keep the beat.
// Invented for this game. They stand for nothing that exists.
import * as THREE from '../vendor/three.module.js';
import { mat, box, rod, add, metal } from './build.js';
import { Mechanism, sub, brass, dark } from './containers.js';

const glow = (c) => new THREE.MeshBasicMaterial({ color: c }), V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const TINT = [0xff5a3c, 0xffc23c, 0x58d0ff, 0x8dff7a, 0xe08aff];
// Five abstract signs, each a different shape as well as a different colour
export function glyph(parent, i, s = 0.12, color = TINT[i]) {
  const g = new THREE.Group(), m = glow(color); parent.add(g); const b = (w, h, x = 0, y = 0, r = 0) => { box(g, w * s, h * s, 0.03, m, x * s, y * s, 0, false).rotation.z = r; };
  if (i === 0) { b(2, 0.5); b(0.5, 2); } else if (i === 1) { b(2, 0.45, 0, 0.75); b(2, 0.45, 0, -0.75); } else if (i === 2) { b(1.7, 0.45, 0, 0.75); b(1.7, 0.45, 0, -0.75); b(0.45, 1.9, 0.8); b(0.45, 1.9, -0.8); } else if (i === 3) b(1.25, 1.25, 0, 0, Math.PI / 4); else { b(0.45, 1.8, -0.45, 0, 0.5); b(0.45, 1.8, 0.45, 0, -0.5); }
  return g;
}
class Circuit extends Mechanism {
  constructor(plate, o) { super(plate, o); this.slips = 0; box(this.g, 1.86, 1.86, 0.02, mat(0x17352c, { roughness: 0.9 }), 0, 0, 0.05, false); }
  base() { const m = metal(0x4b5054, 0.55, { rust: 0.15 }); box(this.g, 2.1, 2.1, 0.12, m, 0, 0, -0.02); }
  slip() { this.slips++; this.sfx.slip(); this.onSlip?.(); }
}
// Four posts on the left carry a sign. On the right the signs are at the far end of a tangle: follow the track back to its post.
export class Wires extends Circuit {
  constructor(plate, o) {
    super(plate, o); const k = (o.seed || 1) % 5, n = (this.n = 4), ys = (this.ys = [0.66, 0.22, -0.22, -0.66]);
    this.signs = [[0, 1, 2, 3], [2, 4, 0, 1], [3, 0, 4, 2], [1, 3, 0, 4], [4, 2, 1, 0]][k]; const P = [[2, 0, 3, 1], [1, 3, 0, 2], [3, 1, 0, 2], [2, 3, 1, 0], [1, 2, 3, 0]][(k * 3 + 1) % 5], M = [[1, 0, 3, 2], [0, 2, 1, 3], [3, 1, 2, 0]][(o.seed || 1) % 3];
    this.goal = ys.map((_, i) => P[i]); // post i on the right belongs to this row at the edge
    const edge = ys.map((_, i) => this.signs[i]), tan = mat(0xb58a3c, { metalness: 0.4 });
    ys.forEach((y, i) => { rod(this.g, 0.085, 0.085, 0.1, 10, brass(), -0.5, y, 0.1); glyph(this.g, this.signs[i], 0.065).position.set(-0.78, y, 0.08); rod(this.g, 0.075, 0.075, 0.08, 10, dark(), 0.02, y, 0.1); glyph(this.g, edge[i], 0.065).position.set(0.8, y, 0.08); });
    const seg = (a, b, m) => { const d = b.clone().sub(a), l = box(this.g, d.length() + 0.03, 0.04, 0.012, m, (a.x + b.x) / 2, (a.y + b.y) / 2, 0.064 + a.z, false); l.rotation.z = Math.atan2(d.y, d.x); };
    ys.forEach((y, i) => { const m = o.help ? glow(new THREE.Color(TINT[edge[P[i]]]).multiplyScalar(0.55)) : tan, z = i * 0.003, mid = ys[M[i]]; for (const [a, b] of [[V(0.02, y, z), V(0.14, y, z)], [V(0.14, y, z), V(0.36, mid, z)], [V(0.36, mid, z), V(0.42, mid, z)], [V(0.42, mid, z), V(0.64, ys[P[i]], z)], [V(0.64, ys[P[i]], z), V(0.7, ys[P[i]], z)]]) seg(a, b, m); });
    this.made = Array(n).fill(null); this.wire = ys.map((_, i) => { const w = box(this.g, 1, 0.055, 0.05, glow(TINT[this.signs[i]]), 0, 0, 0.17, false); w.visible = false; return w; });
  }
  lay(i, a, b) { const w = this.wire[i], dx = b.x - a.x, dy = b.y - a.y; w.visible = true; w.scale.x = Math.max(0.01, Math.hypot(dx, dy)); w.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, 0.17); w.rotation.z = Math.atan2(dy, dx); }
  row(y) { let b = 0; this.ys.forEach((q, i) => { if (Math.abs(q - y) < Math.abs(this.ys[b] - y)) b = i; }); return b; }
  down(e) { const p = this.at(e); if (this.over) return; if (this.pick !== undefined && p.x > -0.25) { this.hold = this.pick; return; } if (p.x < -0.2) { const i = this.row(p.y); if (this.made[i] === null) { this.hold = this.pick = i; this.from = p.clone(); this.sfx.click(); this.lay(i, V(-0.5, this.ys[i]), V(-0.36, this.ys[i])); } } }
  move(e) { if (this.hold === undefined) return; const p = this.at(e); this.lay(this.hold, V(-0.5, this.ys[this.hold]), p); this.end = p; }
  up(e) {
    if (this.hold === undefined || this.over) return; const i = this.hold, p = e?.nx === undefined ? this.end : this.at(e); this.hold = undefined; if (!p || p.x < -0.25) { this.lay(i, V(-0.5, this.ys[i]), V(-0.36, this.ys[i])); return; } // tapped: now tap the other end
    this.join(i, this.row(p.y));
  }
  join(i, r) { this.pick = undefined; if (this.made[i] !== null) return; if (this.goal[r] !== i || this.made.includes(r)) { this.wire[i].visible = false; this.slip(); return; } this.made[i] = r; this.lay(i, V(-0.5, this.ys[i]), V(0.02, this.ys[r])); this.sfx.tumbler(i); if (this.made.every((m) => m !== null)) this.solved(); }
}
// Four wheels of signs. Turning one turns the next as well. Match the row above.
export class Glyphs extends Circuit {
  constructor(plate, o) {
    super(plate, o); this.n = 4; const k = o.seed || 1, xs = (this.xs = [-0.66, -0.22, 0.22, 0.66]); this.want = xs.map((_, i) => (k * 3 + i * (1 + (k % 3))) % 5); this.have = this.want.slice();
    xs.forEach((x, i) => { box(this.g, 0.38, 0.38, 0.03, mat(0x0b1512), x, 0.56, 0.065, false); glyph(this.g, this.want[i], 0.1).position.set(x, 0.56, 0.1); box(this.g, 0.38, 0.7, 0.1, metal(0x5b6166, 0.5), x, -0.25, 0.08); box(this.g, 0.3, 0.44, 0.02, mat(0x0b1512), x, -0.25, 0.135, false); });
    this.wheel_ = xs.map((x) => { const g = sub(this.g, x, -0.25, 0.155); g.userData.s = Array.from({ length: 5 }, (_, j) => glyph(g, j, 0.1)); return g; }); this.lamps = xs.map((x) => box(this.g, 0.28, 0.05, 0.03, glow(0x2a1a10), x, -0.7, 0.07, false));
    for (let i = 0; i < 4; i++) this.turn(i, 1 + ((k + i * 2) % 4)); if (this.home() === 4) this.turn(0, 2); this.show();
  }
  turn(i, d) { for (const j of [i, i + 1]) if (j < 4) this.have[j] = (this.have[j] + d + 50) % 5; }
  home() { return this.have.filter((h, i) => h === this.want[i]).length; }
  show() { this.wheel_.forEach((g, i) => { g.userData.s.forEach((q, j) => (q.visible = j === this.have[i])); this.lamps[i].material.color.set(this.have[i] === this.want[i] ? 0x6dff5a : 0x2a1a10); }); }
  step(i, d) { if (this.over) return; const was = this.home(); this.turn(i, d); this.show(); this.home() > was ? this.sfx.tumbler(this.home()) : this.sfx.ratchet(); }
  down(e) { const p = this.at(e); this.hold = this.xs.findIndex((x) => Math.abs(p.x - x) < 0.22); this.y = p.y; this.moved = false; }
  move(e) { if (!(this.hold >= 0)) return; const y = this.at(e).y; while (Math.abs(y - this.y) > 0.24) { const s = Math.sign(y - this.y); this.y += s * 0.24; this.moved = true; this.step(this.hold, s); } }
  up() { if (this.hold >= 0 && !this.moved) this.step(this.hold, 1); this.hold = -1; if (this.home() === 4) this.solved(); }
  wheel(e) { const p = this.at(e), i = this.xs.findIndex((x) => Math.abs(p.x - x) < 0.22); if (i >= 0) { this.step(i, e.delta > 0 ? 1 : -1); this.up(); } }
}
// Two knobs, one wave. Drag across for how tight it is, up and down for how tall. Lay it over the amber one, three times.
export class Tune extends Circuit {
  constructor(plate, o) {
    super(plate, o); this.need = 3; this.done = 0; const k = o.seed || 1; this.goals = Array.from({ length: 3 }, (_, i) => ({ f: 1.4 + ((k * 7 + i * 11) % 9) * 0.32, a: 0.16 + ((k * 5 + i * 7) % 6) * 0.06 })); this.f = 2.6; this.a = 0.3; this.t = 0;
    box(this.g, 1.7, 1.06, 0.02, mat(0x06160d), 0, 0.26, 0.065, false); const line = (c) => { const g = new THREE.Group(); this.g.add(g); const m = glow(c); return Array.from({ length: 44 }, () => box(g, 0.05, 0.035, 0.01, m, 0, 0, 0.09, false)); };
    this.goal = line(0xd98a1c); this.mine = line(0x6dff7c); this.mine.forEach((m) => (m.position.z = 0.1)); this.knobs = [-0.5, 0.5].map((x) => { const g = sub(this.g, x, -0.6, 0.1); rod(g, 0.16, 0.18, 0.12, 14, dark(), 0, 0, 0); box(g, 0.03, 0.14, 0.03, mat(0xe6dcc0), 0, 0.08, 0.08, false); return g; }); this.lamps = [0, 1, 2].map((i) => add(this.g, new THREE.SphereGeometry(0.05, 8, 6), glow(0x3a2a18), (i - 1) * 0.14, -0.6, 0.08, false)); this.hum = 0;
  }
  get off() { const g = this.goals[Math.min(2, this.done)]; return Math.max(Math.abs(this.f - g.f) / 0.17, Math.abs(this.a - g.a) / 0.04); }
  get ok() { return this.off < (this.help ? 1.45 : 1); }
  down(e) { this.hold = this.at(e); }
  move(e) { if (!this.hold || this.over) return; const p = this.at(e); this.f = Math.max(1, Math.min(4.6, this.f + (p.x - this.hold.x) * 1.5)); this.a = Math.max(0.05, Math.min(0.5, this.a + (p.y - this.hold.y) * 0.3)); this.hold = p; }
  wheel(e) { this.f = Math.max(1, Math.min(4.6, this.f + Math.sign(e.delta) * 0.08)); }
  up() { this.hold = null; }
  update(dt) {
    super.update(dt); this.t += dt; if (!this.over) { this.hum = this.ok ? this.hum + dt : 0; if (this.hum > 0.55) { this.hum = 0; this.lamps[this.done].material = glow(0x6dff5a); this.sfx.tumbler(this.done); this.done++; if (this.done === this.need) this.solved(); } }
    const g = this.goals[Math.min(2, this.done)], put = (list, f, a) => list.forEach((m, i) => { const x = i / 43; m.position.x = -0.8 + x * 1.6; m.position.y = 0.26 + Math.sin(x * Math.PI * 2 * f + this.t * 1.2) * a; }); put(this.goal, g.f, g.a); put(this.mine, this.f, this.a); const c = this.ok ? 0xffffff : 0x6dff7c; this.mine[0].material.color.set(c); this.knobs[0].rotation.z = -this.f * 1.5; this.knobs[1].rotation.z = -this.a * 9;
  }
}
// A light runs along the row. Press as it crosses each marked lamp, and the remote remembers the rhythm.
export class Pulse extends Circuit {
  constructor(plate, o) {
    super(plate, o); const k = o.seed || 1; this.beats = [[1, 3, 6], [0, 2, 5], [1, 4, 6], [0, 3, 5], [2, 4, 6]][k % 5]; this.hit = new Set(); this.p = -1;
    this.pips = Array.from({ length: 8 }, (_, i) => { const x = -0.77 + i * 0.22, on = this.beats.includes(i); box(this.g, 0.17, 0.5, 0.06, metal(0x3a4046, 0.6), x, 0.3, 0.07); return box(this.g, 0.12, 0.42, 0.03, glow(on ? 0xa8611a : 0x12231c), x, 0.3, 0.11, false); });
    this.run = box(this.g, 0.05, 0.72, 0.04, glow(0xffffff), 0, 0.3, 0.15, false); this.btn = rod(this.g, 0.3, 0.34, 0.12, 18, mat(0xb8433b), 0, -0.5, 0.1); rod(this.g, 0.4, 0.4, 0.05, 18, dark(), 0, -0.5, 0.06); this.push = 0;
  }
  paint() { this.pips.forEach((m, i) => m.material.color.set(this.hit.has(i) ? 0x6dff5a : this.beats.includes(i) ? 0xa8611a : 0x12231c)); }
  down() { if (this.over) return; this.push = 1; const i = this.beats.find((b) => !this.hit.has(b) && Math.abs(this.p - b) < (this.help ? 0.75 : 0.56)); if (i === undefined) { this.hit.clear(); this.slip(); } else { this.hit.add(i); this.sfx.tumbler(this.hit.size); if (this.hit.size === this.beats.length) this.solved(); } this.paint(); }
  update(dt) { super.update(dt); this.push = Math.max(0, this.push - dt * 5); this.btn.position.z = 0.1 - this.push * 0.05; if (this.over) return; this.p += dt * 2.9; if (this.p > 8) { this.p = -1; if (this.hit.size) { this.hit.clear(); this.paint(); } } this.run.position.x = -0.77 + this.p * 0.22; this.run.visible = this.p > -0.5 && this.p < 7.5; }
}
export const CIRCUITS = { wires: Wires, glyphs: Glyphs, tune: Tune, pulse: Pulse };
export const CIRCUIT_TEXT = {
  wires: ['Trace the board', 'Each post on the left has a sign. Follow the tracks back from the same sign on the right, and run a wire to that post. Drag, or tap one end and then the other.', 'Join each sign to its own, through the tangle.'],
  glyphs: ['Match the signs', 'Tap or drag a wheel to change its sign. The next wheel turns with it, so work from the left.', 'Match the top row, left to right.'],
  tune: ['Find the note', 'Drag across to tighten the wave, up to make it taller. Lay it over the amber one and hold still.', 'Lay your wave over the amber one.'],
  pulse: ['Set the rhythm', 'Press as the white light crosses each amber lamp. All three in one pass.', 'Press on amber.'],
};
