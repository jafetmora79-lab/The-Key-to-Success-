// The rented room, in metres. Bench along the north wall (z = -1.8) with the key rack, the rain window and the old
// computer; the front door behind you (z = +1.75); the side table for locked objects on the west wall.
import * as THREE from '../vendor/three.module.js';
import { box, cyl, rod, add, mat, metal, smoothMetal, painted, instanced, sign, canvasTexture, bake, slab, unseen, contactShadows, pipe } from './build.js';
import { weather } from './pixel.js';
import { KEY_TYPES } from './keytypes.js';
import { wallGeometry, keyMaterial, plasticMaterial } from './keys.js';
import { KEY, BENCH } from './dims.js';
import { clockOf } from './jobs.js';
import { extractor } from './extractor.js';
import { lamp, chatter, drawer } from './life.js';

const WALL_Z = BENCH.back, TOP = BENCH.top, WEST = -2.15, EAST = 2.15, CEIL = 2.5;
// The vise's origin on the bench; the blade's spine sits WORK_Y above it.
export const VISE_POS = new THREE.Vector3(-0.03, TOP, -1.43);
export const DOOR_X = -0.55, SOUTH = 1.75; // the front door, and the wall it is in
export const EXPRESS = { x: 0.78, y: 1.48 }; // the dispatch board, on the same wall
export const TABLE = { x: -1.72, y: 0.8, z: 0.15 };
const V = (x, y, z) => new THREE.Vector3(x, y, z), E = (x, y, z) => new THREE.Euler(x, y, z);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const plain = weather(new THREE.MeshStandardMaterial({ roughness: 0.85 }), { cell: 0.004, grain: 0.8 });
const live = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.live = true; parent.add(g); return g; };

const concrete = () => mat(0x4b4e4d, { roughness: 0.95, wear: { cell: 0.011, grain: 0.95, chip: 0.3, under: 0x33322f, rust: 0.12, rustColor: 0x3b2d20 } });
const gun = () => painted(0x2b2f33, 0x5d6266, { chip: 0.35, rust: 0.4, cell: 0.004 });
const green = () => painted(0x3d4a3e, 0x62686a, { chip: 0.5, rust: 0.4, cell: 0.004 });
const beige = () => mat(0x8d8570, { roughness: 0.75, wear: { cell: 0.0042, grain: 0.75, chip: 0.25, under: 0x655c48, rust: 0.12 } });
const card = () => mat(0x8a6238, { roughness: 0.95, wear: { cell: 0.005, grain: 0.6, chip: 0.15, under: 0x6a4826 } });
const black = () => mat(0x131416, { roughness: 0.6, wear: { cell: 0.004, grain: 0.5 } });

export function makeApartment(scene) {
  const g = new THREE.Group(), fixed = new THREE.Group();
  scene.add(g); g.add(fixed);
  shell(g, fixed);
  const rack = keyRack(g, fixed), bench = workbench(g, fixed), crt = computer(g, fixed), win = rainWindow(g, fixed), door = frontDoor(g, fixed), extras = upgrades(g), planks = boarded(g);
  furniture(g, fixed);
  bake(fixed);
  contactShadows(g, [[0.15, TOP + 0.0006, -1.45, 0.3, 0.3], [VISE_POS.x + 0.03, TOP + 0.0012, VISE_POS.z + 0.036, 0.2, 0.25], [0.6, TOP + 0.001, -1.5, 0.52, 0.5], [-0.5, TOP + 0.001, -1.47, 0.34, 0.34], [-0.33, TOP + 0.001, -1.7, 0.2, 0.18],
    [0, 0.004, -1.45, 3.8, 0.9], [TABLE.x, 0.004, TABLE.z, 0.9, 1.1], [1.75, 0.004, 0.9, 1.1, 1.9], [DOOR_X, 0.004, SOUTH - 0.05, 1.1, 0.25]]);
  let t = 0;
  return { group: g, ...rack, ...bench, crt, window: win, door, extras, planks, bed: { hit: box(g, 0.8, 0.75, 1.9, unseen, 1.7, 0.4, 0.78, false) }, update(dt, mood) { t += dt; win.update(dt, t, mood); door.update(dt, t); crt.update(dt, t); for (const o of Object.values(extras)) if (o.visible && typeof o.userData.life === 'function') o.userData.life(dt, t, mood); } };
}

// The doorway to the room next door, in the east wall
export const GAP = { z0: -1.06, z1: -0.24, h: 2.04 };
// ---------- walls, floor, ceiling ----------
export const WINDOW = { x: 0.2, w: 0.98, y0: 1.31, y1: 2.12 };
function shell(g, fixed) {
  const c = concrete(), wall = (w, h, d, x, y, z) => box(fixed, w, h, d, c, x, y, z), W = EAST - WEST, D = SOUTH - WALL_Z, { x, w, y0, y1 } = WINDOW;
  const l = x - w / 2, r = x + w / 2;
  wall(l - WEST, CEIL, 0.1, (WEST + l) / 2, CEIL / 2, WALL_Z - 0.05); wall(EAST - r, CEIL, 0.1, (EAST + r) / 2, CEIL / 2, WALL_Z - 0.05);
  wall(w, y0, 0.1, x, y0 / 2, WALL_Z - 0.05); wall(w, CEIL - y1, 0.1, x, (CEIL + y1) / 2, WALL_Z - 0.05);
  wall(0.1, CEIL, D, WEST - 0.05, CEIL / 2, (SOUTH + WALL_Z) / 2); { const { z0, z1, h } = GAP, mid = (a, b) => (a + b) / 2; wall(0.1, CEIL, z0 - WALL_Z, EAST + 0.05, CEIL / 2, mid(z0, WALL_Z)); wall(0.1, CEIL, SOUTH - z1, EAST + 0.05, CEIL / 2, mid(z1, SOUTH)); wall(0.1, CEIL - h, z1 - z0, EAST + 0.05, mid(CEIL, h), mid(z0, z1)); const t = green(); for (const z of [z0 - 0.02, z1 + 0.02]) box(fixed, 0.14, h, 0.06, t, EAST + 0.03, h / 2, z); box(fixed, 0.14, 0.07, z1 - z0 + 0.1, t, EAST + 0.03, h + 0.03, mid(z0, z1)); }
  const dl = DOOR_X - 0.48, dr = DOOR_X + 0.48;
  wall(dl - WEST, CEIL, 0.1, (WEST + dl) / 2, CEIL / 2, SOUTH + 0.05); wall(EAST - dr, CEIL, 0.1, (EAST + dr) / 2, CEIL / 2, SOUTH + 0.05); wall(0.96, CEIL - 2.1, 0.1, DOOR_X, (CEIL + 2.1) / 2, SOUTH + 0.05);
  box(fixed, W, 0.08, D, mat(0x34363a, { roughness: 1, wear: { cell: 0.014, grain: 0.9 } }), 0, CEIL + 0.04, (SOUTH + WALL_Z) / 2);
  const planks = [];
  for (let i = 0; i * 0.15 < W; i++) for (let k = 0; k < 2; k++) planks.push({ p: [WEST + 0.075 + i * 0.15, -0.02, WALL_Z + D * (k ? 0.72 : 0.22) + (i % 3) * 0.12], s: [0.143, 0.04, D * 0.5 - 0.006], c: pick([0x3a2c22, 0x43331f, 0x33281f, 0x3d3026]) });
  instanced(g, unitBox, plain, planks);
  box(fixed, W, 0.02, D, black(), 0, -0.045, (SOUTH + WALL_Z) / 2, false);
  const skirt = mat(0x24221f, { wear: { cell: 0.006, grain: 0.8 } });
  box(fixed, W, 0.09, 0.02, skirt, 0, 0.045, WALL_Z + 0.01); box(fixed, 0.02, 0.09, D, skirt, WEST + 0.01, 0.045, 0); box(fixed, 0.02, 0.09, SOUTH - GAP.z1, skirt, EAST - 0.01, 0.045, (SOUTH + GAP.z1) / 2);
  // Exposed pipes: a heating riser beside the window, conduit along the ceiling
  const iron = painted(0x3b3f40, 0x4a3628, { chip: 0.5, rust: 0.6, cell: 0.004 });
  for (const [px, rr] of [[-0.4, 0.017], [-0.355, 0.012], [-0.325, 0.009]]) { pipe(fixed, [px, TOP, WALL_Z + 0.035], [px, CEIL, WALL_Z + 0.035], rr, iron); for (const y of [1.28, 1.72, 2.2]) cyl(fixed, rr + 0.006, rr + 0.006, 0.025, 8, iron, px, y, WALL_Z + 0.035); }
  for (const y of [1.33, 1.98]) box(fixed, 0.13, 0.018, 0.02, iron, -0.362, y, WALL_Z + 0.05);
  pipe(fixed, [WEST + 0.06, CEIL - 0.08, WALL_Z], [WEST + 0.06, CEIL - 0.08, SOUTH], 0.03, iron); pipe(fixed, [WEST, CEIL - 0.12, WALL_Z + 0.07], [EAST, CEIL - 0.12, WALL_Z + 0.07], 0.022, iron);
}

// ---------- key rack ----------
const PANEL = { w: 0.292, h: 0.232, cols: 6, rows: 2, dx: 0.045, dy: 0.1 };
const HOOKS = PANEL.cols * PANEL.rows;
export const WALL_CAP = HOOKS * 3;
const ORDER = ['penny', 'larch', 'bell', 'octave', 'mailbox', 'shield', 'clover', 'arch', 'kite', 'hive', 'mitten', 'bastion'];
export const RACK = { x: -1.07, y: 1.6, w: 1.26, h: 0.78 };

