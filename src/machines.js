// Purchased equipment, in millimetres. Each maker returns { group, ...moving parts }.
// group origin is on the bench top; x is left-right, +z towards you.
import * as THREE from '../vendor/three.module.js';
import { slab, box, cyl, rod, add, mat, metal, smoothMetal, painted, bake, unseen, sign } from './build.js';
import { KEY, MM } from './dims.js';
import { seeThrough } from './see.js';
import { damp } from './rig.js';

const bright = () => smoothMetal(0xd0d4d7, 0.22), steel = () => metal(0xaeb4b8, 0.36), black = () => mat(0x24262a, { roughness: 0.5 });
const paint = (c) => painted(c, 0x7b8084, { chip: 0.5, rust: 0.28, flatShading: false });
const glass = (o = 0.22) => new THREE.MeshStandardMaterial({ color: 0xd8eef0, transparent: true, opacity: o, roughness: 0.05, depthWrite: false });
const live = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.live = true; parent.add(g); return g; };
const pipe = (g, a, b, r, m) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const c = cyl(g, r, r, A.distanceTo(B), 10, m, ...A.clone().add(B).multiplyScalar(0.5)); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return c; };
const roundRect = (w, h, r) => { const s = new THREE.Shape(); const a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); return s; };
// Rocker switch that tips when toggled
function toggle(g, x, y, z, rx = 0) {
  const s = new THREE.Group(); s.position.set(x, y, z); s.rotation.x = rx; g.add(s);
  box(s, 20, 28, 4, black(), 0, 0, 1);
  const k = live(s, 0, 0, 3);
  box(k, 12, 20, 6, mat(0xb8433b, { roughness: 0.35 }), 0, 0, 0.5);
  const hit = box(s, 60, 60, 40, unseen, 0, 0, 10, false);
  const set = (on) => { k.rotation.x = on ? 0.28 : -0.28; };
  set(false);
  return { set, hit };
}

// Magnifying lamp: weighted foot, sprung arm, ring light round a lens
function maglamp() {
  const g = new THREE.Group(), white = mat(0xe3ddcf, { roughness: 0.5, flatShading: false }), tube = new THREE.MeshBasicMaterial({ color: 0xfff4d8 }), warm = new THREE.Color(0xfff4d8), cold = new THREE.Color(0x6a6450); let k = 0;
  cyl(g, 46, 52, 14, 28, white, 0, 7, 0);
  pipe(g, [0, 12, 0], [14, 150, 4], 4, bright()); pipe(g, [7, 20, 0], [21, 146, 4], 1.4, steel());
  add(g, new THREE.SphereGeometry(8, 12, 8), white, 14, 150, 4);
  // The upper arm turns at the elbow and the head at its end: up and dark when idle, down over the vise and lit when you work
  const arm = live(g, 14, 150, 4);
  pipe(arm, [0, 0, 0], [-60, 86, 42], 4, bright()); pipe(arm, [4, -8, 0], [-54, 78, 42], 1.4, steel()); add(arm, new THREE.SphereGeometry(8, 12, 8), white, -60, 86, 42);
  const ring = live(arm, -80, 76, 74); ring.rotation.set(1.05, 0, 0.18);
  add(ring, new THREE.TorusGeometry(42, 9, 10, 28), white);
  add(ring, new THREE.TorusGeometry(40, 4, 6, 28), tube, 0, 0, 6, false);
  cyl(ring, 36, 36, 3, 28, glass(0.3), 0, 0, 0, false).rotation.x = Math.PI / 2;
  return { group: bake(g), life(dt, t, now) {
    k = damp(k, now.working ? 1 : 0, 3.2, dt); const sway = now.calm ? 0 : Math.sin(t * 1.3) * 0.006;
    arm.rotation.set(-0.16 * (1 - k) + sway, 0.34 * (1 - k), -0.2 * (1 - k)); ring.rotation.x = 1.05 + (1 - k) * 0.5 + sway * 2; tube.color.lerpColors(cold, warm, k * (k > 0.3 && k < 0.5 && Math.sin(t * 60) > 0 ? 0.4 : 1));
  } };
}

