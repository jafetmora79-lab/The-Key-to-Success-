// The mall booth: pegboard wall of blanks, bench, glass counter, and a bit of mall outside. In metres.
// World: wall at z=-1.8, you stand around z=-0.3, counter at z=0.9, customers beyond it.
import * as THREE from '../vendor/three.module.js';
import { box, cyl, rod, add, mat, metal, smoothMetal, instanced, sign, pegboard, canvasTexture, bake, slab, unseen, contactShadows } from './build.js';
import { KEY_TYPES } from './keytypes.js';
import { wallGeometry, keyMaterial, plasticMaterial } from './keys.js';
import { KEY, MM, BENCH, COUNTER } from './dims.js';

const WALL_Z = BENCH.back, TOP = BENCH.top;
// The vise's origin on the bench; the blade's spine sits WORK_Y above it.
export const VISE_POS = new THREE.Vector3(-0.03, TOP, -1.43);
const RED = 0xa04240, TEAL = 0x2b6f7c;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const plain = new THREE.MeshStandardMaterial({ roughness: 0.85 });
const clear = (color, opacity) => new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.04, metalness: 0.15, envMapIntensity: 1.2, depthWrite: false });

export function makeBooth(scene) {
  const g = new THREE.Group();
  scene.add(g);
  const fixed = new THREE.Group(); // everything that never moves, merged at the end
  g.add(fixed);

  const floorTex = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#a5917a'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1100; i++) {
      c.fillStyle = pick(['#94795c', '#bdab92', '#8c6c50', '#7b6f63']);
      c.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 3);
    }
    c.strokeStyle = 'rgba(70,52,38,.5)'; c.lineWidth = 3; c.strokeRect(0, 0, 256, 256);
  }, { repeat: [16, 16] });
  add(g, new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55 }), 0, 0, 4).rotation.x = -Math.PI / 2;

  pegboard(g, 4.4, 2.3, '#eddcb8', 0, 1.75, WALL_Z);
  box(fixed, 4.4, 0.7, 0.1, mat(0xefdfbd), 0, 3.2, WALL_Z - 0.06);

  const wall = keyWall(g, fixed);
  shelves(g, fixed);
  const bench = workbench(g, fixed);
  const counter = glassCounter(g, fixed);
  sidePanels(g, fixed);
  mall(fixed);
  header(fixed);
  ivy(g, [[-1.86, 2.27, -1.56, 1.0, 0.035], [-1.78, 2.27, -1.52, 0.62, 0.03], [-1.69, 2.27, -1.55, 0.34, 0.025], [1.84, 2.27, -1.56, 0.85, 0.035], [1.76, 2.27, -1.52, 0.45, 0.03], [-1.93, 2.6, 1.2, 0.95, 0.04], [-1.84, 2.6, 1.22, 0.5, 0.03], [1.93, 2.6, 1.2, 0.75, 0.04], [1.84, 2.6, 1.22, 0.4, 0.03]]);
  neighbours(fixed);
  bake(fixed);
  return { group: g, ...wall, ...bench, ...counter };
}

// ---------- pegboard ----------
const PANEL = { w: 0.41, h: 0.42, cols: 8, rows: 3, dx: 0.047, dy: 0.108 };
const HOOKS = PANEL.cols * PANEL.rows;
export const WALL_CAP = HOOKS * 3;
const WALL_ORDER = ['penny', 'larch', 'bell', 'octave', 'mailbox', 'shield', 'clover', 'arch', 'kite', 'hive', 'mitten', 'bastion'];

