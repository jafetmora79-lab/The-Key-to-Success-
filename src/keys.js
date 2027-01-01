// Key models: a procedural head (outline, hole, rim, stamp) joined to a blade that is rebuilt live as it is filed.
import * as THREE from '../vendor/three.module.js';
import { BLADE, HeightProfile, baseBottom } from './profile.js';
import { canvasTexture, mergeGeometries } from './build.js';
import { FINISHES } from './keytypes.js';

const T = BLADE.thickness / 2;
const CY = BLADE.height / 2; // the head is centred on the middle of the blade
const HEAD_T = 0.72;         // head slab thickness; the rim stands proud of it, up to blade thickness

// ---------- head outline ----------
const V2 = (x, y) => new THREE.Vector2(x, y);

// Polygon with rounded (r > 0) or chamfered (r < 0) corners -> dense point list
function corners(pts) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x, y, r = 0] = pts[i];
    const p = V2(x, y);
    if (!r) { out.push(p); continue; }
    const a = V2(...pts[(i + n - 1) % n]).sub(p), b = V2(...pts[(i + 1) % n]).sub(p);
    const la = a.length(), lb = b.length();
    a.divideScalar(la); b.divideScalar(lb);
    const half = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1)) / 2;
    const cut = Math.min(r > 0 ? r / Math.tan(half) : -r, la * 0.48, lb * 0.48);
    const s = p.clone().addScaledVector(a, cut), e = p.clone().addScaledVector(b, cut);
    if (r < 0) { out.push(s, e); continue; }
    const steps = Math.max(3, Math.ceil(r * 3));
    for (let k = 0; k <= steps; k++) { // quadratic through the corner, close enough to an arc
      const t = k / steps;
      out.push(V2(
        (1 - t) ** 2 * s.x + 2 * t * (1 - t) * p.x + t * t * e.x,
        (1 - t) ** 2 * s.y + 2 * t * (1 - t) * p.y + t * t * e.y,
      ));
    }
  }
  return out;
}

// Counter-clockwise outline from the neck's lower corner round to its upper corner... and back.
export function headOutline(type, detail = 1) {
  const h = type.head;
  const neckX = 0;
  if (Array.isArray(h)) {
    const upper = h.map(([x, y, r]) => [x, y, r]);
    const lower = h.map(([x, y, r]) => [x, -y, r]).reverse();
    return corners([...upper, ...lower]);
  }
  const out = [];
  const nk = h.neck;
  if (h.circle) {
    const { x, r } = h.circle;
    const a0 = Math.asin(nk / r), N = Math.round(30 * detail);
    out.push(V2(neckX, nk));
    for (let i = 0; i <= N; i++) { const a = a0 + ((Math.PI * 2 - 2 * a0) * i) / N; out.push(V2(x + Math.cos(a) * r, Math.sin(a) * r)); }
    out.push(V2(neckX, -nk));
  } else if (h.lobes) {
    // Union of circles, traced by rays from the middle
    const cx = -4.3, N = Math.round(60 * detail);
    const reach = (a) => {
      const dx = Math.cos(a), dy = Math.sin(a);
      let best = 0;
      for (const [lx, ly, r] of h.lobes) {
        const ox = lx - cx, b = ox * dx + ly * dy, c = ox * ox + ly * ly - r * r, disc = b * b - c;
        if (disc > 0) best = Math.max(best, b + Math.sqrt(disc));
      }
      return best;
    };
    out.push(V2(neckX, nk));
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, r = reach(a);
      const p = V2(cx + Math.cos(a) * r, Math.sin(a) * r);
      if (Math.abs(p.y) > nk || p.x < cx) out.push(p); // the neck covers the rest
    }
    out.push(V2(neckX, -nk));
  } else {
    const { half, flat, far } = h.arch, N = Math.round(18 * detail);
    out.push(...corners([[neckX, nk], [-0.8, nk, 0.2], [-1.15, half, 0.35], [flat, half]]));
    for (let i = 1; i < N; i++) { const a = Math.PI / 2 + (Math.PI * i) / N; out.push(V2(flat + Math.cos(a) * (flat - far), Math.sin(a) * half)); }
    out.push(...corners([[flat, -half], [-1.15, -half, 0.35], [-0.8, -nk, 0.2], [neckX, -nk]]));
  }
  return out;
}