function caliper() {
  const g = new THREE.Group(), s = smoothMetal(0xc6ccd0, 0.28);
  box(g, 150, 3, 13, s, 0, 4, 0);
  const jaw = (on, x, dir) => slab(on, [[x, 6], [x + 14 * dir, 6], [x + 12 * dir, 22], [x + 2 * dir, 42], [x, 42]].sort(() => 0), 3, s, { plane: 'xz', bevel: 0.3, at: [0, 4, 0] });
  const slide = live(g), needle = live(slide, -26, 13.6, 0); let mm = 0;
  jaw(g, -62, -1); jaw(slide, -46, 1);
  box(slide, 40, 7, 20, black(), -26, 5, 0);
  cyl(slide, 15, 15, 5, 24, s, -26, 10, 0); cyl(slide, 13, 13, 0.8, 24, mat(0xfbf6e8), -26, 12.8, 0);
  box(needle, 11, 0.5, 1, mat(0xb8433b), 4, 0, 0); cyl(needle, 1.6, 1.6, 1, 8, black(), 0, 0, 0);
  for (let i = 0; i < 12; i++) box(g, 0.7, 0.3, i % 4 ? 4 : 7, black(), 4 + i * 5.5, 5.7, 3, false);
  // The jaws open to the depth under your file, and the needle goes round with them
  return { group: bake(g), life(dt, t, now) { mm = damp(mm, now.depth ?? 0, 9, dt); slide.position.x = mm * 7; needle.rotation.y = 0.5 - mm * 1.25; } };
}

// Marking jig: a short rail with a brass feeler block
function jig() {
  const g = new THREE.Group();
  box(g, 90, 8, 22, paint(0x3a444e), 0, 4, 0); box(g, 86, 3, 5, steel(), 0, 9.5, 0);
  const block = live(g, -12, 0, 0); let to = -12, dip = 0;
  box(block, 18, 10, 26, smoothMetal(0xd9b366, 0.3), 0, 13, 0); for (const x of [-4, 4]) rod(block, 1.2, 0.4, 16, 8, bright(), x, 14, -20);
  const knob = live(block, 0, 21, 4); cyl(knob, 4, 4, 8, 12, black(), 0, 0, 0); box(knob, 1, 1, 5, bright(), 0, 4.2, 0, false);
  for (const x of [-38, 38]) cyl(g, 3, 3, 2, 6, steel(), x, 9, 7);
  // strike(k): the block runs to where the mark went, 0..1 along the rail, its knob turning, and dips
  return { group: bake(g), strike(k) { to = -28 + k * 56; dip = 1; }, life(dt) { const x = block.position.x; block.position.x = damp(x, to, 12, dt); knob.rotation.y -= (block.position.x - x) * 0.35; dip = Math.max(0, dip - dt * 4); block.rotation.x = -Math.sin(dip * Math.PI) * 0.14; } };
}

// Bench polisher: motor in the middle, big cloth buff on the right, guarded spindle on the left
function polisher() {
  const g = new THREE.Group(), body = paint(0x4a5a48);
  slab(g, roundRect(150, 120, 20), 14, body, { plane: 'xz', bevel: 2, at: [0, 7, 0] });
  slab(g, [[-32, 14], [32, 14], [22, 62], [-22, 62]], 60, body, { bevel: 3 });
  rod(g, 40, 40, 96, 28, body, 0, 92, 0, 'x');
  for (const s of [-1, 1]) { rod(g, 34, 40, 8, 28, body, s * 52, 92, 0, 'x').rotation.y = s > 0 ? 0 : Math.PI; for (let i = 0; i < 5; i++) box(g, 64, 2, 3, black(), 0, 92 + 39 * Math.cos(0.5 - i * 0.25), 39 * Math.sin(0.5 - i * 0.25), false); }
  rod(g, 7, 7, 60, 12, bright(), -76, 92, 0, 'x'); rod(g, 5, 10, 16, 12, steel(), -108, 92, 0, 'x');
  const wheel = live(g, 88, 92, 0);
  rod(wheel, 7, 7, 66, 12, bright(), -6, 0, 0, 'x');
  // Stitched cloth discs, slightly ragged
  for (let k = 0; k < 4; k++) {
    const d = rod(wheel, 54 + (k % 2), 54, 4.6, 40, mat(k % 2 ? 0xe6d9b8 : 0xd6c69d, { roughness: 1 }), -7 + k * 4.8, 0, 0, 'x');
    const p = d.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); if (r > 20) { const j = 1 + Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 13 + k) * 0.016; p.setX(i, p.getX(i) * j); p.setZ(i, p.getZ(i) * j); } }
  }
  rod(wheel, 17, 17, 24, 18, steel(), 0, 0, 0, 'x'); rod(wheel, 8, 8, 8, 6, bright(), 16, 0, 0, 'x');
  for (let i = 0; i < 3; i++) box(wheel, 21, 1.5, 78, mat(0xb7a273), 0, 0, 0).rotation.x = (i * Math.PI) / 3; // stitching
  const sw = toggle(g, 0, 40, 30, -0.2);
  bake(g);
  return { group: g, wheel, switch: sw, contact: new THREE.Vector3(88, 84, 54.5), axis: 'x', soft: true };
}