function keyRack(g, fixed) {
  const holes = canvasTexture(16, 16, (c) => { c.fillStyle = '#24272a'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#2c3033'; for (let i = 0; i < 40; i++) c.fillRect(Math.floor(Math.random() * 16), Math.floor(Math.random() * 16), 1, 1); c.fillStyle = '#0a0b0c'; c.fillRect(6, 6, 4, 4); c.fillStyle = '#3c4145'; c.fillRect(6, 10, 4, 1); }, { repeat: [Math.round(RACK.w / 0.025), Math.round(RACK.h / 0.025)] });
  add(g, new THREE.PlaneGeometry(RACK.w, RACK.h), weather(new THREE.MeshStandardMaterial({ map: holes, roughness: 0.7, metalness: 0.4 }), { cell: 0.006, rust: 0.35, grain: 0.6 }), RACK.x, RACK.y, WALL_Z + 0.012);
  const frame = gun();
  for (const s of [-1, 1]) { box(fixed, RACK.w + 0.04, 0.022, 0.024, frame, RACK.x, RACK.y + s * (RACK.h / 2 + 0.01), WALL_Z + 0.014); box(fixed, 0.022, RACK.h, 0.024, frame, RACK.x + s * (RACK.w / 2 + 0.01), RACK.y, WALL_Z + 0.014); }
  const hooks = [], boards = [];
  ORDER.forEach((id, n) => {
    const type = KEY_TYPES.find((t) => t.id === id);
    const x = RACK.x + ((n % 4) - 1.5) * 0.308, y = RACK.y + 0.255 - Math.floor(n / 4) * 0.252, row0 = y + 0.052;
    const label = sign(g, 0.2, 0.021, [[`${type.name.toUpperCase()} ${type.code}`, 0.95]], { bg: '#1a1c1d', fg: '#c9bf9d', px: 200 }, x - 0.04, y + 0.096, WALL_Z + 0.02);
    label.userData.keep = true;
    const tag = sign(g, 0.17, 0.05, [['NOT STOCKED', 0.5], ['SEE SUPPLIER', 0.4, '#5a4a30']], { bg: '#a5977a', fg: '#6b1f18' }, x, y - 0.045, WALL_Z + 0.026);
    tag.rotation.z = ((n % 3) - 1) * 0.05;
    const cardC = document.createElement('canvas'); cardC.width = 32; cardC.height = 16;
    const count = new THREE.CanvasTexture(cardC); count.colorSpace = THREE.SRGBColorSpace; count.magFilter = THREE.NearestFilter;
    const cardMesh = add(g, new THREE.PlaneGeometry(0.044, 0.022), new THREE.MeshStandardMaterial({ map: count, roughness: 0.9 }), x + 0.118, y + 0.096, WALL_Z + 0.021, false);
    const write = (k) => { const c = cardC.getContext('2d'); c.fillStyle = '#a5977a'; c.fillRect(0, 0, 32, 16); c.fillStyle = k < 6 ? '#7a1c16' : '#1d1712'; c.font = '16px "VT323", monospace'; c.textAlign = 'center'; c.fillText(`x${k}`, 16, 13); count.needsUpdate = true; };
    const hx = type.hole.x - 0.9, hy = 1.5, list = [];
    for (let i = 0; i < WALL_CAP; i++) { // up to three blanks a hook, hung by the hole with the blade down
      const k = i % HOOKS, layer = Math.floor(i / HOOKS), px = x + ((k % PANEL.cols) - (PANEL.cols - 1) / 2) * PANEL.dx, py = row0 - Math.floor(k / PANEL.cols) * PANEL.dy, a = -Math.PI / 2 + (Math.random() - 0.5) * 0.16;
      list.push({ p: [px - (hx * Math.cos(a) - hy * Math.sin(a)) * KEY, py - (hx * Math.sin(a) + hy * Math.cos(a)) * KEY, WALL_Z + 0.026 + layer * 0.005], r: [-0.04 - Math.random() * 0.05, (Math.random() - 0.5) * 0.24, a], s: KEY });
      if (!layer) hooks.push({ p: [px, py + 0.001, WALL_Z + 0.03], r: [Math.PI / 2 - 0.12, 0, 0] });
    }
    const geo = wallGeometry(type), meshes = [instanced(g, geo, keyMaterial(type.finish), list, true)];
    if (geo.userData.plastic) meshes.push(instanced(g, geo.userData.plastic, plasticMaterial(type.plastic), list, true));
    const hit = box(g, PANEL.w, PANEL.h, 0.05, unseen, x, y, WALL_Z + 0.04, false);
    boards.push({
      type, hit, x, y, stock: 0, hung: 0, box: [V(x - PANEL.w / 2, y - PANEL.h / 2, WALL_Z + 0.03), V(x + PANEL.w / 2, y + PANEL.h / 2, WALL_Z + 0.05)],
      setStock(k) { // null: family not carried yet
        const none = k === null || k === undefined, was = this.stock, now = k ?? 0; this.stock = now;
        // Every blank you take leaves its hook. More than fit wait in their box, and go up when a delivery comes or the hooks are bare.
        if (now > was) this.hung = Math.min(WALL_CAP, now); else this.hung = Math.min(now, this.hung - (was - now));
        if (this.hung < 1) this.hung = Math.min(WALL_CAP, now);
        this.draw();
        tag.visible = none; cardMesh.visible = !none;
        if (!none) write(this.stock);
      },
      draw(off = 0) { meshes.forEach((m) => { m.count = Math.max(0, this.hung - off); m.visible = m.count > 0; }); },
      // Where the nth blank hangs, and a loose one to send there
      slot(n) { const it = list[Math.min(WALL_CAP - 1, n)]; return { p: V(...it.p), r: E(...it.r) }; },
      loose() { const o = new THREE.Group(); meshes.forEach((m) => o.add(new THREE.Mesh(m.geometry, m.material))); o.scale.setScalar(KEY); return o; },
      // The last one on the rack, or the nth from the end
      front(n = 0) { const it = list[Math.max(0, this.hung - 1 - n)]; return { p: V(...it.p), r: E(...it.r) }; },
    });
  });
  instanced(g, new THREE.CylinderGeometry(0.0013, 0.0013, 0.04, 5), metal(0x9a9fa3), hooks, false);
  return { boards };
}

// ---------- workbench ----------
function workbench(g, fixed) {
  const x0 = -1.7, x1 = 2.0, D = BENCH.depth, front = WALL_Z + D, mid = (x0 + x1) / 2;
  const plate = mat(0x4e5152, { metalness: 0.55, roughness: 0.55, wear: { cell: 0.0042, grain: 0.95, rust: 0.42, chip: 0.28, under: 0x2c2e30 } });
  slab(fixed, [[x0, -WALL_Z * -1 + 0.0], [x1, WALL_Z], [x1, front], [1.02, front], [0.96, front + 0.13], [0.3, front + 0.13], [0.24, front], [x0, front]].map(([x, z]) => [x, z]), 0.045, plate, { plane: 'xz', bevel: 0.004, at: [0, TOP - 0.0225, 0] });
  const steel = gun(), leg = (x, z) => box(fixed, 0.055, TOP - 0.05, 0.055, steel, x, (TOP - 0.05) / 2, z);
  for (const x of [x0 + 0.06, -0.55, 0.3, 0.96, x1 - 0.06]) { leg(x, front - 0.06); leg(x, WALL_Z + 0.07); }
  for (const y of [TOP - 0.075, 0.2]) { box(fixed, x1 - x0 - 0.08, 0.05, 0.035, steel, mid, y, front - 0.06); box(fixed, x1 - x0 - 0.08, 0.05, 0.035, steel, mid, y, WALL_Z + 0.07); }
  for (const x of [x0 + 0.3, -1.1, -0.3, 0.05, 0.63, 1.3, 1.75]) rod(fixed, 0.009, 0.009, 0.006, 6, metal(0x8a8f93), x, TOP - 0.022, x > 0.24 && x < 1.02 ? front + 0.131 : front + 0.001); // bolts in the edge
  // Drawer cabinet under the left end, shelf with boxes below
  box(fixed, 0.52, 0.6, 0.5, green(), -1.33, 0.5, WALL_Z + 0.32);
  for (let i = 0; i < 4; i++) { box(fixed, 0.48, 0.13, 0.014, green(), -1.33, 0.265 + i * 0.147, WALL_Z + 0.577); box(fixed, 0.14, 0.014, 0.016, metal(0x8a8f93), -1.33, 0.28 + i * 0.147, WALL_Z + 0.59); }
  box(fixed, 1.3, 0.02, 0.5, steel, -0.2, 0.22, WALL_Z + 0.33);
  for (const [x, w, h] of [[-0.75, 0.24, 0.2], [-0.42, 0.3, 0.16], [-0.125, 0.25, 0.24]]) { box(fixed, w, h, 0.3, card(), x, 0.23 + h / 2, WALL_Z + 0.35); box(fixed, 0.05, h + 0.002, 0.302, mat(0xa08a5c), x, 0.23 + h / 2, WALL_Z + 0.35); }
  // Articulated lamp: clamp, two sprung arms, a big dented shade hanging over the vise
  const rusty = painted(0x3a3a38, 0x8d6424, { chip: 0.62, rust: 0.55, cell: 0.0035, side: THREE.DoubleSide }), joint = metal(0x6c655a, 0.5, { rust: 0.5 });
  const a = [-0.37, TOP + 0.02, -1.69], b = [-0.47, TOP + 0.27, -1.66], c = [-0.27, TOP + 0.46, -1.58];
  box(fixed, 0.07, 0.02, 0.07, rusty, a[0], TOP + 0.01, a[2]); cyl(fixed, 0.018, 0.022, 0.04, 8, joint, a[0], TOP + 0.03, a[2]);
  for (const dz of [-0.014, 0.014]) for (const [p, q] of [[a, b], [b, c]]) pipe(fixed, [p[0], p[1], p[2] + dz], [q[0], q[1], q[2] + dz], 0.0075, rusty, 4);
  pipe(fixed, [a[0] + 0.016, a[1] + 0.06, a[2]], [b[0] + 0.03, b[1] - 0.05, b[2]], 0.005, joint);
  for (const p of [b, c]) { rod(fixed, 0.024, 0.024, 0.05, 6, rusty, ...p); rod(fixed, 0.011, 0.011, 0.058, 8, joint, ...p); }
  const shade = new THREE.Group(); shade.position.set(c[0] + 0.03, c[1] - 0.02, c[2] + 0.03); shade.rotation.set(-0.42, 0, 0.3); g.add(shade);
  const lathe = (pts, m, sh) => add(shade, new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(...q)), 10), m, 0, 0, 0, sh);
  lathe([[0.001, 0.062], [0.032, 0.058], [0.036, 0.02], [0.082, -0.02], [0.104, -0.062], [0.106, -0.068]], rusty);
  lathe([[0.1, -0.064], [0.078, -0.024], [0.03, 0.01]], new THREE.MeshBasicMaterial({ color: 0xffb84a, side: THREE.DoubleSide }), false);
  add(shade, new THREE.IcosahedronGeometry(0.034, 1), new THREE.MeshBasicMaterial({ color: 0xfff3c8 }), 0, -0.03, 0, false);
  const bulb = V(0, -0.06, 0); shade.updateWorldMatrix(true, false); shade.localToWorld(bulb);

  // Parts tray for the blank, scrap tray for shavings
  const tin = painted(0x4a4c4a, 0x7a7f82, { chip: 0.4, rust: 0.5 });
  const tray = (x, z, w, d, h) => { box(fixed, w, 0.003, d, tin, x, TOP + 0.002, z); for (const s of [-1, 1]) { box(fixed, 0.005, h, d, tin, x + (s * w) / 2, TOP + h / 2, z); box(fixed, w, h, 0.005, tin, x, TOP + h / 2, z + (s * d) / 2); } for (const s of [-1, 1]) for (const q of [-1, 1]) cyl(fixed, 0.003, 0.003, 0.002, 6, metal(0x8a8f93), x + s * (w / 2), TOP + h + 0.001, z + q * (d / 2)); };
  tray(-0.175, -1.3, 0.13, 0.085, 0.013); tray(0.135, -1.28, 0.1, 0.12, 0.014);
  // File rest: a notched steel rail, files laid in a fan to the left
  const fx = -0.4, a0 = -1.29; // direction of the handle
  box(fixed, 0.02, 0.012, 0.3, gun(), fx - 0.055, TOP + 0.006, -1.45); box(fixed, 0.02, 0.006, 0.3, gun(), fx - 0.16, TOP + 0.003, -1.42);
  const rest = (i) => ({ p: V(fx, TOP + 0.0125, -1.585 + i * 0.042), r: E(0, a0, 0) });
  const homes = {
    worn: rest(6), tri: rest(5), needle: rest(4), flat: rest(3), half: rest(2), premium: rest(1), coarse: rest(0),
    chisel: { p: V(-0.215, TOP + 0.0045, -1.5), r: E(0, -0.5, 0) }, brush: { p: V(0.25, TOP + 0.0085, -1.56), r: E(0, 0.35, Math.PI / 2) }, hammer: { p: V(-0.2, TOP + 0.0095, -1.56), r: E(0, 0.25, 0) },
  };
  return { homes, lampBulb: bulb, envelopeSpot: { p: V(-0.385, TOP + 0.001, -1.215), r: E(0, 0.24, 0) }, blankSpot: { p: V(-0.187, TOP + 0.0075, -1.295), r: E(-Math.PI / 2, 0, 0.1) } };
}

