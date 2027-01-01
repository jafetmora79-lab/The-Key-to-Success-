// Waist-up customers assembled from swappable parts. Local +z is the way they face.
import * as THREE from '../vendor/three.module.js';
import { box, cyl, add, mat } from './build.js';

export const HAIR = {
  short(head, m) {
    const cap = add(head, new THREE.SphereGeometry(0.135, 9, 6, 0, 6.3, 0, 1.5), m, 0, 0.035, -0.012);
    cap.scale.set(1, 1.05, 1.02);
    box(head, 0.2, 0.045, 0.06, m, 0.01, 0.115, 0.085).rotation.set(0.35, 0, -0.1);
  },
  bun(head, m) {
    add(head, new THREE.SphereGeometry(0.137, 9, 6, 0, 6.3, 0, 1.65), m, 0, 0.03, -0.018);
    add(head, new THREE.IcosahedronGeometry(0.07, 1), m, 0, 0.19, -0.04);
  },
  cap(head, m) {
    add(head, new THREE.SphereGeometry(0.14, 10, 5, 0, 6.3, 0, 1.45), m, 0, 0.04, -0.005);
    const brim = cyl(head, 0.1, 0.1, 0.018, 10, m, 0, 0.06, 0.13);
    brim.scale.z = 0.8;
  },
  bald() {},
  long(head, m) {
    add(head, new THREE.SphereGeometry(0.138, 9, 6, 0, 6.3, 0, 1.6), m, 0, 0.032, -0.018);
    const fall = add(head, new THREE.SphereGeometry(0.125, 9, 7), m, 0, -0.07, -0.055);
    fall.scale.set(1.12, 1.5, 0.66);
  },
  curly(head, m) {
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4, k = 1 - i / 17, r = Math.sqrt(1 - k * k * 0.72);
      add(head, new THREE.IcosahedronGeometry(0.05, 1), m, Math.cos(a) * 0.118 * r, 0.035 + k * 0.1, Math.sin(a) * 0.105 * r - 0.028);
    }
  },
  beanie(head, m) {
    add(head, new THREE.SphereGeometry(0.141, 10, 6, 0, 6.3, 0, 1.4), m, 0, 0.045, -0.01);
    add(head, new THREE.TorusGeometry(0.132, 0.019, 6, 14), m, 0, 0.062, -0.008).rotation.x = Math.PI / 2;
  },
};
const EXTRAS = {
  beard(head, hair) {
    const b = add(head, new THREE.SphereGeometry(0.1, 9, 6, 0, 6.3, 1.5, 1.64), hair, 0, -0.066, 0.026);
    b.scale.set(1.08, 0.92, 1.02);
  },
  earrings(head) {
    for (const s of [-1, 1]) add(head, new THREE.TorusGeometry(0.014, 0.003, 5, 10), mat(0xd9b366, { metalness: 0.7, roughness: 0.3 }), 0.13 * s, -0.045, 0);
  },
  glasses(head) {
    const m = mat(0x3a2d25, { roughness: 0.4 });
    for (const x of [-0.05, 0.05]) add(head, new THREE.TorusGeometry(0.034, 0.006, 5, 10), m, x, 0.018, 0.128);
    box(head, 0.034, 0.008, 0.008, m, 0, 0.02, 0.13);
  },
  moustache(head, hair) {
    for (const s of [-1, 1]) box(head, 0.055, 0.022, 0.025, hair, 0.026 * s, -0.047, 0.125).rotation.z = -0.25 * s;
  },
};