export function holeOutline(h, grow = 0) {
  const w = (h.w || 0) + 2 * grow;
  if (h.kind === 'circle') return Array.from({ length: 16 }, (_, i) => V2(h.x + Math.cos((i / 8) * Math.PI) * (h.r + grow), Math.sin((i / 8) * Math.PI) * (h.r + grow)));
  if (h.kind === 'trapezoid') {
    const a = h.h1 / 2 + grow, b = h.h2 / 2 + grow;
    return corners([[h.x + w / 2, b, 0.35], [h.x - w / 2, a, 0.35], [h.x - w / 2, -a, 0.35], [h.x + w / 2, -b, 0.35]]);
  }
  const b = h.h / 2 + grow;
  if (h.kind === 'diamond') return corners([[h.x + w / 2, 0, 0.25], [h.x, b, 0.25], [h.x - w / 2, 0, 0.25], [h.x, -b, 0.25]]);
  const r = Math.min(w / 2, b) * 0.8;
  return corners([[h.x + w / 2, b, r], [h.x - w / 2, b, r], [h.x - w / 2, -b, r], [h.x + w / 2, -b, r]]);
}

// Shrink an outline by moving each point along its inward normal
function inset(pts, d) {
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const t = V2(b.x - a.x, b.y - a.y).normalize();
    return V2(p.x - t.y * d, p.y + t.x * d); // outline is counter-clockwise, so left is inside
  });
}

function extrude(outline, holes, depth, bevel, z = 0) {
  const s = new THREE.Shape(outline);
  s.holes = holes.map((h) => new THREE.Path(h));
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 1 });
  g.translate(0, CY, z + bevel - depth / 2);
  return g;
}

const disc = (x, y, r, n = 14) => Array.from({ length: n }, (_, i) => V2(x + Math.cos((i / n) * 6.2832) * r, y + Math.sin((i / n) * 6.2832) * r));
const rect = (x, y, w, h) => [V2(x - w / 2, y - h / 2), V2(x + w / 2, y - h / 2), V2(x + w / 2, y + h / 2), V2(x - w / 2, y + h / 2)];

// Small raised designs pressed into the head, standing 0.1 mm proud on both faces
function stampShapes(kind) {
  const c = -3.4;
  switch (kind) {
    case 'rings': return [{ o: disc(c - 0.3, 0, 1.35, 20), h: [disc(c - 0.3, 0, 1.1, 20)] }, { o: disc(c - 0.3, 0, 0.55) }];
    case 'bars': return [-1, 0, 1].map((i) => ({ o: rect(c + 0.2, i * 1.1, 1.7 - Math.abs(i) * 0.5, 0.42) }));
    case 'dot': return [{ o: disc(c, 0, 0.75) }, { o: disc(c, 1.5, 0.28) }, { o: disc(c, -1.5, 0.28) }];
    case 'star': return [{ o: Array.from({ length: 16 }, (_, i) => { const r = i % 2 ? 0.65 : 1.5, a = (i / 8) * Math.PI; return V2(c + Math.cos(a) * r, Math.sin(a) * r); }) }];
    case 'chevrons': return [0, 1].map((i) => { const x = c + 0.9 - i * 1.0; return { o: [V2(x, 0), V2(x - 0.9, 1.3), V2(x - 1.4, 1.3), V2(x - 0.5, 0), V2(x - 1.4, -1.3), V2(x - 0.9, -1.3)] }; });
    case 'twins': return [1, -1].map((s) => ({ o: disc(-4.0, 2.05 * s, 1.35, 16), h: [disc(-4.0, 2.05 * s, 1.0, 16)] }));
    case 'hex': return [{ o: disc(-2.9, 0, 1.2, 6), h: [disc(-2.9, 0, 0.85, 6)] }, { o: disc(-2.9, 2.0, 0.5, 6) }, { o: disc(-2.9, -2.0, 0.5, 6) }];
    case 'ribs': return [-1, 0, 1].map((i) => ({ o: rect(c, i * 1.5, 2.6, 0.55) }));
    default: return [];
  }
}

