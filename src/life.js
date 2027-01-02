// Small mechanical habits: lamps that blink, drawers that slide, things that shake while they run.
import * as THREE from '../vendor/three.module.js';
import { box, add } from './build.js';
import { damp } from './rig.js';

export const live = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.live = true; p.add(g); return g; };
// A lamp of its own, so it can change colour. rule(t) says whether it is lit
export function lamp(parent, size, x, y, z, color, rule, off = 0x14200f) {
  const m = new THREE.MeshBasicMaterial({ color: off }), o = add(live(parent, x, y, z), new THREE.BoxGeometry(...size), m, 0, 0, 0, false); let was;
  return (t) => { const on = !!rule(t); if (on !== was) { was = on; m.color.set(on ? color : off); } return o; };
}
// Traffic: an irregular blink, the same every time for the same lamp
export const chatter = (seed, rate = 7) => (t) => { const n = Math.floor(t * rate + seed * 3.7); return Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453 % 1 > 0.1; };
// One drawer that stands in for a whole chest of them: it waits unseen, and slides out where it is called.
// size [out, high, wide] along x; front(g) dresses it
export function drawer(parent, [d, h, w], paint, front) {
  const g = live(parent), dark = box(live(parent), 0.002, h, w, new THREE.MeshBasicMaterial({ color: 0x050505 }), 0, 0, 0, false), hole = dark.parent; front(g);
  for (const s of [-1, 1]) box(g, d, h * 0.7, 0.004, paint, -d / 2, -h * 0.1, s * (w / 2 - 0.006)); box(g, d, 0.004, w - 0.01, paint, -d / 2, -h * 0.42, 0); box(g, 0.004, h * 0.7, w - 0.01, paint, -d, -h * 0.1, 0);
  let t = 9, x0 = 0; g.visible = hole.visible = false;
  return { call(x, y, z) { if (t < 1.5) return; t = 0; x0 = x; g.position.set(x, y, z); hole.position.set(x + 0.0016, y, z); }, run(dt) { t += dt; const on = t < 1.5; g.visible = hole.visible = on; if (on) { const k = t < 0.3 ? t / 0.3 : t < 1 ? 1 : 1 - (t - 1) / 0.5; g.position.x = x0 + 0.003 + d * 0.72 * k * k * (3 - 2 * k); } } };
}
// A running machine trembles on its feet. still: where it stands
export function tremble(group, still, speed, t, much = 0.0004) { group.position.set(still.x + Math.sin(t * 113) * much * speed, still.y + Math.abs(Math.sin(t * 89)) * much * 0.7 * speed, still.z + Math.sin(t * 101 + 1) * much * speed); }
export const follow = damp;