// ---------- computer ----------
const TUBE = { w: 0.285, h: 0.212, y: 0.205, scale: 0.78 }; // modelled large, then brought down to desk size
export const CRT = { x: 0.68, z: -1.57, yaw: -0.36, w: TUBE.w * TUBE.scale, h: TUBE.h * TUBE.scale };
function computer(g, fixed) {
  const c = new THREE.Group(); c.position.set(CRT.x, TOP, CRT.z); c.rotation.y = CRT.yaw; g.add(c);
  const s = beige(), dark = black(), { w, h, y } = TUBE, F = 0.17;
  const bez = [[-0.195, 0.045], [0.195, 0.045], [0.205, 0.06], [0.2, 0.355], [0.185, 0.365], [-0.185, 0.365], [-0.2, 0.355], [-0.205, 0.06]], sy = y + 0.012;
  const win = (gw, gh) => [[-gw, sy - gh], [gw, sy - gh], [gw, sy + gh], [-gw, sy + gh]];
  slab(c, bez, 0.05, s, { bevel: 0.006, at: [0, 0, F - 0.025], holes: [win(w / 2 + 0.006, h / 2 + 0.006)] });
  box(c, 0.37, 0.29, 0.13, s, 0, 0.205, 0.06); box(c, 0.29, 0.23, 0.16, s, 0, 0.2, -0.07); // tube housing steps back
  for (let i = 0; i < 9; i++) box(c, 0.004, 0.008, 0.1, dark, -0.1 + i * 0.025, 0.348, 0.065, false); // vents
  for (let i = 0; i < 6; i++) for (const q of [-1, 1]) box(c, 0.003, 0.05, 0.008, dark, q * 0.1855, 0.26, 0.02 + i * 0.016, false);
  slab(c, [[-0.13, -0.12], [0.13, -0.12], [0.15, 0.13], [-0.15, 0.13]], 0.022, s, { plane: 'xz', bevel: 0.003, at: [0, 0.011, 0.02] }); cyl(c, 0.06, 0.08, 0.026, 10, s, 0, 0.034, 0.02);
  box(c, 0.05, 0.012, 0.004, mat(0x5d5540), -0.14, 0.074, F + 0.001, false);
  const sw = live(c, 0.15, 0.076, F + 0.003); box(sw, 0.026, 0.016, 0.008, mat(0x6b6350), 0, 0, 0);
  const led = add(c, new THREE.BoxGeometry(0.009, 0.009, 0.004), new THREE.MeshBasicMaterial({ color: 0x6dff5a }), 0.118, 0.076, F + 0.002, false); led.userData.keep = true;
  // Curved glass with the picture on it
  const cv = document.createElement('canvas'); cv.width = 960; cv.height = 720;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearMipmapNearestFilter; tex.anisotropy = 4;
  const sg = new THREE.PlaneGeometry(w, h, 10, 8), p = sg.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, -((p.getX(i) / w) ** 2 + (p.getY(i) / h) ** 2) * 0.03);
  const screen = add(c, sg, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, sy, F - 0.006, false); screen.userData.keep = true;
  const hit = box(c, 0.44, 0.4, 0.4, unseen, 0, 0.2, 0.02, false);
  // Keyboard: wedge case, every key its own cap
  const kb = new THREE.Group(); kb.position.set(0, 0, 0.315); kb.rotation.x = 0.07; c.add(kb);
  slab(kb, [[-0.08, 0], [0.08, 0], [0.08, 0.012], [-0.08, 0.026]].map(([z, yy]) => [z, yy]), 0.44, s, { plane: 'zy', bevel: 0.002, at: [0, 0.004, 0] });
  const caps = [];
  for (let r = 0; r < 5; r++) for (let k = 0; k < 19; k++) { if (k === 14) continue; const num = k > 14; if (r === 4 && !num && k > 3 && k < 10) continue; caps.push({ p: [-0.203 + k * 0.0223, 0.033 - r * 0.0022, -0.055 + r * 0.0262], s: [0.0188, 0.011, 0.0218], r: [0.08, 0, 0], c: k === 0 || k === 13 || (num && k === 18) ? 0x5f5a4b : 0x8f8873 }); }
  caps.push({ p: [-0.203 + 6.5 * 0.0223, 0.0242, 0.0498], s: [0.13, 0.011, 0.0218], r: [0.08, 0, 0], c: 0x8f8873 });
  instanced(kb, unitBox, plain, caps);
  // Mouse on its cord, tower under the desk, speakers, mug, bills
  const mouse = add(fixed, new THREE.SphereGeometry(0.03, 8, 6, 0, 6.3, 0, 1.6), s, 0.85, TOP, -1.17); mouse.scale.set(0.9, 0.75, 1.5); mouse.rotation.y = -0.3; box(fixed, 0.002, 0.004, 0.03, dark, 0.842, TOP + 0.021, -1.195, false);
  const cord = (pts, r = 0.003) => add(fixed, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => V(...q))), 14, r, 4), dark);
  cord([[0.86, TOP + 0.01, -1.21], [0.9, TOP + 0.004, -1.35], [0.96, TOP + 0.004, -1.5], [0.93, TOP + 0.004, -1.75]]); cord([[0.55, TOP + 0.02, -1.35], [0.38, TOP + 0.004, -1.42], [0.4, TOP + 0.004, -1.62], [0.5, TOP + 0.02, -1.76]], 0.004);
  cord([[0.72, TOP + 0.15, -1.74], [0.8, TOP + 0.01, -1.77], [1.03, TOP + 0.005, -1.76], [1.05, 0.5, -1.78]], 0.007); cord([[0.62, TOP + 0.12, -1.74], [0.56, TOP + 0.01, -1.77], [0.5, 0.6, -1.78]], 0.006);
  box(fixed, 0.19, 0.44, 0.42, s, 0.72, 0.24, -1.42); box(fixed, 0.15, 0.03, 0.006, dark, 0.72, 0.4, -1.208); box(fixed, 0.15, 0.03, 0.006, dark, 0.72, 0.35, -1.208); for (let i = 0; i < 6; i++) box(fixed, 0.15, 0.005, 0.006, dark, 0.72, 0.1 + i * 0.014, -1.208, false);
  for (const sx of [0.4, 0.99]) { box(fixed, 0.07, 0.13, 0.08, s, sx, TOP + 0.065, -1.7); rod(fixed, 0.024, 0.024, 0.004, 10, dark, sx, TOP + 0.085, -1.659); rod(fixed, 0.013, 0.013, 0.004, 8, dark, sx, TOP + 0.035, -1.659); }
  const mug = mat(0x2d3f4f, { roughness: 0.5, flatShading: false }); cyl(fixed, 0.033, 0.03, 0.08, 10, mug, 1.05, TOP + 0.04, -1.42); cyl(fixed, 0.028, 0.028, 0.002, 10, mat(0x1d120b), 1.05, TOP + 0.074, -1.42, false); add(fixed, new THREE.TorusGeometry(0.02, 0.005, 5, 8), mug, 1.088, TOP + 0.042, -1.42);
  const papers = []; for (let i = 0; i < 6; i++) papers.push({ p: [1.0 + (i % 3) * 0.07, TOP + 0.002 + i * 0.0012, -1.24 + Math.floor(i / 3) * 0.05], s: [0.13, 0.001, 0.09], r: [0, i * 0.7, 0], c: pick([0xa39a84, 0x9a8f76, 0xaaa290]) });
  for (let i = 0; i < 7; i++) papers.push({ p: [1.12 + (i % 4) * 0.1, 1.5 + Math.floor(i / 4) * 0.14 + (i % 2) * 0.02, WALL_Z + 0.006 + i * 0.0005], s: [0.075, 0.09, 0.001], r: [0, 0, (i % 3 - 1) * 0.08], c: pick([0xa39a84, 0xa08c4c, 0x9a8f76]) });
  instanced(g, unitBox, plain, papers, false);
  const overdue = sign(g, 0.1, 0.03, [['OVERDUE', 0.9]], { bg: '#a39a84', fg: '#8a1f18' }, 1.07, TOP + 0.0105, -1.21); overdue.rotation.set(-Math.PI / 2, 0, 0.3);
  // Shelf to the right with bottle, radio and tins
  box(fixed, 0.72, 0.02, 0.17, mat(0x3c2b1e, { wear: { cell: 0.005, grain: 0.9 } }), 1.48, 1.86, WALL_Z + 0.09);
  cyl(fixed, 0.028, 0.03, 0.14, 8, mat(0x3a1c10, { roughness: 0.25 }), 1.22, 1.94, WALL_Z + 0.09); cyl(fixed, 0.01, 0.014, 0.05, 8, mat(0x3a1c10, { roughness: 0.25 }), 1.22, 2.035, WALL_Z + 0.09);
  box(fixed, 0.2, 0.12, 0.09, mat(0x30343a), 1.45, 1.93, WALL_Z + 0.1); rod(fixed, 0.035, 0.035, 0.004, 10, dark, 1.41, 1.93, WALL_Z + 0.147); box(fixed, 0.06, 0.03, 0.004, mat(0x6f6a50), 1.5, 1.95, WALL_Z + 0.147);
  for (const [x, c1] of [[1.63, 0x46543f], [1.72, 0x5b4a2c], [1.79, 0x44484c]]) cyl(fixed, 0.036, 0.036, 0.1, 10, painted(c1), x, 1.92, WALL_Z + 0.09);
  bake(c); c.scale.setScalar(TUBE.scale);
  const lit = 1;
  let draw = null, size = [960, 720];
  const glowing = new THREE.PointLight(0x58ff7a, 0.1, 1.5, 1.6); glowing.position.set(0, 0.16, 0.5); c.add(glowing);
  const paint = (flash) => {
    const q = cv.getContext('2d'); if (!draw) return;
    q.setTransform(cv.width / size[0], 0, 0, cv.height / size[1], 0, 0); draw(q, flash);
    tex.needsUpdate = true;
  };
  let blink = -1;
  return {
    group: c, hit, screen, led, light: glowing, center: V(0, sy, F).multiplyScalar(TUBE.scale).applyEuler(c.rotation).add(c.position), yaw: CRT.yaw, glow: 1,
    show(fn, w, h, alert) { draw = fn; size = [w, h]; this.alert = alert; blink = -1; },
    update(dt, t) { const b = Math.floor(t * (this.alert ? 3 : 1.2)) % 2; if (b !== blink) { if (this.alert || blink < 0) paint(b); blink = b; led.material.color.set(this.alert && b ? 0xffb52e : 0x6dff5a); } glowing.intensity = (0.1 * lit + (this.alert && b ? 0.06 : 0)) * this.glow * (this.glow > 1 ? 0.93 + 0.07 * Math.sin(t * 23) * Math.sin(t * 7.1) : 1); },
  };
}

