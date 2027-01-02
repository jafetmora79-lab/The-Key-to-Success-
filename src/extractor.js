// The shavings extractor. It stands on the shelf under the bench; its hose comes out under the rail, round the front edge
// and along the top to the vise. While you file, the motor runs, the nozzle leans in and the filings go up the hose.
import * as THREE from '../vendor/three.module.js';
import { box, cyl, rod, add, mat, metal, painted, bake } from './build.js';
import { BENCH } from './dims.js';
import { damp } from './rig.js';

const V = (...a) => new THREE.Vector3(...a), TOP = BENCH.top, SEGS = 56;
export const VAC_R = 0.013, VAC_HOSE = [[0.15, 0.61, -1.43], [0.153, 0.68, -1.41], [0.165, 0.735, -1.33], [0.18, 0.75, -1.22], [0.19, 0.765, -1.13], [0.195, 0.83, -1.09], [0.193, 0.91, -1.09], [0.187, 0.95, -1.125], [0.172, 0.945, -1.19], [0.145, 0.938, -1.26], [0.122, 0.935, -1.32]];
// How far each point of the hose goes along with the nozzle. Everything up to the bench's front edge stays put.
const FOLLOW = [0, 0, 0, 0, 0, 0, 0, 0.1, 0.38, 0.74, 1];
// Nozzle poses: where the hose ends, and which way the mouth looks
export const POSES = {
  parked: { p: V(0.122, 0.935, -1.32), d: V(-0.08, -0.1, -1) },
  work: { p: V(0.082, 1.003, -1.468), d: V(-1, -0.14, 0.2) },     // just past the tip of the key, behind the file
  sweep: { p: V(0.062, 1.006, -1.468), d: V(-1, -0.25, 0.42) },   // along behind the blade, once the file is out of the way
};
const live = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.live = true; p.add(g); return g; };
const DOWN = V(0, -1, 0);

