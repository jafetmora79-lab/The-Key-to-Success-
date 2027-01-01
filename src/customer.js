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
};
const EXTRAS = {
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
  constructor({ skin = 0xd59a6c, hair = 'short', hairColor = 0x4a2f22, top = 0x5c7f4f, shirt = 0xf3e3c3, extras = [] } = {}) {
    super();
    const sk = mat(skin, { roughness: 0.75 }), coat = mat(top), hm = mat(hairColor);
    this.body = new THREE.Group();
    this.add(this.body);

    const torso = cyl(this.body, 0.2, 0.235, 0.56, 9, coat, 0, 1.1, 0);
    torso.scale.z = 0.66;
    const shoulders = add(this.body, new THREE.SphereGeometry(0.215, 9, 6), coat, 0, 1.36, 0);
    shoulders.scale.set(1.08, 0.5, 0.64);
    box(this.body, 0.12, 0.3, 0.03, mat(shirt), 0, 1.28, 0.128).rotation.x = -0.12;
    for (const s of [-1, 1]) box(this.body, 0.05, 0.28, 0.035, mat(top), 0.075 * s, 1.3, 0.14).rotation.set(-0.12, 0, 0.16 * s);
    cyl(this.body, 0.058, 0.07, 0.13, 8, sk, 0, 1.47, 0);

    const head = (this.head = new THREE.Group());
    head.position.set(0, 1.63, 0.01);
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
      const palm = add(hand, new THREE.SphereGeometry(0.046, 8, 6), sk);
      palm.scale.set(0.9, 0.75, 1.1);
      const thumb = add(hand, new THREE.CapsuleGeometry(0.014, 0.03, 2, 6), sk, -0.032 * s, 0.022, 0.022);
      thumb.rotation.set(0.9, 0, 0.3 * s);
      const fingers = box(hand, 0.06, 0.028, 0.05, sk, 0, -0.008, 0.05);
      fingers.rotation.x = 0.35;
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