// ---------- window ----------
function rainWindow(g, fixed) {
  const { x, w, y0, y1 } = WINDOW, h = y1 - y0, y = (y0 + y1) / 2, fr = painted(0x23282b, 0x4a3a2c, { chip: 0.45, rust: 0.4, cell: 0.005 }), z = WALL_Z;
  for (const s of [-1, 1]) { box(fixed, 0.05, h + 0.1, 0.09, fr, x + s * (w / 2 + 0.005), y, z + 0.01); box(fixed, w + 0.06, 0.05, 0.09, fr, x, y + s * (h / 2 + 0.005), z + 0.01); }
  box(fixed, 0.03, h, 0.04, fr, x + 0.07, y, z); box(fixed, w + 0.18, 0.025, 0.14, fr, x, y0 - 0.035, z + 0.05);
  const basic = (map, o = {}) => new THREE.MeshBasicMaterial({ map, toneMapped: false, ...o });
  const layer = (tw, th, draw, W, H, px, py, pz, o) => { const m = add(g, new THREE.PlaneGeometry(W, H), basic(canvasTexture(tw, th, draw), o), px, py, pz, false); m.userData.keep = true; return m; };
  // Far skyline, a nearer street of blocks, then rain and the wet glass
  layer(240, 120, (c) => {
    for (let i = 0; i < 120; i++) { c.fillStyle = `rgb(${10 + i * 0.12},${16 + i * 0.22},${30 + i * 0.36})`; c.fillRect(0, i, 240, 1); }
    for (let i = 0; i < 26; i++) { const bx = i * 10 - 6 + Math.random() * 4, bh = 26 + Math.random() * 46; c.fillStyle = pick(['#0f1723', '#121b29', '#0d141f']); c.fillRect(bx, 120 - bh, 12 + Math.random() * 8, bh); for (let k = 0; k < 7; k++) if (Math.random() < 0.45) { c.fillStyle = pick(['#8d6a2c', '#54688a', '#6d5426']); c.fillRect(bx + 2 + Math.floor(Math.random() * 9), 124 - bh + Math.floor(Math.random() * bh), 1, 2); } }
    c.fillStyle = '#c1302a'; for (const [a, b] of [[62, 50], [170, 44], [214, 58]]) c.fillRect(a, b, 2, 2);
  }, 7, 3.5, x, 2.05, -6.2);
  const near = layer(200, 120, (c) => {
    c.clearRect(0, 0, 200, 120);
    for (const [bx, bw, bh, col] of [[0, 58, 92, '#0b1119'], [70, 44, 62, '#0a0f17'], [126, 74, 104, '#0c131c']]) { c.fillStyle = col; c.fillRect(bx, 120 - bh, bw, bh); c.fillStyle = '#131d29'; c.fillRect(bx, 120 - bh, bw, 2); for (let r = 0; r < bh / 13 - 1; r++) for (let k = 0; k < bw / 11 - 1; k++) { const on = Math.random() < 0.2; c.fillStyle = on ? pick(['#d99b3c', '#e8b658', '#b87f33']) : '#101a26'; c.fillRect(bx + 5 + k * 11, 126 - bh + r * 13, 5, 7); if (on) { c.fillStyle = '#4a3212'; c.fillRect(bx + 7 + k * 11, 126 - bh + r * 13, 1, 7); } } }
    c.fillStyle = '#0a0f17'; c.fillRect(140, 8, 2, 9); c.fillRect(20, 20, 14, 8);
  }, 4.4, 2.64, x + 0.1, 1.95, -4.3, { transparent: true });
  near.renderOrder = 1;
  // Morning: a cold grey, then a band of rust and amber along the roofs. It fades in over the last hours of the shift.
  const dawn = layer(4, 60, (c) => { for (let i = 0; i < 60; i++) { const k = i / 59, q = Math.max(0, (k - 0.42) / 0.58); c.fillStyle = `rgba(${Math.round(70 + 165 * q)},${Math.round(104 + 52 * q)},${Math.round(146 - 46 * q)},${(0.55 + 0.4 * k).toFixed(2)})`; c.fillRect(0, i, 4, 1); } }, 7, 3.5, x, 2.05, -5.6, { transparent: true, opacity: 0, depthWrite: false });
  const moon = layer(18, 18, (c) => { for (let a = 0; a < 18; a++) for (let b = 0; b < 18; b++) { const d = Math.hypot(a - 8.5, b - 8.5); if (d < 8) { c.fillStyle = Math.hypot(a - 5, b - 6) < 2 || Math.hypot(a - 11, b - 11) < 1.6 ? '#9fb0c4' : '#cdd9e6'; c.fillRect(a, b, 1, 1); } } }, 0.24, 0.24, x, 3, -5.9, { transparent: true, depthWrite: false });
  const haze = layer(4, 40, (c) => { for (let i = 0; i < 40; i++) { const q = i / 39; c.fillStyle = `rgba(${Math.round(96 + 128 * q)},${Math.round(122 + 30 * q)},${Math.round(156 - 40 * q)},1)`; c.fillRect(0, i, 4, 1); } }, 4.4, 2.64, x + 0.1, 1.95, -4.25, { transparent: true, opacity: 0, depthWrite: false }); haze.renderOrder = 2;
  const red = add(g, new THREE.PlaneGeometry(0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0xff3a2c, toneMapped: false }), x + 1.02, 3.12, -4.28, false);
  const cars = [0xffe2a8, 0xff4a30].map((c) => { const m = add(g, new THREE.PlaneGeometry(0.1, 0.03), new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), 0, 1.0, -4.2, false); m.renderOrder = 2; return m; });
  const rainTex = (n, len, a) => canvasTexture(128, 128, (c) => { c.clearRect(0, 0, 128, 128); for (let i = 0; i < n; i++) { c.fillStyle = `rgba(150,185,225,${a * (0.5 + Math.random() * 0.5)})`; c.fillRect(Math.floor(Math.random() * 128), Math.floor(Math.random() * 128), 1, len + Math.floor(Math.random() * len)); } }, { repeat: [1, 1] });
  const sheets = [[120, 7, 0.34, -3], [70, 10, 0.5, -2.15]].map(([n, len, a, pz], i) => { const m = add(g, new THREE.PlaneGeometry(2 - i * 0.7, 1.6 - i * 0.6), basic(rainTex(n, len, a), { transparent: true, depthWrite: false }), x, y, pz, false); m.renderOrder = 3 + i; return m; });
  const glass = layer(98, 81, (c) => { c.clearRect(0, 0, 98, 81); c.fillStyle = 'rgba(70,100,140,.1)'; c.fillRect(0, 0, 98, 81); for (let i = 0; i < 130; i++) { const a = Math.random() * 98, b = Math.random() * 81; c.fillStyle = 'rgba(170,200,235,.42)'; c.fillRect(Math.floor(a), Math.floor(b), 1, 1); if (i % 5 === 0) { c.fillStyle = 'rgba(130,165,210,.2)'; c.fillRect(Math.floor(a), Math.floor(b), 1, 4 + Math.random() * 14); } } }, w, h, x, y, z - 0.01, { transparent: true, depthWrite: false });
  glass.renderOrder = 6;
  // Radiator between bench and sill
  const rad = painted(0x40474a, 0x4a3628, { chip: 0.4, rust: 0.45, cell: 0.004 });
  for (let i = 0; i < 13; i++) { const s = box(fixed, 0.026, 0.25, 0.055, rad, x - 0.34 + i * 0.039, TOP + 0.165, z + 0.055); s.userData.r = 1; cyl(fixed, 0.013, 0.013, 0.056, 6, rad, x - 0.34 + i * 0.039, TOP + 0.29, z + 0.055).rotation.x = Math.PI / 2; }
  for (const yy of [0.07, 0.25]) pipe(fixed, [x - 0.4, TOP + yy, z + 0.055], [x + 0.17, TOP + yy, z + 0.055], 0.01, rad); cyl(fixed, 0.018, 0.018, 0.03, 8, mat(0x6b2a1e), x - 0.41, TOP + 0.09, z + 0.055);
  const light = new THREE.PointLight(0x6f9fe0, 1.5, 3.4, 1.5); light.position.set(x, y + 0.05, z + 0.3); g.add(light);
  // The blind: yours to draw or leave. Folded under the head rail when it is up.
  const blind = new THREE.Group(); g.add(blind); blind.userData.live = true;
  const slatMat = mat(0x8c8468, { roughness: 0.8, wear: { cell: 0.005, grain: 0.6, chip: 0.12, under: 0x57503c } }), N = 22, slats = Array.from({ length: N }, () => box(blind, w - 0.02, 0.036, 0.004, slatMat, x, y1, z + 0.085)), foot = box(blind, w - 0.01, 0.022, 0.02, painted(0x6f6850, 0x3c3628), x, y0, z + 0.085);
  box(fixed, w + 0.04, 0.045, 0.05, painted(0x6f6850, 0x3c3628), x, y1 + 0.03, z + 0.085);
  const cords = [-0.34, 0.34].map((dx) => box(blind, 0.005, 1, 0.005, mat(0xcfc6a8), x + dx, y, z + 0.09, false)), pull = box(blind, 0.007, 0.5, 0.007, mat(0xcfc6a8), x + w / 2 - 0.045, y1 - 0.25, z + 0.115), knob = cyl(blind, 0.008, 0.013, 0.035, 8, mat(0x6b2a1e), x + w / 2 - 0.045, y1 - 0.51, z + 0.115);
  const hit = box(g, w, h, 0.02, unseen, x, y, z + 0.13, false); let down = 0, seen = -1;
  const setBlind = (k) => { if (Math.abs(k - seen) < 1e-4) return; seen = k; down = k; const drop = 0.0042 + (h / N - 0.0042) * k; slats.forEach((s, i) => { s.position.y = y1 - 0.004 - i * drop; s.rotation.x = -1.5 + 0.87 * Math.min(1, k * 1.6); }); foot.position.y = y1 - 0.01 - N * drop; cords.forEach((c) => { c.scale.y = Math.max(0.01, N * drop); c.position.y = y1 - N * drop / 2; }); pull.scale.y = 1 - 0.35 * k; pull.position.y = y1 - 0.25 * (1 - 0.35 * k); knob.position.y = y1 - 0.5 * (1 - 0.35 * k) - 0.01; };
  setBlind(0);
  const cold = new THREE.Color(0x6f9fe0), warm = new THREE.Color(0xf0b27a), grey = new THREE.Color(0xa9bccf), tint = new THREE.Color(), lit = new THREE.Color(0xffffff), dim = new THREE.Color(0xb9c4d4);
  return {
    light, hit, setBlind, get blind() { return down; },
    // hours: how far the night has come, 0 at ten, 1 at six. rain: 0..1
    update(dt, t, { siren = 0, hours = 0, rain = 1 } = {}) {
      const day = Math.max(0, Math.min(1, (hours - 0.52) / 0.48)), up = day * day * (3 - 2 * day), gold = Math.max(0, (hours - 0.8) / 0.2);
      dawn.material.opacity = up * 0.92; haze.material.opacity = up * 0.36; near.material.color.copy(lit).lerp(dim, up); sheets.forEach((m) => { m.material.opacity = (0.45 + 0.55 * rain) * (1 - up * 0.35); });
      moon.position.set(x - 2.0 + hours * 4.6, 2.75 + Math.sin(Math.min(1, hours * 1.1) * Math.PI) * 0.62, -5.9); moon.material.opacity = Math.max(0, 0.85 - up * 1.3);
      sheets.forEach((m, i) => { m.material.map.offset.y = (m.material.map.offset.y + dt * (1.7 + i * 0.7)) % 1; });
      cars.forEach((m, i) => { const k = ((t * (0.05 + i * 0.013) + i * 0.5) % 1) * 2 - 1; m.position.x = x + (i ? k : -k) * 2.2; m.position.y = 0.78 + i * 0.05; });
      red.visible = t % 1.8 < 0.9;
      const s = siren > 0 ? Math.floor(t * 4) % 2 : 0;
      const through = 1 - 0.82 * down;
      if (siren > 0) light.color.set(s ? 0xff4030 : 0x4070ff); else light.color.copy(tint.copy(cold).lerp(grey, up).lerp(warm, gold * 0.7));
      light.intensity = (siren > 0 ? 2.6 : 1.5 + up * 1.5) * through;
    },
  };
}

