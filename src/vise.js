// The compact bench vise, in millimetres. Jaws close along z; the screw and T-handle face you.
// Origin: bench top, under the blank's shoulder line, in the plane of the blade.
import * as THREE from '../vendor/three.module.js';
import { slab, slotPath, box, cyl, rod, add, mat, smoothMetal, metal, painted, bake, unseen } from './build.js';
import { BLADE } from './profile.js';
import { KEY, MM } from './dims.js';

const HALF = (BLADE.thickness / 2) * (KEY / MM);        // half the blade's thickness, mm
export const GRIP = 0.85 * (KEY / MM);                  // how much of the blade the jaws hold, mm
export const JAW = { left: 0.6, width: 58, top: 94 };
export const OPEN = 9;                                  // jaw gap beyond the blade when open, mm
const LEAD = 4.5;                                       // jaw travel per turn of the screw, mm
export const TURNS = OPEN / LEAD;
export const WORK_Y = JAW.top - GRIP;                   // height of the blade's spine above the bench, mm

// A lead screw with a real helical thread, so you can see it turn
function thread(r, depth, pitch, length) {
  const around = 14, along = Math.ceil((length / pitch) * 5);
  const geo = new THREE.CylinderGeometry(r, r, length, around, along, false);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.hypot(x, z);
    if (q < r * 0.5) continue;
    const phase = (((y / pitch + Math.atan2(z, x) / (2 * Math.PI)) % 1) + 1) % 1;
    const k = (r - depth * Math.min(1, Math.abs(phase - 0.5) * 2.6)) / q;
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

export function makeVise({ precision = false } = {}) {
  const g = new THREE.Group();
  const iron = precision ? painted(0x2f4038, 0x8a9094, { chip: 0.35, rust: 0.1, flatShading: false }) : painted(0x343a42, 0x54201a, { chip: 0.66, rust: 0.3, flatShading: false });
  const steel = metal(0xb4b9bd, 0.34), bright = smoothMetal(0xd0d4d7, 0.22), dark = smoothMetal(0x55595d, 0.42);
  const cx = JAW.left + JAW.width / 2, W = JAW.width;

  // Mounting base: thick chamfered plate with four slots, bolted through to the bench
  const bw = 104, z0 = -44, z1 = 112, zc = (z0 + z1) / 2, bd = z1 - z0;
  const foot = [[-bw / 2 + 10, z0], [bw / 2 - 10, z0], [bw / 2, z0 + 10], [bw / 2, z1 - 10], [bw / 2 - 10, z1], [-bw / 2 + 10, z1], [-bw / 2, z1 - 10], [-bw / 2, z0 + 10]];
  const sx = bw / 2 - 11, slots = [[-sx, z0 + 32], [sx, z0 + 32], [-sx, z1 - 32], [sx, z1 - 32]];
  slab(g, foot, 10, iron, { plane: 'xz', bevel: 2.2, round: 3, at: [cx, 5, 0], holes: slots.map(([x, z]) => slotPath(x, z, 9, 34)) });
  for (const [x, z] of slots) {
    cyl(g, 8, 8, 1.6, 16, bright, cx + x, 10.8, z);
    cyl(g, 5.6, 5.6, 5, 6, steel, cx + x, 14, z);
    cyl(g, 3, 3, 3, 10, dark, cx + x, 17.5, z);
  }

  // Raised boss down the middle of the plate, and webs tying the cheeks to it
  slab(g, [[-30, z0 + 8], [30, z0 + 8], [34, z0 + 18], [34, z1 - 18], [30, z1 - 8], [-30, z1 - 8], [-34, z1 - 18], [-34, z0 + 18]], 5, iron, { plane: 'xz', bevel: 1.5, round: 2, at: [cx, 11.5, 0] });
  for (const s of [-1, 1]) for (const z of [-14, 62]) slab(g, [[0, 9], [13, 9], [0, 34]].map(([x, y]) => [s * x, y]).sort((a, b) => (s > 0 ? 0 : b[1] - a[1])), 6, iron, { bevel: 1, round: 2, at: [cx + s * (W / 2 + 3), 0, z] });

  // Cradle: two cheeks with a scooped seat, holding the round belly of the body
  const seatZ = 22, seatY = 52, R = 33;
  const cheek = new THREE.Shape();
  cheek.moveTo(-34, 9); cheek.lineTo(82, 9); cheek.lineTo(72, 44); cheek.lineTo(seatZ + R * 0.97, 44);
  cheek.absarc(seatZ, seatY, R, -0.245, Math.PI + 0.245, true);
  cheek.lineTo(-24, 44); cheek.closePath();
  for (const s of [-1, 1]) slab(g, cheek.clone(), 9, iron, { plane: 'zy', bevel: 2, round: 3, at: [cx + s * (W / 2 - 1), 0, 0] });
  const belly = new THREE.Shape();
  belly.absarc(seatZ, seatY + 2, R - 1.5, Math.PI, Math.PI * 2, false); belly.closePath();
  slab(g, belly, W - 12, iron, { plane: 'zy', bevel: 2, round: 3, at: [cx, 0, 0] });
  // Polished wear band showing round the belly
  const band = add(g, new THREE.TorusGeometry(R - 3, 2.2, 6, 24, Math.PI), steel, cx + W / 2 + 3.2, seatY + 1, seatZ);
  band.rotation.set(Math.PI, -Math.PI / 2, 0);

  // Swivel lock on the side you see
  rod(g, 8, 9, 9, 14, iron, cx + W / 2 + 7, 25, 22, 'x');
  rod(g, 5, 5, 8, 12, dark, cx + W / 2 + 14, 25, 22, 'x');
  const lock = new THREE.Group();
  lock.position.set(cx + W / 2 + 15, 25, 22); lock.rotation.x = 0.35;
  rod(lock, 2.1, 2.1, 42, 10, dark, 0, 0, 0);
  for (const s of [-1, 1]) add(lock, new THREE.SphereGeometry(3.4, 10, 8), dark, 0, 0, 21 * s);
  g.add(lock);

  // Bed: side profile runs unbroken from rear jaw to screw housing, like a casting
  const jawY = JAW.top, back = -HALF - 4.5;
  slab(g, [[-36, 50], [-36, 62], [-31, 66], [104, 66], [104, 50], [94, 42], [-26, 42]], W - 6, iron, { plane: 'zy', bevel: 2.2, round: 3, at: [cx, 0, 0] });
  // Guide rails, ground bright
  for (const s of [-1, 1]) box(g, 8, 3, 92, steel, cx + s * 17, 67, 44);
  box(g, 20, 1, 92, mat(0x1b1c1e), cx, 66.3, 44, false);

  // Rear (fixed) jaw with shoulders cut at 45 degrees, buttressed behind
  const jawFace = (top, cut) => [[-W / 2, 64], [W / 2, 64], [W / 2, top - cut], [W / 2 - cut, top], [-W / 2 + cut, top], [-W / 2, top - cut]];
  slab(g, jawFace(jawY - 2, 7), 20, iron, { bevel: 2, round: 3, at: [cx, 0, back - 10] });
  for (const s of [-1, 1]) slab(g, [[back - 19, 64], [back - 19, 86], [-37, 64]], 9, iron, { plane: 'zy', bevel: 1, at: [cx + s * 16, 0, 0] });

  // Replaceable steel jaw plates: proud of the casting, with a shallow cross groove and two screws
  const plate = (parent, z, face) => {
    slab(parent, [[-W / 2, 70], [W / 2, 70], [W / 2, jawY], [-W / 2, jawY]], 4.5, steel, { bevel: 0.35, at: [cx, 0, z] });
    for (const s of [-1, 1]) rod(parent, 2.3, 2.3, 0.5, 10, dark, cx + s * 17, 79, z + face * 2.3);
    box(parent, 1, 24, 0.3, dark, cx + 8, 82, z + face * 2.2, false);
  };
  plate(g, -HALF - 2.25, 1);

  // Paint worn through to bright iron along the top edges that hands and files catch
  const worn = metal(0x7d8287, 0.5);
  for (const s of [-1, 1]) box(g, 0.8, 0.8, 40, worn, cx + s * (W / 2 - 4.2), 65.75, 62, false);
  box(g, W - 22, 0.9, 0.9, worn, cx, jawY - 2.3, back - 19.1, false);

  // Screw housing at the front, lower than the jaws so the file has room
  slab(g, [[-W / 2 + 2, 50], [W / 2 - 2, 50], [W / 2 - 2, 74], [W / 2 - 9, 81], [-W / 2 + 9, 81], [-W / 2 + 2, 74]], 20, iron, { bevel: 2.6, round: 3, at: [cx, 0, 95] });
  rod(g, 11, 13, 7, 20, iron, cx, 70, 108);
  rod(g, 9, 9, 2.5, 20, steel, cx, 70, 112);
  for (const s of [-1, 1]) cyl(g, 2.6, 2.6, 2, 8, steel, cx + s * 19, 79.2, 95);
  if (precision) { rod(g, 15, 15, 3, 28, smoothMetal(0xd9b366, 0.3), cx, 70, 106.5); box(g, 44, 6, 0.6, smoothMetal(0xd9b366, 0.3), cx, 56, 105.3); }

  // Sliding jaw (drawn closed on the blade; moves towards +z to open)
  const jaw = new THREE.Group();
  jaw.userData.live = true;
  g.add(jaw);
  const fz = HALF + 4.5;
  slab(jaw, jawFace(jawY - 2, 7), 16, iron, { bevel: 2, round: 3, at: [cx, 0, fz + 8] });
  plate(jaw, HALF + 2.25, -1);
  slab(jaw, [[-13, 69], [13, 69], [13, 76], [7, 84], [-7, 84], [-13, 76]], 13, iron, { bevel: 2.2, round: 3, at: [cx, 0, fz + 21] });
  rod(jaw, 9, 10, 4, 18, steel, cx, 70, fz + 29);
  for (const s of [-1, 1]) slab(jaw, [[fz + 15, 68], [fz + 15, 84], [fz + 29, 68]], 6, iron, { plane: 'zy', bevel: 0.8, at: [cx + s * 20, 0, 0] });

  // Screw, hub and T-handle turn together and travel with the jaw
  const screw = new THREE.Group();
  screw.userData.live = true;
  screw.position.set(cx, 70, fz + 30);
  g.add(screw);
  const th = add(screw, thread(6.2, 1.5, LEAD, 96), smoothMetal(0x8f959a, 0.36), 0, 0, 48);
  th.rotation.x = Math.PI / 2;
  rod(screw, 8, 8, 21, 18, bright, 0, 0, 101);
  rod(screw, 8.6, 8.6, 2, 18, bright, 0, 0, 92);
  rod(screw, 6.5, 8, 2, 18, bright, 0, 0, 112.5);
  rod(screw, 3, 3, 68, 12, bright, 5, 0, 102, 'x');
  for (const s of [-1, 1]) { add(screw, new THREE.SphereGeometry(5.2, 18, 12), bright, 5 + 34 * s, 0, 102); rod(screw, 4, 4, 3, 14, bright, 5 + 28.5 * s, 0, 102, 'x'); }
  rod(screw, 7.2, 7.2, 1.2, 20, dark, 0, 0, 97); rod(screw, 7.2, 7.2, 1.2, 20, dark, 0, 0, 107.5); // turned grooves

  // Reference holder: a steel upright bolted to the fixed jaw, with a spring clip for the customer's key
  const hx = -15;
  const oz = ORIGINAL.z * (KEY / MM), oy = WORK_Y + ORIGINAL.y * (KEY / MM); // where the original sits, see ORIGINAL below
  slab(g, [[hx - 5, 72], [cx - W / 2 + 12, 72], [cx - W / 2 + 12, 82], [hx + 5, 82], [hx + 5, oy + 15], [hx - 5, oy + 15]], 3, steel, { bevel: 0.4, at: [0, 0, back - 21.5] });
  box(g, 10, 8, 20.5 + oz - back, steel, hx, oy + 11, (back - 20 + oz - 1.6) / 2 + 0.2);
  for (const s of [0, 1]) rod(g, 2.6, 2.6, 2.4, 6, dark, cx - W / 2 + 3 + s * 6, 77, back - 24);
  const clip = new THREE.Group();
  clip.userData.live = true;
  clip.position.set(hx, oy + 15.5, oz - 2);
  box(clip, 7, 1.6, 8, smoothMetal(0xd9b366, 0.3), 0, 0, 1.6);
  box(clip, 7, 6, 1.2, smoothMetal(0xd9b366, 0.3), 0, -3, 4.2);
  g.add(clip);

  bake(g);
  const hit = add(screw, new THREE.BoxGeometry(95, 70, 40), unseen, 0, 0, 102, false);
  hit.userData.keep = true;

  // t: 0 open .. 1 tight on the blade. The screw angle and jaw travel come from the same number.
  const base = screw.position.z;
  const set = (t, squeeze = 0) => {
    const gap = (1 - t) * OPEN;
    jaw.position.z = gap;
    screw.position.z = base + gap;
    screw.rotation.z = -t * TURNS * Math.PI * 2 * (precision ? 0.5 : 1) - squeeze + 0.45; // tight leaves the handle level, clear of the file
  };
  set(0);
  return { group: g, set, handle: hit, screw, clip, hub: new THREE.Vector3(0, 0, 102), jaw };
}

// The precision view is a shift lens: the eye sits 35 degrees above the work and 30 to the left, but the picture stays
// parallel to the blades. Both keys keep their true shape and size, while anything held square to them, as a file
// must be, runs off towards the lower right. LIFT and SKEW are the tangents of those angles.
export const LIFT = 0.7, SKEW = 0.58;
// The original hangs just behind and above the blank, moved along the line of sight so the shoulders line up.
// Files pass underneath it. Key units, relative to the blank.
const BEHIND = 1.45;
export const ORIGINAL = new THREE.Vector3(BEHIND * SKEW, 4.36, -BEHIND);
