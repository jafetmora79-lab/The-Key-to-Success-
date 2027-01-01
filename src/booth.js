// The mall booth: pegboard wall of blanks, bench, glass counter, and a bit of mall outside.
// World: wall at z=-1.8, you stand around z=-0.3, counter at z=0.9, customers beyond it.
import * as THREE from '../vendor/three.module.js';
import { box, cyl, add, mat, metal, instanced, sign, pegboard, canvasTexture } from './build.js';
import { KEY_TYPES } from './keytypes.js';
import { bowGeometry, BladeMesh } from './keys.js';
import { HeightProfile } from './profile.js';
import { makeFile } from './tools.js';
import { KEY } from './dims.js';

export const KEY_SCALE = KEY;
export const WALL_Z = -1.8;
export const BENCH_Y = 0.9;
export const PRESS_POS = new THREE.Vector3(-0.08, BENCH_Y + 0.006, -1.42);
const RED = 0xb23a3a, TEAL = 0x2f8577;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const plain = new THREE.MeshStandardMaterial({ roughness: 0.85 });

export function makeBooth(scene) {
  const g = new THREE.Group();
  scene.add(g);

  // Floor: speckled mall terrazzo
  const floorTex = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#d8c3a2'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = pick(['#b98f63', '#efe2c8', '#a67a55', '#8d8073']);
      c.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 4, 1 + Math.random() * 3);
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(14, 14);
  const floor = add(g, new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55 }), 0, 0, 4);
  floor.rotation.x = -Math.PI / 2;

  // Back wall
  pegboard(g, 4.4, 2.3, '#f0dfb9', 0, 1.75, WALL_Z);
  box(g, 4.4, 0.7, 0.1, mat(0xf2e2bf), 0, 3.2, WALL_Z - 0.06);

  const boards = wallKeys(g);

  // Shelves and stock boxes over the keys
  const shelf = mat(0xd9d2c2);
  for (const y of [2.36, 2.74]) box(g, 3.9, 0.035, 0.34, shelf, 0, y, WALL_Z + 0.17);
  const stock = [];
  for (let col = 0; col < 20; col++) {
    const x = -1.75 + col * 0.185;
    const color = Math.floor(col / 3) % 2 ? 0x3f9a72 : 0xf1ece0;
    const rows = 1 + Math.floor(Math.random() * 3);
    for (let r = 0; r < rows; r++) stock.push({ p: [x, 2.43 + r * 0.1, WALL_Z + 0.17], s: [0.165, 0.092, 0.2], c: color, r: [0, (Math.random() - 0.5) * 0.08, 0] });
  }
  instanced(g, unitBox, plain, stock);
  const carton = mat(0xbe8d57);
  box(g, 0.34, 0.24, 0.26, carton, -0.5, 2.88, WALL_Z + 0.17);
  box(g, 0.2, 0.15, 0.2, mat(0xcd9d66), -0.17, 2.835, WALL_Z + 0.17).rotation.y = 0.2;
  box(g, 0.5, 0.2, 0.26, carton, 1.1, 2.86, WALL_Z + 0.17);

  bench(g);
  counter(g);
  sidePanels(g);
  mall(g);
  lights(g);
  return { group: g, boards };
}

