// The magnifier: a second, tiny view of the spot being worked, without the tool in the way. It draws only the
// blank, its marks, the filings and the jaws (layer 2), a handful of draw calls, and reuses the shadows already made.
import * as THREE from '../vendor/three.module.js';
import { HIDE_FROM_LENS } from './see.js';

const cam = new THREE.PerspectiveCamera();
cam.layers.set(HIDE_FROM_LENS);
const at = new THREE.Vector3();
// What makes it round: everything outside the circle is marked as nearer than any thing could be, so nothing gets drawn
// there and the room behind stays as it is. Inside it, a plain backdrop.
const hole = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
{ const s = new THREE.Shape([[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]].map(([x, y]) => new THREE.Vector2(x, y))); s.holes.push(new THREE.Path().absarc(0, 0, 1, 0, Math.PI * 2, true));
  const mask = new THREE.Mesh(new THREE.ShapeGeometry(s, 48), new THREE.MeshBasicMaterial({ colorWrite: false })), pane = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0x2c3437, depthWrite: false, depthTest: false }));
  mask.position.z = -0.0001; pane.position.z = -0.5; pane.renderOrder = 1; hole.add(mask, pane); }

export const inLens = (o) => { o.traverse((c) => c.layers.enable(HIDE_FROM_LENS)); return o; };

// focus: world point. el: the round rim on the page. power: times larger than the main view.
export function drawLens(renderer, scene, rig, focus, el, power) {
  const r = el.getBoundingClientRect(), d = el.clientLeft * 0.5, w = r.width - 2 * d, s = rig.now;
  if (!w) return;
  const height = (rig.viewHeight() * (w / innerHeight)) / power, dist = 0.25, tan = height / 2 / dist;
  const lift = s.lift, skew = s.skew * 0.6; // from a little more head-on than the main view
  cam.fov = (Math.atan(tan) * 360) / Math.PI; cam.aspect = 1; cam.near = 0.05; cam.far = 1;
  cam.position.copy(at.copy(focus)); cam.position.x -= skew * dist; cam.position.y += lift * dist; cam.position.z += dist;
  cam.rotation.set(0, 0, 0);
  cam.setViewOffset(1000, 1000, (skew * 500) / tan, (lift * 500) / tan, 1000, 1000);
  cam.updateMatrixWorld();
  const bg = scene.background, auto = renderer.shadowMap.autoUpdate, wipe = renderer.autoClear, x = r.left + d, y = innerHeight - r.bottom + d;
  scene.background = null; renderer.shadowMap.autoUpdate = renderer.autoClear = false;
  renderer.setScissorTest(true); renderer.setScissor(x, y, w, w); renderer.setViewport(x, y, w, w);
  renderer.clearDepth(); renderer.render(hole, flat); renderer.render(scene, cam);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  scene.background = bg; renderer.shadowMap.autoUpdate = auto; renderer.autoClear = wipe;
}