function keyWall(g, fixed) {
  const hooks = [], boards = [];
  WALL_ORDER.forEach((id, n) => {
    const type = KEY_TYPES.find((t) => t.id === id);
    const col = [2, 3, 4, 1, 5, 0][n % 6], row = Math.floor(n / 6);
    const x = (col - 2.5) * 0.43, y = row ? 1.45 : 1.91;
    const color = (col + row) % 2 ? TEAL : RED;
    const bg = color === RED ? '#842d2f' : '#1f5560';
    for (let k = 0; k < PANEL.rows; k++) box(fixed, PANEL.w, k ? 0.036 : 0.085, 0.006, mat(color, { roughness: 0.85 }), x, y + 0.128 - k * PANEL.dy + (k ? 0.01 : 0.035), WALL_Z + 0.006);
    const label = sign(g, PANEL.w * 0.97, 0.042, [[`${type.name.toUpperCase()}   ${type.code}`, 0.95]], { bg, fg: '#fff1d0', px: 768 }, x, y + 0.184, WALL_Z + 0.011);
    const tag = sign(g, 0.2, 0.075, [['SAMPLES ONLY', 0.4], ['order in the catalog', 0.28, '#3b2a20']], {}, x, y - 0.06, WALL_Z + 0.014);
    tag.rotation.z = (n % 3 - 1) * 0.05;
    label.userData.keep = true;
    // Handwritten count card at the foot of the panel
    const card = document.createElement('canvas'); card.width = 128; card.height = 64;
    const count = new THREE.CanvasTexture(card); count.colorSpace = THREE.SRGBColorSpace;
    const cardMesh = add(g, new THREE.PlaneGeometry(0.05, 0.025), new THREE.MeshStandardMaterial({ map: count, roughness: 0.9 }), x + PANEL.w / 2 - 0.035, y - PANEL.h / 2 + 0.018, WALL_Z + 0.013, false);
    const write = (n) => { const c = card.getContext('2d'); c.fillStyle = '#fbf1d3'; c.fillRect(0, 0, 128, 64); c.fillStyle = n < 6 ? '#a3282c' : '#3b2a20'; c.font = '700 44px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillText(`×${n}`, 64, 48); count.needsUpdate = true; };

    // Each hook carries up to three matching blanks, hung by the hole with the blade down
    const s = KEY, hx = type.hole.x - 0.9, hy = 1.5, list = [];
    for (let i = 0; i < WALL_CAP; i++) {
      const k = i % HOOKS, layer = Math.floor(i / HOOKS);
      const px = x + ((k % PANEL.cols) - (PANEL.cols - 1) / 2) * PANEL.dx, py = y + 0.128 - Math.floor(k / PANEL.cols) * PANEL.dy;
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.2;
      list.push({ p: [px - (hx * Math.cos(a) - hy * Math.sin(a)) * s, py - (hx * Math.sin(a) + hy * Math.cos(a)) * s, WALL_Z + 0.016 + layer * 0.005], r: [-0.04 - Math.random() * 0.05, (Math.random() - 0.5) * 0.24, a], s });
      if (layer === 0) hooks.push({ p: [px, py + 0.001, WALL_Z + 0.02], r: [Math.PI / 2 - 0.12, 0, 0] });
    }
    const geo = wallGeometry(type);
    const meshes = [instanced(g, geo, keyMaterial(type.finish), list, true)];
    if (geo.userData.plastic) meshes.push(instanced(g, geo.userData.plastic, plasticMaterial(type.plastic), list, true));
    const hit = box(g, PANEL.w, PANEL.h, 0.05, unseen, x, y, WALL_Z + 0.03, false);
    const board = {
      type, hit, x, y, stock: 0,
      box: [new THREE.Vector3(x - PANEL.w / 2, y - PANEL.h / 2, WALL_Z + 0.02), new THREE.Vector3(x + PANEL.w / 2, y + PANEL.h / 2, WALL_Z + 0.04)],
      // stock null = family not carried yet
      setStock(n) {
        this.stock = n ?? 0;
        const locked = n === null || n === undefined; // a row of samples until the family is ordered
        meshes.forEach((m) => { m.count = locked ? PANEL.cols : Math.min(WALL_CAP, this.stock); m.visible = m.count > 0; });
        tag.visible = locked; cardMesh.visible = !locked;
        if (!locked) write(this.stock);
      },
      // Where the next blank to be taken is hanging
      front() {
        const it = list[Math.max(0, Math.min(WALL_CAP, this.stock) - 1)];
        return { p: new THREE.Vector3(...it.p), r: new THREE.Euler(...it.r) };
      },
    };
    boards.push(board);
  });
  // Small bent wire hooks
  instanced(g, new THREE.CylinderGeometry(0.0013, 0.0013, 0.04, 5), metal(0xb9bec2), hooks, false);
  instanced(g, new THREE.SphereGeometry(0.0022, 6, 4), metal(0xb9bec2), hooks.map((h) => ({ p: [h.p[0], h.p[1] + 0.0025, h.p[2] + 0.02] })), false);

  // Key rings and tags either side
  for (const [x, title, color] of [[-1.5, 'KEY RINGS', TEAL], [1.5, 'KEY TAGS', RED]]) {
    for (let k = 0; k < 9; k++) box(fixed, 0.36, 0.03, 0.006, mat(color, { roughness: 0.85 }), x, 2.035 - k * 0.092, WALL_Z + 0.006);
    sign(g, 0.35, 0.05, [[title, 0.9]], { bg: color === RED ? '#842d2f' : '#1f5560', fg: '#fff1d0' }, x, 2.09, WALL_Z + 0.011);
    const bits = [], rings = [];
    for (let r = 0; r < 9; r++) for (let c = 0; c < 6; c++) {
      const px = x - 0.14 + c * 0.056, py = 2.03 - r * 0.092;
      rings.push({ p: [px, py - 0.012, WALL_Z + 0.022] });
      bits.push({ p: [px, py - 0.043, WALL_Z + 0.02], s: color === RED ? [0.022, 0.036, 0.004] : [0.016, 0.03, 0.007], r: [0, 0, (Math.random() - 0.5) * 0.2], c: pick([0xb8433b, 0xd9a93c, 0x3c8a68, 0x35678f, 0xe4dccb, 0x8c5a86, 0xd07b38]) });
    }
    instanced(g, new THREE.TorusGeometry(0.012, 0.0012, 5, 14), metal(0xc9cdd0), rings, false);
    instanced(g, unitBox, plain, bits, false);
  }
  return { boards };
}

// Trailing ivy: folded leaves in one draw call. strands: [x, y, z, length, sway]
function ivy(g, strands) {
  const leaf = new THREE.BufferGeometry();
  leaf.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, -0.45, -0.45, 0.12, 0, -1, -0.1, 0, 0, 0, 0, -1, -0.1, 0.45, -0.45, 0.12]), 3));
  leaf.computeVertexNormals();
  const leaves = [], stems = [];
  for (const [x, y, z, len, sway] of strands) for (let d = 0, k = 0; d < len; d += 0.034, k++) {
    const px = x + Math.sin(d * 7 + x * 9) * sway, pz = z + Math.cos(d * 5) * 0.015, s = (0.062 - 0.026 * (d / len)) * (0.85 + Math.random() * 0.35);
    leaves.push({ p: [px, y - d, pz + 0.01], r: [-0.35 + Math.random() * 0.4, (Math.random() - 0.5) * 1.2, (k % 2 ? 1 : -1) * (0.5 + Math.random() * 0.7)], s, c: pick([0x7fae3c, 0x689b38, 0x94bd48, 0x4f8433]) });
    stems.push({ p: [px, y - d - 0.017, pz], r: [0, 0, Math.cos(d * 7 + x * 9) * sway * 7] });
  }
  instanced(g, leaf, new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide, flatShading: true }), leaves);
  instanced(g, new THREE.CylinderGeometry(0.0016, 0.0016, 0.038, 4), mat(0x55702f), stems, false);
}

