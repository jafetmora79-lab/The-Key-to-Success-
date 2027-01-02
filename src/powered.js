// Hands-on work at the powered machines: polishing and deburring wheels, and the key duplicator.
import * as THREE from '../vendor/three.module.js';
import { BLADE, CUTTER } from './profile.js';
import { KEY, MM } from './dims.js';
import { damp, flyTo, tween } from './rig.js';
import { motor, grind, sfx } from './audio.js';

const K = KEY / MM, V = (x, y, z) => new THREE.Vector3(x, y, z);
const perPixel = (rig) => (2 * Math.tan((rig.camera.fov * Math.PI) / 360) * rig.now.dist) / innerHeight; // metres

// The polishing itself, apart from the machine: how warm each bit of the blade is, and what the wheel does to it.
// Cold metal hardly takes a shine, warm metal takes it fast, and metal that gets too hot goes rough again.
// So: slow, even passes, and off the wheel before a spot scorches. A deburring wheel runs cool, and only gets so far,
// but burrs drag on the felt: a key that is smooth when it comes to the polishing wheel shines almost without heat, and runs cooler.
export const WARM = 0.35, HOT = 0.85, CELLS = 20;
const REACH = 0.9, BRIGHT = 0.04, BURRED = 0.3; // rougher than this on the whole, it still has its burrs
export class Buffing {
  constructor(profile, soft = true) { Object.assign(this, { profile, soft }); this.heat = new Float32Array(CELLS); this.burns = 0; this.scorching = false; this.clean = soft && profile.finish() > 1 - BURRED; }
  at(i) { return ((i + 0.5) / CELLS) * this.profile.x1; }
  warmth(u) { return this.heat[Math.max(0, Math.min(CELLS - 1, Math.floor((u / this.profile.x1) * CELLS)))]; }
  // u: where the wheel is, or null when the key is off it
  step(dt, u = null) {
    const p = this.profile;
    for (let i = 0; i < CELLS; i++) {
      const near = u === null || !this.soft ? 0 : Math.max(0, 1 - Math.abs(this.at(i) - u) / (REACH * 1.6));
      this.heat[i] = Math.max(0, Math.min(1.15, this.heat[i] + dt * (near ? (this.clean ? 0.6 : 1.05) * near : -0.3)));
    }
    if (u === null) { this.scorching = false; return; }
    if (!this.soft) { p.smooth(u, REACH, 1 - Math.exp(-dt * 5), 0.2); return; }
    const t = this.warmth(u), burn = t >= 1;
    if (burn) { if (!this.scorching) this.burns++; p.scorch(u, 0.5, 1 - Math.exp(-dt * 2.2)); } else if (t < HOT) p.smooth(u, REACH, 1 - Math.exp(-dt * (t < WARM ? (this.clean ? 3 : 0.7) : this.clean ? 6 : 4)));
    this.scorching = burn;
  }
  // For each stretch of the blade: null where nothing was cut, else 0 (rough) to 1 (bright)
  shine() {
    const p = this.profile, best = this.soft ? BRIGHT : 0.24;
    return Array.from(this.heat, (_, c) => {
      let n = 0, sum = 0;
      for (let i = p.index((c / CELLS) * p.x1); i < p.index(((c + 1) / CELLS) * p.x1); i++) if (p.base[i] - p.h[i] > 0.01) { n++; sum += p.rough[i]; }
      return n ? Math.min(1, (1 - sum / n) / (1 - best)) : null;
    });
  }
  get done() { return this.shine().every((v) => v === null || v >= 0.995); }
}