// Enclosed deburring wheel: boxy cabinet, clear hood, wire wheel, chute
function deburr() {
  const g = new THREE.Group(), body = paint(0x6a5a30), cream = mat(0xe0d4ba, { roughness: 0.6 });
  slab(g, [[-70, 0], [62, 0], [62, 46], [30, 70], [30, 82], [-70, 120]], 128, body, { plane: 'zy', bevel: 3 });
  slab(g, [[-42, 52], [42, 52], [42, 58], [-42, 58]], 46, steel(), { bevel: 0.6, at: [0, -8, 52] });
  const wheel = live(g, 0, 92, 16);
  rod(wheel, 34, 34, 16, 34, mat(0x6d6a86, { roughness: 1 }), 0, 0, 0, 'x');
  for (let i = 0; i < 24; i++) { const b = box(wheel, 15, 5, 1.2, metal(0xb9a06b), 0, 0, 0); const a = (i / 24) * 6.283; b.position.set(0, Math.cos(a) * 34.5, Math.sin(a) * 34.5); b.rotation.x = a; }
  rod(wheel, 11, 11, 20, 16, steel(), 0, 0, 0, 'x'); rod(wheel, 5, 5, 60, 10, bright(), 0, 0, 0, 'x');
  for (const s of [-1, 1]) slab(g, [[-30, 80], [50, 80], [34, 108], [10, 122], [-30, 122]], 9, body, { plane: 'zy', bevel: 1.5, at: [s * 32, 0, 0] });
  const hood = add(g, new THREE.CylinderGeometry(46, 46, 54, 20, 1, true, 0.35, 1.5), new THREE.MeshStandardMaterial({ color: 0xd8eef0, transparent: true, opacity: 0.25, side: THREE.DoubleSide, roughness: 0.1, depthWrite: false }), 0, 92, 16, false);
  hood.rotation.set(0, 0, Math.PI / 2);
  box(g, 90, 3, 34, steel(), 0, 4, 76); for (const s of [-1, 1]) box(g, 3, 14, 34, steel(), s * 45, 9, 76); box(g, 90, 14, 3, steel(), 0, 9, 92);
  box(g, 34, 14, 1, cream, -38, 30, 63);
  const sw = toggle(g, 38, 28, 62);
  bake(g);
  return { group: g, wheel, switch: sw, contact: new THREE.Vector3(0, 86, 51), axis: 'x', soft: false };
}