function shelves(g, fixed) {
  const shelf = mat(0xd6cfbf);
  for (const y of [2.28, 2.6]) {
    box(fixed, 3.9, 0.025, 0.3, shelf, 0, y, WALL_Z + 0.15);
    for (const x of [-1.8, -0.6, 0.6, 1.8]) slab(fixed, [[WALL_Z, y - 0.15], [WALL_Z, y - 0.012], [WALL_Z + 0.22, y - 0.012]], 0.012, metal(0xa9aeb2), { plane: 'zy', bevel: 0.001, at: [x, 0, 0] });
  }
  // Small cardboard stock boxes, white and green, with a paper label each
  const stock = [], labels = [];
  let x = -1.86;
  while (x < 1.84) {
    const w = 0.085 + Math.random() * 0.035, rows = 2 + Math.floor(Math.random() * 3), green = Math.sin(x * 4.2) > 0.15;
    for (let r = 0; r < rows; r++) {
      const jitter = (Math.random() - 0.5) * 0.05, y = 2.293 + 0.028 + r * 0.057;
      stock.push({ p: [x + w / 2, y, WALL_Z + 0.17], s: [w - 0.006, 0.055, 0.15], r: [0, jitter, 0], c: green ? pick([0x3c8f6b, 0x347f60]) : pick([0xece7da, 0xe2dccd]) });
      labels.push({ p: [x + w / 2, y, WALL_Z + 0.2465], s: [w * 0.5, 0.024, 0.002], r: [0, jitter, 0], c: green ? 0xf3ecd9 : pick([0xa83c3a, 0x2f8577]) });
    }
    x += w + (Math.random() < 0.12 ? 0.1 : 0.004);
  }
  instanced(g, unitBox, plain, stock);
  instanced(g, unitBox, plain, labels, false);
  const carton = mat(0xb98a57), tape = mat(0xd9bd8a);
  for (const [cx, w, h, d] of [[-1.3, 0.34, 0.2, 0.25], [-0.95, 0.22, 0.15, 0.2], [0.35, 0.42, 0.18, 0.26], [1.15, 0.3, 0.22, 0.24], [1.47, 0.24, 0.14, 0.2]]) {
    box(fixed, w, h, d, carton, cx, 2.613 + h / 2, WALL_Z + 0.16);
    box(fixed, 0.045, h + 0.002, d + 0.002, tape, cx, 2.613 + h / 2, WALL_Z + 0.16, false);
  }
}