// Hold the key to a spinning wheel and slide it along. The machine is modelled in mm.
export class WheelWork {
  constructor({ rig }, machine, key, shavings, { show, finish, burnt } = {}) {
    Object.assign(this, { rig, machine, key, shavings, show, finish, burnt });
    this.x1 = key.profile.x1;
    this.u = this.want = this.x1 / 2;
    this.gap = 16; this.speed = 0; this.on = false; this.beat = 0;
    this.buff = new Buffing(key.profile, machine.soft);
    if (machine.soft) key.profile.glow = new Float32Array(key.profile.n);
    this.fresh = new THREE.Color(key.blade.fresh); this.hot = new THREE.Color(0xff7a2a);
  }
  async start() {
    const c = this.machine.contact;
    await flyTo(this.key, this.machine.group, { p: V(c.x - this.u * K, c.y, c.z + BLADE.height * K + this.gap), r: new THREE.Euler(-Math.PI / 2, 0, 0), s: K, arc: 0.05, seconds: 0.6 });
    this.machine.switch.set(true); sfx.click(); motor('wheel', true, this.machine.soft ? 0.8 : 1.15);
    this.on = true;
  }
  down() { this.held = true; }
  up() { this.held = false; }
  move(e) { if (this.held) this.want = Math.max(0.3, Math.min(this.x1 - 0.2, this.want - (e.dx * perPixel(this.rig)) / KEY)); }
  update(dt) {
    this.speed = damp(this.speed, this.on ? 1 : 0, 3, dt);
    this.machine.wheel.rotation.x += this.speed * dt * 42;
    if (!this.on) return;
    const touching = this.held && this.speed > 0.6;
    this.gap = damp(this.gap, touching ? -0.4 : 9, 14, dt);
    this.u = damp(this.u, this.want, 16, dt);
    const c = this.machine.contact, p = this.key.profile, h = p.restY(this.u, { flat: 1.2, slope: 1, reach: 0.9 });
    this.key.position.set(c.x - this.u * K, c.y + (touching ? (Math.random() - 0.5) * 0.25 : 0), c.z + h * K + this.gap);
    const work = touching && this.gap < 1, b = this.buff, burns = b.burns;
    for (let t = dt; t > 0; t -= 0.05) b.step(Math.min(t, 0.05), work ? this.u : null); // the same at any frame rate
    const warm = work ? b.warmth(this.u) : 0;
    grind(work ? 0.55 + warm * 0.45 : 0, this.machine.soft ? 0.42 + warm * 0.55 : 1); // it sings higher as it warms
    if (b.burns > burns) { sfx.scorch(); this.burnt?.(); }
    if (b.scorching) this.rig.shake = Math.max(this.rig.shake, 0.002);
    if (work && Math.random() < dt * (b.scorching ? 60 : 26)) this.shavings.spawn(c.x, c.y - 2, c.z, 1, warm > HOT ? this.hot : this.fresh, 0.8);
    if ((this.beat -= dt) > 0) return;
    this.beat = 0.06;
    if (p.glow) for (let i = 0; i < p.n; i++) p.glow[i] = p.xAt(i) < 0 ? 0 : b.warmth(p.xAt(i));
    this.key.blade.refresh();
    this.show?.({ heat: b.soft ? warm || b.warmth(this.u) : null, cells: b.shine(), at: this.u / this.x1, on: work });
    if (!this.told && b.done) { this.told = true; sfx.ping(); this.finish?.(); }
  }
  async dispose() {
    this.on = false; this.machine.switch.set(false); motor('wheel', false); grind(0); sfx.click(); this.show?.(null);
    delete this.key.profile.glow; this.key.blade.refresh();
    const w = this.machine.wheel; tween(1.4, (k) => { w.rotation.x += 0.5 * (1 - k); });
  }
}