export class Customer extends THREE.Group {
  constructor({ skin = 0xd59a6c, hair = 'short', hairColor = 0x4a2f22, top = 0x5c7f4f, shirt = 0xf3e3c3, extras = [], scarf, height = 1 } = {}) {
    super();
    this.scale.setScalar(height);
    const sk = mat(skin, { roughness: 0.75 }), coat = mat(top), hm = mat(hairColor);
    this.body = new THREE.Group();
    this.add(this.body);

    const torso = cyl(this.body, 0.2, 0.235, 0.56, 9, coat, 0, 1.1, 0);
    torso.scale.z = 0.66;
    const shoulders = add(this.body, new THREE.SphereGeometry(0.215, 9, 6), coat, 0, 1.36, 0);
    shoulders.scale.set(1.08, 0.5, 0.64);
    box(this.body, 0.12, 0.3, 0.03, mat(shirt), 0, 1.28, 0.128).rotation.x = -0.12;
    for (const s of [-1, 1]) box(this.body, 0.05, 0.28, 0.035, mat(top), 0.075 * s, 1.3, 0.14).rotation.set(-0.12, 0, 0.16 * s);
    cyl(this.body, 0.052, 0.062, 0.13, 8, sk, 0, 1.47, 0);
    if (scarf) add(this.body, new THREE.TorusGeometry(0.078, 0.032, 6, 12), mat(scarf), 0, 1.45, 0.012).rotation.x = Math.PI / 2 - 0.2;

    const head = (this.head = new THREE.Group());
    head.position.set(0, 1.63, 0.01);
    head.scale.setScalar(0.92);
    this.body.add(head);
    const skull = add(head, new THREE.SphereGeometry(0.13, 10, 8), sk);
    skull.scale.set(0.95, 1.08, 0.97);
    const jaw = add(head, new THREE.SphereGeometry(0.095, 8, 6), sk, 0, -0.07, 0.025);
    jaw.scale.set(1.02, 0.75, 0.95);
    add(head, new THREE.ConeGeometry(0.022, 0.05, 5), sk, 0, -0.008, 0.138).rotation.x = -0.25;
    for (const s of [-1, 1]) add(head, new THREE.IcosahedronGeometry(0.03, 1), sk, 0.126 * s, 0, -0.005);

    this.eyes = [-1, 1].map((s) => {
      const e = new THREE.Group();
      e.position.set(0.048 * s, 0.022, 0.112);
      add(e, new THREE.SphereGeometry(0.017, 8, 6), mat(0xfffaf0, { roughness: 0.3 }), 0, 0, 0, false);
      add(e, new THREE.SphereGeometry(0.0125, 8, 6), mat(0x2a1c16, { roughness: 0.2 }), 0, 0, 0.009, false);
      head.add(e);
      return e;
    });
    this.brows = [-1, 1].map((s) => {
      const b = box(head, 0.046, 0.011, 0.014, hm, 0.05 * s, 0.062, 0.122, false);
      b.userData.s = s;
      return b;
    });
    const lip = mat(0x7e3029, { roughness: 0.6 });
    this.mouths = {
      happy: add(head, new THREE.TorusGeometry(0.036, 0.0075, 5, 10, Math.PI * 0.8), lip, 0, -0.05, 0.117, false),
      neutral: box(head, 0.05, 0.01, 0.012, lip, 0, -0.072, 0.122, false),
      sad: add(head, new THREE.TorusGeometry(0.034, 0.0075, 5, 10, Math.PI * 0.8), lip, 0, -0.1, 0.113, false),
    };
    this.mouths.happy.rotation.z = Math.PI * 1.1;
    this.mouths.sad.rotation.z = Math.PI * 0.1;

    HAIR[hair](head, hm);
    extras.forEach((e) => EXTRAS[e](head, hm));

    this.arms = [-1, 1].map((s) => {
      const upper = cyl(this.body, 0.058, 0.052, 0.3, 7, coat, 0, 0, 0);
      const fore = cyl(this.body, 0.052, 0.04, 0.3, 7, coat, 0, 0, 0);
      const hand = new THREE.Group();
      this.body.add(hand);
      const palm = add(hand, new THREE.SphereGeometry(0.04, 9, 7), sk);
      palm.scale.set(1, 0.5, 1.15);
      // An open palm: four fingers and a thumb
      for (let i = 0; i < 4; i++) {
        const f = add(hand, new THREE.CapsuleGeometry(0.0085, 0.032 - Math.abs(i - 1.4) * 0.005, 2, 6), sk, -0.026 + i * 0.0175, 0.003, 0.056 - Math.abs(i - 1.4) * 0.003);
        f.rotation.x = Math.PI / 2 - 0.28;
      }
      const thumb = add(hand, new THREE.CapsuleGeometry(0.01, 0.028, 2, 6), sk, -0.043 * s, 0.01, 0.022);
      thumb.rotation.set(0.9, 0, 0.55 * s);
      return { s, upper, fore, hand, shoulder: new THREE.Vector3(0.215 * s, 1.36, 0), target: new THREE.Vector3(0.27 * s, 0.86, 0.07) };
    });
    this.reach = 0;
    this.t = Math.random() * 10;
    this.setMood('neutral');
    this.update(0);
  }