// ---------- workbench ----------
function workbench(g, fixed) {
  const woodTex = canvasTexture(2048, 512, (c) => {
    c.scale(2, 2);
    for (let i = 0; i < 4; i++) { c.fillStyle = ['#b5764c', '#ad6d44', '#bb7f54', '#a96a42'][i]; c.fillRect(0, i * 64, 1024, 64); }
    for (let i = 0; i < 420; i++) {
      c.strokeStyle = pick(['rgba(80,45,18,.13)', 'rgba(222,160,112,.13)']);
      c.lineWidth = 0.3 + Math.random() * 1.3;
      const y = Math.random() * 256;
      c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(340, y + 6, 680, y - 6, 1024, y); c.stroke();
    }
    for (const y of [64, 128, 192]) { c.fillStyle = 'rgba(50,25,10,.5)'; c.fillRect(0, y, 1024, 1.5); } // boards
    for (let i = 0; i < 120; i++) { // scratches, dents and oil stains round the vise
      const x = 512 + (Math.random() - 0.5) * (Math.random() < 0.6 ? 260 : 1000), y = Math.random() * 256;
      c.strokeStyle = pick(['rgba(50,28,12,.35)', 'rgba(225,175,130,.2)']); c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 24); c.stroke();
    }
    for (let i = 0; i < 7; i++) { const x = 400 + Math.random() * 260, y = 60 + Math.random() * 170, r = 8 + Math.random() * 26; const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(45,25,12,.3)'); q.addColorStop(1, 'rgba(45,25,12,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  });
  const D = BENCH.depth, front = WALL_Z + D;
  box(g, 3.9, 0.04, D, new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.58 }), 0, TOP - 0.02, WALL_Z + D / 2);
  const body = mat(0x7d5233), face = mat(0x9a6a42), brass = metal(0xb9a06b);
  box(fixed, 3.8, 0.84, D - 0.1, body, 0, 0.42, WALL_Z + D / 2 - 0.03);
  for (let i = 0; i < 8; i++) {
    const x = -1.64 + i * 0.469;
    for (const [y, h] of [[0.79, 0.11], [0.655, 0.13], [0.48, 0.19]]) {
      box(fixed, 0.44, h, 0.016, face, x, y, front - 0.072);
      rod(fixed, 0.011, 0.008, 0.018, 10, brass, x, y, front - 0.057);
    }
  }
  // Front edge, rounded and rubbed pale by years of sleeves
  rod(fixed, 0.02, 0.02, 3.9, 12, mat(0xc98c5e, { roughness: 0.5, flatShading: false }), 0, TOP - 0.02, front, 'x');

  // Worn cutting mat under the vise
  const matTex = canvasTexture(1024, 768, (c) => {
    c.fillStyle = '#2b5a5c'; c.fillRect(0, 0, 1024, 768);
    c.lineWidth = 1.5;
    for (let i = 0; i <= 42; i++) { c.strokeStyle = i % 5 ? 'rgba(220,235,215,.13)' : 'rgba(230,240,220,.34)'; c.beginPath(); c.moveTo(20 + i * 23.4, 20); c.lineTo(20 + i * 23.4, 748); c.stroke(); if (i <= 31) { c.beginPath(); c.moveTo(20, 20 + i * 23.4); c.lineTo(1004, 20 + i * 23.4); c.stroke(); } }
    for (let i = 0; i < 150; i++) { const x = Math.random() * 1024, y = Math.random() * 768; c.strokeStyle = pick(['rgba(10,30,30,.4)', 'rgba(200,225,215,.22)']); c.lineWidth = 0.6 + Math.random(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 130, y + (Math.random() - 0.5) * 60); c.stroke(); }
  });
  const sheet = add(g, new THREE.PlaneGeometry(0.46, 0.345), new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.82 }), 0, TOP + 0.0012, -1.435);
  sheet.rotation.x = -Math.PI / 2; sheet.castShadow = false;
  // Soft pools of shade under everything that stands here
  const at = VISE_POS;
  contactShadows(g, [[at.x + 0.0296, TOP + 0.0016, at.z + 0.036, 0.19, 0.24], [0, TOP + 0.0006, -1.435, 0.52, 0.41], [1.62, TOP + 0.001, WALL_Z + 0.1, 0.42, 0.3], [-0.46, TOP + 0.001, WALL_Z + 0.09, 0.14, 0.14], [0.334, TOP + 0.001, -1.65, 0.36, 0.16], [-0.162, TOP + 0.0017, -1.31, 0.23, 0.17], [-0.27, TOP + 0.001, WALL_Z + 0.13, 0.2, 0.2], [0, TOP + 0.0005, WALL_Z + 0.03, 4.4, 0.16]]);
  contactShadows(g, [[0, 2.2, WALL_Z + 0.004, 4.6, 0.3], [0, TOP + 0.05, WALL_Z + 0.004, 4.6, 0.22]], { wall: true });

  // Order slips pinned on a cork strip, an oil bottle, a tin of pencils' neighbour: a spool of ring wire
  box(fixed, 0.46, 0.1, 0.008, mat(0xb98d5e, { roughness: 1 }), -0.78, 1.14, WALL_Z + 0.006);
  for (let i = 0; i < 5; i++) { box(fixed, 0.062, 0.08, 0.001, mat([0xfdf3cf, 0xf6dfa0, 0xe9efe4][i % 3]), -0.95 + i * 0.086, 1.125 - (i % 2) * 0.012, WALL_Z + 0.012, false).rotation.z = (i % 3 - 1) * 0.07; add(fixed, new THREE.SphereGeometry(0.0045, 8, 6), mat([0xb8433b, 0x2f8577][i % 2]), -0.95 + i * 0.086, 1.155, WALL_Z + 0.014, false); }
  cyl(fixed, 0.018, 0.02, 0.062, 16, mat(0xd9a93c, { roughness: 0.35, flatShading: false }), -0.58, TOP + 0.031, WALL_Z + 0.11); cyl(fixed, 0.002, 0.009, 0.05, 10, mat(0xa83c3a), -0.58, TOP + 0.087, WALL_Z + 0.11);
  // Late sun through the skylight bars, lying across the bench
  const bars = canvasTexture(512, 256, (c) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, 512, 256); c.filter = 'blur(3px)'; c.setTransform(1, 0, -0.55, 1, 90, 0);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) { c.fillStyle = `rgba(255,206,140,${0.85 - Math.abs(i - 2.5) * 0.13})`; c.fillRect(20 + i * 76, 14 + k * 80, 60, 64); }
  });
  const glow = new THREE.MeshBasicMaterial({ map: bars, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const [x, w] of [[0.72, 0.85], [-0.78, 0.8]]) { const m = add(g, new THREE.PlaneGeometry(w, 0.42), glow, x, TOP + 0.0009, -1.39, false); m.rotation.x = -Math.PI / 2; }
  // Parts drawers
  const drawers = [], pulls = [];
  box(fixed, 0.3, 0.24, 0.14, mat(0x474e54), 1.62, TOP + 0.12, WALL_Z + 0.08);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const p = [1.508 + c * 0.056, TOP + 0.03 + r * 0.045, WALL_Z + 0.15];
    drawers.push({ p, s: [0.05, 0.038, 0.012], c: pick([0xcfd8d6, 0xe3d2a4, 0xc79f68]) });
    pulls.push({ p: [p[0], p[1] - 0.008, p[2] + 0.008], s: [0.014, 0.005, 0.006], c: 0x3a3f44 });
  }
  instanced(g, unitBox, plain, [...drawers, ...pulls]);
  // Pencil mug
  cyl(fixed, 0.037, 0.034, 0.09, 14, mat(0x35678f), -0.46, TOP + 0.045, WALL_Z + 0.09);
  [0xd9a93c, 0xb8433b, 0x3c8a68].forEach((c, i) => { cyl(fixed, 0.0036, 0.0036, 0.17, 6, mat(c), -0.47 + i * 0.011, TOP + 0.1, WALL_Z + 0.09).rotation.z = 0.16 - i * 0.16; });

  // Task lamp on a weighted foot, arched over the vise from the left rear
  const shell = { color: 0x1d5a52, roughness: 0.42, flatShading: true }, teal = mat(shell.color, { roughness: 0.42 }), gold = metal(0xd9a441, 0.3);
  const lampAt = new THREE.Vector3(-0.3, TOP, WALL_Z + 0.13);
  cyl(fixed, 0.056, 0.068, 0.02, 8, teal, lampAt.x, TOP + 0.01, lampAt.z); cyl(fixed, 0.014, 0.02, 0.02, 6, gold, lampAt.x, TOP + 0.03, lampAt.z);
  const pipe = (a, b, r = 0.0085) => { const m = cyl(fixed, r, r, a.distanceTo(b), 6, teal, ...a.clone().add(b).multiplyScalar(0.5)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); };
  const e1 = new THREE.Vector3(-0.38, TOP + 0.19, lampAt.z + 0.01), e2 = new THREE.Vector3(-0.24, TOP + 0.305, lampAt.z + 0.06);
  pipe(lampAt.clone().setY(TOP + 0.03), e1); pipe(e1, e2);
  for (const e of [e1, e2]) rod(fixed, 0.018, 0.018, 0.026, 8, gold, ...e);
  const shade = new THREE.Group(); shade.position.set(e2.x + 0.02, e2.y - 0.012, e2.z + 0.016); shade.rotation.set(0.02, 0, 0.3); g.add(shade);
  const lathe = (p, m) => add(shade, new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), 8), m);
  lathe([[0.001, 0.056], [0.026, 0.05], [0.032, 0.014], [0.07, -0.022], [0.08, -0.05]], teal);
  lathe([[0.077, -0.05], [0.066, -0.022], [0.028, 0.012]], new THREE.MeshBasicMaterial({ color: 0xf5c75c, side: THREE.DoubleSide })).castShadow = false; // lit inside
  add(shade, new THREE.IcosahedronGeometry(0.027, 1), new THREE.MeshBasicMaterial({ color: 0xfff6d0 }), 0, -0.018, 0, false);

  // Shallow pressed-steel trays: one either side of the vise for shavings, one for parts
  const tin = metal(0x9ca2a7, 0.42);
  const tray = (x, z, w, d) => {
    box(fixed, w, 0.0015, d, tin, x, TOP + 0.0015, z);
    for (const s of [-1, 1]) { box(fixed, 0.0015, 0.011, d, tin, x + (s * w) / 2, TOP + 0.006, z); box(fixed, w, 0.011, 0.0015, tin, x, TOP + 0.006, z + (s * d) / 2); }
  };
  tray(0.15, -1.36, 0.11, 0.15);
  // Felt-lined tray for the key and its blank, corners cut off
  const oct = (w, d, c) => [[-w + c, -d], [w - c, -d], [w, -d + c], [w, d - c], [w - c, d], [-w + c, d], [-w, d - c], [-w, -d + c]];
  const lip = mat(0x1f6660, { roughness: 0.5 });
  slab(fixed, oct(0.088, 0.058, 0.016), 0.012, lip, { plane: 'xz', bevel: 0.0015, at: [-0.162, TOP + 0.0075, -1.31], holes: [oct(0.08, 0.05, 0.013)] });
  slab(fixed, oct(0.084, 0.054, 0.014), 0.0025, mat(0x174a48, { roughness: 1 }), { plane: 'xz', bevel: 0.0003, at: [-0.162, TOP + 0.0027, -1.31] });

  // File stand: a stepped block, handles in the sockets and blades up
  const rx = 0.235, pitch = 0.033, slots = 7, block = mat(0xa9683f, { roughness: 0.6 }), dark = mat(0x4a2818);
  const mid = rx + ((slots - 1) * pitch) / 2, sw = slots * pitch + 0.02;
  box(fixed, sw, 0.012, 0.062, block, mid, TOP + 0.006, -1.66);
  for (const [dz, h] of [[-0.026, 0.062], [0.026, 0.046]]) slab(fixed, [[-sw / 2, 0], [sw / 2, 0], [sw / 2, h - 0.006], [sw / 2 - 0.006, h], [-sw / 2 + 0.006, h], [-sw / 2, h - 0.006]], 0.01, block, { bevel: 0.0012, at: [mid, TOP, -1.66 + dz] });
  for (let i = 0; i <= slots; i++) box(fixed, 0.006, 0.046, 0.044, block, rx + (i - 0.5) * pitch, TOP + 0.023, -1.66);
  box(fixed, sw - 0.012, 0.002, 0.044, dark, mid, TOP + 0.013, -1.66, false);
  const rack = (i) => ({ p: new THREE.Vector3(rx + i * pitch, TOP + (i === 2 ? 0.193 : 0.203), -1.66), r: new THREE.Euler(Math.PI / 2, 0, 0) });
  const homes = {
    worn: rack(0), tri: rack(1), needle: rack(2), flat: rack(3), half: rack(4), premium: rack(5), coarse: rack(6), rotary: { p: new THREE.Vector3(0.66, TOP, -1.5), r: new THREE.Euler(0, 0, 0) },
    chisel: { p: new THREE.Vector3(-0.29, TOP + 0.0095, -1.41), r: new THREE.Euler(0, 0.12, 0) },
    brush: { p: new THREE.Vector3(-0.355, TOP + 0.0085, -1.4), r: new THREE.Euler(0, 0.05, Math.PI / 2) },
    hammer: { p: new THREE.Vector3(-0.56, TOP + 0.0095, -1.32), r: new THREE.Euler(0, 0.25, 0) },
  };
  return { homes, blankSpot: { p: new THREE.Vector3(-0.174, TOP + 0.005, -1.305), r: new THREE.Euler(-Math.PI / 2, 0, 0.1) } };
}