// Panels of hanging blanks. The three middle ones are the styles you can pick.
function wallKeys(g) {
  const geos = KEY_TYPES.map((t) => ({
    type: t,
    bow: bowGeometry(t),
    blade: new BladeMesh(t, new HeightProfile(23)),
  }));
  const keyMat = new THREE.MeshStandardMaterial({ metalness: 0.7, roughness: 0.38, flatShading: true });
  const hookMat = metal(0xb9bec2);
  const hang = (type, x, y, s, tilt) => {
    // Hung by the hole, blade down. Key-space hole centre -> hook position.
    const hx = -3.5 + type.hole.x, hy = 1.5;
    const a = -Math.PI / 2 + tilt;
    return { p: [x - (hx * Math.cos(a) - hy * Math.sin(a)) * s, y - (hx * Math.sin(a) + hy * Math.cos(a)) * s, WALL_Z + 0.055], r: [0, 0, a], s };
  };
  const addKeys = (gi, list, tint) => {
    const { bow, blade, type } = geos[gi];
    instanced(g, bow, keyMat, list.map((k) => ({ ...k, c: tint ?? type.metal })), false);
    instanced(g, blade.geometry, blade.material, list, false);
  };
  const hooks = [];
  const panel = (x, color, w, title) => {
    box(g, w, 1.1, 0.02, mat(color), x, 1.72, WALL_Z + 0.015);
    sign(g, w * 0.94, 0.11, [[title, 0.85]], { bg: color === RED ? '#8f2a2c' : '#22665b', fg: '#fff1d0' }, x, 2.2, WALL_Z + 0.03);
  };

  // Decorative side panels, small mixed blanks
  const small = [[], [], []];
  for (const [x, color] of [[-1.62, RED], [-1.14, RED], [1.14, TEAL], [1.62, TEAL]]) {
    panel(x, color, 0.45, color === RED ? 'HOUSE KEYS' : 'SPECIALTY');
    for (let r = 0; r < 7; r++) for (let c = 0; c < 6; c++) {
      const hx = x - 0.18 + c * 0.072, hy = 2.1 - r * 0.142;
      small[Math.floor(Math.random() * 3)].push({ gi: 0, hx, hy });
      hooks.push({ p: [hx, hy, WALL_Z + 0.05], r: [Math.PI / 2, 0, 0], s: [0.6, 1, 0.6] });
    }
  }
  small.forEach((list, gi) => addKeys(gi, list.map((k) => hang(KEY_TYPES[gi], k.hx, k.hy, KEY, (Math.random() - 0.5) * 0.25))));

  const boards = KEY_TYPES.map((type, i) => {
    const x = (i - 1) * 0.6;
    const color = [RED, 0xe0cfa6, TEAL][i];
    panel(x, color, 0.56, `${type.name.toUpperCase()}  ${type.code}`);
    const list = [];
    for (let r = 0; r < 12; r++) for (let c = 0; c < 14; c++) {
      const hx = x - 0.235 + c * 0.036, hy = 2.11 - r * 0.076;
      hooks.push({ p: [hx, hy, WALL_Z + 0.05], r: [Math.PI / 2, 0, 0] });
      if (r === 5 && c === 6) continue; // the one you take is a real Key, added per order
      list.push(hang(type, hx, hy, KEY_SCALE, (Math.random() - 0.5) * 0.12));
    }
    addKeys(i, list);
    const hit = box(g, 0.58, 1.15, 0.12, new THREE.MeshBasicMaterial({ visible: false }), x, 1.74, WALL_Z + 0.08, false);
    hit.userData.type = type;
    const h = hang(type, x - 0.019, 1.73, KEY_SCALE, 0);
    h.p[2] += 0.02;
    return { type, hit, hang: { p: new THREE.Vector3(...h.p), r: new THREE.Euler(...h.r), s: h.s } };
  });
  instanced(g, new THREE.CylinderGeometry(0.0018, 0.0018, 0.07, 5), hookMat, hooks, false);
  return boards;
}

