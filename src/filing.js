// Hands-on work at the vise: placing, clamping, marking, filing, brushing. In work space (key units),
// whose origin is the blank's shoulder. Every controller has down/move/up/update/dispose.
import * as THREE from '../vendor/three.module.js';
import { SKEW } from './vise.js';
import { BLADE, TOOLS, suits } from './profile.js';
import { KEY, MM, MM_IN_KEY } from './dims.js';
import { mat } from './build.js';
import { fileSound, sfx, motor } from './audio.js';
import { tween, easeOut, ease, damp, flyTo } from './rig.js';
import { TURNS } from './vise.js';
import { see } from './see.js';

const STROKE = 12;       // how far the file slides each way before you must come back (36 mm)
const REACH = 62;        // key units of stroke per screen height dragged
const GLIDE = 0.42;      // how much of that you see the file travel
const SNAP = 0.25;       // the file settles into a chisel mark this close
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ray = new THREE.Raycaster();
const hitPlane = new THREE.Plane(), planePoint = V(0, 0, 0), planeNormal = V(0, 0, 1);

// Where a pointer meets the blade's plane, in work space. z: which plane; the face you see is FACE, the blade's middle is 0
const FACE = BLADE.thickness / 2;
export function onBlade(rig, space, e, z = 0) {
  ray.setFromCamera({ x: e.nx, y: e.ny }, rig.camera);
  planePoint.set(0, 0, z).applyMatrix4(space.matrixWorld);
  hitPlane.setFromNormalAndCoplanarPoint(planeNormal, planePoint);
  const p = ray.ray.intersectPlane(hitPlane, V(0, 0, 0));
  return p ? space.worldToLocal(p) : null;
}

// A tool picked up from its resting place and put back afterwards
export class Held {
  constructor(space, tool) {
    this.space = space; this.tool = tool; this.obj = tool.obj;
    this.home = this.obj.parent;
    this.obj.userData.flight = null;
    space.attach(this.obj);
    this.p0 = this.obj.position.clone(); this.q0 = this.obj.quaternion.clone();
    this.t = 0;
  }
  pose(p, q, dt) {
    this.t = Math.min(1, this.t + dt / 0.42);
    const k = ease(this.t);
    this.obj.position.lerpVectors(this.p0, p, k);
    this.obj.position.y += Math.sin(Math.PI * k) * 12;
    this.obj.quaternion.slerpQuaternions(this.q0, q, k);
  }
  get ready() { return this.t >= 1; }
  release() { return flyTo(this.obj, this.home, { p: this.tool.home.p, r: this.tool.home.r, s: MM, arc: 0.04, seconds: 0.45 }); }
}

// The blank, its marks, and how clean it is
export class Workpiece {
  constructor(key) { this.key = key; this.profile = key.profile; this.marks = []; this.nicked = false; }
  get x1() { return this.profile.x1; }
  clampX(x) { return Math.min(this.x1 - 0.9, Math.max(0.45, x)); }
  // y: height the notch should reach, if something has measured it
  addMark(x, y) {
    if (this.marks.some((m) => Math.abs(m.x - x) < 0.3)) return false;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1, 0.02), mat(0x2b1a12, { roughness: 1 }));
    mesh.position.set(x, 0, BLADE.thickness / 2 + 0.006);
    this.key.add(mesh);
    if (y < BLADE.height - 0.15) { const line = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.02), mat(0xff9a1f, { emissive: 0xb35a00 })); line.position.set(x, y - 0.03, BLADE.thickness / 2 + 0.012); this.key.add(line); mesh.userData.line = line; }
    this.marks.push({ x, mesh });
    this.refresh();
    return true;
  }
  undoMark() { const m = this.marks.pop(); if (m) { this.key.remove(m.mesh); m.mesh.userData.line?.removeFromParent(); } }
  refresh() {
    for (const { x, mesh } of this.marks) {
      const top = this.profile.heightAt(x) - 0.04, bottom = 1.1;
      mesh.visible = top > bottom + 0.05;
      mesh.scale.y = Math.max(0.01, top - bottom);
      mesh.position.y = (top + bottom) / 2;
    }
  }
  clearMarks() { while (this.marks.length) this.undoMark(); }
}