// Rotary tool. Its working point is the burr at the origin, body towards +z, like a file.
// Pencil grinder: a small barrel burr on a long thin collet, so the body stays well back from the work
export function makeRotary() {
  const g = new THREE.Group(), grey = mat(0x3d4a54, { roughness: 0.42, flatShading: false });
  const up = new THREE.Group(); up.rotation.x = -0.14; g.add(up); // held nose-down so the body clears the vise
  const Y = 1.9, burr = live(up, 0, Y, 0), cutter = metal(0xb4bac0, 0.3);
  add(burr, new THREE.SphereGeometry(1.9, 14, 10), cutter).scale.z = 1.5;
  for (let i = 0; i < 9; i++) { const r = box(burr, 0.28, 0.5, 4, cutter, Math.cos(i * 0.698) * 1.72, Math.sin(i * 0.698) * 1.72, 0); r.rotation.z = i * 0.698 + Math.PI / 2; }
  rod(burr, 0.8, 0.8, 30, 10, bright(), 0, 0, 17);
  rod(up, 3.4, 1.7, 9, 16, bright(), 0, Y, 35); rod(up, 4, 4, 5, 6, steel(), 0, Y, 42);
  rod(up, 7.5, 4.4, 20, 20, black(), 0, Y, 54.5); rod(up, 8.6, 7.5, 52, 20, grey, 0, Y, 90); rod(up, 7, 8.6, 9, 20, black(), 0, Y, 120);
  rod(up, 8.1, 8.1, 1.6, 20, smoothMetal(0xd9b366), 0, Y, 66); box(up, 5, 2, 10, mat(0xd9a93c), 0, Y + 8.4, 84);
  for (let i = 0; i < 5; i++) rod(up, 8.5, 8.5, 1.3, 20, black(), 0, Y, 98 + i * 3.4);
  bake(g);
  g.userData.front = 3; g.userData.spin = burr;
  return seeThrough(g);
}
function rotaryStand() {
  const g = new THREE.Group(), m = paint(0x54606a);
  slab(g, roundRect(70, 150, 12), 8, m, { plane: 'xz', bevel: 1.2, at: [0, 4, 0] });
  for (const [z, y] of [[-20, 17], [44, 20]]) slab(g, [[-12, 8], [12, 8], [12, y + 8], [8, y + 8], [0, y], [-8, y + 8], [-12, y + 8]], 7, m, { bevel: 0.8, at: [0, 0, z] });
  for (let i = 0; i < 4; i++) { cyl(g, 3, 3, 4, 10, black(), -26, 10, -50 + i * 14); cyl(g, 1, 1, 14, 8, bright(), -26, 18, -50 + i * 14); add(g, new THREE.SphereGeometry(1.8 + i * 0.3, 8, 6), steel(), -26, 26, -50 + i * 14); }
  return { group: bake(g) };
}

// Arbor press for stamping all the marks at once
function mpress() {
  const g = new THREE.Group(), body = paint(0x6b3434);
  slab(g, roundRect(96, 130, 12), 16, body, { plane: 'xz', bevel: 2, at: [0, 8, 0] });
  const C = [[-56, 14], [46, 14], [46, 34], [-14, 34], [-18, 46], [-18, 128], [-8, 140], [34, 140], [34, 178], [-26, 178], [-52, 160], [-56, 140]];
  slab(g, C, 34, body, { plane: 'zy', bevel: 3 });
  box(g, 60, 8, 40, steel(), 0, 38, 20);
  const ram = live(g, 0, 0, 16);
  box(ram, 15, 120, 15, steel(), 0, 140, 0); for (let i = 0; i < 12; i++) box(ram, 15, 3, 3, metal(0x8c9298), 0, 96 + i * 8, -8.5, false);
  box(ram, 46, 12, 22, smoothMetal(0x8c9298), 0, 80, 0);
  for (let i = 0; i < 5; i++) cyl(ram, 2, 0.6, 12, 8, bright(), -16 + i * 8, 68, 0);
  const lever = live(g, 24, 158, -2);
  rod(lever, 14, 14, 20, 18, steel(), 0, 0, 0, 'x');
  const arm = new THREE.Group(); arm.rotation.x = 0.75; lever.add(arm); cyl(arm, 4.5, 5.5, 130, 12, bright(), 6, 62, 0); add(arm, new THREE.SphereGeometry(12, 14, 10), mat(0x24262a, { roughness: 0.3, flatShading: false }), 6, 132, 0);
  bake(g);
  // t 0 up .. 1 stamped
  return { group: g, set: (t) => { ram.position.y = -24 * t; lever.rotation.x = t * 1.1; } };
}