// ---------- counter ----------
function glassCounter(g, fixed) {
  const frame = mat(0x7a4630, { roughness: 0.5 }), trim = metal(0xd2a044, 0.28);
  const W = COUNTER.width, D = COUNTER.depth, z = COUNTER.z;
  box(fixed, W - 0.1, 0.1, D - 0.08, mat(0x2e1c15), 0, 0.05, z);
  box(fixed, W, 0.05, D, frame, 0, 0.125, z);
  for (const x of [-W / 2 + 0.02, W / 2 - 0.02]) for (const dz of [-D / 2 + 0.02, D / 2 - 0.02]) box(fixed, 0.044, 0.85, 0.044, trim, x, 0.56, z + dz);
  for (const dz of [-D / 2 + 0.018, D / 2 - 0.018]) { box(fixed, W, 0.034, 0.036, frame, 0, 0.967, z + dz); box(fixed, W, 0.011, 0.038, trim, 0, 0.989, z + dz); }
  for (const x of [-W / 2 + 0.018, W / 2 - 0.018]) box(fixed, 0.036, 0.045, D, frame, x, 0.972, z);
  box(fixed, W - 0.08, 0.82, 0.02, mat(0xe6d9bd), 0, 0.55, z - D / 2 + 0.04);
  box(g, W - 0.07, 0.008, D - 0.07, clear(0xcfe9e4, 0.24), 0, 0.99, z, false).receiveShadow = false;
  box(g, W - 0.08, 0.8, 0.006, clear(0xcfe9e4, 0.16), 0, 0.55, z + D / 2 - 0.016, false);
  const glass = clear(0xbfe0da, 0.35), rim = clear(0x6fb3a6, 0.75); // you see the thickness as a green edge
  for (const dz of [-1, 1]) box(g, W - 0.07, 0.008, 0.003, rim, 0, 0.9905, z + dz * (D / 2 - 0.036), false);
  for (const y of [0.42, 0.7]) box(g, W - 0.1, 0.008, D - 0.14, glass, 0, y, z + 0.02, false);

  // Padlocks in little trays, key-ring cards behind
  const trays = [], locks = [], shackles = [], cards = [];
  for (const [y, rows] of [[0.152, 3], [0.426, 3], [0.706, 2]]) for (let r = 0; r < rows; r++) for (let i = 0; i < 28; i++) {
    const x = -1.19 + i * 0.088, zz = z + 0.21 - r * 0.12;
    if (Math.random() < 0.06) continue;
    trays.push({ p: [x, y + 0.008, zz], s: [0.066, 0.016, 0.08], c: pick([0x3a3f45, 0xd8d3c6, 0x4b2e23]) });
    if ((i + r) % 4 === 3) { cards.push({ p: [x, y + 0.045, zz], s: [0.045, 0.065, 0.006], r: [-0.25, 0, 0], c: pick([0xb8433b, 0xd9a93c, 0x3c8a68, 0x35678f, 0xe4dccb]) }); continue; }
    const big = 0.8 + ((i * 7 + r * 3) % 5) * 0.1;
    locks.push({ p: [x, y + 0.032, zz], s: [0.038 * big, 0.03 * big, 0.015], r: [-0.3, 0, 0], c: pick([0xd9a441, 0xd9a441, 0xe0b04e, 0xc0c6ca, 0xb98a3a, 0xaab1b6]) });
    shackles.push({ p: [x, y + 0.045 * big + 0.002, zz - 0.005], r: [-0.3, 0, 0], s: big });
  }
  instanced(g, unitBox, plain, [...trays, ...cards], false);
  instanced(g, unitBox, new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.7 }), locks, false);
  instanced(g, new THREE.TorusGeometry(0.0125, 0.0028, 6, 10, Math.PI), metal(0xc4cacf), shackles, false);

  sign(g, 0.34, 0.2, [['KEYS CUT', 0.3], ['BY HAND', 0.3, '#3b2a20']], {}, -0.85, 0.68, z + D / 2 + 0.006).rotation.z = 0.1;
  sign(g, 0.34, 0.2, [['LOCKS & KEYS', 0.28], ['WHILE-U-WAIT', 0.24, '#3b2a20']], {}, 0.85, 0.6, z + D / 2 + 0.006).rotation.z = -0.1;

  // On top, as you see them from behind: +x is on your left
  const y = 0.994;
  cyl(g, 0.065, 0.056, 0.1, 18, clear(0xf3f0e6, 0.35), -0.86, y + 0.05, z + 0.12, false);
  const caps = [];
  for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, r = Math.random() * 0.046; caps.push({ p: [-0.86 + Math.cos(a) * r, y + 0.01 + Math.random() * 0.05, z + 0.12 + Math.sin(a) * r], s: [0.013, 0.015, 0.006], r: [a, r * 90, a * 2], c: pick([0xb8433b, 0xd9a93c, 0x35678f, 0xd07b38, 0x3c8a68]) }); }
  instanced(g, unitBox, plain, caps, false);
  cyl(fixed, 0.042, 0.045, 0.01, 18, mat(0x2e1c15), -0.5, y + 0.005, z + 0.14);
  add(fixed, new THREE.SphereGeometry(0.038, 16, 8, 0, 6.3, 0, 1.57), smoothMetal(0xc9ad6b, 0.25), -0.5, y + 0.01, z + 0.14);
  cyl(fixed, 0.006, 0.006, 0.014, 8, smoothMetal(0xc9ad6b), -0.5, y + 0.052, z + 0.14);
  // Key-ring spinner
  cyl(fixed, 0.085, 0.09, 0.018, 20, mat(0x8f2f31), 1.08, y + 0.009, z);
  cyl(fixed, 0.007, 0.007, 0.44, 8, smoothMetal(0xc4cacf), 1.08, y + 0.22, z);
  const rings = [];
  for (let t = 0; t < 4; t++) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + t * 0.3; rings.push({ p: [1.08 + Math.cos(a) * 0.082, y + 0.4 - t * 0.1, z + Math.sin(a) * 0.082], r: [0, -a, 0], s: [0.008, 0.055, 0.032], c: pick([0xb8433b, 0xd9a93c, 0x3c8a68, 0x35678f, 0xe4dccb, 0x8c5a86]) }); }
  instanced(g, unitBox, plain, rings);

  // Cash register, keys towards you
  const reg = new THREE.Group();
  reg.position.set(0.62, y, z + 0.02); reg.rotation.y = Math.PI + 0.12;
  fixed.add(reg);
  const cream = mat(0xd8cbb0, { roughness: 0.6 }), dark = mat(0x3a3430);
  box(reg, 0.3, 0.075, 0.3, mat(0x6b4b38), 0, 0.0375, 0);
  box(reg, 0.27, 0.05, 0.004, mat(0x7d5a43), 0, 0.038, 0.152);
  rod(reg, 0.007, 0.007, 0.008, 10, smoothMetal(0xc4cacf), 0, 0.038, 0.157);
  slab(reg, [[-0.13, 0.075], [0.14, 0.075], [0.14, 0.095], [0.0, 0.17], [-0.13, 0.17]], 0.27, cream, { plane: 'zy', bevel: 0.006 });
  const btn = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) btn.push([-0.07 + c * 0.03, r]);
  const tilt = Math.atan2(0.075, 0.14);
  for (const [bx, r] of btn) box(reg, 0.021, 0.008, 0.019, bx > 0.04 ? mat(0xa83c3a) : mat(0xf1ead8), bx, 0.108 + r * 0.0155, 0.121 - r * 0.029, false).rotation.x = tilt;
  box(reg, 0.17, 0.06, 0.03, dark, -0.02, 0.2, -0.085);
  const show = sign(g, 0.15, 0.042, [['OPEN', 0.9]], { bg: '#16241d', fg: '#8ff0b2' }, 0, 0, 0);
  reg.updateMatrixWorld(true);
  show.position.copy(reg.localToWorld(new THREE.Vector3(-0.02, 0.2, -0.0685))); show.quaternion.copy(reg.quaternion); show.userData.keep = true;
  box(reg, 0.055, 0.001, 0.06, mat(0xfffdf5), 0.09, 0.172, -0.06, false); // receipt

  // Order slips on a spike, and a little notepad
  cyl(fixed, 0.03, 0.03, 0.006, 16, mat(0x2e1c15), 0.36, y + 0.003, z - 0.1);
  cyl(fixed, 0.0013, 0.0013, 0.1, 5, metal(0xc4cacf), 0.36, y + 0.05, z - 0.1);
  for (let i = 0; i < 6; i++) box(fixed, 0.06, 0.0006, 0.085, mat([0xfffdf5, 0xf8e7a8][i % 2]), 0.36, y + 0.012 + i * 0.005, z - 0.1, false).rotation.set(0.03 * (i % 3 - 1), i * 0.5, 0.05 * (i % 2));

  // The supplier's catalog on a clipboard, lying towards you
  const clip = new THREE.Group();
  clip.position.set(-0.27, y + 0.003, z - 0.12); clip.rotation.y = Math.PI - 0.2;
  g.add(clip);
  box(clip, 0.17, 0.004, 0.24, mat(0x8a5c38), 0, 0, 0);
  const page = sign(clip, 0.15, 0.2, [['KEYSMITH', 0.12], ['SUPPLY', 0.12], ['CATALOG', 0.09, '#3b2a20'], [' ', 0.06], ['tools - blanks - machines', 0.05, '#3b2a20']], { bg: '#fff9e8' }, 0, 0.003, 0.01);
  page.rotation.x = -Math.PI / 2;
  box(clip, 0.07, 0.01, 0.024, metal(0xc4cacf), 0, 0.005, -0.108);
  add(clip, new THREE.BoxGeometry(0.26, 0.08, 0.32), unseen, 0, 0.02, 0, false);
  clip.userData.live = true;

  contactShadows(g, [[0.62, y + 0.0008, z + 0.02, 0.44, 0.44], [-0.27, y + 0.0008, z - 0.12, 0.25, 0.32], [1.08, y + 0.0008, z, 0.28, 0.28], [-0.86, y + 0.0008, z + 0.12, 0.2, 0.2], [0.36, y + 0.0008, z - 0.1, 0.14, 0.16]]);
  contactShadows(g, [[0, 0.004, z, W + 0.5, D + 0.5], [0, 0.004, WALL_Z + 0.4, 4.6, 1.1]]);
  // Felt pad where keys change hands
  box(fixed, 0.16, 0.003, 0.11, mat(0x2f5f55, { roughness: 1 }), 0, y + 0.0015, z - 0.1);
  return { catalog: clip, pad: new THREE.Vector3(0, y + 0.0045, z - 0.1) };
}

