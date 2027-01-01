// Metal shavings: one instanced mesh. Curls fly, fall, and pile up on the press and mat.
import * as THREE from '../vendor/three.module.js';

const MAX = 420;
export class Shavings {
  constructor(parent) {
    const geo = new THREE.TorusGeometry(0.1, 0.028, 3, 6, 4.2);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ metalness: 0.6, roughness: 0.3, flatShading: true }), MAX);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bits = [];
    this.next = 0;
    this.o = new THREE.Object3D();
    this.clear();
    parent.add(this.mesh);
  }
  clear() {
    this.bits.length = 0;
    this.next = 0;
    this.o.scale.setScalar(0);
    this.o.updateMatrix();
    for (let i = 0; i < MAX; i++) { this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.setColorAt(i, new THREE.Color(1, 1, 1)); }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  spawn(x, y, dir, color, power = 1) {
    const i = this.next;
    this.next = (this.next + 1) % MAX;
    const R = Math.random;
    this.bits[i] = {
      live: true,
      p: [x + (R() - 0.5) * 0.5, y + 0.05, dir * 0.45],
      v: [(R() - 0.5) * 5 * power, 2 + R() * 6 * power, dir * (2 + R() * 7) * power],
      r: [R() * 6, R() * 6, R() * 6], w: [(R() - 0.5) * 20, (R() - 0.5) * 20],
      s: 0.45 + R() * 0.95,
    };
    this.mesh.setColorAt(i, color);
    this.mesh.instanceColor.needsUpdate = true;
  }
  // Rest height of whatever lies under a point, in press space.
  static ground(x, z) {
    if (x > 0 && x < 10.3 && Math.abs(z) < 0.95) return 2.15;
    if (x > -7.8 && x < 12.2 && z > -4.5 && z < 3.9) return 0.92;
    return 0.05;
  }
  update(dt) {
    let dirty = false;
    this.bits.forEach((b, i) => {
      if (!b.live) return;
      dirty = true;
      b.v[1] -= 48 * dt;
      for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt;
      b.r[0] += b.w[0] * dt; b.r[1] += b.w[1] * dt;
      const g = Shavings.ground(b.p[0], b.p[2]);
      if (b.p[1] < g && b.v[1] < 0) {
        b.p[1] = g;
        if (b.v[1] < -7) { b.v[1] *= -0.25; b.v[0] *= 0.5; b.v[2] *= 0.5; } else { b.live = false; b.r[0] = Math.PI / 2; }
      }
      this.o.position.set(...b.p);
      this.o.rotation.set(...b.r);
      this.o.scale.setScalar(b.s);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    });
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