// ---------- put the blank between the jaws ----------
export class Placing {
  constructor({ space, rig }, key, finish) { Object.assign(this, { space, rig, key, finish }); this.drag = null; }
  get targets() { return [this.key]; }
  down(e, hit) { if (hit && !this.gone) { this.drag = { moved: 0 }; this.space.attach(this.key); sfx.clink(); } }
  move(e) {
    if (!this.drag) return;
    this.drag.moved += Math.abs(e.dx) + Math.abs(e.dy);
    if (this.drag.moved < 8) return;
    const p = onBlade(this.rig, this.space, e);
    if (p) this.want = V(p.x - 3, p.y - 1, 1.5);
  }
  up() {
    if (!this.drag) return;
    const tap = this.drag.moved < 8, p = this.key.position;
    this.drag = this.want = null;
    // Anywhere near the jaws counts; the shoulder finds the jaw's edge by itself
    if (tap || (Math.abs(p.x) < 14 && p.y > -12 && p.y < 16)) { this.gone = true; this.#seat(); }
  }
  async #seat() {
    await flyTo(this.key, this.space, { p: V(-1.2, 3.4, 0.25), arc: 0.012, seconds: 0.35 });
    await flyTo(this.key, this.space, { p: V(0, 0, 0), seconds: 0.22 });
    sfx.click();
    this.finish('placed');
  }
  update(dt) {
    if (!this.want) return;
    this.key.position.lerp(this.want, 1 - Math.exp(-18 * dt));
    this.key.quaternion.slerp(new THREE.Quaternion(), 1 - Math.exp(-12 * dt));
  }
  dispose() {}
}

// ---------- turn the T-handle ----------
export class Clamping {
  // dir 1 tightens, -1 opens
  constructor({ rig, vise, precision }, dir, finish) {
    Object.assign(this, { rig, vise, dir, finish });
    this.t = dir > 0 ? 0 : 1;
    this.goal = this.t;
    this.squeeze = 0;
    this.gain = precision ? 3.2 : 1.25; // more travel than your hand really turned: kinder on the wrist
    this.ticks = 0;
    this.wobble = 0;
  }
  get targets() { return [this.vise.handle]; }
  #hub() { return this.vise.screw.localToWorld(this.vise.hub.clone()).project(this.rig.camera); }
  #angle(e) { const h = this.#hub(); const x = (e.nx - h.x) * this.rig.camera.aspect, y = e.ny - h.y; return { a: Math.atan2(y, x), r: Math.hypot(x, y) }; }
  down(e, hit) { if (!this.closed) { this.drag = { ...this.#angle(e), moved: 0, hit }; } }
  move(e) {
    if (!this.drag || this.closed) return;
    const now = this.#angle(e);
    let d = now.a - this.drag.a;
    d = ((d + Math.PI * 3) % (Math.PI * 2)) - Math.PI; // wrap
    if (now.r < 0.03) d = 0;
    this.drag.a = now.a;
    this.drag.moved += Math.abs(e.dx) + Math.abs(e.dy);
    this.#turn(-d * this.gain);
  }
  up() {
    if (this.drag && this.drag.hit && this.drag.moved < 8 && !this.closed) this.goal = Math.min(1, Math.max(0, this.t + this.dir * 0.36)); // tap: a good shove
    this.drag = null;
  }
  // radians of handle, clockwise positive
  #turn(a) {
    const before = this.t, next = this.t + a / (TURNS * Math.PI * 2);
    this.t = this.goal = Math.min(1, Math.max(0, next));
    if (this.dir > 0 && next > 1) this.squeeze += (next - 1) * TURNS * Math.PI * 2 * 0.35; // the metal pushes back
    this.#feel(before);
  }
  #feel(before) {
    this.ticks += Math.abs(this.t - before) * TURNS * 8;
    if (this.ticks > 1) { this.ticks %= 1; sfx.screw(this.t); }
    if (this.dir > 0 && (this.squeeze > 0.3 || (this.t >= 1 && this.goal >= 1 && !this.drag))) this.#close();
    if (this.dir < 0 && this.t < 0.45) this.#close();
  }
  async #close() {
    if (this.closed) return;
    this.closed = true;
    if (this.dir > 0) {
      const s0 = this.squeeze;
      sfx.creak();
      await tween(0.22, (k) => this.vise.set(1, s0 + (0.55 - s0) * k), easeOut);
      sfx.clunk(); this.rig.shake = 0.012; navigator.vibrate?.(18);
      await tween(0.16, (k) => this.vise.set(1, 0.55 - 0.1 * k));
    } else {
      const t0 = this.t;
      await tween(0.35, (k) => this.vise.set(t0 * (1 - k)), easeOut);
    }
    this.finish('turned');
  }
  update(dt) {
    if (this.closed) return;
    if (!this.drag && this.goal !== this.t) {
      const before = this.t;
      const step = dt * 1.5 * Math.sign(this.goal - this.t);
      this.t = Math.abs(this.goal - this.t) <= Math.abs(step) ? this.goal : this.t + step;
      this.#feel(before);
    }
    if (!this.closed) this.vise.set(this.t, this.squeeze);
  }
  dispose() {}
}

