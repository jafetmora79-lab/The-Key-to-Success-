// The desk as the main menu sees it: a ring of real keys with the tag of 4B, a file, a photograph, a few shavings,
// and the night coming in through a blind. Everything here exists only while the menu is up.
import * as THREE from '../vendor/three.module.js';
import { box, add, metal, mat, canvasTexture } from './build.js';
import { Key } from './keys.js';
import { typeById } from './keytypes.js';
import { cutProfile } from './profile.js';
import { makeFile } from './tools.js';
import { KEY, MM, BENCH } from './dims.js';

const TOP = BENCH.top;

// Somebody on the stairs, in the rain, in front of a red door. Drawn dot by dot.
function photograph(c, w, h) {
  const px = (col, x, y, a, b) => { c.fillStyle = col; c.fillRect(x, y, a, b); };
  px('#d9cfb4', 0, 0, w, h); px('#0b2730', 4, 4, w - 8, h - 8);
  for (const [r, col] of [[34, '#11414a'], [26, '#1a5a62'], [18, '#267378'], [11, '#37918f']]) for (let y = 5; y < h - 5; y++) for (let x = 5; x < 66; x++) if (Math.hypot(x - 46, (y - 34) * 0.9) < r + ((x * 7 + y * 13) % 5)) px(col, x, y, 1, 1); // haze round the lamp
  for (let i = 0; i < 46; i++) px('#7cc4bf', 5 + ((i * 29) % (w - 12)), 5 + ((i * 41) % (h - 18)), 1, 4 + (i % 4)); // rain
  px('#3a0d0c', 66, 12, 24, 40); px('#8f1f1a', 68, 14, 20, 38); px('#c5372b', 70, 16, 7, 34); px('#c5372b', 79, 16, 7, 34); px('#ffe9c4', 71, 18, 14, 4); // the door and its lamp
  for (let i = 0; i < 8; i++) { const r = Math.min(50, w - 54 - i * 7); px('#06141a', 50 + i * 7, 66 - i * 4, r, 20); px('#2c6b70', 50 + i * 7, 65 - i * 4, r, 1); } // stairs
  for (let i = 0; i < 14; i++) px('#02070a', 50 + i * 3.6, 48 - i * 2, 4, 2); // the rail
  px('#03080b', 37, 30, 17, 36); px('#03080b', 34, 36, 23, 32); px('#03080b', 41, 20, 9, 12); px('#03080b', 36, 19, 19, 3); px('#03080b', 40, 14, 11, 6); // coat, head, hat
  px('#7d2a22', 55, 37, 1, 26); px('#7d2a22', 50, 23, 1, 7); px('#1d5a5e', 34, 38, 1, 24); // light on the edges of them
  px('#d9cfb4', 0, h - 4, w, 4); px('#d9cfb4', w - 4, 0, 4, h);
}
const tagFace = (c, w, h) => { c.fillStyle = '#a8231b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { c.fillStyle = i % 4 ? '#93190f' : '#c33b2c'; c.fillRect((i * 31) % w, (i * 17) % h, 2, 1); } c.fillStyle = '#f4e6c8'; c.font = `${h * 0.74}px Stencil, Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('4B', w * 0.58, h * 0.55); };

export function makeMenuScene(scene) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const at = (x, z, yaw = 0, y = 0) => { const o = new THREE.Group(); o.position.set(x, TOP + y, z); o.rotation.y = yaw; g.add(o); return o; };

  // Photograph
  const shot = at(0.375, -1.235, 0.2, 0.001); shot.scale.setScalar(1.5); // everything here is a good half larger than life, to read from where you sit
  const print = add(shot, new THREE.PlaneGeometry(0.14, 0.106), new THREE.MeshStandardMaterial({ map: canvasTexture(106, 80, photograph), roughness: 0.6 }), 0, 0.0016, 0, false); print.rotation.x = -Math.PI / 2; print.receiveShadow = true;
  box(shot, 0.14, 0.0014, 0.106, mat(0xb9ae92), 0, 0.0007, 0);

  // Keys on their ring, fanned out towards you
  const ring = at(0.405, -1.165, 0, 0.006); ring.scale.setScalar(1.62); const S = KEY * 1.42, R = 0.0235, wire = metal(0xb9bec2, 0.25);
  const loop = add(ring, new THREE.TorusGeometry(R, 0.0013, 6, 28), wire, 0, 0.006, 0); loop.rotation.set(-Math.PI / 2 + 0.2, 0.06, 0);
  const inner = add(ring, new THREE.TorusGeometry(R * 0.985, 0.0012, 6, 28), wire, 0.0006, 0.0078, 0.0004); inner.rotation.copy(loop.rotation);
  [['bell', -2.3, 'satinBrass', [1.1, 0.5, 1.3, 0.8, 0.9], 0], ['larch', -1.62, 'nickel', [0.6, 1.2, 0.7, 1.3, 0.8], 0.0036], ['bell', -0.93, 'agedBrass', [0.7, 1.3, 0.6, 1.1, 1.2], 0.0072]].forEach(([id, a, finish, cuts, lift]) => {
    const type = typeById(id), k = new Key(type, cutProfile(type, type.cuts.map((_, i) => cuts[i % cuts.length])), { finish });
    // The ring runs through the key's own hole; from there it lies out along `a`
    const arm = new THREE.Group(); arm.position.set(Math.cos(a) * R, lift + 0.001, -Math.sin(a) * R); arm.rotation.set(0, a, 0); ring.add(arm);
    k.scale.setScalar(S); k.rotation.x = -Math.PI / 2; k.position.set(-type.hole.x * S, 0, (type.hole.y ?? 1.5) * S); k.traverse((o) => { o.castShadow = true; }); arm.add(k);
  });
  // The tag of 4B, on the same ring
  const tag = new THREE.Group(); tag.position.set(R * 0.72, 0.0075, 0.014); tag.rotation.y = -0.5; ring.add(tag);
  const shape = new THREE.Shape(); { const w = 0.062, h = 0.029, r = 0.008; shape.moveTo(-0.006, -h / 2 + r); shape.lineTo(-0.006, h / 2 - r); shape.lineTo(0.002, h / 2); shape.lineTo(w - r, h / 2); shape.lineTo(w, h / 2 - r); shape.lineTo(w, -h / 2 + r); shape.lineTo(w - r, -h / 2); shape.lineTo(0.002, -h / 2); const hole = new THREE.Path(); hole.absarc(0.003, 0, 0.0038, 0, Math.PI * 2, true); shape.holes.push(hole); }
  const body = add(tag, new THREE.ExtrudeGeometry(shape, { depth: 0.003, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 1, curveSegments: 6 }), new THREE.MeshStandardMaterial({ color: 0xa8231b, roughness: 0.42, flatShading: true }), 0, 0, 0); body.rotation.x = -Math.PI / 2;
  const face = add(tag, new THREE.PlaneGeometry(0.048, 0.025), new THREE.MeshStandardMaterial({ map: canvasTexture(96, 50, tagFace), roughness: 0.42 }), 0.0345, 0.00405, 0, false); face.rotation.x = -Math.PI / 2; face.receiveShadow = true;

  // The worn file, and what it took off
  const file = makeFile('worn'); file.scale.set(MM * 2.6, MM * 1.8, MM * 1.25); file.position.set(0.645, TOP + 0.018, -1.19); file.rotation.y = 0.5; g.add(file); file.traverse((o) => { o.castShadow = true; });
  const curl = new THREE.TorusGeometry(0.0042, 0.0007, 4, 9, 4.2), chips = new THREE.InstancedMesh(curl, new THREE.MeshStandardMaterial({ color: 0xd8c79a, metalness: 0.6, roughness: 0.35, flatShading: true }), 26), o = new THREE.Object3D();
  for (let i = 0; i < 26; i++) { const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, q = Math.abs(Math.sin(i * 78.233) * 12543.123) % 1; o.position.set(0.53 + r * 0.12 + (i % 5 ? 0 : 0.05), TOP + 0.0012, -1.14 + q * 0.1); o.rotation.set(-Math.PI / 2 + (q - 0.5) * 0.7, (r - 0.5) * 0.7, i * 1.7); const s = 0.6 + ((i * 7) % 5) * 0.3; o.scale.set(s, s, s * 1.5); o.updateMatrix(); chips.setMatrixAt(i, o.matrix); }
  chips.castShadow = chips.receiveShadow = true; g.add(chips);

  // A blind nobody ever sees, only the stripes it lays across the desk
  const slat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), blind = new THREE.Group(); g.add(blind);
  for (let i = 0; i < 12; i++) box(blind, 1.5, 0.026, 0.004, slat, 0, 0.05 * i, 0);

  return {
    group: g, blind,
    get on() { return g.visible; },
    show(on) { g.visible = on; },
    // Cars pass, and now and then the sky does something: how bright the window is, 0.8 to 1.7
    outside(t, calm) { if (calm) return 1; const car = Math.max(0, Math.sin(t * 0.37)) ** 14 * 0.45, far = Math.sin(t * 0.051 + 1) > 0.985 ? 0.5 * Math.max(0, Math.sin(t * 31)) : 0; return 0.94 + Math.sin(t * 1.3) * 0.03 + car + far; },
  };
}

// What the tube shows behind the menu: a key in four corners
export function emblem(q, w, h) {
  q.fillStyle = '#04160a'; q.fillRect(0, 0, w, h); q.fillStyle = '#062b12'; for (let y = 0; y < h; y += 12) q.fillRect(0, y, w, 5);
  const u = w / 40, bit = (x, y, a, b) => q.fillRect(x * u, h / 2 + y * u, a * u, b * u); q.fillStyle = '#8dffa4';
  for (const sx of [0, 1]) for (const sy of [0, 1]) { bit(sx ? 32 : 5, sy ? 8 : -9, 3, 1); bit(sx ? 34 : 5, sy ? 6 : -9, 1, 3); }
  bit(10, -4, 5, 1); bit(10, 3, 5, 1); bit(8, -2, 1, 4); bit(9, -3, 1, 6); bit(15, -3, 1, 6); bit(16, -2, 1, 4); bit(10, -3, 5, 1); bit(10, 2, 5, 1); bit(9, -2, 2, 4); bit(14, -2, 2, 4);
  bit(17, -1, 14, 2); bit(25, 1, 2, 2); bit(28, 1, 1, 1); bit(29, 1, 2, 3);
}
