// The two hands-on steps: chiselling marks, then filing notches. Works in press space (key units).
import * as THREE from '../vendor/three.module.js';
import { BLADE } from './profile.js';
import { makeFile, makeChisel, WORK } from './tools.js';
import { mat } from './build.js';
import { fileSound, sfx } from './audio.js';
import { tween, easeOut } from './rig.js';

const WORK_RATE = 0.02;     // metal removed per unit of rubbing, pushing
const PULL_RATE = 0.65;     // the return stroke bites less
const STROKE = [-3.4, 3.8]; // how far the file can slide before you must come back
const SNAP = 0.25;          // the file settles into a chisel mark this close
const X_MIN = 0.45, X_MAX = 9.2;
const clampX = (x) => Math.min(X_MAX, Math.max(X_MIN, x));
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

export class Workpiece {
  constructor(press, key) {
    this.press = press;
    this.key = key;
    this.profile = key.profile;
    this.marks = [];
  }
  addMark(x) {
    if (this.marks.some((m) => Math.abs(m.x - x) < 0.3)) return false;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1, 0.03), mat(0x2b1a12, { roughness: 1 }));
    mesh.position.set(x, 0, BLADE.thickness / 2 + 0.008);
    this.key.add(mesh);
    this.marks.push({ x, mesh });
    this.refreshMarks();
    return true;
  }
  undoMark() {
    const m = this.marks.pop();
    if (m) this.key.remove(m.mesh);
  }
  refreshMarks() {
    for (const { x, mesh } of this.marks) {
      const top = this.profile.heightAt(x) - 0.05, bottom = 1.15;
      mesh.visible = top > bottom + 0.05;
      mesh.scale.y = Math.max(0.01, top - bottom);
      mesh.position.y = (top + bottom) / 2;
    }
  }
  clearMarks() { while (this.marks.length) this.undoMark(); }
}

// Shared: turn a pointer position into a place along the blade.
function bladeX(rig, scale, press, nx) {
  const cam = rig.camera;
  const half = Math.tan((cam.fov * Math.PI) / 360) * rig.now.dist * rig.zoom.k * cam.aspect;
  return (cam.position.x + nx * half - press.position.x) / scale - WORK.x;
}

export class Marking {
  constructor(work, rig, scale, onChange) {
    Object.assign(this, { work, rig, scale, onChange });
    this.tool = makeChisel();
    this.tool.rotation.set(-0.12, 0.42, 0);
    work.press.add(this.tool);
    this.x = this.want = 5;
    this.poke = 0.6;
    this.busy = false;
  }
  move(e) { this.want = clampX(bladeX(this.rig, this.scale, this.work.press, e.nx)); }
  down(e) { this.move(e); this.armed = true; }
  async up(e) {
    if (!this.armed || this.busy) return;
    this.armed = false;
    this.move(e);
    this.x = this.want;
    this.busy = true;
    await tween(0.07, (k) => (this.poke = 0.6 - 0.6 * k), (t) => t * t);
    const ok = this.work.addMark(this.x);
    if (ok) { sfx.tap(); this.rig.shake = 0.006; navigator.vibrate?.(12); } else sfx.click();
    this.onChange(ok);
    this.busy = false; // the next tap may land while the chisel is still drawing back
    await tween(0.16, (k) => { if (!this.busy) this.poke = 0.6 * k; }, easeOut);
  }
  update(dt) {
    if (!this.busy) this.x = damp(this.x, this.want, 30, dt);
    this.tool.position.set(WORK.x + this.x, WORK.y + 2.55, BLADE.thickness / 2 + this.poke);
  }
  dispose() { this.work.press.remove(this.tool); }
}

export class Filing {
  constructor(work, rig, scale, shavings) {
    Object.assign(this, { work, rig, scale, shavings });
    this.tool = makeFile('notch', 0);
    this.tool.rotation.order = 'YXZ';
    work.press.add(this.tool);
    this.x = this.want = 5;
    this.stroke = 0;
    this.pressed = false;
    this.y = BLADE.height + 1;
    this.back = 6;
    this.speed = 0;
    this.push = true;
    this.chips = 0;
    this.removed = 0;
    this.bite = 0;
    this.fresh = new THREE.Color(work.key.type.cut);
  }

  move(e) {
    if (!this.pressed) { this.want = clampX(bladeX(this.rig, this.scale, this.work.press, e.nx)); return; }
    const upp = (2 * Math.tan((this.rig.camera.fov * Math.PI) / 360) * 24) / window.innerHeight;
    // A sideways drag steers; otherwise hold the line, because real rubbing wanders.
    const sideways = Math.abs(e.dx) > Math.abs(e.dy) * 1.3;
    this.steer = sideways ? (this.steer || 0) * 0.9 + e.dx * upp : 0;
    if (Math.abs(this.steer) > 0.35) this.held = false;
    if (!this.held) this.want = clampX(this.want + e.dx * upp * (sideways ? 0.5 : 0.05));
    this.#rub(-e.dy * upp * 1.7, sideways);
  }

