// Hand files, chisel and the two-tier press. All in key units.
import * as THREE from '../vendor/three.module.js';
import { box, cyl, add, mat, metal, canvasTexture } from './build.js';
import { FILE_TOOL } from './profile.js';

const WOODS = [0xc98d55, 0xe2bd83, 0xb97a42, 0xd6a468];
const steel = 0x6b7076;

const teeth = canvasTexture(64, 64, (g) => {
  g.fillStyle = '#8b9097'; g.fillRect(0, 0, 64, 64);
  g.lineWidth = 3;
  for (let i = -64; i < 128; i += 8) {
    g.strokeStyle = '#4c5158'; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 40, 64); g.stroke();
    g.strokeStyle = '#a9afb6'; g.beginPath(); g.moveTo(i + 3, 0); g.lineTo(i + 43, 64); g.stroke();
  }
});
teeth.wrapS = teeth.wrapT = THREE.RepeatWrapping;
teeth.repeat.set(0.8, 1.4);
const teethMat = new THREE.MeshStandardMaterial({ map: teeth, metalness: 0.55, roughness: 0.5, flatShading: true });

// Turned wooden handle with a silver collar, pointing along +z from z=0.
function handle(parent, wood, scale = 1) {
  const g = new THREE.Group();
  const collar = cyl(g, 0.62, 0.7, 1.1, 12, metal(0xd5dade, 0.28), 0, 0, 0.55);
  collar.rotation.x = Math.PI / 2;
  const lip = cyl(g, 0.74, 0.74, 0.22, 12, metal(0xe4e8eb, 0.28), 0, 0, 1.05);
  lip.rotation.x = Math.PI / 2;
  const pts = [[0.66, 0], [0.84, 0.7], [0.98, 2.4], [0.98, 3.8], [0.86, 4.9], [0.55, 5.5], [0, 5.7]].map(([r, y]) => new THREE.Vector2(r, y));
  const h = add(g, new THREE.LatheGeometry(pts, 12), mat(wood, { roughness: 0.65, side: THREE.DoubleSide }), 0, 0, 1.1);
  h.rotation.x = Math.PI / 2;
  g.scale.setScalar(scale);
  parent.add(g);
  return g;
}

// Extrude a cross-section along z, tapering towards the tip (-z).
function bar(points, length, tip) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, steps: 4 });
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, 0.0 + p.getZ(i) / (length * 0.5));
    const k = tip + (1 - tip) * t;
    p.setX(i, p.getX(i) * k);
    p.setY(i, p.getY(i) * k);
  }
  geo.computeVertexNormals();
  return geo;
}

// kind 'notch' is the working file: its cross-section is exactly the shape it cuts.
export function makeFile(kind = 'notch', wood = 0) {
  const g = new THREE.Group();
  const len = 11.5;
  let pts;
  if (kind === 'notch') {
    const f = FILE_TOOL.flat / 2, w = 0.82, top = (w - f) * FILE_TOOL.slope;
    pts = [[-f, 0], [f, 0], [w, top], [w - 0.12, top + 0.14], [0.12 - w, top + 0.14], [-w, top]];
  } else if (kind === 'flat') pts = [[-1, 0], [1, 0], [1, 0.32], [-1, 0.32]];
  else if (kind === 'half') pts = [[-0.9, 0], [0.9, 0], [0.6, 0.45], [0, 0.62], [-0.6, 0.45]];
  else pts = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * 6.283) * 0.42, 0.42 + Math.sin((i / 8) * 6.283) * 0.42]);
  // Centre of the toothed part sits at z=0; a working file keeps its full section along the stroke.
  const body = add(g, bar(pts, len, kind === 'notch' ? 0.8 : 0.5), teethMat, 0, 0, -len / 2);
  if (kind === 'notch') body.position.y = 0;
  const tang = box(g, 0.7, 0.42, 1.6, metal(steel), 0, 0.45, len / 2 + 0.7);
  tang.userData.noHit = true;
  const h = handle(g, WOODS[wood % 4]);
  h.position.set(0, 0.45, len / 2 + 1.2);
  return g;
}