export function extractor(o) {
  const c = painted(0x6a5a30), steel = metal(0x6d7276, 0.45, { rust: 0.1 }), dark = mat(0x1d1f21), z = BENCH.back + 0.37;
  const can = live(o, 0.15, 0, z), b = new THREE.Group(); can.add(b);
  cyl(b, 0.095, 0.1, 0.3, 12, c, 0, 0.385, 0); cyl(b, 0.07, 0.095, 0.06, 12, steel, 0, 0.565, 0); for (const y of [0.26, 0.51]) cyl(b, 0.101, 0.101, 0.012, 12, steel, 0, y, 0); cyl(b, 0.02, 0.022, 0.03, 8, dark, 0, 0.605, 0);
  for (const s of [-1, 1]) box(b, 0.014, 0.05, 0.02, steel, s * 0.1, 0.51, 0); // latches
  rod(b, 0.05, 0.05, 0.02, 18, steel, 0, 0.38, 0.096); rod(b, 0.041, 0.041, 0.022, 18, mat(0x0d0e0f), 0, 0.38, 0.0965); // sight glass
  rod(b, 0.02, 0.02, 0.012, 14, mat(0xcfc7ae), 0.052, 0.47, 0.083).rotation.z = 0; bake(b);
  const needle = live(can, 0.052, 0.47, 0.0905); box(needle, 0.0025, 0.017, 0.001, mat(0xa83c28), 0, 0.006, 0, false);
  const lamp = add(can, new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1d3a1d }), -0.05, 0.47, 0.088, false);
  // Filings going round behind the glass
  const swirl = live(can, 0, 0.38, 0.1085), flake = new THREE.MeshBasicMaterial({ color: 0xd9b366 }), flakes = Array.from({ length: 12 }, (_, i) => add(swirl, new THREE.BoxGeometry(0.0045, 0.0045, 0.001), flake, 0, -0.03 + (i % 3) * 0.004, 0, false));
  // Hose: the same tube as at rest, bent again whenever the nozzle has moved
  const at = VAC_HOSE.map((q) => V(...q)), tube = () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at), SEGS, VAC_R, 7), hose = add(live(o), tube(), dark, 0, 0, 0); hose.frustumCulled = false; for (const m of [hose, ...flakes]) m.userData.keep = true; // moved one by one: not to be merged
  const nozzle = live(o); cyl(nozzle, 0.0145, 0.0145, 0.012, 12, steel, 0, -0.002, 0); cyl(nozzle, 0.008, 0.0135, 0.026, 12, mat(0xa83c28), 0, -0.02, 0).rotation.x = Math.PI; cyl(nozzle, 0.0078, 0.0115, 0.02, 12, steel, 0, -0.043, 0); cyl(nozzle, 0.0098, 0.0098, 0.001, 12, mat(0x050506), 0, -0.0532, 0, false);
  const p = POSES.parked.p.clone(), d = POSES.parked.d.clone().normalize(), want = V(0, 0, 0), look = V(0, 0, 0), side = V(0, 0, 0), mouth = V(0, 0, 0);
  let speed = 0, lumps = [], due = 0, still = false, phase = 0;
  const lay = () => {
    const off = side.copy(p).sub(POSES.parked.p); at.forEach((q, i) => q.fromArray(VAC_HOSE[i]).addScaledVector(off, FOLLOW[i]));
    if (speed > 0.05) for (const i of [6, 7, 8, 9]) { at[i].y += Math.sin(phase * 31 + i * 2.1) * 0.0011 * speed; at[i].x += Math.sin(phase * 23 + i) * 0.0009 * speed; } // it shivers with the flow
    const g = tube(), P = g.attributes.position, N = g.attributes.normal;
    for (const l of lumps) for (let i = 0; i <= SEGS; i++) { const k = Math.max(0, 1 - Math.abs(i / SEGS - l) * 15); if (k) for (let j = 0; j <= 7; j++) { const n = i * 8 + j, r = 0.0062 * k * k * (3 - 2 * k); P.setXYZ(n, P.getX(n) + N.getX(n) * r, P.getY(n) + N.getY(n) * r, P.getZ(n) + N.getZ(n) * r); } }
    hose.geometry.dispose(); hose.geometry = g;
    nozzle.position.copy(p); nozzle.quaternion.setFromUnitVectors(DOWN, d);
  };
  lay();
  return {
    get speed() { return speed; },
    // World position of the mouth, and how hard it pulls
    mouth: () => o.localToWorld(mouth.copy(p).addScaledVector(d, 0.055)),
    swallow(n) { due = Math.min(3, due + n * 0.12); },
    // mode: 'off', 'work' or 'sweep'
    run(dt, mode, calm = false) {
      const on = mode !== 'off'; phase += dt; speed = damp(speed, on ? 1 : 0, on ? 5 : 1.8, dt); if (!on && speed < 0.004) speed = 0;
      const to = POSES[on ? mode : 'parked']; want.copy(to.p); look.copy(to.d);
      if (mode === 'sweep') { want.x += Math.sin(phase * 4.6) * 0.02; want.z += Math.cos(phase * 9) * 0.003; } else if (mode === 'work' && !calm) { want.x += Math.sin(phase * 1.7) * 0.004; look.z += Math.sin(phase * 2.3) * 0.12; }
      look.normalize(); for (const a of ['x', 'y', 'z']) { p[a] = damp(p[a], want[a], 7, dt); d[a] = damp(d[a], look[a], 7, dt); } d.normalize();
      const shake = calm ? 0 : speed; can.position.set(0.15 + Math.sin(phase * 97) * 0.0009 * shake, Math.abs(Math.sin(phase * 71)) * 0.0011 * shake, z); can.rotation.z = Math.sin(phase * 83) * 0.004 * shake;
      needle.rotation.z = 1.9 - speed * (2.7 + (calm ? 0 : Math.sin(phase * 29) * 0.18)); lamp.material.color.set(on ? 0x6dff5a : 0x1d3a1d);
      flakes.forEach((f, i) => { const r = 0.012 + (i * 7 % 5) * 0.0055, a = phase * (9 + i % 4) + i * 2.4, k = speed; f.position.set(Math.cos(a) * r * k + (i - 5.5) * 0.0045 * (1 - k), Math.sin(a) * r * k - (0.033 - (i % 3) * 0.004) * (1 - k), 0); f.rotation.z = a * k; });
      // What was swallowed travels down the hose as little lumps
      if (due >= 1 && (!lumps.length || lumps.at(-1) < 0.86)) { due--; lumps.push(1); } lumps = lumps.map((l) => l - dt * 1.5).filter((l) => l > -0.06);
      const quiet = !speed && !lumps.length && p.distanceTo(POSES.parked.p) < 0.0004; if (quiet && still) return; still = quiet; lay();
    },
  };
}