function sidePanels(g, fixed) {
  // Blue pegboard on the right (from the customer's side), dark one on the left
  for (const [s, color, hex] of [[1, '#3f6f9f', 0x2d4f70], [-1, '#54463c', 0x3a2d25]]) {
    const p = new THREE.Group();
    p.position.set(s * 2.0, 0, -0.45);
    p.rotation.y = (-s * Math.PI) / 2;
    g.add(p);
    box(p, 2.7, 2.5, 0.06, mat(hex), 0, 1.25, -0.04, false);
    pegboard(p, 2.64, 2.3, color, 0, 1.3, 0).castShadow = false;
    const packs = [], art = [], hooks = [];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 16; c++) {
      if (Math.random() < 0.1) continue;
      const x = -1.2 + c * 0.16, y = 2.2 - r * 0.2, d = 0.02 + Math.random() * 0.04;
      packs.push({ p: [x, y, d / 2 + 0.012], s: [0.088, 0.135, d], c: pick([0xf0e7d3, 0xe3d3b2, 0xd6e0de]) });
      art.push({ p: [x, y - 0.018, d + 0.014], s: [0.036, 0.056, 0.008], c: pick([0xbfa878, 0xa83c3a, 0x3c8a68, 0xd07b38, 0x8c5a86, 0x3a3f45]) });
      art.push({ p: [x, y + 0.05, d + 0.012], s: [0.088, 0.022, 0.003], c: s > 0 ? 0xa83c3a : 0x2f8577 });
      hooks.push({ p: [x, y + 0.064, 0.045], r: [Math.PI / 2, 0, 0] });
    }
    instanced(p, unitBox, plain, packs, false);
    instanced(p, unitBox, plain, art, false);
    instanced(p, new THREE.CylinderGeometry(0.0022, 0.0022, 0.09, 5), metal(0xb9bec2), hooks, false);
  }
}