// ---------- front door ----------
// Local space: origin on the floor in the middle of the doorway, +z into the room, +x to your right as you face it.
export const HATCH = { y: 1.3, w: 0.5, h: 0.3 };
function frontDoor(g, fixed) {
  const d = new THREE.Group(); d.position.set(DOOR_X, 0, SOUTH); d.rotation.y = Math.PI; g.add(d);
  const st = new THREE.Group(); d.add(st); // what stays put: the frame, and the wall round it
  // The leaf hangs on its left edge and swings into the room. Everything on it is built in the door's own space.
  const swing = live(d, -0.43, 0, 0), L = new THREE.Group(); L.position.x = 0.43; swing.add(L); const lf = new THREE.Group(); L.add(lf);
  const body = painted(0x3b443f, 0x6a6f72, { chip: 0.5, rust: 0.5, cell: 0.005 }), frame = gun(), bolt = metal(0x858a8e, 0.45), { y: hy, w: hw, h: hh } = HATCH;
  for (const s of [-1, 1]) box(st, 0.07, 2.1, 0.13, frame, s * 0.47, 1.05, 0); box(st, 1.01, 0.07, 0.13, frame, 0, 2.095, 0); box(st, 0.94, 0.02, 0.14, metal(0x6b6f72), 0, 0.01, 0);
  // Leaf built round the opening the hatch will use, welded shut until then
  const W = 0.86, lo = hy - hh / 2, hi = hy + hh / 2, leaf = (w, h, x, y) => box(lf, w, h, 0.045, body, x, y, 0);
  leaf(W, lo - 0.02, 0, (lo + 0.02) / 2); leaf(W, 2.06 - hi, 0, (2.06 + hi) / 2); for (const s of [-1, 1]) leaf((W - hw) / 2, hh, s * (hw + (W - hw) / 2) / 2, hy);
  const panel = (w, h, y) => { slab(lf, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], 0.014, body, { bevel: 0.004, at: [0, y, 0.029] }); for (const sx of [-1, 1]) for (const sy of [-1, 1]) rod(lf, 0.008, 0.008, 0.01, 6, bolt, sx * (w / 2 - 0.025), y + sy * (h / 2 - 0.025), 0.038); };
  panel(0.72, 0.62, 0.45); panel(0.72, 0.34, 1.82);
  // Mail slot with a flap, and the wire basket under it
  box(lf, 0.34, 0.085, 0.012, metal(0x8c7a4c, 0.45), 0, 0.98, 0.03); box(lf, 0.26, 0.03, 0.014, black(), 0, 0.98, 0.031, false);
  const flap = live(L, 0, 0.997, 0.042); box(flap, 0.27, 0.036, 0.004, metal(0xa08a52, 0.4), 0, -0.018, 0);
  const wire = metal(0x6f7478, 0.5); for (const [a, b] of [[[-0.19, 0.84, 0.03], [-0.19, 0.84, 0.2]], [[0.19, 0.84, 0.03], [0.19, 0.84, 0.2]], [[-0.19, 0.84, 0.2], [0.19, 0.84, 0.2]], [[-0.19, 0.78, 0.2], [0.19, 0.78, 0.2]], [[-0.19, 0.78, 0.03], [-0.19, 0.78, 0.2]], [[0.19, 0.78, 0.03], [0.19, 0.78, 0.2]]]) pipe(lf, a, b, 0.004, wire, 5);
  for (let i = 0; i < 9; i++) { pipe(lf, [-0.19 + i * 0.0475, 0.78, 0.03], [-0.19 + i * 0.0475, 0.78, 0.2], 0.0025, wire, 4); pipe(lf, [-0.19 + i * 0.0475, 0.78, 0.2], [-0.19 + i * 0.0475, 0.84, 0.2], 0.0025, wire, 4); }
  // Handle, locks, chain, peephole
  rod(lf, 0.028, 0.028, 0.014, 10, bolt, 0.36, 1.02, 0.03); const lever = live(L, 0.36, 1.02, 0.055); rod(lever, 0.008, 0.008, 0.045, 8, bolt, 0, 0, -0.015); box(lever, 0.12, 0.018, 0.016, bolt, -0.05, 0, 0.008);
  rod(lf, 0.022, 0.022, 0.02, 10, metal(0xa08a52), 0.36, 1.13, 0.032); rod(lf, 0.018, 0.018, 0.02, 10, metal(0xa08a52), 0, 1.6, 0.03); rod(lf, 0.008, 0.008, 0.022, 8, black(), 0, 1.6, 0.031, 'z');
  box(lf, 0.09, 0.02, 0.014, bolt, 0.33, 1.52, 0.032); box(st, 0.02, 0.05, 0.03, bolt, 0.45, 1.56, 0.07); for (const y of [0.3, 1.05, 1.8]) { rod(lf, 0.011, 0.011, 0.1, 8, bolt, -0.436, y, 0.03, 'y'); box(lf, 0.05, 0.08, 0.006, bolt, -0.4, y, 0.026); }
  for (let i = 0; i < 9; i++) { const k = i / 8, c = add(lf, new THREE.TorusGeometry(0.0085, 0.0025, 4, 7), bolt, 0.3 + k * 0.145, 1.52 + 0.04 * k - Math.sin(k * Math.PI) * 0.07, 0.055); c.rotation.set(i % 2 ? 1.5 : 0, 0.3, k * 2); }
  const no = sign(L, 0.1, 0.05, [['3C', 0.95]], { bg: '#8c7a4c', fg: '#1b1712' }, 0, 1.72, 0.0385);
  no.userData.keep = true;
  // Cover plate where the hatch goes
  const cover = new THREE.Group(); L.add(cover); cover.userData.live = true;
  slab(cover, [[-0.29, -0.18], [0.29, -0.18], [0.29, 0.18], [-0.29, 0.18]], 0.016, body, { bevel: 0.004, at: [0, hy, 0.029] }); for (const sx of [-1, -0.33, 0.33, 1]) for (const sy of [-1, 1]) rod(cover, 0.008, 0.008, 0.01, 6, bolt, sx * 0.265, hy + sy * 0.155, 0.039);

  // The service hatch
  const hatch = live(L); hatch.visible = false;
  const heavy = painted(0x2f3336, 0x9a7a1e, { chip: 0.4, rust: 0.3, cell: 0.004 }), shutter = live(hatch, 0, hy, 0.045), X = hw / 2;
  for (const s of [-1, 1]) { box(hatch, hw * 2 + 0.16, 0.05, 0.05, heavy, hw / 2 - 0.0, hy + s * (hh / 2 + 0.03), 0.045); box(hatch, 0.045, hh + 0.02, 0.05, heavy, s * (X + 0.025), hy, 0.035); }
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) rod(hatch, 0.009, 0.009, 0.012, 6, bolt, -X - 0.01 + i * 0.14, hy + s * (hh / 2 + 0.03), 0.074);
  slab(shutter, [[-X - 0.015, -hh / 2 - 0.01], [X + 0.015, -hh / 2 - 0.01], [X + 0.015, hh / 2 + 0.01], [-X - 0.015, hh / 2 + 0.01]], 0.014, heavy, { bevel: 0.003 });
  for (let i = 0; i < 3; i++) box(shutter, hw - 0.06, 0.02, 0.008, metal(0x62676a, 0.5), 0, -0.08 + i * 0.08, 0.01);
  box(shutter, 0.02, 0.14, 0.03, bolt, -X + 0.05, 0, 0.022); for (let i = 0; i < 9; i++) box(shutter, 0.022, 0.03, 0.001, mat(i % 2 ? 0x1a1a18 : 0xb58a1e), -X + 0.03 + i * 0.054, hh / 2 - 0.02, 0.0082, false);
  const latch = live(hatch, -X - 0.03, hy, 0.075); box(latch, 0.03, 0.1, 0.016, bolt, 0, 0, 0); rod(latch, 0.013, 0.013, 0.03, 8, metal(0xa83c28), 0, 0.045, 0.015); rod(latch, 0.01, 0.01, 0.02, 8, bolt, 0, 0, 0);
  // Tray on the inside, and a ledge outside that folds flat against the door until the shutter opens
  const deck = metal(0x5d6265, 0.5, { rust: 0.45 }), y0 = hy - hh / 2; box(hatch, hw - 0.01, 0.012, 0.28, deck, 0, y0 + 0.006, 0.11); box(hatch, hw - 0.01, 0.035, 0.008, deck, 0, y0 + 0.02, 0.25);
  const ledge = live(hatch, 0, y0 + 0.006, -0.03); box(ledge, hw - 0.01, 0.012, 0.22, deck, 0, 0, -0.11); for (const s of [-1, 1]) box(ledge, 0.012, 0.03, 0.2, bolt, s * 0.2, -0.018, -0.1);
  // The corridor beyond: third floor, one lamp, the neighbours' door
  const hall = new THREE.Group(); d.add(hall); corridor(hall); bake(hall); hall.visible = false;
  const hallLight = new THREE.PointLight(0xffc873, 0, 4.2, 1.3); hallLight.position.set(0.25, 1.95, -0.8); d.add(hallLight);
  const visitor = makeVisitor(); visitor.position.set(0, -0.14, -0.6); visitor.visible = false; d.add(visitor);

  // Mat, coat hook, wall clock above, fuse box, bulb over the door
  box(st, 0.72, 0.014, 0.4, mat(0x2b2620, { wear: { cell: 0.008, grain: 1 } }), 0, 0.007, 0.32);
  const clock = new THREE.Group(); clock.position.set(-0.85, 1.95, 0.02); d.add(clock); rod(clock, 0.13, 0.13, 0.03, 16, black(), 0, 0, 0); rod(clock, 0.115, 0.115, 0.032, 16, mat(0x9a917a), 0, 0, 0.002); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; box(clock, 0.008, 0.02, 0.003, black(), Math.sin(a) * 0.095, Math.cos(a) * 0.095, 0.02, false).rotation.z = -a; }
  const hands = [[0.055, 0.01], [0.085, 0.006]].map(([l, w]) => { const h = live(clock, 0, 0, 0.022); box(h, w, l, 0.003, black(), 0, l / 2, 0, false); return h; });
  box(st, 0.24, 0.34, 0.07, green(), -0.82, 1.45, 0.02); box(st, 0.2, 0.02, 0.004, mat(0xb58a1e), -0.82, 1.55, 0.057, false); pipe(st, [-0.82, 1.62, 0.03], [-0.82, 2.5, 0.03], 0.01, bolt);
  for (const [x, l] of [[0.93, 0.5], [1.05, 0.62]]) { box(st, 0.02, 0.05, 0.05, bolt, x, 1.72, 0.03); slab(st, [[-0.05, 0], [0.05, 0], [0.11, -l], [-0.11, -l]], 0.06, mat(x < 1 ? 0x2c2f38 : 0x3d3526, { roughness: 1, wear: { cell: 0.007, grain: 0.7 } }), { bevel: 0.01, at: [x, 1.71, 0.07] }); }
  cyl(d, 0.05, 0.085, 0.07, 10, gun(), 0, 2.3, 0.5); pipe(d, [0, 2.33, 0.5], [0, 2.5, 0.5], 0.004, black()); add(d, new THREE.SphereGeometry(0.032, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe6ae }), 0, 2.27, 0.5, false);
  const light = new THREE.PointLight(0xffc27a, 3.6, 4.5, 1.2); light.position.set(0.1, 1.95, 1.0); d.add(light);
  bake(st); bake(lf); bake(hatch);
  hatch.userData.live = false;
  const hit = box(d, 0.94, 2.1, 0.16, unseen, 0, 1.05, 0.0, false), slotHit = box(d, 0.44, 0.3, 0.3, unseen, 0, 0.93, 0.1, false), hatchHit = box(hatch, 0.66, 0.42, 0.14, unseen, 0, hy, 0.08, false);
  const at = (x, y, z) => d.localToWorld(V(x, y, z)); d.updateWorldMatrix(true, false);
  let open = 0, ajar = 0; const see = () => { hall.visible = open > 0.01 || ajar > 0.005; hallLight.intensity = ajar > 0.005 ? 3.2 : open > 0.01 ? 2 : 0; };
  const api = {
    group: d, hit, slotHit, hatchHit, clockHit: box(d, 0.34, 0.34, 0.1, unseen, -0.85, 1.95, 0.05, false), latch, visitor, light, hallLight, space: d,
    basket: (i = 0) => ({ p: at(0.02 * (i % 3) - 0.02, 0.795 + i * 0.012, 0.115), r: E(-0.12, Math.PI + 0.1 * (i % 3) - 0.08, 0) }),
    outside: at(0, 0.985, -0.1), slotIn: at(0, 0.985, 0.1), crate: (i = 0) => at(-0.78 - (i % 2) * 0.5, 0, 0.4 + Math.floor(i / 2) * 0.46),
    shelfIn: at(0, hy - hh / 2 + 0.013, 0.12), shelfOut: at(0, hy - hh / 2 + 0.013, -0.24),
    flap(k) { flap.rotation.x = k * 1.1; },
    setHatch(owned) { hatch.visible = owned; cover.visible = !owned; },
    slide(k) { open = k; shutter.position.x = k * (hw + 0.02); ledge.rotation.x = -(1 - Math.min(1, k * 1.4)) * 1.52; see(); },
    // The whole door. Envelopes waiting in the basket go round with it
    swing(k, riders = []) { for (const o of riders) if (o.parent !== L) L.attach(o); ajar = k; swing.rotation.y = -k * 1.62; see(); }, get ajar() { return ajar; }, handle(k) { lever.rotation.z = k * 0.6; }, leaf: L, hall,
    turnLatch(k) { latch.rotation.z = -k * 1.5; },
    knock: 0,
    update(dt, t) {
      const c = clockOf(api.time || { clock: 0 }), m = c.m / 60; hands[0].rotation.z = -((c.h % 12) + m) / 12 * 6.283; hands[1].rotation.z = -m * 6.283;
      if (api.knock > 0) { api.knock = Math.max(0, api.knock - dt * 5); d.rotation.x = Math.sin(api.knock * 20) * 0.004 * api.knock; } else d.rotation.x = 0;
      if (visitor.visible) { visitor.userData.body.position.y = Math.sin(t * 1.5) * 0.004; visitor.userData.head.rotation.y = Math.sin(t * 0.6) * 0.12; }
    },
  };
  api.slide(0); api.turnLatch(0);
  return api;
}