const headCache = new Map();
// { metal, plastic } geometries for a family, shared by every key of that family
export function headGeometry(type) {
  if (headCache.has(type.id)) return headCache.get(type.id);
  const outline = headOutline(type), hole = holeOutline(type.hole);
  let metalGeo, plastic = null;
  if (type.plastic) {
    plastic = mergeGeometries([
      { geo: extrude(outline, [hole], 1.75, 0.3) },
      ...[1, -1].flatMap((s) => [-1, 0, 1].map((i) => ({ geo: extrude(rect(-3.1, i * 1.25, 2.2, 0.5), [], 0.3, 0.1, s * 0.9) }))),
    ]);
    metalGeo = extrude([V2(0, -1.75), V2(0, 1.75), V2(-2.2, 1.75), V2(-2.2, -1.75)], [], HEAD_T, 0.05);
  } else {
    const parts = [{ geo: extrude(outline, [hole], HEAD_T, 0.06) }];
    if (type.rim) parts.push({ geo: extrude(outline, [inset(outline, type.rim)], BLADE.thickness, 0.06) },
      { geo: extrude(holeOutline(type.hole, 0.3), [hole], BLADE.thickness - 0.04, 0.04) });
    for (const s of stampShapes(type.stamp)) parts.push({ geo: extrude(s.o, s.h || [], HEAD_T + 0.09, 0.03) });
    metalGeo = mergeGeometries(parts);
  }
  const out = { metal: metalGeo, plastic };
  headCache.set(type.id, out);
  return out;
}

// ---------- materials ----------
// Fine brushed streaks and handling wear; head UVs are in key units.
let wear;
const wearMap = () => (wear ??= canvasTexture(128, 128, (g) => {
  g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) {
    const v = 120 + Math.random() * 135;
    g.strokeStyle = `rgba(${v},${v},${v},.35)`;
    const y = Math.random() * 128, x = Math.random() * 128, l = 10 + Math.random() * 60;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (Math.random() - 0.5) * 6); g.stroke();
  }
}, { repeat: [0.16, 0.16], srgb: false }));