function mall(fixed) {
  // Simple warm storefronts behind the customer
  const back = new THREE.Group();
  back.position.set(0, 0, 8);
  back.rotation.y = Math.PI;
  fixed.add(back);
  box(back, 16, 3.3, 0.2, mat(0xe2c9a2), 0, 1.65, -0.1, false); box(back, 16, 0.16, 0.5, mat(0xf3e6cc), 0, 3.3, 0.1, false);
  // Glass roof: blue sky behind a white lattice
  const sky = canvasTexture(1024, 320, (c) => {
    const q = c.createLinearGradient(0, 0, 0, 320); q?.addColorStop(0, '#5aa9dc'); q?.addColorStop(1, '#cfe8f2'); c.fillStyle = q; c.fillRect(0, 0, 1024, 320);
    for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(Math.random() * 1024, 60 + Math.random() * 200, 50 + Math.random() * 60, 12 + Math.random() * 14, 0, 0, 7); c.fill(); }
    c.strokeStyle = '#f6efe2';
    for (let i = -12; i <= 12; i++) { c.lineWidth = 7; c.beginPath(); c.moveTo(512 + i * 52, 320); c.lineTo(512 + i * 120, 0); c.stroke(); }
    for (let k = 0; k < 5; k++) { c.lineWidth = 9 - k; const y = 320 * (k / 5) ** 1.3 + 8; c.beginPath(); c.moveTo(0, y + 26); c.quadraticCurveTo(512, y - 26, 1024, y + 26); c.stroke(); }
  });
  add(back, new THREE.PlaneGeometry(16, 4), new THREE.MeshBasicMaterial({ map: sky }), 0, 5.3, 0.2, false).userData.keep = true;
  for (const x of [-3.6, 0, 3.6]) { // key banners, between the shops
    box(back, 0.5, 1.15, 0.015, new THREE.MeshBasicMaterial({ color: 0xb04a44 }), x, 2.75, 0.5, false); rod(back, 0.018, 0.018, 0.6, 6, mat(0xd2a044), x, 3.34, 0.5, 'x');
    add(back, new THREE.TorusGeometry(0.09, 0.03, 6, 8), mat(0xe8bd5a), x, 2.96, 0.515, false); box(back, 0.045, 0.42, 0.02, mat(0xe8bd5a), x, 2.66, 0.515, false); box(back, 0.1, 0.045, 0.02, mat(0xe8bd5a), x + 0.05, 2.5, 0.515, false);
  }
  for (const [x, z, c] of [[-1.5, 2.2, 0xc0605a], [-2.1, 1.7, 0xe3ddcf], [2.7, 2, 0x3f7f78]]) { // distant shoppers
    cyl(back, 0.09, 0.13, 0.72, 6, mat(0x3c4a5c), x, 0.36, z, false); cyl(back, 0.13, 0.17, 0.56, 6, mat(c), x, 0.98, z, false); add(back, new THREE.IcosahedronGeometry(0.12, 1), mat(0xa8714c), x, 1.42, z, false);
  }
  const shops = [['SHOES', '#3f7f78', 0xffdca0], ['COFFEE', '#8f4a2c', 0xffc98a], ['TOYS', '#a8812c', 0xffe2b0], ['BOOKS', '#6d3f55', 0xffd7a0]];
  shops.forEach(([name, bg, glow], i) => {
    const x = -5.4 + i * 3.6;
    box(back, 3, 2.3, 0.1, new THREE.MeshBasicMaterial({ color: new THREE.Color(glow).multiplyScalar(0.62) }), x, 1.25, 0.02, false);
    sign(back, 2.6, 0.5, [[name, 0.8]], { bg, fg: '#fff1d0' }, x, 2.75, 0.08);
    for (const dx of [-1.5, 0, 1.5]) box(back, 0.07, 2.4, 0.1, mat(0x5b3a28), x + dx, 1.2, 0.06, false);
    for (let k = 0; k < 4; k++) box(back, 0.35, 0.3 + (k % 3) * 0.25, 0.1, mat([0x9c5a3c, 0x547d78, 0xc08a45][(k + i) % 3]), x - 1.05 + k * 0.7, 0.3, 0.1, false);
  });
  for (const x of [-2.2, 2.2]) {
    box(fixed, 0.9, 0.5, 0.5, mat(0xe6dccb), x, 0.25, 5);
    for (let i = 0; i < 9; i++) add(fixed, new THREE.IcosahedronGeometry(0.13 + (i % 3) * 0.03, 0), mat([0x6f9f3f, 0x5b8a3a, 0x86b14a][i % 3]), x - 0.34 + (i % 5) * 0.17, 0.56 + (i % 3) * 0.1, 5 + ((i * 7) % 5 - 2) * 0.06, false);
  }
}