function bench(g) {
  const woodTex = canvasTexture(512, 128, (c) => {
    c.fillStyle = '#b57b47'; c.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 90; i++) {
      c.strokeStyle = pick(['rgba(90,50,20,.22)', 'rgba(230,175,115,.25)']);
      c.lineWidth = 1 + Math.random() * 2;
      const y = Math.random() * 128;
      c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(170, y + 6, 340, y - 6, 512, y); c.stroke();
    }
  });
  const top = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.7 });
  box(g, 3.9, 0.06, 0.72, top, 0, BENCH_Y - 0.03, WALL_Z + 0.37);
  box(g, 3.8, 0.84, 0.6, mat(0x8a5a35), 0, 0.42, WALL_Z + 0.32);
  for (let i = 0; i < 6; i++) {
    box(g, 0.56, 0.3, 0.02, mat(0xa56d40), -1.55 + i * 0.62, 0.65, WALL_Z + 0.63);
    box(g, 0.14, 0.025, 0.03, metal(0xc9a85c), -1.55 + i * 0.62, 0.67, WALL_Z + 0.65);
  }
  // Leather work mat
  box(g, 0.7, 0.006, 0.46, mat(0x5d3b2a, { roughness: 0.9 }), 0, BENCH_Y + 0.003, WALL_Z + 0.43);

  // A row of hand files laid out like the reference photo
  ['flat', 'half', 'notch', 'round'].forEach((k, i) => {
    const f = makeFile(k, i + 1);
    f.scale.setScalar(KEY_SCALE * 0.9);
    f.position.set(0.5 + i * 0.075, BENCH_Y + 0.008, WALL_Z + 0.33 + i * 0.015);
    f.rotation.y = 0.35;
    g.add(f);
  });
  // Parts drawers, a mug of pencils
  const drawers = [];
  box(g, 0.5, 0.3, 0.2, mat(0x4d5358), -1.25, BENCH_Y + 0.15, WALL_Z + 0.14);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) drawers.push({ p: [-1.432 + c * 0.121, BENCH_Y + 0.055 + r * 0.095, WALL_Z + 0.25], s: [0.105, 0.08, 0.03], c: pick([0xe8c98b, 0xd9e0df, 0xc9a06a]) });
  instanced(g, unitBox, plain, drawers);
  cyl(g, 0.045, 0.04, 0.11, 10, mat(0x356a9c), -0.72, BENCH_Y + 0.055, WALL_Z + 0.25);
  [0xe7b33c, 0xc23b33, 0x3f9a72].forEach((c, i) => {
    const p = cyl(g, 0.006, 0.006, 0.18, 6, mat(c), -0.735 + i * 0.016, BENCH_Y + 0.13, WALL_Z + 0.25);
    p.rotation.z = 0.2 - i * 0.2;
  });
  // Bench lamp
  const lamp = mat(0xc23b33, { roughness: 0.45 });
  cyl(g, 0.08, 0.09, 0.025, 14, lamp, -0.5, BENCH_Y + 0.015, WALL_Z + 0.2);
  cyl(g, 0.01, 0.01, 0.2, 6, metal(0xaab0b5), -0.5, BENCH_Y + 0.11, WALL_Z + 0.2);
  const arm = cyl(g, 0.01, 0.01, 0.24, 6, metal(0xaab0b5), -0.42, BENCH_Y + 0.24, WALL_Z + 0.24);
  arm.rotation.set(0.35, 0, -1.1);
  const shade = cyl(g, 0.035, 0.09, 0.1, 14, lamp, -0.32, BENCH_Y + 0.25, WALL_Z + 0.28);
  shade.rotation.z = 0.5;
  add(g, new THREE.IcosahedronGeometry(0.035, 1), new THREE.MeshBasicMaterial({ color: 0xfff0c4 }), -0.3, BENCH_Y + 0.215, WALL_Z + 0.28, false);
}