// Lino, half-painted walls, a cage lamp and somebody else's door. Door space: -z is away from the room.
function corridor(h) {
  const wall = concrete(), dado = painted(0x35463f, 0x6a6a5c, { chip: 0.35, rust: 0.15, cell: 0.008 }), X0 = -2.1, X1 = 1.95, W = X1 - X0, mid = (X0 + X1) / 2, far = -1.55, iron = painted(0x4a4d4c, 0x4a3628, { chip: 0.5, rust: 0.6, cell: 0.004 }), trim = mat(0x24221f, { wear: { cell: 0.006, grain: 0.8 } });
  box(h, W, 0.05, 1.5, mat(0x1c1b19), mid, -0.026, -0.82); const tiles = []; for (let i = 0; i < 17; i++) for (let k = 0; k < 6; k++) tiles.push([X0 + 0.12 + i * 0.24, -0.2 - k * 0.24, (i + k) % 2]); const a = mat(0x4c4539, { roughness: 0.75, wear: { cell: 0.008, grain: 0.9 } }), b = mat(0x2f2c29, { roughness: 0.75, wear: { cell: 0.008, grain: 0.9 } }); for (const [x, z, k] of tiles) box(h, 0.236, 0.003, 0.236, k ? a : b, x, -0.0015, z, false);
  box(h, W, 1.1, 0.06, dado, mid, 0.55, far); box(h, W, 1.4, 0.055, wall, mid, 1.8, far); box(h, W, 0.03, 0.075, trim, mid, 1.11, far); box(h, W, 0.1, 0.08, trim, mid, 0.05, far); box(h, W, 0.06, 1.5, wall, mid, 2.5, -0.82); for (const x of [X0, X1]) { box(h, 0.06, 1.1, 1.5, dado, x, 0.55, -0.82); box(h, 0.055, 1.4, 1.5, wall, x, 1.8, -0.82); }
  // 3B, across and a little along. Nobody has ever seen it open
  const leaf = painted(0x4a2f25, 0x6a4a36, { chip: 0.3, rust: 0, cell: 0.005 }), dx = 0.62, z = far + 0.035; for (const s of [-1, 1]) box(h, 0.07, 2.06, 0.06, trim, dx + s * 0.45, 1.03, z); box(h, 0.97, 0.07, 0.06, trim, dx, 2.06, z); box(h, 0.84, 2.02, 0.03, leaf, dx, 1.01, z); for (const y of [0.48, 1.5]) slab(h, [[-0.28, -0.32], [0.28, -0.32], [0.28, 0.32], [-0.28, 0.32]], 0.012, leaf, { bevel: 0.004, at: [dx, y, z + 0.02] });
  rod(h, 0.024, 0.028, 0.05, 10, metal(0xa08a52), dx - 0.33, 1.0, z + 0.04); rod(h, 0.011, 0.011, 0.02, 8, metal(0xa08a52), dx, 1.5, z + 0.03); const no = sign(h, 0.1, 0.05, [['3B', 0.95]], { bg: '#8c7a4c', fg: '#1b1712' }, dx, 1.72, z + 0.018); no.userData.keep = true; box(h, 0.6, 0.012, 0.3, mat(0x3a2a22, { roughness: 1, wear: { cell: 0.008, grain: 1 } }), dx, 0.006, z + 0.2); box(h, 0.84, 0.004, 0.002, new THREE.MeshBasicMaterial({ color: 0xd9a24a }), dx, 0.008, z + 0.018, false);
  // Radiator, riser, fuse boxes, a notice nobody signed
  for (let i = 0; i < 9; i++) box(h, 0.045, 0.52, 0.09, iron, -0.72 + i * 0.056, 0.42, far + 0.11); for (const y of [0.2, 0.62]) pipe(h, [-0.78, y, far + 0.11], [-0.2, y, far + 0.11], 0.014, iron, 6); for (const [x, q] of [[-0.95, 0.03], [-1.03, 0.018]]) pipe(h, [x, 0, far + 0.07], [x, 2.5, far + 0.07], q, iron); pipe(h, [X0, 2.38, far + 0.1], [X1, 2.38, far + 0.1], 0.026, iron); pipe(h, [-0.78, 0.2, far + 0.11], [-0.95, 0.2, far + 0.07], 0.012, iron, 6);
  box(h, 0.3, 0.4, 0.08, green(), -1.4, 1.5, far + 0.06); for (let i = 0; i < 4; i++) box(h, 0.05, 0.07, 0.006, black(), -1.49 + i * 0.06, 1.55, far + 0.104, false); const note = sign(h, 0.2, 0.26, [['NOTICE', 0.2], ['STAIRS', 0.16], ['OUT OF', 0.16], ['ORDER', 0.16]], { bg: '#b3a888', fg: '#3a2418' }, -0.02, 1.5, far + 0.034); note.userData.keep = true; note.rotation.z = -0.04;
  cyl(h, 0.06, 0.09, 0.05, 10, gun(), 0.25, 2.44, -0.8); add(h, new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd98a }), 0.25, 2.38, -0.8, false); for (let i = 0; i < 6; i++) { const q = (i / 6) * 6.283; pipe(h, [0.25 + Math.cos(q) * 0.06, 2.43, -0.8 + Math.sin(q) * 0.06], [0.25 + Math.cos(q) * 0.045, 2.32, -0.8 + Math.sin(q) * 0.045], 0.003, gun(), 4); }
}

// Only ever seen through a slot: coat, collar, a face kept in shadow, and two gloved hands.
function makeVisitor() {
  const v = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); v.add(body); body.add(head);
  const cloth = mat(0x1c1e24, { roughness: 1, wear: { cell: 0.007, grain: 0.7 } }), felt = mat(0x15161a, { roughness: 1, wear: { cell: 0.006, grain: 0.6 } }), glove = mat(0x2c1f16, { roughness: 0.6, wear: { cell: 0.004, grain: 0.7 } }), skin = mat(0x4a3328);
  const torso = cyl(body, 0.17, 0.25, 0.62, 8, cloth, 0, 1.03, 0); torso.scale.z = 0.6; for (const s of [-1, 1]) { slab(body, [[0, 0], [0.15 * s, 0.02], [0.13 * s, 0.13], [0.02 * s, 0.05]].sort(() => 0), 0.02, cloth, { bevel: 0.003, at: [0.01 * s, 1.3, 0.11] }).rotation.y = s * 0.3; add(body, new THREE.SphereGeometry(0.1, 8, 6), cloth, 0.2 * s, 1.27, 0); }
  head.position.set(0, 1.47, 0.02); const sk = add(head, new THREE.SphereGeometry(0.1, 9, 8), skin); sk.scale.set(0.85, 1.15, 0.95); box(head, 0.022, 0.04, 0.03, skin, 0, -0.005, 0.1); box(head, 0.06, 0.008, 0.01, mat(0x24140f), 0, -0.055, 0.092, false);
  cyl(head, 0.1, 0.108, 0.1, 10, felt, 0, 0.11, 0); cyl(head, 0.17, 0.175, 0.012, 14, felt, 0, 0.066, 0.01);
  const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(0.17 * s, 1.2, 0.1); v.add(a); const f = rod(a, 0.038, 0.05, 0.3, 7, cloth, 0, -0.02, 0.12); f.rotation.x = Math.PI / 2 + 0.1; add(a, new THREE.SphereGeometry(0.042, 8, 6), glove, 0, -0.035, 0.28).scale.set(0.8, 0.55, 1.15); for (let i = 0; i < 4; i++) { const k = add(a, new THREE.CapsuleGeometry(0.0095, 0.035, 2, 6), glove, -0.026 + i * 0.0175, -0.045, 0.325); k.rotation.x = 1.9; } return a; });
  v.userData = { body, head, arms };
  return v;
}

// ---------- furniture ----------
function furniture(g, fixed) {
  const steel = gun(), { x, y, z } = TABLE;
  // Side table for objects that come to be opened
  const top = mat(0x4a3324, { roughness: 0.9, wear: { cell: 0.005, grain: 0.95, chip: 0.25, under: 0x2a1c13 } }); box(fixed, 0.72, 0.045, 0.92, top, x, y - 0.0225, z);
  for (const sx of [-0.31, 0.31]) for (const sz of [-0.41, 0.41]) box(fixed, 0.045, y - 0.04, 0.045, steel, x + sx, (y - 0.04) / 2, z + sz); box(fixed, 0.62, 0.02, 0.8, steel, x, 0.24, z);
  box(fixed, 0.3, 0.2, 0.34, card(), x, 0.35, z - 0.15); box(fixed, 0.24, 0.13, 0.26, green(), x, 0.315, z + 0.22);
  const shade = cyl(fixed, 0.03, 0.11, 0.1, 10, painted(0x3d4a3e, 0x6a6f72), WEST + 0.3, 1.66, z, true); shade.rotation.z = -0.5; pipe(fixed, [WEST, 1.75, z], [WEST + 0.28, 1.7, z], 0.01, steel); add(fixed, new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), WEST + 0.325, 1.625, z, false);
  const spot = new THREE.PointLight(0xffc98a, 1.3, 2.4, 1.5); spot.position.set(WEST + 0.55, 1.5, z); g.add(spot);
  // Pinned map and string above it
  const pin = [], c = plain; for (const [px, py, w, h, col] of [[0, 1.38, 0.5, 0.34, 0x7d7459], [0.33, 1.3, 0.1, 0.13, 0x9a8f76], [-0.33, 1.44, 0.12, 0.1, 0x8d6a5a], [0.34, 1.5, 0.11, 0.09, 0x9a8f76]]) pin.push({ p: [WEST + 0.005, py, z + px], s: [0.003, h, w], c: col });
  instanced(g, unitBox, c, pin, false); for (const [a, b] of [[[1.44, -0.33], [1.36, 0.08]], [[1.3, 0.33], [1.42, -0.12]], [[1.5, 0.34], [1.36, 0.08]]]) pipe(fixed, [WEST + 0.012, a[0], z + a[1]], [WEST + 0.012, b[0], z + b[1]], 0.0015, mat(0x8a1f18), 4);
  // Sofa bed on the east side, blanket thrown over, and a fridge in the corner
  const sofa = mat(0x3b3f45, { roughness: 1, wear: { cell: 0.009, grain: 0.9, chip: 0.2, under: 0x26282c } }), wool = mat(0x4b2a24, { roughness: 1, wear: { cell: 0.009, grain: 0.8 } });
  slab(fixed, [[1.32, 0.12], [2.1, 0.12], [2.1, 0.4], [1.32, 0.38]], 1.7, sofa, { bevel: 0.03, at: [0, 0, 0.78] }); slab(fixed, [[1.9, 0.38], [2.12, 0.38], [2.12, 0.82], [1.98, 0.82]], 1.7, sofa, { bevel: 0.03, at: [0, 0, 0.78] }); for (const s of [-1, 1]) slab(fixed, [[1.34, 0.1], [2.1, 0.1], [2.1, 0.58], [1.38, 0.55]], 0.14, sofa, { bevel: 0.03, at: [0, 0, 0.78 + s * 0.88] });
  slab(fixed, [[1.3, 0.3], [1.33, 0.41], [1.92, 0.43], [1.9, 0.38], [1.36, 0.36]], 0.9, wool, { bevel: 0.01, at: [0, 0, 1.0] }); box(fixed, 0.36, 0.12, 0.5, mat(0x77705f, { roughness: 1, wear: { cell: 0.009, grain: 0.7 } }), 1.72, 0.47, 0.25).rotation.y = 0.15;
  const fr = mat(0x8b8a7c, { roughness: 0.5, wear: { cell: 0.006, grain: 0.6, rust: 0.4, chip: 0.2, under: 0x54524a } }); box(fixed, 0.55, 1.05, 0.55, fr, WEST + 0.3, 0.56, SOUTH - 0.32); box(fixed, 0.02, 0.3, 0.52, fr, WEST + 0.59, 0.9, SOUTH - 0.32); box(fixed, 0.02, 0.66, 0.52, fr, WEST + 0.59, 0.4, SOUTH - 0.32); box(fixed, 0.02, 0.16, 0.02, metal(0x85898c), WEST + 0.612, 0.84, SOUTH - 0.5); box(fixed, 0.02, 0.2, 0.02, metal(0x85898c), WEST + 0.612, 0.6, SOUTH - 0.5);
  box(fixed, 0.3, 0.16, 0.24, mat(0x2b2d30), WEST + 0.3, 1.17, SOUTH - 0.34); cyl(fixed, 0.04, 0.04, 0.12, 10, painted(0x5b4a2c), WEST + 0.5, 1.15, SOUTH - 0.18);
  // Shelves of other people's forgotten things on the east wall
  const wood = mat(0x3c2b1e, { wear: { cell: 0.005, grain: 0.9 } }); const shelf = new THREE.Group(); g.add(shelf); g.userData.shelf = shelf; for (const yy of [1.25, 1.62]) box(shelf, 0.2, 0.02, 1.3, wood, EAST - 0.1, yy, 0.75);
  const things = []; for (let i = 0; i < 15; i++) { const h = 0.08 + Math.random() * 0.18; things.push({ p: [EAST - 0.1, (i % 2 ? 1.26 : 1.63) + h / 2, 0.2 + (i / 15) * 1.15], s: [0.13, h, 0.05 + Math.random() * 0.05], c: pick([0x3a2a20, 0x2e3a34, 0x4a3a26, 0x30343c, 0x53281f, 0x5c5340]) }); } instanced(shelf, unitBox, plain, things);
  for (const [px, py, pz] of [[EAST - 0.006, 0.3, -0.12], [WEST + 0.006, 0.3, -0.7]]) { box(fixed, 0.012, 0.09, 0.07, mat(0x8a8470), px, py, pz); for (const s of [-1, 1]) box(fixed, 0.014, 0.012, 0.008, black(), px, py, pz + s * 0.014, false); }
}