// Assisted filer: control unit on the bench, powered file head in your hand
function assist() {
  const g = new THREE.Group(), body = paint(0x3a5a78);
  slab(g, roundRect(130, 78, 10), 110, body, { bevel: 4, at: [0, 48, -10] });
  for (const x of [-46, 46]) for (const z of [-48, 30]) cyl(g, 8, 8, 9, 12, black(), x, 4.5, z);
  box(g, 108, 44, 2, mat(0xe0d4ba), 0, 50, 46);
  const ready = new THREE.MeshBasicMaterial({ color: 0x8ff0b2 }); let pull = 0;
  const dials = [-32, 0].map((x) => { const d = live(g, x, 48, 51); rod(d, 11, 12, 9, 20, black(), 0, 0, 0); box(d, 2, 9, 1, mat(0xfbf6e8), 0, 5, 5); return d; });
  rod(live(g, 30, 60, 48), 4, 4, 4, 12, ready, 0, 0, 0); rod(g, 6, 6, 7, 12, mat(0xb8433b), 30, 40, 49);
  for (let i = 0; i < 6; i++) box(g, 90, 2, 1, black(), 0, 72 + i * 2.6, 46, false);
  // Cradle on top, and the cable
  for (const z of [-38, 20]) slab(g, [[-20, 86], [20, 86], [20, 108], [14, 108], [0, 97], [-14, 108], [-20, 108]], 8, body, { bevel: 1, at: [0, 0, z] });
  const curve = new THREE.CatmullRomCurve3([[66, 30, -30], [96, 12, -20], [100, 4, 20], [80, 5, 62], [66, 6, 76]].map((p) => new THREE.Vector3(...p)));
  add(g, new THREE.TubeGeometry(curve, 24, 3.2, 8), black());
  bake(g);
  // The first dial shows how hard it is pulling; the light breathes, and holds while the head is moving
  return { group: g, life(dt, t, now) { pull = damp(pull, now.pressed && now.tool === 'assist' ? 1 : 0, 6, dt); dials[0].rotation.z = -pull * (1.7 + Math.sin(t * 34) * 0.12); dials[1].rotation.z = damp(dials[1].rotation.z, now.tool === 'assist' ? -0.9 : 0, 4, dt); ready.color.setRGB(0.3, 0.55 + 0.4 * (pull > 0.5 ? 1 : 0.5 + 0.5 * Math.sin(t * 2.2)), 0.4); } };
}
export function makeAssistHead() {
  const g = new THREE.Group(), body = mat(0x2f5162, { roughness: 0.42, flatShading: false });
  const slide = live(g);
  const f = 0.35, h = (2 - f) * 1.732, geo = new THREE.ExtrudeGeometry(new THREE.Shape([[-f, 0], [f, 0], [2, h], [1.6, h + 0.4], [-1.6, h + 0.4], [-2, h]].map((p) => new THREE.Vector2(...p))), { depth: 64, bevelEnabled: false });
  add(slide, geo, metal(0xb2b9c0, 0.36), 0, 0, -14); rod(slide, 1.7, 1.5, 22, 12, bright(), 0, 1.9, 60);
  const Y = 2.4;
  rod(g, 7, 3.6, 14, 20, black(), 0, Y, 75); rod(g, 9.2, 9.2, 54, 20, body, 0, Y, 109); rod(g, 8, 7, 1.6, 20, smoothMetal(0xd9b366), 0, Y, 82.5);
  rod(g, 6.5, 9.2, 12, 20, body, 0, Y, 142); rod(g, 2.6, 4.4, 12, 12, black(), 0, Y, 154);
  box(g, 5, 2, 14, mat(0xd9a93c), 0, Y + 9.2, 98);
  rod(g, 0.5, 0.25, 76, 8, smoothMetal(0xd9b366), 5.2, 3.4, 37); box(g, 5, 1.6, 3, smoothMetal(0xd9b366), 3, 3.4, 74); // depth feeler
  bake(g);
  Object.assign(g.userData, { front: 14, slide, rock: 0.133, shift: 0.34 });
  return seeThrough(g);
}

