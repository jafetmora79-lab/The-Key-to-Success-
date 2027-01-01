// Reflections for the metal, baked from a tiny night room: lamp, window, screen.
import * as THREE from '../vendor/three.module.js';

export function environment(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x1b2027);
  const panel = (color, k, w, h, p) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  panel(0xffc27a, 7, 4, 1.5, [-1, 5, 1]);     // the lamp overhead
  panel(0xffe0b0, 5, 0.7, 4, [-3, 3.5, 3]);   // a tall bright strip: the line that runs along edges
  panel(0x7fa4d8, 2.6, 2, 3, [2, 2.5, -5]);   // the window
  panel(0x66ff88, 0.7, 2, 2, [5, 0.5, -1]);   // the tube
  panel(0xb7bfca, 1.3, 5, 3, [3, -1.6, 4.5]); // enough from the front that upright faces still read
  panel(0x15130f, 1, 12, 12, [0, -4, 0]);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(room, 0.03).texture;
  pm.dispose();
  return tex;
}