  down(e) {
    if (e.touch) this.x = this.want = clampX(bladeX(this.rig, this.scale, this.work.press, e.nx));
    this.pressed = true;
    this.stroke = Math.max(STROKE[0], Math.min(STROKE[1], this.stroke));
    // On a mark, the chisel groove holds the file in line until you deliberately steer away.
    this.held = false;
    const near = this.work.marks.map((m) => m.x).sort((a, b) => Math.abs(a - this.want) - Math.abs(b - this.want))[0];
    if (near !== undefined && Math.abs(near - this.want) < SNAP) { this.want = near; this.held = true; }
    sfx.click();
  }
  up() { this.pressed = false; }

  // dz > 0 pushes the file away from you.
  #rub(dz, sideways) {
    const before = this.stroke;
    this.stroke = Math.min(STROKE[1], Math.max(STROKE[0], this.stroke + dz));
    let dist = Math.abs(this.stroke - before);
    if (!dist) return;
    this.push = dz > 0;
    this.travel = (this.travel || 0) + dist;
    const p = this.work.profile;
    let removed = 0;
    while (dist > 0) {
      const step = Math.min(0.25, dist);
      dist -= step;
      this.x += (this.want - this.x) * 0.25;
      if (!sideways && !this.held && this.x < 8.6) {
        // Gravity: off the marks, the file slides down into the notch it is already in.
        const l = p.restY(this.x - 0.05), r = p.restY(this.x + 0.05);
        const pull = Math.max(-0.02, Math.min(0.02, (l - r) * 0.25));
        this.x = clampX(this.x + pull);
        this.want = clampX(this.want + pull);
      }
      removed += p.file(this.x, WORK_RATE * step * (this.push ? 1 : PULL_RATE));
    }
    if (removed > 0) {
      this.removed += removed;
      this.bite = Math.min(1, this.bite + removed * 6);
      this.work.key.blade.refresh();
      this.work.refreshMarks();
      this.chips += removed * 26;
      const y = WORK.y + p.restY(this.x) + 0.1;
      while (this.chips > 1) {
        this.chips--;
        this.shavings.spawn(WORK.x + this.x, y, this.push ? -1 : 1, this.fresh, 0.6 + this.speed * 0.6);
        // Most dust falls on your side, where you can enjoy it.
        if (Math.random() < 0.6) this.shavings.spawn(WORK.x + this.x, y, 1, this.fresh, 0.5);
      }
    }
  }

  update(dt) {
    const p = this.work.profile;
    const v = (this.travel || 0) / Math.max(dt, 0.001);
    this.travel = 0;
    this.speed = damp(this.speed, Math.min(1, v / 55), v ? 30 : 16, dt);
    this.bite *= Math.exp(-dt * 8);
    if (!this.pressed) {
      this.x = damp(this.x, this.want, 22, dt);
      this.stroke = damp(this.stroke, 0, 6, dt);
    } else this.x = damp(this.x, this.want, 14, dt);

    const rest = p.restY(this.x);
    const depth = Math.max(0, Math.min(1, (BLADE.height - rest) / 1.6));
    fileSound(this.pressed ? this.speed : 0, this.push, depth);

    // Lifted: the file draws back towards you so both blades are in clear view.
    this.back = damp(this.back, this.pressed ? 0 : 4.6, this.pressed ? 26 : 9, dt);
    this.y = damp(this.y, this.pressed ? rest : Math.max(rest, BLADE.height - 0.2) + 0.45, this.pressed ? 34 : 12, dt);
    if (this.back < 3.4) this.y = Math.max(this.y, rest);
    const buzz = this.pressed ? this.speed * (0.012 + this.bite * 0.03) : 0;
    const yaw = 0.16;
    const z = this.back - this.stroke;
    this.tool.position.set(
      WORK.x + this.x + Math.sin(yaw) * z,
      WORK.y + this.y + (Math.random() * buzz),
      Math.cos(yaw) * z,
    );
    this.tool.rotation.set(this.pressed ? this.stroke * 0.004 : 0.03, yaw, (Math.random() - 0.5) * buzz * 1.5);

    // Lean in while working, sit back to compare.
    const z2 = this.rig.zoom;
    const in_ = this.pressed ? 1 : 0;
    z2.k = damp(z2.k, 1 - 0.16 * in_, 4, dt);
    z2.x = damp(z2.x, in_ * (this.x - 4) * 0.3 * this.scale, 4, dt);
    this.rig.shake = Math.max(this.rig.shake, this.pressed ? this.speed * this.bite * 0.0016 : 0);
  }

  dispose() {
    fileSound(0, true, 0);
    this.work.press.remove(this.tool);
    return tween(0.4, (k) => { this.rig.zoom.k += (1 - this.rig.zoom.k) * k; this.rig.zoom.x *= 1 - k; });
  }
}
