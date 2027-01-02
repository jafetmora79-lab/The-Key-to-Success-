// Metal shavings: one instanced mesh of tiny curls that fly, fall, settle, and can be brushed away.
// Units are those of the parent (key units at the vise).
import * as THREE from '../vendor/three.module.js';

const MAX = 480, HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
export class Shavings {
  // ground(x, z): resting height under a point. near(bit): is this bit still on the work?
  constructor(parent, { ground, size = 1, near = () => false }) {
    Object.assign(this, { ground, size, near });
    const geo = new THREE.TorusGeometry(0.085 * size, 0.022 * size, 3, 6, 4.4);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ metalness: 0.6, roughness: 0.32, flatShading: true }), MAX);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX; i++) this.mesh.setColorAt(i, new THREE.Color(1, 1, 1));
    this.bits = [];
    this.o = new THREE.Object3D();
    this.clear();
    parent.add(this.mesh);
  }
  clear() {
    this.bits.length = 0; this.idle = 9; // seconds since the last one flew
    this.next = 0;
    for (let i = 0; i < MAX; i++) this.mesh.setMatrixAt(i, HIDDEN);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  spawn(x, y, z, dir, color, power = 1) {
    const i = this.next, R = Math.random, k = this.size * power;
    this.next = (i + 1) % MAX; this.idle = 0;
    this.bits[i] = {
      live: true, age: 0, p: [x + (R() - 0.5) * 0.5 * this.size, y, z],
      v: [(R() - 0.5) * 22 * k, (4 + R() * 20) * k, dir * (6 + R() * 26) * k],
      r: [R() * 6, R() * 6, R() * 6], w: [(R() - 0.5) * 24, (R() - 0.5) * 24], s: R() < 0.45 ? [0.4 + R() * 0.5, 0.25 + R() * 0.3, 0.8] : [0.6 + R() * 0.7, 0.6 + R() * 0.7, 1 + R() * 2.4], // flakes, and curls drawn out like springs
    };
    this.mesh.setColorAt(i, color);
    this.mesh.instanceColor.needsUpdate = true;
  }
  // Push settled bits along with a brush at (x, z)
  sweep(x, z, radius, vx, vz) {
    let moved = 0;
    for (const b of this.bits) {
      if (!b || !this.near(b)) continue;
      if (Math.hypot(b.p[0] - x, b.p[2] - z) > radius) continue;
      b.v = [vx * (0.7 + Math.random() * 0.5) + (Math.random() - 0.5) * 8, 5 + Math.random() * 9, vz * 0.6 + (Math.random() - 0.3) * 16];
      b.live = true;
      moved++;
    }
    return moved;
  }
  // Suction: bits within reach of the mouth (same units) lift off, stream towards it and vanish up it. Returns how many went in.
  suck(dt, mouth, power, reach = 46) {
    let gone = 0;
    this.bits.forEach((b, i) => {
      b.age += dt; if (b.age < 0.22) return; // let it fly off the file first
      const d = [mouth.x - b.p[0], mouth.y - b.p[1], mouth.z - b.p[2]], far = Math.hypot(...d);
      if (far > reach && !b.taken) return;
      if (!b.taken) { if (Math.random() > dt * power * (3 + 90 / (far + 4))) return; b.taken = 0.001; b.live = true; b.w = [14 + Math.random() * 12, 9]; }
      b.taken += dt;
      if (far < 3.4 || b.taken > 1.6) { delete this.bits[i]; this.mesh.setMatrixAt(i, HIDDEN); this.mesh.instanceMatrix.needsUpdate = true; gone++; return; }
      const v = Math.min(95, 14 + b.taken * 190), k = Math.min(1, dt * 11), lift = Math.max(0, 1 - b.taken * 4) * 16; // up first, then along
      for (let a = 0; a < 3; a++) b.v[a] += ((d[a] / far) * v + (a === 1 ? lift : 0) - b.v[a]) * k;
      const s = Math.min(1, far / 9); b.shrink = Math.max(0.35, s);
    });
    return gone;
  }
  left() { return this.bits.reduce((n, b) => n + (b && !b.live && this.near(b) ? 1 : 0), 0); }
  update(dt) {
    let dirty = false; this.idle += dt;
    this.bits.forEach((b, i) => {
      if (!b.live) return;
      dirty = true;
      if (!b.taken) b.v[1] -= 190 * this.size * dt;
      for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt;
      b.r[0] += b.w[0] * dt; b.r[1] += b.w[1] * dt;
      const g = this.ground(b.p[0], b.p[2]);
      if (b.taken) b.p[1] = Math.max(b.p[1], g); else if (b.p[1] < g && b.v[1] < 0) {
        if (b.p[1] < g - 3 * this.size) { b.v[0] *= -0.2; b.v[2] *= -0.2; b.p[0] += b.v[0] * dt * 3; b.p[2] += b.v[2] * dt * 3; } // slid past an edge
        b.p[1] = g + 0.03;
        if (b.v[1] < -34 * this.size) { b.v[1] *= -0.24; b.v[0] *= 0.5; b.v[2] *= 0.5; } else { b.live = false; b.r[0] = Math.PI / 2; }
      }
      this.o.position.set(...b.p); this.o.rotation.set(...b.r); this.o.scale.set(...b.s); if (b.shrink) this.o.scale.multiplyScalar(b.shrink);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    });
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