const matCache = new Map();
export function keyMaterial(finish) {
  if (!matCache.has(finish)) {
    const f = FINISHES[finish];
    matCache.set(finish, new THREE.MeshStandardMaterial({ color: f.color, metalness: f.metal, roughness: f.rough * 1.25, roughnessMap: wearMap(), flatShading: true }));
  }
  return matCache.get(finish);
}
const plasticCache = new Map();
export const plasticMaterial = (c) => plasticCache.get(c) || plasticCache.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 })).get(c);
const bladeCache = new Map();
function bladeMaterial(finish) {
  if (!bladeCache.has(finish)) {
    const f = FINISHES[finish];
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: f.metal, roughness: f.rough });
    // Freshly cut metal has its own sheen: `cut` is 0 on old metal, else 0.5 (polished) to 1 (torn)
    m.onBeforeCompile = (s) => {
      s.vertexShader = `attribute float cut; varying float vCut;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut = cut;');
      s.fragmentShader = `varying float vCut;\n${s.fragmentShader}`.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vCut > 0.1) roughnessFactor = mix(0.16, 0.5, vCut * 2.0 - 1.0);');
    };
    bladeCache.set(finish, m);
  }
  return bladeCache.get(finish);
}

// ---------- blade ----------
const BEVEL = 0.07;
const INSET = 0.15;

// Long strips that make up the blade: [height rule, z] pairs with a fixed or sloped normal.
export class BladeMesh extends THREE.Mesh {
  constructor(type, profile, finish) {
    super(new THREE.BufferGeometry(), bladeMaterial(finish));
    this.type = type;
    this.profile = profile;
    this.castShadow = this.receiveShadow = true;
    const face = (s) => {
      const out = [];
      let y = ['b', 0];
      for (const [g1, g2] of type.grooves) {
        const d = T - INSET, e = Math.min(0.08, (g2 - g1) / 3);
        out.push(
          { a: [...y, T * s], b: ['y', g1, T * s], n: [0, 0, s] },
          { a: ['y', g1, T * s], b: ['y', g1 + e, d * s], n: [0, 0.8, 0.6 * s] },
          { a: ['y', g1 + e, d * s], b: ['y', g2 - e, d * s], n: [0, 0, s], dark: 0.5 },
          { a: ['y', g2 - e, d * s], b: ['y', g2, T * s], n: [0, -0.8, 0.6 * s], dark: 0.7 });
        y = ['y', g2];
      }
      out.push({ a: [...y, T * s], b: ['h', -BEVEL, T * s], n: [0, 0, s] },
        { a: ['h', -BEVEL, T * s], b: ['h', 0, (T - BEVEL) * s], n: 'edge', s, cut: true });
      return out;
    };
    this.strips = [...face(1), ...face(-1),
      { a: ['h', 0, T - BEVEL], b: ['h', 0, BEVEL - T], n: 'top', cut: true },
      { a: ['b', 0, T], b: ['b', 0, -T], n: [0, -1, 0] }];

    const N = profile.n - 1;
    const verts = this.strips.length * N * 4 + 8;
    this.pos = new THREE.BufferAttribute(new Float32Array(verts * 3), 3);
    this.nor = new THREE.BufferAttribute(new Float32Array(verts * 3), 3);
    this.col = new THREE.BufferAttribute(new Float32Array(verts * 3), 3);
    this.cut = new THREE.BufferAttribute(new Float32Array(verts), 1);
    const index = [];
    for (let q = 0; q < verts; q += 4) {
      // Strips facing +z or up, and the end caps, need the opposite winding to face outwards.
      const k = Math.floor(q / (N * 4)), s = this.strips[k];
      const flip = s ? s.n === 'top' || (s.b[2] > 0 && s.a[2] > 0) : q === verts - 8;
      if (flip) index.push(q, q + 2, q + 1, q + 2, q + 3, q + 1);
      else index.push(q, q + 1, q + 2, q + 2, q + 1, q + 3);
    }
    this.geometry.setIndex(index);
    this.geometry.setAttribute('position', this.pos);
    this.geometry.setAttribute('normal', this.nor);
    this.geometry.setAttribute('color', this.col);
    this.geometry.setAttribute('cut', this.cut);
    this.raw = new THREE.Color(FINISHES[finish].color);
    this.fresh = new THREE.Color(FINISHES[finish].cut);
    // Uneven file scratches on cut metal
    this.grain = Float32Array.from({ length: N }, () => Math.random());
    this.refresh();
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(4.5, 1.5, 0), 7);
    this.geometry.boundingBox = new THREE.Box3(new THREE.Vector3(BLADE.x0, -0.5, -T), new THREE.Vector3(profile.x1, 3.5, T));
  }

  refresh() {
    const { profile: p, pos, nor, col, raw, fresh } = this;
    const P = pos.array, M = nor.array, C = col.array, F = this.cut.array;
    const N = p.n - 1;
    let v = 0;
    const yOf = (kind, off, i) => {
      const b = baseBottom(p.xAt(i), p.shape), h = p.h[i];
      if (kind === 'b') return b;
      if (kind === 'h') return h + off;
      return Math.min(h - BEVEL, Math.max(b, off));
    };
    for (const s of this.strips) {
      for (let i = 0; i < N; i++) {
        const dh = p.h[i + 1] - p.h[i];
        let nx, ny, nz;
        if (s.n === 'top' || s.n === 'edge') {
          const l = Math.hypot(dh, p.dx);
          nx = -dh / l; ny = p.dx / l; nz = 0;
          if (s.n === 'edge') { nx *= 0.7; ny *= 0.7; nz = 0.7 * s.s; }
        } else [nx, ny, nz] = s.n;
        const isCut = s.cut && p.base[i] - p.h[i] > 0.01;
        const c = isCut ? fresh : raw;
        // Torn metal looks streaky, polished metal even and bright
        const k = (s.dark || 1) * (isCut ? (s.n === 'edge' ? 1.25 : 1.0) - p.rough[i] * (0.08 + this.grain[i] * 0.5) : 1), sheen = isCut ? 0.5 + p.rough[i] * 0.5 : 0;
        for (let e = 0; e < 2; e++) {
          for (let side = 0; side < 2; side++) {
            const spec = side ? s.b : s.a;
            P[v] = p.xAt(i + e); P[v + 1] = yOf(spec[0], spec[1], i + e); P[v + 2] = spec[2];
            M[v] = nx; M[v + 1] = ny; M[v + 2] = nz;
            F[v / 3] = sheen;
            C[v] = c.r * k; C[v + 1] = c.g * k; C[v + 2] = c.b * k;
            v += 3;
          }
        }
      }
    }
    for (const [i, nx] of [[N, 1], [0, -1]]) { // tip and neck caps
      const x = p.xAt(i), h = p.h[i], b = baseBottom(x, p.shape);
      for (const [y, z] of [[b, T], [h, T], [b, -T], [h, -T]]) {
        P[v] = x; P[v + 1] = y; P[v + 2] = z;
        M[v] = nx; M[v + 1] = M[v + 2] = 0;
        C[v] = raw.r; C[v + 1] = raw.g; C[v + 2] = raw.b;
        v += 3;
      }
    }
    pos.needsUpdate = nor.needsUpdate = col.needsUpdate = this.cut.needsUpdate = true;
  }
}

// A whole key in key units: shoulder at the origin, blade along +x, teeth up +y, face towards +z.
export class Key extends THREE.Group {
  constructor(type, profile = new HeightProfile(BLADE.n, type.blade), { original = false, finish = type.finish, plastic = type.plastic } = {}) {
    super();
    this.type = type;
    this.profile = profile;
    const head = headGeometry(type);
    this.bow = new THREE.Mesh(head.metal, keyMaterial(finish));
    this.bow.position.x = BLADE.x0 + 0.1;
    this.bow.castShadow = this.bow.receiveShadow = true;
    this.blade = new BladeMesh(type, profile, finish);
    this.add(this.bow, this.blade);
    if (head.plastic) {
      const grip = new THREE.Mesh(head.plastic, plasticMaterial(plastic));
      grip.castShadow = grip.receiveShadow = true;
      this.bow.add(grip);
    }
    if (original) {
      // The customer's key wears a dab of red nail varnish, so it is never confused with the copy.
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.1, 14), plasticMaterial(0xcf352f));
      dot.rotation.x = Math.PI / 2;
      dot.position.set(-1.9, CY, type.plastic ? 0.9 : 0.44);
      this.bow.add(dot);
    }
  }
  dispose() { this.removeFromParent(); this.blade.geometry.dispose(); }
}

// Simplified key for the pegboard: a couple of hundred triangles with the same silhouette and hole.
// Plastic heads come as a second geometry in userData.plastic, so they can take their own colour.
const wallCache = new Map();
export function wallGeometry(type) {
  if (!wallCache.has(type.id)) {
    const x1 = type.blade.x1 || BLADE.x1, H = BLADE.height, { top, bottom } = type.blade;
    const head = headOutline(type, 0.5).map((p) => V2(p.x - 0.9, p.y));
    const hole = holeOutline(type.hole).filter((_, i, a) => a.length < 10 || i % 2 === 0).map((p) => V2(p.x - 0.9, p.y));
    const back = type.plastic ? -2.2 : -0.95;
    const blade = [[back, H + top], [back, -bottom], [0, -bottom], [0, 0], [x1 - 0.8, 0], [x1, 0.75], [x1, 1.8], [x1 - 1.1, H], [0, H], [0, H + top]].map(([x, y]) => V2(x, y - CY));
    const headGeo = extrude(head, [hole], type.plastic ? 1.6 : 0.8, 0), bladeGeo = extrude(blade, [], 0.8, 0);
    const geo = mergeGeometries(type.plastic ? [{ geo: bladeGeo }] : [{ geo: headGeo }, { geo: bladeGeo }]);
    if (type.plastic) geo.userData.plastic = headGeo;
    wallCache.set(type.id, geo);
  }
  return wallCache.get(type.id);
}