// Either side of the booth, seen from the concourse: a cream wall with a dark skirting, and lit shop windows
function neighbours(fixed) {
  const z = WALL_Z - 0.5, wall = mat(0xd9bf95), trim = mat(0x6a4630);
  box(fixed, 20, 4.6, 0.1, wall, 0, 2.3, z, false); box(fixed, 20, 0.28, 0.14, trim, 0, 0.14, z + 0.02, false); box(fixed, 20, 0.5, 0.3, mat(0xefe0c2), 0, 4.1, z + 0.1, false);
  for (const s of [-1, 1]) {
    const x = s * 4.1;
    box(fixed, 2.9, 2.35, 0.06, new THREE.MeshBasicMaterial({ color: 0xc99a5c }), x, 1.45, z + 0.06, false);
    for (const d of [-1.45, -0.5, 0.5, 1.45]) box(fixed, 0.08, 2.45, 0.1, trim, x + d, 1.45, z + 0.09, false);
    box(fixed, 3, 0.08, 0.1, trim, x, 2.66, z + 0.09, false); box(fixed, 2.9, 0.05, 0.12, mat(0x8a5c38), x, 1.25, z + 0.08, false);
    for (let i = 0; i < 10; i++) box(fixed, 0.16 + (i % 3) * 0.05, 0.2 + ((i * 7) % 4) * 0.09, 0.05, mat([0x9c5a3c, 0x547d78, 0xe0c48e, 0x7d4a2b][i % 4]), x - 1.2 + (i % 5) * 0.58, i < 5 ? 0.55 : 1.48, z + 0.1, false);
    sign(fixed, 2.9, 0.42, [[s > 0 ? 'SHOE REPAIR' : 'BOOKS & CARDS', 0.75]], { bg: s > 0 ? '#1f5a5c' : '#6b3b2a', fg: '#ffe7b8' }, x, 3.0, z + 0.1).castShadow = false;
    cyl(fixed, 0.2, 0.2, 4.2, 20, mat(0xe9d8b6, { flatShading: false }), s * 2.45, 2.1, z + 0.3, false);
  }
}

function header(fixed) {
  const tube = new THREE.MeshBasicMaterial({ color: 0xfff1d2 });
  for (const x of [-0.9, 0.9]) {
    box(fixed, 1.3, 0.05, 0.3, mat(0xe9dfca), x, 3.06, -0.3, false);
    box(fixed, 1.2, 0.02, 0.2, tube, x, 3.03, -0.3, false);
  }
  box(fixed, 4.1, 0.42, 0.12, mat(0x7d2426), 0, 2.78, 1.1, false);
  sign(fixed, 3.9, 0.36, [['THE KEY TO SUCCESS', 0.8]], { bg: '#8f2a2c', fg: '#ffe2a0', border: '#d9b366' }, 0, 2.78, 1.165).castShadow = false;
  for (const x of [-2, 2]) cyl(fixed, 0.03, 0.03, 2.95, 12, mat(0xefe6d2, { flatShading: false }), x, 1.47, 1.1);
}