// The duplicator: the tracer follows the original while you slide the carriage past the wheel.
const RUSHED = 0.04; // how much a hurried pass may leave standing
const DUP_CUTTER = { ...CUTTER, rough: 0.36 }; // a machine cut is true, but it leaves burrs
export class Duplicating {
  constructor({ rig }, machine, original, blank, shavings) {
    Object.assign(this, { rig, machine, original, blank, shavings });
    this.end = Math.max(original.profile.x1, blank.profile.x1) + 1.4;
    this.u = this.want = this.end;
    this.h = this.#rest(this.u);
    this.on = false; this.speed = 0; this.load = 0; this.removed = 0; this.chips = 0;
    this.fresh = new THREE.Color(blank.blade.fresh);
    machine.move(this.u, this.h);
  }
  #rest(u) { return Math.max(this.#at(this.original.profile, u), this.#at(this.blank.profile, u)); }
  #at(p, u) { return u > p.x1 + 0.6 ? 1.2 : p.restY(Math.min(p.x1, u), DUP_CUTTER); }
  setPower(on) {
    this.on = on; this.machine.switch.set(on); sfx.click(); motor('dup', on, 1);
    this.machine.bulb.material.color.set(on ? 0xfff2cf : 0x6b624f);
  }
  down() { this.held = true; }
  up() { this.held = false; }
  move(e) { if (this.held) this.want = Math.max(-0.4, Math.min(this.end, this.want - (e.dx * perPixel(this.rig)) / KEY)); }
  update(dt) {
    this.speed = damp(this.speed, this.on ? 1 : 0, 2.5, dt);
    this.machine.wheel.rotation.x += this.speed * dt * 50;
    const cutting = this.on && this.speed > 0.7;
    // The wheel eats a limited depth per second. Where there is more metal than that in the way, it holds
    // the carriage back; pushing on regardless leaves the notch a little shallow until the next pass.
    const go = Math.max(-9 * dt, Math.min(9 * dt, (this.want - this.u) * Math.min(1, dt * 18)));
    const steps = Math.max(1, Math.ceil(Math.abs(go) / 0.05)), from = this.u;
    let removed = 0, over = 0, budget = 3.2 * dt;
    for (let i = 0; i < steps; i++) {
      const u = this.u + go / steps;
      const to = this.#at(this.original.profile, u), now = this.#at(this.blank.profile, u);
      let left = now - to;
      if (cutting && left > 0 && u > 0.05 && u < this.blank.profile.x1) {
        const bite = Math.min(left, budget);
        if (bite > 0) removed += this.blank.profile.press(u, now - bite, DUP_CUTTER);
        budget -= bite; left -= bite; over = Math.max(over, left);
        if (left > RUSHED) break;
      }
      this.u = u;
    }
    this.moved = this.u - from;
    // Don't let your hand run far ahead of a loaded carriage
    this.want += (this.u - this.want) * Math.min(1, this.load * dt * 4);
    this.load = damp(this.load, over > 0.02 ? 1 : 0, 14, dt);
    this.h = damp(this.h, this.#rest(this.u), 26, dt);
    this.machine.move(this.u, this.h + (removed ? (Math.random() - 0.5) * 0.02 : 0));
    this.machine.shield.rotation.x = damp(this.machine.shield.rotation.x, this.on ? 0 : -0.9, 8, dt);
    grind(removed > 0 ? 1 : 0, 1.3);
    if (removed > 0) {
      this.removed += removed;
      this.blank.blade.refresh();
      this.rig.shake = Math.max(this.rig.shake, 0.0016);
      this.chips += removed * 34;
      const at = this.machine.contactPoint ??= V(50, 84, -8);
      while (this.chips > 1) { this.chips--; this.shavings.spawn(at.x, at.y - 2, at.z, 1, this.fresh, 1); }
    }
  }
  // 0..1, how much of the original's profile has been traced down to
  progress() {
    const o = this.original.profile, b = this.blank.profile;
    let left = 0, all = 0;
    for (let i = 0; i < o.n; i++) { const x = o.xAt(i); if (x < 0 || x > b.x1) continue; all += o.base[i] - o.h[i]; left += Math.max(0, b.heightAt(x) - o.h[i]); }
    return all ? 1 - Math.min(1, left / all) : 1;
  }
  dispose() { if (this.on) this.setPower(false); grind(0); }
}