// Planks over the doorway, until the landlady is paid to take them down
function boarded(g) {
  const o = new THREE.Group(), z = (GAP.z0 + GAP.z1) / 2, w = GAP.z1 - GAP.z0, wood = mat(0x5a4228, { roughness: 1, wear: { cell: 0.006, grain: 0.95, chip: 0.2, under: 0x2c2014 } }), nail = metal(0x6b6f72);
  box(o, 0.03, GAP.h, w, painted(0x343c42, 0x5d6266, { chip: 0.5, rust: 0.5, cell: 0.005 }), EAST + 0.07, GAP.h / 2, z);
  for (const [y, a] of [[0.34, 0.05], [0.8, -0.07], [1.24, 0.03], [1.72, -0.1]]) { box(o, 0.025, 0.15, w + 0.16, wood, EAST - 0.02, y, z).rotation.x = a; for (const s of [-1, 1]) for (const q of [-0.03, 0.03]) rod(o, 0.006, 0.006, 0.006, 6, nail, EAST - 0.035, y + q - s * a * w / 2, z + s * (w / 2 + 0.03), 'x'); }
  const no = sign(o, 0.14, 0.08, [['3D', 0.95]], { bg: '#8c7a4c', fg: '#1b1712' }, EAST + 0.05, 1.5, z); no.rotation.y = -Math.PI / 2; bake(o); g.add(o); return o;
}
// ---------- things you can buy for the room ----------
function upgrades(g) {
  const make = (fn) => { const o = new THREE.Group(); o.userData.life = fn(o); bake(o); o.visible = false; g.add(o); return o; }; // life: what moves on it, if anything
  const steel = metal(0x6d7276, 0.45, { rust: 0.1 });
  return {
    cabinet: make((o) => { const c = painted(0x46543f, 0x777c80, { chip: 0.25, cell: 0.004 }), X = WEST + 0.17, Z = -0.72; box(o, 0.32, 1.3, 0.62, c, X, 0.65, Z); for (let r = 0; r < 9; r++) for (let k = 0; k < 4; k++) { const z = Z - 0.219 + k * 0.146, y = 0.1 + r * 0.136; box(o, 0.012, 0.118, 0.136, c, X + 0.165, y, z); box(o, 0.014, 0.012, 0.05, steel, X + 0.174, y - 0.03, z); box(o, 0.002, 0.026, 0.07, mat(0x9a8f76), X + 0.172, y + 0.02, z, false); }
      const d = drawer(o, [0.2, 0.118, 0.136], c, (q) => { box(q, 0.012, 0.118, 0.136, c, 0, 0, 0); box(q, 0.014, 0.012, 0.05, steel, 0.009, -0.03, 0); box(q, 0.002, 0.026, 0.07, mat(0x9a8f76), 0.007, 0.02, 0, false); }); let had = null;
      // Whichever family's stock changes, that drawer slides out and back
      return (dt, t, now) => { if (now.stock) { const s = KEY_TYPES.map((k) => now.stock[k.id] || 0), i = had ? s.findIndex((n, k) => n !== had[k]) : -1; had = s; if (i >= 0) d.call(X + 0.166, 0.1 + (8 - Math.floor(i / 4) % 9) * 0.136, Z - 0.219 + (i % 4) * 0.146); } d.run(dt); }; }),
    organizer: make((o) => { const c = painted(0x3a444e), lamps = []; box(o, 0.34, 0.05, 0.06, c, RACK.x, RACK.y - RACK.h / 2 - 0.05, WALL_Z + 0.04); for (let i = 0; i < 12; i++) lamps.push(lamp(o, [0.014, 0.014, 0.004], RACK.x - 0.14 + i * 0.0255, RACK.y - RACK.h / 2 - 0.045, WALL_Z + 0.072, 0x6dff5a, (t) => { const k = t * 7 % 46; return k < 23 ? Math.round(k < 11.5 ? k : 23 - k) === i : i % 5 === 2; }, 0x1d3a1d)); /* it reads along the rack, then shows what it found */ pipe(o, [RACK.x + 0.17, RACK.y - RACK.h / 2 - 0.05, WALL_Z + 0.03], [RACK.x + 0.62, RACK.y - RACK.h / 2 - 0.05, WALL_Z + 0.03], 0.006, steel); return (dt, t) => lamps.forEach((l) => l(t)); }),
    vac: make(extractor),
    slots2: make((o) => { const c = painted(0x3a444e); for (let i = 0; i < 2; i++) { const y = TOP + 0.01 + i * 0.06; box(o, 0.24, 0.004, 0.17, c, -1.0, y, -1.27); for (const s of [-1, 1]) box(o, 0.004, 0.03, 0.17, c, -1.0 + s * 0.12, y + 0.015, -1.27); } for (const s of [-1, 1]) for (const q of [-1, 1]) box(o, 0.006, 0.1, 0.006, steel, -1.0 + s * 0.116, TOP + 0.05, -1.27 + q * 0.08); }),
    slots3: make((o) => { const c = painted(0x3a444e); for (let i = 2; i < 4; i++) { const y = TOP + 0.01 + i * 0.06; box(o, 0.24, 0.004, 0.17, c, -1.0, y, -1.27); for (const s of [-1, 1]) box(o, 0.004, 0.03, 0.17, c, -1.0 + s * 0.12, y + 0.015, -1.27); } }),
    computer2: make((o) => { const s = beige(), lamps = []; box(o, 0.34, 0.1, 0.3, s, 1.0, 0.28, -1.44); box(o, 0.12, 0.04, 0.09, black(), 0.66, TOP + 0.388, -1.55); for (let i = 0; i < 5; i++) lamps.push(lamp(o, [0.008, 0.008, 0.003], 0.625 + i * 0.017, TOP + 0.388, -1.504, i % 2 ? 0xffb52e : 0x6dff5a, i ? chatter(i, 4 + i) : () => true)); lamps.push(lamp(o, [0.02, 0.006, 0.003], 0.9, 0.3, -1.289, 0xffb52e, chatter(7, 11))); pipe(o, [0.7, TOP + 0.4, -1.57], [0.74, TOP + 0.58, -1.6], 0.003, steel, 4); return (dt, t) => lamps.forEach((l) => l(t)); }),
    network: make((o) => { box(o, 0.17, 0.05, 0.13, black(), 1.12, TOP + 0.025, -1.63); box(o, 0.2, 0.03, 0.05, mat(0x8d8570), 1.12, TOP + 0.066, -1.63); for (const s of [-1, 1]) box(o, 0.045, 0.03, 0.055, mat(0x8d8570), 1.12 + s * 0.08, TOP + 0.066, -1.63);
      const lamps = [0, 1, 2].map((i) => lamp(o, [0.009, 0.006, 0.002], 1.06 + i * 0.016, TOP + 0.03, -1.564, i ? 0xffb52e : 0x6dff5a, i ? (t) => t % 9 < 2.4 && chatter(i + 3, 9)(t) : (t) => t % 2 < 1.7)); return (dt, t) => lamps.forEach((l) => l(t)); }),
    // A dispatch board: what is on its way, on slips under a strip of brass, with the machine that prints them below it
    express: make((o) => { const b = new THREE.Group(); b.position.set(EXPRESS.x, EXPRESS.y, SOUTH); b.rotation.y = Math.PI; o.add(b); const c = painted(0x2f4a3c, 0x777c80, { chip: 0.25, cell: 0.004 }), br = metal(0xa8884a, 0.4, { rust: 0.1 }), slip = mat(0xd8c9a0, { roughness: 1, wear: { cell: 0.003, grain: 0.3 } }), ink = mat(0x3a332a), red = mat(0xa5301f);
      box(b, 0.62, 0.46, 0.02, mat(0x5a4228, { roughness: 1, wear: { cell: 0.005, grain: 0.6 } }), 0, 0, 0.011); for (const s of [-1, 1]) { box(b, 0.66, 0.03, 0.036, c, 0, s * 0.235, 0.018); box(b, 0.03, 0.5, 0.036, c, s * 0.315, 0, 0.018); }
      sign(b, 0.56, 0.085, [['FERROW EXPRESS', 0.72]], { bg: '#1f3a2e', fg: '#f0c45a' }, 0, 0.165, 0.0235);
      for (let r = 0; r < 2; r++) { box(b, 0.57, 0.012, 0.012, br, 0, 0.098 - r * 0.15, 0.028); for (let k = 0; k < 4; k++) { const g = new THREE.Group(); g.position.set(-0.213 + k * 0.142, 0.035 - r * 0.15, 0.024); g.rotation.z = ((k * 5 + r * 3) % 4 - 1.5) * 0.022; b.add(g); box(g, 0.108, 0.122, 0.002, slip, 0, 0, 0); box(g, 0.108, 0.02, 0.0024, (k + r) % 3 ? ink : red, 0, 0.034, 0.0002, false); for (let n = 0; n < 4; n++) box(g, [0.08, 0.06, 0.074, 0.046][(n + k) % 4], 0.005, 0.0024, ink, -0.01, 0.01 - n * 0.016, 0.0002, false); } }
      box(b, 0.3, 0.13, 0.13, c, -0.1, -0.33, 0.066); box(b, 0.24, 0.012, 0.03, black(), -0.1, -0.262, 0.09); const p = box(b, 0.15, 0.1, 0.0016, slip, -0.1, -0.212, 0.086); p.rotation.x = -0.16; for (let n = 0; n < 4; n++) box(b, 0.1 - (n % 2) * 0.03, 0.005, 0.001, ink, -0.11, -0.19 - n * 0.015, 0.0835 + n * 0.0026 + 0.0012, false).rotation.x = -0.16; box(b, 0.12, 0.026, 0.004, br, -0.14, -0.34, 0.132);
      const lamps = [0, 1, 2].map((n) => lamp(b, [0.014, 0.014, 0.005], -0.03 + n * 0.026, -0.34, 0.132, n ? 0xffb52e : 0x6dff5a, n ? chatter(n + 5, 6) : () => true)); pipe(b, [0.05, -0.36, 0.03], [0.05, -EXPRESS.y + 0.1, 0.02], 0.005, black(), 4); return (dt, t) => lamps.forEach((l) => l(t)); }),
    fitout: make((o) => { const c = painted(0x2b2f33); box(o, 1.3, 0.05, 0.09, c, 0.3, CEIL - 0.14, WALL_Z + 0.5); rod(o, 0.014, 0.014, 1.2, 8, (o.userData.tube = new THREE.MeshBasicMaterial({ color: 0xfff0cf })), 0.3, CEIL - 0.175, WALL_Z + 0.5, 'x'); for (const s of [-1, 1]) pipe(o, [0.3 + s * 0.5, CEIL - 0.1, WALL_Z + 0.5], [0.3 + s * 0.5, CEIL, WALL_Z + 0.5], 0.004, steel, 4);
      const d = painted(0x6b2f22, 0x777c80, { chip: 0.3 }); box(o, 0.46, 0.66, 0.44, d, 1.5, 0.37, WALL_Z + 0.32); for (let i = 0; i < 5; i++) { box(o, 0.42, 0.11, 0.012, d, 1.5, 0.12 + i * 0.126, WALL_Z + 0.546); box(o, 0.3, 0.014, 0.018, steel, 1.5, 0.15 + i * 0.126, WALL_Z + 0.556); }
      box(o, 0.56, 0.4, 0.014, painted(0x3a444e), 1.62, 1.52, WALL_Z + 0.014); for (let i = 0; i < 7; i++) { const x = 1.4 + i * 0.073, l = 0.12 + (i * 7 % 5) * 0.03; box(o, 0.014, l, 0.01, steel, x, 1.68 - l / 2, WALL_Z + 0.03); box(o, 0.022, 0.08, 0.02, mat([0xb0452c, 0xc79a2e, 0x2f5d73][i % 3]), x, 1.66 - l - 0.03, WALL_Z + 0.03); } }),
    fitout2: make((o) => { const p = metal(0x555b60, 0.5, { rust: 0.05 }), e = metal(0x8a8f93, 0.4); for (let i = 0; i < 4; i++) { box(o, 0.012, 0.9, 0.62, p, WEST + 0.008, 0.48, -1.3 + i * 0.66); box(o, 0.016, 0.9, 0.02, e, WEST + 0.01, 0.48, -0.97 + i * 0.66); } box(o, 2.6, 0.006, 0.9, mat(0x23272b, { roughness: 0.8, wear: { cell: 0.02, grain: 0.3 } }), 0.1, 0.004, -0.65); box(o, 2.6, 0.007, 0.03, mat(0xc79a2e), 0.1, 0.005, -0.2); box(o, 2.6, 0.007, 0.03, mat(0xc79a2e), 0.1, 0.005, -1.1);
      for (const x of [-1.1, 1.3]) { box(o, 0.09, 0.05, 1.5, painted(0x2b2f33), x, CEIL - 0.03, 0.2); rod(o, 0.014, 0.014, 1.4, 8, new THREE.MeshBasicMaterial({ color: 0xf4f6ea }), x, CEIL - 0.06, 0.2); } box(o, 3.66, 0.006, 0.07, e, 0.15, TOP + 0.003, WALL_Z + 0.04); }),
    // The roll hangs over the front edge, out of the way of whatever stands on top
    picks: make((o) => { const X = TABLE.x + 0.368, Z = TABLE.z + 0.28; slab(o, [[-0.13, -0.19], [0.13, -0.19], [0.13, 0], [-0.13, 0]], 0.007, mat(0x3d2415, { roughness: 1 }), { plane: 'zy', bevel: 0.002, at: [X, TABLE.y + 0.004, Z] }); box(o, 0.05, 0.004, 0.26, mat(0x3d2415, { roughness: 1 }), X - 0.022, TABLE.y + 0.0022, Z); for (let i = 0; i < 6; i++) { const z = Z - 0.095 + i * 0.038; box(o, 0.005, 0.11, 0.008, steel, X + 0.006, TABLE.y - 0.09, z); cyl(o, 0.007, 0.007, 0.03, 6, metal(0xa08a52), X + 0.006, TABLE.y - 0.04, z); } box(o, 0.004, 0.012, 0.25, mat(0x6b4a30), X + 0.009, TABLE.y - 0.1, Z); }),
    stand: make((o) => { const c = painted(0x2f3336, 0x9a7a1e); cyl(o, 0.17, 0.185, 0.02, 16, c, TABLE.x, TABLE.y + 0.01, TABLE.z); cyl(o, 0.16, 0.16, 0.006, 16, mat(0x1b1c1e), TABLE.x, TABLE.y + 0.023, TABLE.z); pipe(o, [TABLE.x - 0.33, TABLE.y, TABLE.z - 0.42], [TABLE.x - 0.33, TABLE.y + 0.5, TABLE.z - 0.42], 0.009, steel); pipe(o, [TABLE.x - 0.33, TABLE.y + 0.5, TABLE.z - 0.42], [TABLE.x - 0.34, TABLE.y + 0.54, TABLE.z - 0.22], 0.007, steel); const r = add(o, new THREE.TorusGeometry(0.05, 0.007, 6, 14), c, TABLE.x - 0.34, TABLE.y + 0.54, TABLE.z - 0.17); r.rotation.y = 1.5; /* the arm folds back against the wall */ }),
    heavy: make((o) => { const c = painted(0x6a5a30); box(o, 0.76, 0.02, 0.96, metal(0x565b5e, 0.5, { rust: 0.3 }), TABLE.x, TABLE.y - 0.008, TABLE.z); for (const s of [-1, 1]) { box(o, 0.07, 0.07, 0.07, c, TABLE.x - 0.28, TABLE.y + 0.035, TABLE.z + s * 0.44); rod(o, 0.012, 0.012, 0.05, 8, steel, TABLE.x - 0.28, TABLE.y + 0.045, TABLE.z + s * 0.39); for (const q of [-1, 1]) box(o, 0.07, 0.72, 0.07, c, TABLE.x + q * 0.31, 0.38, TABLE.z + s * 0.41); } }),
  };
}