  get giveHand() { return this.arms[1].hand; }

  setMood(mood) {
    for (const k in this.mouths) this.mouths[k].visible = k === mood;
    for (const b of this.brows) b.rotation.z = b.userData.s * { happy: -0.12, neutral: 0, sad: -0.4 }[mood];
  }

  dispose() {
    this.removeFromParent();
    this.traverse((o) => o.geometry?.dispose());
  }

  // reach: 0 arm at the side, 1 hand held out over the counter
  update(dt, talking = false) {
    const t = (this.t += dt);
    this.body.position.y = Math.sin(t * 1.7) * 0.004;
    this.head.rotation.set(Math.sin(t * 0.9) * 0.03 + (talking ? Math.sin(t * 11) * 0.025 : 0), Math.sin(t * 0.6) * 0.07, Math.sin(t * 0.7) * 0.025);
    const blink = t % 3.4 < 0.12 ? 0.1 : 1;
    this.eyes.forEach((e) => (e.scale.y = blink));
    const give = this.arms[1];
    give.target.set(0.27 - 0.13 * this.reach, 0.86 + 0.4 * this.reach + Math.sin(Math.PI * this.reach) * 0.05, 0.07 + 0.42 * this.reach);
    this.arms.forEach((a) => this.#pose(a));
  }

  #pose({ s, upper, fore, hand, shoulder, target }) {
    const L = 0.3;
    const d = target.clone().sub(shoulder);
    const len = Math.min(d.length(), L * 1.98);
    const dir = d.normalize();
    const bend = new THREE.Vector3(0.5 * s, -0.8, -0.6);
    bend.addScaledVector(dir, -bend.dot(dir)).normalize();
    const elbow = shoulder.clone().addScaledVector(dir, len / 2).addScaledVector(bend, Math.sqrt(L * L - (len * len) / 4));
    const wrist = shoulder.clone().addScaledVector(dir, len);
    const up = new THREE.Vector3(0, -1, 0);
    for (const [m, a, b] of [[upper, shoulder, elbow], [fore, elbow, wrist]]) {
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    }
    hand.position.copy(wrist);
  }
}

// ---------- random passers-by ----------
const any = (a, r) => a[Math.floor(r() * a.length)];
export function randomLook(r = Math.random) {
  const old = r() < 0.25;
  const extras = [];
  if (r() < 0.35) extras.push('glasses');
  const hair = any(['short', 'bun', 'cap', 'long', 'curly', 'beanie', 'bald', 'short', 'long'], r);
  if (r() < 0.25) extras.push(any(['beard', 'moustache'], r)); else if (r() < 0.3) extras.push('earrings');
  return {
    skin: any([0xf0c7a0, 0xd59a6c, 0xc98a5e, 0xa66b43, 0x7f4f33, 0xe2b184], r), hair, extras,
    hairColor: hair === 'cap' || hair === 'beanie' ? any([0xa83c3a, 0x35678f, 0x3c8a68, 0x54463c, 0xd9a93c], r) : old ? any([0xb9b3aa, 0x8d8178], r) : any([0x2b1d17, 0x4a2f22, 0x7a4a2a, 0xb07a3e, 0x8f3f24], r),
    top: any([0xa8502f, 0x4f7350, 0x3f6280, 0x7a4f74, 0x8a6a3a, 0x54463c, 0x2f6f68, 0xa83c3a], r),
    shirt: any([0xf3e3c3, 0xd9e0df, 0xe8c98b, 0xc7d3b8, 0x3a3f45], r),
    scarf: r() < 0.18 ? any([0xd9a93c, 0xa83c3a, 0x2f8577], r) : 0, height: 0.95 + r() * 0.08,
  };
}
