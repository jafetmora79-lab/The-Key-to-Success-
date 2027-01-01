// Small portraits of real models, for buttons and lists: what you see on the belt is the tool you will be holding.
// Drawn once into an off-screen picture with the game's own renderer, then kept.
import * as THREE from '../vendor/three.module.js';

const done = new Map(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, 0.001, 200);
const key = new THREE.DirectionalLight(0xffe2b8, 3.6), fill = new THREE.DirectionalLight(0x9fbcf0, 1.3);
key.position.set(-1.2, 2.2, 1.8); fill.position.set(2, 0.6, 1);
scene.add(new THREE.HemisphereLight(0xc9d6ea, 0x57493a, 1.9), key, fill);
let renderer = null;
export const setRenderer = (r, env) => { renderer = r; scene.environment = env; scene.environmentIntensity = 0.9; };

// make(): a fresh Object3D. yaw/pitch: where it is seen from. roll: turned in the picture, for long thin things.
export function shot(id, make, { w = 96, h = 56, yaw = 0.5, pitch = 0.45, roll = 0, pad = 1.06 } = {}) {
  const k = `${id}/${w}x${h}`;
  if (done.has(k)) return done.get(k);
  if (!renderer) return '';
  const obj = make(), holder = new THREE.Group(); holder.add(obj); holder.rotation.z = roll; scene.add(holder); holder.updateMatrixWorld(true);
  const b = new THREE.Box3();
  obj.traverse((o) => { if (o.isMesh && o.visible && o.material.visible !== false) b.expandByObject(o); });
  const c = b.getCenter(new THREE.Vector3()), dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch, yaw, 0, 'YXZ')).invert(), v = new THREE.Vector3(), tan = Math.tan((cam.fov * Math.PI) / 360); let d = 0;
  for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(c).applyQuaternion(q); d = Math.max(d, v.z + (pad * Math.abs(v.x)) / (tan * (w / h)), v.z + (pad * Math.abs(v.y)) / tan); }
  cam.aspect = w / h; cam.near = d / 50; cam.far = d * 10; cam.position.copy(c).addScaledVector(dir, d); cam.rotation.set(-pitch, yaw, 0, 'YXZ'); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType }), data = new Uint8Array(w * h * 4), bg = renderer.getClearAlpha(), was = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.setClearAlpha(0); renderer.clear(); renderer.render(scene, cam);
  renderer.readRenderTargetPixels(rt, 0, 0, w, h, data); renderer.setRenderTarget(null); renderer.setClearAlpha(bg); renderer.shadowMap.autoUpdate = was; rt.dispose(); holder.removeFromParent();
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // linear light to screen, upside down, with a dark outline
    const i = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4, a = data[i + 3];
    if (a > 90) { for (let n = 0; n < 3; n++) img.data[o + n] = 255 * Math.min(1, (data[i + n] / 255) * 1.25) ** (1 / 2.2); img.data[o + 3] = 255; } else {
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx, Y = h - 1 - y + dy; return X >= 0 && X < w && Y >= 0 && Y < h && data[(Y * w + X) * 4 + 3] > 90; });
      if (near) img.data.set([8, 9, 10, 255], o);
    }
  }
  g.putImageData(img, 0, 0);
  const url = cv.toDataURL(); done.set(k, url); return url;
}