function counter(g) {
  const frame = mat(0x4a2c20, { roughness: 0.5 });
  const W = 2.6, D = 0.6, z = 0.9;
  box(g, W - 0.1, 0.1, D - 0.08, mat(0x2e1c15), 0, 0.05, z);
  box(g, W, 0.06, D, frame, 0, 0.13, z);
  for (const x of [-W / 2 + 0.03, W / 2 - 0.03]) for (const dz of [-D / 2 + 0.03, D / 2 - 0.03]) box(g, 0.06, 0.85, 0.06, frame, x, 0.56, z + dz);
  for (const dz of [-D / 2 + 0.025, D / 2 - 0.025]) box(g, W, 0.06, 0.05, frame, 0, 0.965, z + dz);
  for (const x of [-W / 2 + 0.025, W / 2 - 0.025]) box(g, 0.05, 0.06, D, frame, x, 0.965, z);
  box(g, W - 0.08, 0.82, 0.03, mat(0xe9dcc0), 0, 0.55, z - D / 2 + 0.05);

  const glass = new THREE.MeshStandardMaterial({ color: 0xcfe9e4, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.1, depthWrite: false });
  box(g, W - 0.08, 0.012, D - 0.08, glass, 0, 0.99, z, false).receiveShadow = false;
  box(g, W - 0.1, 0.8, 0.01, glass, 0, 0.55, z + D / 2 - 0.02, false);
  const shelfGlass = new THREE.MeshStandardMaterial({ color: 0xbfe0da, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false });
  for (const y of [0.42, 0.7]) box(g, W - 0.12, 0.012, D - 0.14, shelfGlass, 0, y, z + 0.02, false);

  // Stock in the case: little boxes of padlocks and key rings
  const trays = [], locks = [], shackles = [];
  for (const [y, rows] of [[0.165, 2], [0.43, 2], [0.71, 1]]) for (let r = 0; r < rows; r++) for (let i = 0; i < 16; i++) {
    const x = -1.17 + i * 0.156, zz = z + 0.18 - r * 0.2;
    trays.push({ p: [x, y + 0.02, zz], s: [0.125, 0.04, 0.15], c: pick([0x3a3f45, 0xd8d3c6, 0x4b2e23]) });
    locks.push({ p: [x, y + 0.06, zz], s: [0.045, 0.035, 0.018], c: pick([0xd9a441, 0xc23b33, 0x3f7fa8, 0xe8863a, 0x3f9a72, 0xb8bec3]) });
    shackles.push({ p: [x, y + 0.08, zz] });
  }
  instanced(g, unitBox, plain, trays);
  instanced(g, unitBox, new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.3 }), locks);
  instanced(g, new THREE.TorusGeometry(0.015, 0.004, 5, 8, Math.PI), metal(0xc4cacf), shackles, false);

  const card = sign(g, 0.5, 0.3, [['KEYS CUT', 0.3], ['$5', 0.5]], {}, -0.85, 0.72, z + D / 2 + 0.012);
  card.rotation.z = 0.12;
  const card2 = sign(g, 0.5, 0.3, [['CUT BY HAND', 0.28], ['WHILE-U-WAIT', 0.26, '#3b2a20']], {}, 0.85, 0.6, z + D / 2 + 0.012);
  card2.rotation.z = -0.14;

  // On top: tubs, bell, key-ring spinner
  const tub = new THREE.MeshStandardMaterial({ color: 0xf3f0e6, transparent: true, opacity: 0.35, roughness: 0.2, depthWrite: false });
  cyl(g, 0.1, 0.085, 0.13, 14, tub, -0.78, 1.065, z + 0.08, false);
  const caps = [];
  for (let i = 0; i < 34; i++) {
    const a = Math.random() * 6.28, r = Math.random() * 0.066;
    caps.push({ p: [-0.78 + Math.cos(a) * r, 1.02 + Math.random() * 0.06, z + 0.08 + Math.sin(a) * r], s: 0.018, r: [a, r * 50, 0], c: pick([0xc23b33, 0xe7b33c, 0x356a9c, 0xe8863a]) });
  }
  instanced(g, new THREE.IcosahedronGeometry(1, 0), plain, caps, false);
  cyl(g, 0.055, 0.06, 0.015, 14, mat(0x2e1c15), 0.55, 1.005, z + 0.1);
  add(g, new THREE.SphereGeometry(0.05, 12, 6, 0, 6.3, 0, 1.57), metal(0xe0b44e, 0.25), 0.55, 1.012, z + 0.1);
  cyl(g, 0.01, 0.01, 0.02, 6, metal(0xe0b44e), 0.55, 1.07, z + 0.1);
  cyl(g, 0.11, 0.12, 0.025, 14, mat(0xa3282c), 1.02, 1.01, z);
  cyl(g, 0.012, 0.012, 0.5, 6, metal(0xc4cacf), 1.02, 1.25, z);
  const rings = [];
  for (let t = 0; t < 3; t++) for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + t * 0.3;
    rings.push({ p: [1.02 + Math.cos(a) * 0.11, 1.44 - t * 0.14, z + Math.sin(a) * 0.11], r: [0, -a, 0], s: [0.015, 0.075, 0.05], c: pick([0xc23b33, 0xe7b33c, 0x3f9a72, 0x356a9c, 0xe7e1d2, 0xa65a9b]) });
  }
  instanced(g, unitBox, plain, rings);
}

