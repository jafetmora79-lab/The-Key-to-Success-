// Hands-on work at the powered machines: polishing and deburring wheels, and the key duplicator.
import * as THREE from '../vendor/three.module.js';
import { BLADE, CUTTER } from './profile.js';
import { KEY, MM } from './dims.js';
import { damp, flyTo, tween } from './rig.js';
import { motor, grind, sfx } from './audio.js';

const K = KEY / MM, V = (x, y, z) => new THREE.Vector3(x, y, z);
const perPixel = (rig) => (2 * Math.tan((rig.camera.fov * Math.PI) / 360) * rig.now.dist) / innerHeight; // metres

// Hold the key to a spinning wheel and slide it along. The machine is modelled in mm.
export class WheelWork {
  constructor({ rig }, machine, key, shavings, finish) {
    Object.assign(this, { rig, machine, key, shavings, finish });
    this.x1 = key.profile.x1;
    this.u = this.want = this.x1 / 2;
    this.gap = 16; this.speed = 0; this.on = false; this.seen = new Uint8Array(20);
    this.fresh = new THREE.Color(key.blade.fresh);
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
  get covered() { return this.seen.reduce((a, b) => a + b, 0) / this.seen.length; }
  update(dt) {
    this.speed = damp(this.speed, this.on ? 1 : 0, 3, dt);
    this.machine.wheel.rotation.x += this.speed * dt * 42;
    if (!this.on) return;
    const touching = this.held && this.speed > 0.6;
    this.gap = damp(this.gap, touching ? -0.4 : 9, 14, dt);
    this.u = damp(this.u, this.want, 16, dt);
    const c = this.machine.contact, p = this.key.profile, h = p.restY(this.u, { flat: 1.2, slope: 1, reach: 0.9 });
    this.key.position.set(c.x - this.u * K, c.y + (touching ? (Math.random() - 0.5) * 0.25 : 0), c.z + h * K + this.gap);
    const work = touching && this.gap < 1;
    grind(work ? 0.8 : 0, this.machine.soft ? 0.5 : 1);
    if (!work) return;
    this.seen[Math.min(19, Math.floor((this.u / this.x1) * 20))] = 1;
    p.smooth(this.u, 1.1, 1 - Math.exp(-dt * (this.machine.soft ? 3.4 : 4.2)));
    this.key.blade.refresh();
    if (Math.random() < dt * 26) this.shavings.spawn(c.x, c.y - 2, c.z, 1, this.fresh, 0.8);
    if (!this.told && this.covered > 0.85) { this.told = true; this.finish?.(); }
  }
  async dispose() { this.on = false; this.machine.switch.set(false); motor('wheel', false); grind(0); sfx.click(); const w = this.machine.wheel; tween(1.4, (k) => { w.rotation.x += 0.5 * (1 - k); }); }
}

// The duplicator: the tracer follows the original while you slide the carriage past the wheel.
const RUSHED = 0.04; // how much a hurried pass may leave standing
const DUP_CUTTER = { ...CUTTER, rough: 0.26 };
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
