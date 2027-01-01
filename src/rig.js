// Tweens, and a camera that frames real object bounds.
import * as THREE from '../vendor/three.module.js';

export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

const tweens = new Set();
export function tween(seconds, fn, curve = ease) {
  return new Promise((done) => tweens.add({ t: 0, seconds, fn, curve, done }));
}
export function stepTweens(dt) {
  for (const w of [...tweens]) {
    w.t = Math.min(1, w.t + dt / w.seconds);
    w.fn(w.curve(w.t), w.t);
    if (w.t >= 1) { tweens.delete(w); w.done(); }
  }
}
export const wait = (s) => tween(s, () => {});

// Move an object into a new parent along a little arc, keeping its look continuous. arc is in metres.
export function flyTo(obj, parent, { p, r, q, s = 1, arc = 0, seconds = 0.6 }) {
  parent.attach(obj);
  const p0 = obj.position.clone(), q0 = obj.quaternion.clone(), s0 = obj.scale.x;
  const q1 = q || new THREE.Quaternion().setFromEuler(r || new THREE.Euler());
  const rise = new THREE.Vector3(0, arc, 0);
  if (arc) {
    parent.updateWorldMatrix(true, false);
    const inv = new THREE.Matrix4().copy(parent.matrixWorld).invert();
    rise.applyMatrix4(inv).sub(new THREE.Vector3().applyMatrix4(inv));
  }
  const token = (obj.userData.flight = {});
  return tween(seconds, (k) => {
    if (obj.userData.flight !== token) return;
    obj.position.lerpVectors(p0, p, k).addScaledVector(rise, Math.sin(Math.PI * k));
    obj.quaternion.slerpQuaternions(q0, q1, k);
    obj.scale.setScalar(s0 + (s - s0) * k);
  });
}

// Distance at which a box fits on screen, seen from yaw/pitch. Works for any aspect ratio.
export function fitDistance(min, max, yaw, pitch, fov, aspect, pad = 1.08) {
  const c = new THREE.Vector3().addVectors(min, max).multiplyScalar(0.5);
  const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch, yaw, 0, 'YXZ')).invert();
  const tan = Math.tan((fov * Math.PI) / 360);
  const v = new THREE.Vector3();
  let d = 0;
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).sub(c).applyQuaternion(rot);
    d = Math.max(d, v.z + (pad * Math.abs(v.x)) / (tan * aspect), v.z + (pad * Math.abs(v.y)) / tan);
  }
  return d;
}

// A station frames the box min..max from yaw/pitch.
export class Rig {
  constructor(camera) {
    this.camera = camera;
    this.now = { target: new THREE.Vector3(), yaw: 0, pitch: 0, dist: 1, fov: 40 };
    this.station = null;
    this.zoom = { x: 0, y: 0, k: 1 }; // lean in: eased by whichever step is active
    this.shake = 0;
    this.time = 0;
    this.calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }
  solve(s) {
    return {
      target: new THREE.Vector3().addVectors(s.min, s.max).multiplyScalar(0.5),
      yaw: s.yaw, pitch: s.pitch, fov: s.fov,
      dist: fitDistance(s.min, s.max, s.yaw, s.pitch, s.fov, this.camera.aspect, s.pad),
    };
  }
  async go(station, seconds = 0.9) {
    this.station = station;
    const a = { ...this.now, target: this.now.target.clone() };
    if (!seconds) return this.#set(this.solve(station));
    const z0 = { ...this.zoom };
    await tween(seconds, (k) => {
      if (this.station !== station) return;
      const b = this.solve(station);
      const mix = (u, v) => u + (v - u) * k;
      // Move the eye, not the orbit, so turning round feels like turning your head.
      const eye = this.#eye(a).lerp(this.#eye(b), k);
      const yaw = mix(a.yaw, b.yaw), pitch = mix(a.pitch, b.pitch), dist = mix(a.dist, b.dist);
      this.#set({ yaw, pitch, dist, fov: mix(a.fov, b.fov), target: eye.sub(this.#offset(yaw, pitch, dist)) });
      this.zoom.x = z0.x * (1 - k); this.zoom.y = z0.y * (1 - k); this.zoom.k = mix(z0.k, 1);
    });
  }
  #offset(yaw, pitch, dist) {
    return new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
  }
  #eye(s) { return s.target.clone().add(this.#offset(s.yaw, s.pitch, s.dist)); }
  #set(s) { this.now = { target: s.target.clone(), yaw: s.yaw, pitch: s.pitch, dist: s.dist, fov: s.fov }; }
  resize() { if (this.station) this.#set(this.solve(this.station)); }

  update(dt) {
    this.time += dt;
    const s = this.now;
    const t = s.target.clone();
    t.x += this.zoom.x; t.y += this.zoom.y;
    const eye = t.clone().add(this.#offset(s.yaw, s.pitch, s.dist * this.zoom.k));
    if (!this.calm) {
      const sway = s.dist * Math.tan((s.fov * Math.PI) / 360) * 0.004;
      eye.x += Math.sin(this.time * 0.7) * sway;
      eye.y += Math.sin(this.time * 0.9) * sway;
    }
    this.camera.position.copy(eye);
    this.camera.rotation.set(-s.pitch, s.yaw, 0, 'YXZ');
    if (this.shake > 0.0001) {
      const k = this.calm ? 0 : this.shake * (s.fov / 40);
      this.camera.rotation.z += (Math.random() - 0.5) * k;
      this.camera.rotation.x += (Math.random() - 0.5) * k;
      this.shake *= Math.exp(-dt * 14);
    }
    this.camera.fov = s.fov;
    // Close work needs a close near plane; far views need the depth precision back.
    this.camera.near = Math.min(0.05, Math.max(0.006, s.dist * this.zoom.k * 0.08));
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
}