// ---------- the key duplicator ----------
// Both keys lie flat in the carriage, teeth away from you. A fixed tracer rides the original while the wheel,
// the same distance along, cuts the blank. Carriage x picks the place along the blade; its z follows the tracer.
export const DUP = { gap: 92, wheelX: 50, lineZ: -8, keyY: 84 };
function duplicator() {
  const g = new THREE.Group(), body = paint(0x2f5d73), trim = paint(0xd8cbb0), K = KEY / MM;
  // Cast base with a raised rear housing and motor pod
  slab(g, roundRect(300, 220, 22), 26, body, { plane: 'xz', bevel: 4, at: [0, 13, 0] });
  for (const x of [-120, 120]) for (const z of [-82, 82]) cyl(g, 11, 13, 5, 16, black(), x, 2.5, z);
  slab(g, [[-104, 24], [-44, 24], [-44, 96], [-56, 118], [-90, 118], [-104, 104]], 236, body, { plane: 'zy', bevel: 5 });
  rod(g, 36, 36, 104, 28, body, -62, 132, -74, 'x'); rod(g, 30, 36, 9, 28, black(), -6, 132, -74, 'x'); rod(g, 36, 30, 9, 28, black(), -118, 132, -74, 'x');
  for (let i = 0; i < 7; i++) rod(g, 36.8, 36.8, 2.4, 28, black(), -98 + i * 12, 132, -74, 'x');
  // Belt guard linking motor and spindle
  slab(g, [[-94, 92], [-94, 150], [-74, 168], [-54, 150], [-24, 100], [-24, 78], [-40, 66], [-70, 74]], 20, trim, { plane: 'zy', bevel: 3, at: [104, 0, 0] });
  const plate = sign(g, 66, 15, [['TWINCUT 2', 0.75]], { bg: '#d8cbb0', fg: '#2f4a58', border: '#2f4a58' }, -60, 13, 114.6); plate.userData.keep = true;

  // Spindle and cutting wheel: front edge of the wheel touches the blade line
  const R = 34, wz = DUP.lineZ - R;
  rod(g, 11, 11, 44, 18, steel(), DUP.wheelX + 30, DUP.keyY, wz, 'x');
  const wheel = live(g, DUP.wheelX, DUP.keyY, wz);
  rod(wheel, 6, 6, 74, 12, bright(), 14, 0, 0, 'x');
  rod(wheel, R - 4, R - 4, 5, 48, metal(0xa4aab0, 0.34), 0, 0, 0, 'x'); rod(wheel, R, R, 1.4, 48, smoothMetal(0xe0e4e7, 0.25), 0, 0, 0, 'x');
  for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283, t = box(wheel, 2, 3, 1, steel(), 0, Math.cos(a) * (R - 1.2), Math.sin(a) * (R - 1.2), false); t.rotation.x = a + 0.5; }
  rod(wheel, 13, 13, 9, 6, bright(), -5, 0, 0, 'x'); cyl(wheel, 3, 3, 10, 8, black(), 0, 18, 0).rotation.z = Math.PI / 2;
  // Tracer (guide) the same size as the wheel's edge, on its own adjustable arm
  const tx = DUP.wheelX - DUP.gap;
  slab(g, [[-44, 70], [DUP.lineZ - 14, 78], [DUP.lineZ, DUP.keyY - 1.4], [DUP.lineZ, DUP.keyY + 1.4], [DUP.lineZ - 14, 90], [-44, 98]], 1.4, smoothMetal(0xd9b366, 0.3), { plane: 'zy', bevel: 0.1, at: [tx, 0, 0] });
  box(g, 20, 24, 18, steel(), tx, 84, -42); rod(g, 6, 6, 16, 14, black(), tx + 16, 88, -42, 'x');

  // Shield: clear, tinted, swings down over the wheel
  const shield = live(g, DUP.wheelX - 2, 128, -58);
  const pane = add(shield, new THREE.CylinderGeometry(58, 58, 62, 18, 1, true, 0.5, 1.15), new THREE.MeshStandardMaterial({ color: 0xbfe3e0, transparent: true, opacity: 0.22, side: THREE.DoubleSide, roughness: 0.08, depthWrite: false }), 0, -26, 4, false);
  pane.rotation.z = Math.PI / 2;
  rod(shield, 3, 3, 70, 10, black(), 0, 0, 0, 'x');

  // Guide assembly: two ground bars, and the sliding carriage
  for (const z of [34, 62]) { rod(g, 5, 5, 232, 14, bright(), 0, 50, z, 'x'); }
  for (const x of [-112, 112]) slab(g, [[22, 24], [74, 24], [74, 54], [66, 60], [30, 60], [22, 54]], 14, body, { plane: 'zy', bevel: 2, at: [x, 0, 0] });
  const carriage = live(g);
  for (const s of [-1, 1]) box(carriage, 34, 18, 46, steel(), s * 46 + 4, 51, 48);
  slab(carriage, [[10, 58], [72, 58], [72, 70], [16, 70]], 160, trim, { plane: 'zy', bevel: 2, at: [4, 0, 0] });
  const clampOf = (x) => { // jaws grip the spine of the key, leaving the teeth clear
    const c = live(carriage, x, 0, 0);
    const z = DUP.lineZ + 5, y = DUP.keyY;
    box(c, 36, 10, 24, steel(), 18, 74.5, z + 4); box(c, 36, 2.6, 15, metal(0x8c9298), 18, 81.2, z);
    const top = live(c, 0, 0, 0);
    box(top, 36, 5, 15, steel(), 18, y + 4.1, z); cyl(top, 4.5, 4.5, 5, 14, bright(), 18, y + 8, z + 3);
    box(top, 7, 3.4, 30, black(), 18, y + 11, z + 16); // locking lever, folded towards you so the cut stays in view
    add(top, new THREE.SphereGeometry(5, 12, 9), mat(0xb8433b, { roughness: 0.4, flatShading: false }), 18, y + 11.5, z + 33);
    const hit = box(c, 74, 50, 50, unseen, 12, y + 8, z + 4, false);
    return { group: c, hit, set: (t) => { top.position.y = 7 * (1 - t); top.rotation.y = 0; } };
  };
  const left = clampOf(tx), right = clampOf(DUP.wheelX);
  // Feed lever on the carriage
  const lever = live(carriage, 86, 66, 56);
  pipe(lever, [0, 0, 0], [26, 34, 34], 4.5, bright()); add(lever, new THREE.SphereGeometry(11, 16, 12), mat(0x24262a, { roughness: 0.3, flatShading: false }), 27, 36, 36);

  // Debris tray slides out under the wheel
  box(g, 120, 2, 66, steel(), 42, 29, 2); for (const s of [-1, 1]) box(g, 2, 10, 66, steel(), 42 + s * 60, 33, 2); box(g, 120, 10, 2, steel(), 42, 33, 35);
  // Work light on a gooseneck
  const neck = new THREE.CatmullRomCurve3([[-96, 118, -66], [-102, 176, -60], [-70, 206, -36], [-26, 186, -14]].map((p) => new THREE.Vector3(...p)));
  add(g, new THREE.TubeGeometry(neck, 24, 3.4, 8), black());
  const head = new THREE.Group(); head.position.set(-20, 181, -11); head.rotation.set(0.3, 0, 0.75); g.add(head);
  cyl(head, 9, 17, 24, 18, trim, 0, 0, 0); const bulb = add(head, new THREE.SphereGeometry(9, 12, 8), new THREE.MeshBasicMaterial({ color: 0x6b624f }), 0, -11, 0, false); bulb.userData.keep = true;
  const sw = toggle(g, 120, 46, 112, -0.0);
  slab(g, [[96, 24], [110, 24], [110, 62], [96, 62]], 34, body, { plane: 'zy', bevel: 2, at: [120, 0, 0] });
  bake(g);
  const pose = new THREE.Euler(-Math.PI / 2, 0, 0); // key face up, teeth towards the wheel
  return {
    group: g, wheel, shield, carriage, left, right, lever, switch: sw, bulb, pose,
    // Key origin inside a clamp; height 0 of the blade lies (BLADE.height) behind the cutting line when uncut
    seat: new THREE.Vector3(0, DUP.keyY, DUP.lineZ),
    // u: place along the blade under the wheel (key units); h: blade height touching the wheel
    move(u, h) { carriage.position.set(-u * K, 0, h * K); lever.rotation.z = -0.35 + u * 0.06; lever.rotation.x = h * 0.12; },
  };
}

export const MODELS = { maglamp, caliper, jig, polisher, rotary: rotaryStand, deburr, mpress, assist, duplicator };
