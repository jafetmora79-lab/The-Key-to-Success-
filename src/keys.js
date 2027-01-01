// Key models. The blade is rebuilt live from a HeightProfile, so filing shows instantly.
import * as THREE from '../vendor/three.module.js';
import { BLADE, HeightProfile, baseBottom } from './profile.js';
import { mat } from './build.js';

const T = BLADE.thickness / 2;
const bladeMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.36 });

// Long strips that make up the blade: [height rule, z] pairs with a fixed or sloped normal.
const BEVEL = 0.09;
const INSET = 0.16;

export class BladeMesh extends THREE.Mesh {
  constructor(type, profile, { tarnish = 0 } = {}) {
    super(new THREE.BufferGeometry(), bladeMaterial);
    this.type = type;
    this.profile = profile;
    this.castShadow = this.receiveShadow = true;
    const [g1, g2] = type.groove;
    const face = (s) => [
      { a: ['b', 0, T * s], b: ['y', g1, T * s], n: [0, 0, s] },
      { a: ['y', g1, T * s], b: ['y', g1 + 0.1, (T - INSET) * s], n: [0, 0.8, 0.6 * s] },
      { a: ['y', g1 + 0.1, (T - INSET) * s], b: ['y', g2 - 0.1, (T - INSET) * s], n: [0, 0, s], dark: 0.55 },
      { a: ['y', g2 - 0.1, (T - INSET) * s], b: ['y', g2, T * s], n: [0, -0.8, 0.6 * s], dark: 0.7 },
      { a: ['y', g2, T * s], b: ['h', -BEVEL, T * s], n: [0, 0, s] },
      { a: ['h', -BEVEL, T * s], b: ['h', 0, (T - BEVEL) * s], n: 'edge', s, cut: true },
    ];
    this.strips = [...face(1), ...face(-1),
      { a: ['h', 0, T - BEVEL], b: ['h', 0, BEVEL - T], n: 'top', cut: true },
      { a: ['b', 0, T], b: ['b', 0, -T], n: [0, -1, 0] }];

    const N = profile.n - 1;
    const verts = this.strips.length * N * 4 + 4;
    this.pos = new THREE.BufferAttribute(new Float32Array(verts * 3), 3);
    this.nor = new THREE.BufferAttribute(new Float32Array(verts * 3), 3);
    this.col = new THREE.BufferAttribute(new Float32Array(verts * 3), 3);
    const index = [];
    for (let q = 0; q < verts; q += 4) {
      // Strips facing +z or up, and the tip cap, need the opposite winding to face outwards.
      const s = this.strips[Math.floor(q / (N * 4))];
      const flip = !s || s.n === 'top' || (s.b[2] > 0 && s.a[2] > 0);
      if (flip) index.push(q, q + 2, q + 1, q + 2, q + 3, q + 1);
      else index.push(q, q + 1, q + 2, q + 2, q + 1, q + 3);
    }
    this.geometry.setIndex(index);
    this.geometry.setAttribute('position', this.pos);
    this.geometry.setAttribute('normal', this.nor);
    this.geometry.setAttribute('color', this.col);
    this.raw = new THREE.Color(type.metal).multiplyScalar(1 - tarnish);
    this.fresh = new THREE.Color(type.cut).multiplyScalar(1 - tarnish * 0.8);
    // Uneven file scratches on cut metal.
    this.grain = Float32Array.from({ length: N }, () => 0.8 + Math.random() * 0.35);
    this.refresh();
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(4.5, 1.5, 0), 7);
  }

  refresh() {
    const { profile: p, pos, nor, col, raw, fresh } = this;
    const P = pos.array, M = nor.array, C = col.array;
    const N = p.n - 1;
    let v = 0;
    const yOf = ([kind, off], i, flat) => {
      const x = p.xAt(i), b = baseBottom(x), h = p.h[i];
      if (kind === 'b') return b;
      if (kind === 'h') return h + off;
      return Math.min(h - BEVEL, Math.max(b, flat ? b : off));
    };
    for (const s of this.strips) {
      for (let i = 0; i < N; i++) {
        const noGroove = p.xAt(i) < 0;
        const dh = p.h[i + 1] - p.h[i];
        let nx, ny, nz;
        if (s.n === 'top' || s.n === 'edge') {
          const l = Math.hypot(dh, p.dx);
          nx = -dh / l; ny = p.dx / l; nz = 0;
          if (s.n === 'edge') { nx *= 0.7; ny *= 0.7; nz = 0.7 * s.s; }
        } else [nx, ny, nz] = s.n;
        const isCut = s.cut && p.base[i] - p.h[i] > 0.01;
        const c = isCut ? fresh : raw;
        const k = (s.dark && !noGroove ? s.dark : 1) * (isCut ? this.grain[i] : 1);
        for (let e = 0; e < 2; e++) {
          for (let side = 0; side < 2; side++) {
            const spec = side ? s.b : s.a;
            P[v] = p.xAt(i + e); P[v + 1] = yOf(spec, i + e, noGroove);
            P[v + 2] = noGroove ? Math.sign(spec[2]) * Math.max(Math.abs(spec[2]), T - BEVEL) : spec[2];
            M[v] = nx; M[v + 1] = ny; M[v + 2] = nz;
            C[v] = c.r * k; C[v + 1] = c.g * k; C[v + 2] = c.b * k;
            v += 3;
          }
        }
      }
    }
    const xe = p.xAt(N), he = p.h[N], be = baseBottom(xe);
    for (const [y, z] of [[be, T], [he, T], [be, -T], [he, -T]]) {
      P[v] = xe; P[v + 1] = y; P[v + 2] = z;
      M[v] = 1; M[v + 1] = M[v + 2] = 0;
      C[v] = raw.r; C[v + 1] = raw.g; C[v + 2] = raw.b;
      v += 3;
    }
    pos.needsUpdate = nor.needsUpdate = col.needsUpdate = true;
  }
}

export function bowGeometry(type) {
  const shape = new THREE.Shape();
  const seg = 28;
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const r = type.bow(a);
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const hole = new THREE.Path();
  for (let i = 0; i <= 12; i++) {
    const a = (-i / 12) * Math.PI * 2;
    hole[i ? 'lineTo' : 'moveTo'](type.hole.x + Math.cos(a) * type.hole.r, Math.sin(a) * type.hole.r);
  }
  shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.66, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 1, curveSegments: 4 });
  g.translate(-3.5, 1.5, -0.33);
  return g;
}

export const keyMetal = (type, tarnish = 0) =>
  mat('#' + new THREE.Color(type.metal).multiplyScalar(1 - tarnish).getHexString(), { metalness: 0.6, roughness: 0.36 });

// A whole key: blade origin at the shoulder, blade along +x, teeth up +y, face towards +z.
export class Key extends THREE.Group {
  constructor(type, profile = new HeightProfile(), { original = false } = {}) {
    super();
    this.type = type;
    this.profile = profile;
    const tarnish = original ? 0.3 : 0;
    this.bow = new THREE.Mesh(bowGeometry(type), keyMetal(type, tarnish));
    this.bow.castShadow = this.bow.receiveShadow = true;
    this.blade = new BladeMesh(type, profile, { tarnish });
    this.add(this.bow, this.blade);
    if (original) {
      // The customer's key wears a dab of red nail varnish, so it is never confused with the copy.
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 10), mat(0xd8332f, { roughness: 0.4 }));
      dot.rotation.x = Math.PI / 2;
      dot.position.set(-2.6, 1.5, 0.5);
      this.add(dot);
    }
  }
}