function sidePanels(g) {
  // Blue pegboard on the right (from the customer's side), dark one on the left
  for (const [s, color, hex] of [[1, '#3f74ad', 0x2d4f78], [-1, '#54463c', 0x3a2d25]]) {
    const p = new THREE.Group();
    p.position.set(s * 2.0, 0, -0.45);
    p.rotation.y = -s * Math.PI / 2;
    g.add(p);
    box(p, 2.7, 2.5, 0.06, mat(hex), 0, 1.25, -0.04);
    pegboard(p, 2.64, 2.3, color, 0, 1.3, 0);
    const packs = [], cards = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) {
      if (Math.random() < 0.1) continue;
      const x = -1.12 + c * 0.28, y = 2.05 - r * 0.33;
      packs.push({ p: [x, y, 0.06], s: [0.15, 0.21, 0.09], c: pick([0xf3ead6, 0xe9d8b5, 0xd8e4e2]) });
      cards.push({ p: [x, y - 0.02, 0.112], s: [0.07, 0.1, 0.02], c: pick([0xd9a441, 0xc23b33, 0x3f9a72, 0xe8863a, 0xa65a9b, 0x3a3f45]) });
    }
    instanced(p, unitBox, plain, packs);
    instanced(p, unitBox, plain, cards, false);
  }
}

function mall(g) {
  // Simple warm storefronts behind the customer
  const back = new THREE.Group();
  back.position.set(0, 0, 8);
  back.rotation.y = Math.PI;
  g.add(back);
  box(back, 16, 5, 0.2, mat(0xcbb089), 0, 2.5, -0.1, false);
  const shops = [['SHOES', '#3f7f78', 0xffdca0], ['COFFEE', '#8f4a2c', 0xffc98a], ['TOYS', '#a8812c', 0xffe2b0], ['BOOKS', '#6d3f55', 0xffd7a0]];
  shops.forEach(([name, bg, glow], i) => {
    const x = -5.4 + i * 3.6;
    box(back, 3, 2.3, 0.1, new THREE.MeshBasicMaterial({ color: new THREE.Color(glow).multiplyScalar(0.62) }), x, 1.25, 0.02, false);
    sign(back, 2.6, 0.5, [[name, 0.8]], { bg, fg: '#fff1d0' }, x, 2.75, 0.08);
    for (const dx of [-1.5, 0, 1.5]) box(back, 0.1, 2.4, 0.12, mat(0x5b3a28), x + dx, 1.2, 0.06, false);
    for (let k = 0; k < 4; k++) box(back, 0.35, 0.3 + (k % 3) * 0.25, 0.1, mat([0x9c5a3c, 0x547d78, 0xc08a45][(k + i) % 3]), x - 1.05 + k * 0.7, 0.3, 0.1, false);
  });
  for (const x of [-3, 3]) {
    cyl(g, 0.3, 0.24, 0.5, 8, mat(0xb26a44), x, 0.25, 5);
    for (let i = 0; i < 5; i++) {
      const leaf = add(g, new THREE.ConeGeometry(0.16, 0.9, 5), mat(0x5f8a4c), x + Math.cos(i * 1.26) * 0.14, 0.9, 5 + Math.sin(i * 1.26) * 0.14, false);
      leaf.rotation.set(Math.sin(i * 1.26) * 0.4, 0, -Math.cos(i * 1.26) * 0.4);
    }
  }
}

function lights(g) {
  const tube = new THREE.MeshBasicMaterial({ color: 0xfff1d2 });
  for (const x of [-0.9, 0.9]) {
    box(g, 1.3, 0.05, 0.3, mat(0xe9dfca), x, 3.06, -0.3, false);
    box(g, 1.2, 0.02, 0.2, tube, x, 3.03, -0.3, false);
  }
  // Header sign across the front of the booth
  box(g, 4.1, 0.42, 0.12, mat(0x7d2426), 0, 2.72, 1.1);
  sign(g, 3.9, 0.36, [['THE KEY TO SUCCESS', 0.8]], { bg: '#8f2a2c', fg: '#ffe2a0', border: '#e0b44e' }, 0, 2.72, 1.165);
  for (const x of [-2, 2]) cyl(g, 0.035, 0.035, 2.95, 8, mat(0xf0e6d0), x, 1.47, 1.1);
}