// ---------- mail and cartons ----------
const stampTex = new Map();
// Manila envelope, face up. flap(k): 0 closed, 1 thrown back.
export function makeEnvelope(no, bare = false) {
  const g = new THREE.Group(), paper = mat(0x9a7340, { roughness: 1, wear: { cell: 0.0028, grain: 0.7, chip: 0.15, under: 0x7a5930 } });
  const W = 0.2, D = 0.125;
  // Two sheets with a gap between them, open along the far edge, so a key really goes in and out of it
  const lining = mat(0x3d2c17, { roughness: 1 });
  box(g, W, 0.001, D, paper, 0, 0.0005, 0); box(g, W - 0.004, 0.0004, D - 0.004, lining, 0, 0.0012, 0, false);
  for (const s of [-1, 1]) box(g, 0.0012, 0.0076, D, paper, s * (W / 2 - 0.0006), 0.0038, 0); box(g, W, 0.0076, 0.0012, paper, 0, 0.0038, D / 2 - 0.0006);
  slab(g, [[-W / 2, D / 2], [W / 2, D / 2], [W / 2, -D / 2], [0.055, -D / 2], [0.03, -D / 2 + 0.014], [-0.03, -D / 2 + 0.014], [-0.055, -D / 2], [-W / 2, -D / 2]], 0.0009, paper, { plane: 'xz', bevel: 0.0001, at: [0, 0.0072, 0] });
  for (const s of [-1, 1]) slab(g, [[s * W / 2, -D / 2 + 0.02], [s * W / 2, D / 2], [s * 0.01, 0.014]], 0.0007, paper, { plane: 'xz', bevel: 0.0001, at: [0, 0.008, 0] });
  const hinge = new THREE.Group(); hinge.position.set(0, 0.0088, -D / 2); g.add(hinge); slab(hinge, [[-W / 2, -0.0012], [W / 2, -0.0012], [0.02, 0.072], [-0.02, 0.072]], 0.0012, paper, { plane: 'xz', bevel: 0.0002 });
  const key = String(no).padStart(3, '0'); if (!bare) {
  if (!stampTex.has(key)) stampTex.set(key, canvasTexture(56, 24, (c) => { c.clearRect(0, 0, 56, 24); c.strokeStyle = '#1d140c'; c.strokeRect(2.5, 2.5, 51, 19); c.fillStyle = '#1d140c'; c.font = '16px "Silkscreen", monospace'; c.textAlign = 'center'; c.fillText(key, 28, 18); }));
  const s = add(hinge, new THREE.PlaneGeometry(0.068, 0.03), new THREE.MeshStandardMaterial({ map: stampTex.get(key), transparent: true, roughness: 1 }), 0, 0.0012, 0.032, false); s.rotation.x = -Math.PI / 2;
  box(hinge, 0.04, 0.0006, 0.006, mat(0x8a2a1e), 0.045, 0.0012, 0.012, false); }
  g.userData = { flap(k) { hinge.rotation.x = -k * 3.4; hinge.position.y = 0.0088 - 0.0076 * Math.min(1, k * 1.15); /* all the way over, and down to the back sheet it is part of: no gap at the fold, and what comes out is in front of it */ }, inside: new THREE.Vector3(0, 0.004, 0), depth: D };
  const hit = box(g, W * 1.15, 0.05, D * 1.3, unseen, 0, 0.02, 0, false); g.userData.hit = hit;
  return g;
}
// What comes back through the slot: a pale envelope with your pay in it, and the notes themselves
const NOTE = [0.118, 0.05], BILLS = { 1000: '#4b2f72', 100: '#1f6a43', 50: '#93301f', 20: '#225a8f', 10: '#a06c10', 5: '#5f6a1e', 1: '#4a5a58' }, billTex = new Map();
function billTexture(v) {
  if (!billTex.has(v)) billTex.set(v, canvasTexture(94, 40, (c) => {
    const ink = BILLS[v]; c.fillStyle = '#d9d3b4'; c.fillRect(0, 0, 94, 40); c.fillStyle = ink; c.globalAlpha = 0.3; c.fillRect(0, 0, 94, 40); c.globalAlpha = 0.22; for (let x = 0; x < 94; x += 3) c.fillRect(x, 2 + (x * 7) % 5, 1, 34); c.globalAlpha = 1;
    c.strokeStyle = ink; c.strokeRect(2.5, 2.5, 89, 35); c.strokeRect(5.5, 5.5, 83, 29); c.beginPath(); c.ellipse(47, 20, 13, 13, 0, 0, 7); c.stroke(); c.fillStyle = ink; c.fillRect(41, 16, 7, 7); c.fillRect(48, 18, 10, 2); c.fillRect(54, 20, 2, 3); c.fillStyle = '#d9d3b4'; c.fillRect(43, 18, 3, 3);
    c.fillStyle = ink; c.font = `${v > 999 ? 12 : 16}px "Silkscreen", monospace`; c.textAlign = 'center'; c.fillText(v, v > 99 ? 22 : 19, 26); c.fillText(v, v > 99 ? 72 : 75, 26);
  }));
  return billTex.get(v);
}
export function makeBill(v) { const g = new THREE.Group(); const m = add(g, new THREE.BoxGeometry(NOTE[0], 0.0005, NOTE[1]), new THREE.MeshStandardMaterial({ map: billTexture(v), roughness: 1, emissive: 0xffffff, emissiveMap: billTexture(v), emissiveIntensity: 0.12 }), 0, 0, 0); m.castShadow = false; return g; }
// The notes that make up a sum, large ones first, and never more than you could fan out in one hand
export function notesFor(sum, most = 9) { const out = []; for (const v of [1000, 100, 50, 20, 10, 5, 1]) while (sum >= v && out.length < most) { out.push(v); sum -= v; } return out; }
let payTex = null;
export function makePayEnvelope() {
  const g = makeEnvelope('paid', true), cream = mat(0xcabf9c, { roughness: 1, wear: { cell: 0.0028, grain: 0.5, chip: 0.1, under: 0xa89c78 } }); g.traverse((o) => { if (o.isMesh && o.material.color?.getHex() === 0x9a7340) o.material = cream; });
  payTex ||= canvasTexture(80, 30, (c) => { c.clearRect(0, 0, 80, 30); c.strokeStyle = c.fillStyle = '#7d1f16'; c.lineWidth = 2; c.strokeRect(3, 3, 74, 24); c.font = '24px "Silkscreen", monospace'; c.textAlign = 'center'; c.fillText('PAID', 41, 24); });
  const s = add(g, new THREE.PlaneGeometry(0.09, 0.034), new THREE.MeshStandardMaterial({ map: payTex, transparent: true, roughness: 1 }), 0, 0.0094, 0.034, false); s.rotation.set(-Math.PI / 2, 0, 0.1); return g;
}
// For orders of several keys: a stiff card with a place for each, head up, the original on the left.
// Lies flat like the envelope, and is a little smaller, so the whole set slides in as one piece.
export function makeKeyCard(no, copies) {
  const g = new THREE.Group(), W = 0.186, D = 0.114, n = copies + 1, gap = Math.min(0.04, 0.172 / n), x = (i) => (i - (n - 1) / 2) * gap;
  box(g, W, 0.0009, D, mat(0xcdbb92, { roughness: 1 }), 0, 0.00045, 0);
  const px = 1200, tex = canvasTexture(W * px, D * px, (c) => {
    const X = (m) => (m + W / 2) * px, Z = (m) => (m + D / 2) * px;
    c.clearRect(0, 0, W * px, D * px); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#3a2c1a';
    c.font = '11px "Silkscreen", monospace'; c.fillText(`JOB ${String(no).padStart(3, '0')}   ${copies} COPIES`, X(0), Z(-0.049));
    for (let i = 0; i < n; i++) {
      c.fillStyle = i ? 'rgba(70, 52, 28, .2)' : 'rgba(150, 40, 25, .22)'; c.fillRect(X(x(i) - gap * 0.43), Z(-0.041), gap * 0.86 * px, 0.08 * px);
      c.fillStyle = i ? '#3a2c1a' : '#96281a'; c.font = i ? '14px "Silkscreen", monospace' : '8px "Silkscreen", monospace'; c.fillText(i ? i : 'ORIGINAL'.slice(0, gap > 0.038 ? 8 : 4), X(x(i)), Z(0.047));
    }
  });
  const face = add(g, new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 1 }), 0, 0.00105, 0, false); face.rotation.x = -Math.PI / 2;
  const strap = box(g, W, 0.0007, 0.006, mat(0x9a3524, { roughness: 0.9 }), 0, 0.0044, 0.012); strap.visible = false;
  const hit = box(g, W * 1.1, 0.03, D * 1.15, unseen, 0, 0.01, 0, false);
  g.userData = { hit, spot: (i) => new THREE.Vector3(x(i) - 0.0048, 0.0024, -0.006), strap(k) { strap.visible = k > 0; strap.scale.x = Math.max(0.01, k); } };
  return g;
}

// Cardboard carton with tape and folding flaps. lid(k): 0 taped shut, 1 open.
export function makeCarton(w, h, d, label = 'FRAGILE') {
  const g = new THREE.Group(), c = card(), tape = mat(0xa08a5c, { roughness: 0.6 }), T = 0.006;
  box(g, w, T, d, c, 0, T / 2, 0); for (const s of [-1, 1]) { box(g, T, h, d, c, (s * (w - T)) / 2, h / 2, 0); box(g, w, h, T, c, 0, h / 2, (s * (d - T)) / 2); }
  sign(g, w * 0.55, h * 0.2, [[label, 0.9]], { bg: '#8a6238', fg: '#1d140c' }, 0, h * 0.62, d / 2 + 0.001); box(g, 0.05, h * 0.35, 0.002, tape, 0, h * 0.83, d / 2 + 0.001, false);
  const flaps = [-1, 1].map((s) => { const f = new THREE.Group(); f.position.set((s * w) / 2, h, 0); g.add(f); box(f, w / 2, T, d, c, (-s * w) / 4, 0, 0); box(f, 0.026, 0.002, d + 0.002, tape, (-s * (w - 0.026)) / 2, T / 2 + 0.001, 0, false); return [f, s]; });
  g.userData = { lid(k) { for (const [f, s] of flaps) f.rotation.z = -s * k * 2.2; } };
  g.userData.hit = box(g, w * 1.1, h * 1.2, d * 1.1, unseen, 0, h / 2, 0, false);
  return g;
}