// Tip at the origin, body towards +z.
export function makeChisel() {
  const g = new THREE.Group();
  const blade = add(g, new THREE.CylinderGeometry(0.34, 0.1, 1.6, 4), metal(0xc9ced3, 0.25), 0, 0, 0.8);
  blade.rotation.set(Math.PI / 2, Math.PI / 4, 0, 'XYZ');
  blade.scale.set(0.45, 1, 1.6);
  const shaft = cyl(g, 0.34, 0.34, 3.6, 8, metal(0x8c9298), 0, 0, 3.2);
  shaft.rotation.x = Math.PI / 2;
  handle(g, WOODS[2], 0.85).position.z = 4.8;
  return g;
}

export const WORK = new THREE.Vector3(0, 2.6, 0); // blank's shoulder
// The original sits a tier up and set back so that, from the work camera's 20 degree angle,
// both blades are equally far away and line up with no parallax.
export const WORK_PITCH = (20 * Math.PI) / 180;
export const ORIGINAL = new THREE.Vector3(0, WORK.y + 5, -5 * Math.tan(WORK_PITCH));

export function makePress() {
  const g = new THREE.Group();
  const paint = mat(0x3c7c78, { roughness: 0.55, metalness: 0.15 });
  const dark = mat(0x2b5450, { roughness: 0.6, metalness: 0.15 });
  const iron = metal(0x9aa0a5, 0.42);

  box(g, 20, 0.9, 8.4, paint, 2.2, 0.45, -0.3);
  box(g, 21, 0.35, 9.2, dark, 2.2, 0.17, -0.3);
  for (const x of [-6.8, 11.2]) for (const z of [-3.6, 3]) cyl(g, 0.42, 0.42, 0.3, 6, metal(0xc9a85c), x, 1, z);

  // Anvil under the blank's blade
  box(g, 10.4, 1.25, 1.9, iron, 5.3, 1.5, 0);
  box(g, 10, 0.5, 1.1, metal(0xb7bdc2, 0.35), 5.2, 2.35, 0);

  // Back column holds both bows; the original's blade is held out over the file's path
  box(g, 3.4, 9.6, 1.5, paint, -3.9, 5.5, -3.25);
  box(g, 3.8, 0.6, 1.9, dark, -3.9, 10.5, -3.25);
  box(g, 2.6, 2.6, 2.1, iron, -3.9, WORK.y + 1.5, -1.5);
  // Upper clip
  const clipZ = ORIGINAL.z;
  box(g, 2.2, 0.5, 2.6, iron, -4.4, ORIGINAL.y + 4.0, clipZ - 0.1);
  box(g, 1.5, 2.0, 0.4, iron, -4.9, ORIGINAL.y + 3.2, clipZ + 0.75);
  cyl(g, 0.5, 0.5, 0.5, 6, metal(0xc9a85c), -4.4, ORIGINAL.y + 4.5, clipZ);

  // Front arm, screw and T-handle
  box(g, 2.2, 4.6, 1.1, paint, -3.9, 3.1, 3.2);
  const screw = new THREE.Group();
  screw.position.set(-3.9, WORK.y + 1.5, 2.2);
  g.add(screw);
  const rod = cyl(screw, 0.42, 0.42, 4.6, 8, metal(0xc4cacf, 0.3), 0, 0, 1);
  rod.rotation.x = Math.PI / 2;
  const pad = cyl(screw, 1.1, 1.25, 0.5, 10, iron, 0, 0, -1.4);
  pad.rotation.x = Math.PI / 2;
  const bar2 = cyl(screw, 0.3, 0.3, 5, 8, metal(0xc4cacf, 0.3), 0, 0, 3.2);
  bar2.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) add(screw, new THREE.IcosahedronGeometry(0.62, 1), mat(0xc23b33, { roughness: 0.4 }), 2.5 * s, 0, 3.2);
  // Generous invisible hit area, for fingers
  const hit = box(screw, 7, 4, 4, new THREE.MeshBasicMaterial({ visible: false }), 0, 0, 3, false);

  // t: 0 open, 1 tight
  const setClamp = (t) => {
    screw.position.z = 3.5 - 1.3 * t;
    screw.rotation.z = -t * Math.PI * 4 - 0.5;
  };
  setClamp(0);
  return { group: g, setClamp, handle: hit };
}