// ---------- chisel marks ----------
export class Marking {
  constructor({ space, rig, tools, cuts, depth }, work, onChange) {
    Object.assign(this, { rig, space, work, onChange, cuts, depth });
    // A line of light from the notch in the original down to the blank
    this.guide = new THREE.Mesh(new THREE.BoxGeometry(0.07, 8, 0.01), new THREE.MeshBasicMaterial({ color: 0xffb52e, transparent: true, opacity: 0.75, depthTest: false }));
    this.guide.renderOrder = 9; this.guide.visible = false; space.add(this.guide);
    this.chisel = new Held(space, tools.chisel);
    this.hammer = new Held(space, tools.hammer);
    this.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.31, -0.2 * rig.hand, 0, 'YXZ'));
    this.out = V(0, 0, 1).applyQuaternion(this.q);
    this.x = this.want = work.x1 / 2;
    this.gap = 1.2; this.swing = 1; this.busy = false;
  }
  #aim(e) {
    const p = onBlade(this.rig, this.space, e, FACE);
    if (!p) return;
    this.want = this.work.clampX(p.x);
    { // tap the notch in the original or the blank below it: near enough finds the middle
      const c = this.cuts.reduce((a, b) => (Math.abs(b - this.want) < Math.abs(a - this.want) ? b : a));
      this.on = Math.abs(c - this.want) < 0.7; if (this.on) this.want = c;
    }
  }
  move(e) { this.#aim(e); }
  down(e) { this.#aim(e); this.armed = true; }
  async up(e) {
    if (!this.armed || this.busy) return;
    this.armed = false;
    this.#aim(e);
    this.x = this.want;
    this.busy = true;
    await tween(0.06, (k) => { this.gap = 1.2 * (1 - k); }, easeOut);
    await tween(0.07, (k) => { this.swing = 1 - k; }, (t) => t * t);
    const ok = this.work.addMark(this.x, this.depth?.(this.x));
    if (ok) { sfx.tap(); this.rig.shake = 0.012; navigator.vibrate?.(12); } else sfx.click();
    this.onChange(ok);
    if (ok && this.depth) { // the jig's second pin: the next bare notch along is struck in the same movement
      const next = this.cuts.filter((c) => !this.work.marks.some((m) => Math.abs(m.x - c) < 0.3)).sort((a, b) => Math.abs(a - this.x) - Math.abs(b - this.x))[0];
      if (next !== undefined) { await tween(0.1, (k) => { this.gap = 0.5 * Math.sin(k * Math.PI); this.x = this.want = this.x + (next - this.x) * k; }); if (this.work.addMark(next, this.depth(next))) { sfx.tap(); this.onChange(true); } }
    }
    this.busy = false; // the next tap may land while the hammer is still drawing back
    await tween(0.18, (k) => { if (!this.busy) { this.gap = 1.2 * k; this.swing = k; } }, easeOut);
  }
  update(dt) {
    if (!this.busy) this.x = damp(this.x, this.want, 30, dt);
    this.guide.visible = !!this.on; this.guide.position.set(this.want, 4.2, BLADE.thickness / 2);
    const tip = V(this.x, 2.1, BLADE.thickness / 2).addScaledVector(this.out, this.gap * 0.9);
    see.at(this.space.localToWorld(V(this.x, 2.1, BLADE.thickness / 2)), 2 * KEY, 2.2 * KEY, this.gap < 1 ? 1 : 0.55);
    this.chisel.pose(tip, this.q, dt);
    const cap = tip.clone().addScaledVector(this.out, 52 * MM_IN_KEY + this.swing * 5);
    this.hammer.pose(cap, this.q, dt);
  }
  dispose() { this.guide.removeFromParent(); this.chisel.release(); this.hammer.release(); }
}

// ---------- filing ----------
export class Filing {
  constructor({ space, rig, tools, shavings, steady, magnify }, work, target, kind) {
    Object.assign(this, { space, rig, tools, shavings, work, target, steady, magnify });
    this.x = this.want = work.x1 / 2;
    this.stroke = 0;
    this.pressed = false;
    this.y = BLADE.height + 2; this.back = 24;
    this.speed = 0; this.push = true; this.travel = 0;
    this.chips = 0; this.removed = 0; this.bite = 0; this.time = 0;
    this.rock = 0; this.lean = 0;
    this.close = 1; // magnification: 1 is the whole blade, smaller is closer
    this.fresh = new THREE.Color(work.key.blade.fresh);
    this.q = new THREE.Quaternion();
    this.setTool(kind);
  }
  setTool(kind) {
    if (kind === this.kind) return;
    this.pressed = false;
    this.held?.release();
    this.kind = kind;
    this.spec = TOOLS[kind];
    this.held = new Held(this.space, this.tools[kind]);
    this.front = this.held.obj.userData.front * MM_IN_KEY; // edge length ahead of the contact point
    this.range = this.spec.power ? 2 : STROKE;
    this.keen = suits(kind, this.target.shape);
  }
  // You aim at the face you see, not at the middle of the metal behind it
  #aim(e) { const p = onBlade(this.rig, this.space, e, FACE); if (p) this.want = this.work.clampX(p.x); this.over = e.touch ? null : e; }

  // Lean in to look, by button or mouse wheel. Nothing else ever moves this camera.
  look(e, k) {
    const near = this.magnify ? 0.4 : 0.55;
    this.close = k === undefined ? (this.close < 1 ? 1 : near) : Math.max(near, Math.min(1, this.close * k));
    if (this.pressed) return;
    const p = e && onBlade(this.rig, this.space, e, FACE);
    this.focus = p ? this.work.clampX(p.x) : this.x;
  }
  wheel(e) { this.look(e, Math.exp(Math.max(-60, Math.min(60, e.delta)) * 0.004)); }
  down(e) {
    if (!this.held.ready) return;
    if (e.touch) { this.#aim(e); this.x = this.want; }
    this.pressed = true;
    this.steer = 0;
    // On a mark, the chisel groove holds the file in line until you deliberately steer away.
    const near = this.work.marks.map((m) => m.x).sort((a, b) => Math.abs(a - this.want) - Math.abs(b - this.want))[0];
    this.held.line = near !== undefined && Math.abs(near - this.want) < SNAP * (this.steady ? 1.5 : 1);
    if (this.held.line) this.want = near;
    sfx.click();
    if (this.spec.power) motor('hand', true, this.spec.pitch);
  }
  up() { if (this.pressed && this.spec.power) motor('hand', false); if (this.pressed) this.lifted?.(this.x); this.pressed = false; }
  move(e) {
    if (!this.pressed) { this.#aim(e); return; }
    const upp = this.rig.viewHeight() / KEY / innerHeight;
    // Rub along the file as you see it, or straight up and down: both are strokes. Only what is left over steers.
    const dx = e.dx * this.rig.hand, along = Math.sign(e.dy) * Math.min(Math.abs(e.dy) * 1.25, Math.max(0, dx * Math.sign(e.dy)));
    const across = (dx - along) * this.rig.hand, rub = Math.sign(e.dy) * Math.hypot(e.dy, along * 0.6);
    // A sideways drag steers; otherwise hold the line, because real rubbing wanders.
    const sideways = Math.abs(across) > Math.abs(e.dy) * 1.3;
    this.steer = sideways ? this.steer * 0.9 + across * upp : 0;
    if (Math.abs(this.steer) > 0.35) this.held.line = false;
    if (!this.held.line) this.want = this.work.clampX(this.want + across * upp * (this.spec.power ? 0.9 : sideways ? 0.75 : this.steady ? 0.015 : 0.05));
    if (!this.spec.power) this.#rub((-rub * REACH) / innerHeight, sideways);
  }

  // dz > 0 pushes the file away from you.
  #rub(dz, sideways) {
    const before = this.stroke;
    this.stroke = Math.min(STROKE, Math.max(-STROKE, this.stroke + dz));
    const dist = Math.abs(this.stroke - before);
    if (!dist) return;
    this.push = dz > 0;
    this.travel += dist;
    this.#cut(dist * this.keen * (this.push ? this.spec.push : this.spec.pull), Math.ceil(dist / 0.6), sideways);
  }
  #cut(work, steps, sideways) {
    const p = this.work.profile, tool = this.spec;
    let removed = 0;
    for (let i = 0; i < steps; i++) {
      this.x += (this.want - this.x) * 0.25;
      if (!sideways && !this.held.line && !tool.power && this.x < this.work.x1 - 1.4) {
        // Gravity: off the marks, the file slides down into the notch it is already in.
        const pull = Math.max(-0.02, Math.min(0.02, (p.restY(this.x - 0.05, tool) - p.restY(this.x + 0.05, tool)) * 0.25));
        this.x = this.work.clampX(this.x + pull);
        this.want = this.work.clampX(this.want + pull);
      }
      const stop = tool.guided ? this.target.restY(Math.min(this.x, this.target.x1), tool) : undefined;
      removed += p.file(this.x, work / steps, tool, stop);
    }
    if (removed <= 0) return;
    this.removed += removed;
    this.bite = Math.min(1, this.bite + removed * 7);
    this.dirty = true;
    this.chips += removed * 55;
    const y = p.restY(this.x, tool) + 0.1;
    while (this.chips > 1) {
      this.chips--;
      const dir = this.push ? -1 : 1;
      this.shavings.spawn(this.x, y, dir * 0.5, dir, this.fresh, 0.5 + this.speed * 0.6);
      if (Math.random() < 0.6) this.shavings.spawn(this.x, y, 0.5, 1, this.fresh, 0.45); // most dust falls on your side
    }
  }

  update(dt) {
    const p = this.work.profile, tool = this.spec;
    this.time += dt;
    if (tool.power && this.pressed) {
      this.push = Math.cos(this.time * 46) > 0;
      this.travel = 110 * dt;
      this.#cut(tool.push * tool.power * dt, 3, false);
    }
    const v = this.travel / Math.max(dt, 0.001);
    this.travel = 0;
    this.speed = damp(this.speed, Math.min(1, v / 190), v ? 30 : 16, dt);
    this.bite *= Math.exp(-dt * 8);
    if (this.dirty) { this.work.key.blade.refresh(); this.work.refresh(); this.dirty = false; }
    this.x = damp(this.x, this.want, this.pressed ? 14 : 22, dt);
    if (!this.pressed) this.stroke = damp(this.stroke, 0, 6, dt);
    if (!this.pressed && this.over && Math.abs(this.rig.zoom.k - this.close) > 0.002) this.#aim(this.over); // the view moved under a still pointer

    const rest = p.restY(this.x, tool);
    const depth = Math.max(0, Math.min(1, (BLADE.height - rest) / 1.6));
    fileSound(this.pressed ? this.speed : 0, this.push, depth, tool.pitch, this.bite, tool.rough);

    // Lifted: the file draws back towards you so both blades are in clear view.
    const u = this.held.obj.userData, drive = tool.guided && this.pressed ? Math.sin(this.time * 46) : 0;
    this.back = damp(this.back, this.pressed ? 0 : this.front + 1.6, this.pressed ? 24 : 9, dt);
    const lift = Math.max(rest, BLADE.height - 0.3) + 0.4;
    this.y = damp(this.y, this.pressed ? rest : lift, this.pressed ? 34 : 12, dt);
    if (this.back < this.front) this.y = Math.max(this.y, rest); // never sink into the metal
    // The file stays square to the blade, exactly as it cuts. A three-square file is rocked from flank to flank.
    const on = this.pressed && this.held.ready;
    if (on) this.rock += v * dt * 0.16;
    this.lean = damp(this.lean, on && u.rock && depth > 0.03 ? Math.sin(this.rock) : 0, 16, dt);
    const buzz = on ? this.speed * (0.004 + this.bite * 0.022) : 0, z = this.back - this.stroke * GLIDE;
    this.q.setFromEuler(new THREE.Euler(0, 0, this.lean * (u.rock || 0) + (Math.random() - 0.5) * buzz * 0.6, 'YXZ'));
    // Lifted, it hangs on your side of the blade, which the slanted view draws to one side: shift it so its tip is under the pointer
    const aside = Math.max(0, this.back - this.front - FACE) * SKEW * this.rig.hand;
    this.held.pose(V(this.x - aside - this.lean * (u.shift || 0) * MM_IN_KEY, this.y + Math.random() * buzz, z), this.q, dt);
    if (u.spin) u.spin.rotation.z += dt * (this.pressed ? 60 : 4);
    if (u.slide) u.slide.position.z = drive * 2.6;
    see.at(this.space.localToWorld(V(this.x, Math.min(rest + 0.7, BLADE.height), 0)), 2.3 * KEY, 2.3 * KEY, on ? 1 : 0);

    // The camera holds still while you work. Only looking closer moves it, and never mid-stroke.
    const r = this.rig.zoom, w = (1 - this.close) * 1.1;
    r.k = damp(r.k, this.close, 7, dt);
    if (!this.pressed) { r.x = damp(r.x, w * ((this.focus ?? this.x) - 4.5) * KEY, 7, dt); r.y = damp(r.y, -w * 1.9 * KEY, 7, dt); }
    (this.eye ??= V(0, 0, 0)).set(this.x, Math.min(rest + 0.42, 2.7), BLADE.thickness / 2); // what the magnifier looks at
  }
  dispose() { this.up(); fileSound(0, true, 0); this.held.release(); }
}

// ---------- sweep the filings away ----------
export class Brushing {
  constructor({ space, rig, tools, shavings }, work, finish) {
    Object.assign(this, { space, rig, shavings, work, finish });
    this.brush = new Held(space, tools.brush);
    this.x = this.want = 12; this.vx = 0; this.down_ = false; this.stroked = 0;
    this.start = Math.max(1, shavings.left());
    this.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0.25 * rig.hand, 0, 'YXZ'));
  }
  #aim(e) { const p = onBlade(this.rig, this.space, e); if (p) this.want = Math.max(-3, Math.min(21, p.x)); }
  down(e) { this.#aim(e); this.down_ = true; }
  up() { this.down_ = false; }
  move(e) { this.#aim(e); }
  update(dt) {
    const before = this.x;
    this.x = damp(this.x, this.want, 20, dt);
    this.vx = (this.x - before) / Math.max(dt, 0.001);
    const on = this.down_ && this.brush.ready;
    this.y = damp(this.y ?? 6, on ? 2.1 : 5.5, 20, dt);
    const sweepZ = Math.sin(this.x * 0.9) * 2.2 + 1.5;
    see.at(this.space.localToWorld(V(this.x, 2, 0)), 4 * KEY, 4 * KEY, on ? 0.8 : 0);
    this.brush.pose(V(this.x, this.y, sweepZ), this.q, dt);
    if (on && Math.abs(this.vx) > 6) {
      this.stroked += Math.abs(this.x - before);
      const n = this.shavings.sweep(this.x, sweepZ, 6.5, Math.sign(this.vx) * Math.min(90, 30 + Math.abs(this.vx)), 30);
      sfx.brush(Math.min(1, Math.abs(this.vx) / 90), n);
    }
    if (!this.done && this.stroked > 26 && this.shavings.left() <= this.start * 0.12) { this.done = true; this.finish('clean'); }
  }
  dispose() { this.brush.release(); }
}

// ---------- turn something over in your hand ----------
export class Inspecting {
  constructor(pivot, { yaw = -0.35, pitch = 0.25 } = {}) { this.pivot = pivot; this.yaw = this.wy = yaw; this.pitch = this.wp = pitch; this.t = 0; this.touched = false; }
  down() { this.drag = true; this.touched = true; }
  move(e) { if (this.drag) { this.wy += e.dx * 0.011; this.wp = Math.max(-1.5, Math.min(1.5, this.wp + e.dy * 0.011)); } }
  up() { this.drag = false; }
  update(dt) {
    this.t += dt;
    this.yaw = damp(this.yaw, this.wy, 14, dt); this.pitch = damp(this.pitch, this.wp, 14, dt);
    this.pivot.rotation.set(this.pitch, this.yaw + (this.touched ? 0 : Math.sin(this.t * 1.1) * 0.35), 0);
  }
  dispose() {}
}
