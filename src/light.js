// Warm reflections for the metal, baked from a tiny room of light panels.
import * as THREE from '../vendor/three.module.js';

export function environment(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x9a958d);
  const panel = (color, k, w, h, p) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  panel(0xfff8ee, 8, 5, 1.4, [0, 5, 1]);
  panel(0xffffff, 5, 0.7, 4, [-2.5, 4, 3]); // a tall window strip: the bright line that runs along edges
  panel(0xffe6c0, 3.5, 1.6, 4, [-5, 1.5, 3]);
  panel(0xf4f8ff, 3, 3, 1.2, [4, 2, 4]);
  panel(0x86aab4, 1.1, 4, 3, [5, 0, -4]);
  panel(0xf6f6f4, 1.15, 5, 3, [3, -2.2, 4]); // light from the counter side, so upright faces are never dull
  panel(0x4a4038, 1, 12, 12, [0, -4, 0]);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(room, 0.03).texture;
  pm.dispose();
  return tex;
}
