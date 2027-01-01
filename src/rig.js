// Camera stations and tweens.
import * as THREE from '../vendor/three.module.js';

export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOut = (t) => 1 - (1 - t) ** 3;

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

// Move an object into a new parent, along a little arc, keeping its look continuous.
export function flyTo(obj, parent, { p, r = new THREE.Euler(), s = 1, arc = 0, seconds = 0.7 }) {
  parent.attach(obj);
  const p0 = obj.position.clone(), q0 = obj.quaternion.clone(), s0 = obj.scale.x;
  const q1 = new THREE.Quaternion().setFromEuler(r);
  return tween(seconds, (k) => {
    obj.position.lerpVectors(p0, p, k);
    obj.position.y += Math.sin(Math.PI * k) * arc;
    obj.quaternion.slerpQuaternions(q0, q1, k);
    obj.scale.setScalar(s0 + (s - s0) * k);
  });
}

// A station looks at `target` from `yaw`/`pitch`, backing off until `halfWidth` fits on screen.
export class Rig {
  constructor(camera) {
    this.camera = camera;
    this.now = { target: new THREE.Vector3(), yaw: 0, pitch: 0, dist: 1, fov: 40 };
    this.station = null;
    this.zoom = { x: 0, k: 1 }; // filing close-up, eased by the filing step
    this.shake = 0;
    this.time = 0;
  }
  #solve(s) {
    const tan = Math.tan((s.fov * Math.PI) / 360);
    return { ...s, dist: Math.max(s.dist, s.halfWidth / (tan * this.camera.aspect)) };
  }
  async go(station, seconds = 1.1) {
    this.station = station;
    const a = { ...this.now, target: this.now.target.clone() };
    if (!seconds) return this.#set(this.#solve(station));
    await tween(seconds, (k) => {
      if (this.station !== station) return;
      const b = this.#solve(station);
      const mix = (u, v) => u + (v - u) * k;
      // Move the eye, not the orbit, so turning round feels like turning your head.
      const eye = this.#eye(a).lerp(this.#eye(b), k);
      const yaw = mix(a.yaw, b.yaw), pitch = mix(a.pitch, b.pitch), dist = mix(a.dist, b.dist);
      this.#set({ yaw, pitch, dist, fov: mix(a.fov, b.fov), target: eye.sub(this.#offset(yaw, pitch, dist)) });
    });
  }
  #offset(yaw, pitch, dist) {
    return new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
  }
  #eye(s) { return s.target.clone().add(this.#offset(s.yaw, s.pitch, s.dist)); }
  #set(s) { this.now = { target: s.target.clone(), yaw: s.yaw, pitch: s.pitch, dist: s.dist, fov: s.fov }; }
  resize() { if (this.station) this.#set(this.#solve(this.station)); }

  update(dt) {
    this.time += dt;
    const s = this.now;
    const t = s.target.clone();
    t.x += this.zoom.x;
    const eye = t.clone().add(this.#offset(s.yaw, s.pitch, s.dist * this.zoom.k));
    const sway = s.dist * 0.0022;
    eye.x += Math.sin(this.time * 0.7) * sway;
    eye.y += Math.sin(this.time * 0.9) * sway;
    this.camera.position.copy(eye);
    this.camera.rotation.set(-s.pitch, s.yaw, 0, 'YXZ');
    if (this.shake > 0.001) {
      this.camera.rotation.z += (Math.random() - 0.5) * this.shake;
      this.camera.rotation.x += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.exp(-dt * 14);
    }
    this.camera.fov = s.fov;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
}
