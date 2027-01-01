// Warm reflections for the metal, baked from a tiny room of light panels.
import * as THREE from '../vendor/three.module.js';

export function environment(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x8f8272);
  const panel = (color, k, w, h, p) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  panel(0xfff0d8, 7, 5, 1.6, [0, 5, 1]);
  panel(0xffdfb0, 4, 1.6, 4, [-5, 1.5, 3]);
  panel(0xfff4e6, 3, 3, 1.2, [4, 2, 4]);
  panel(0x8fb4bc, 1.2, 4, 3, [5, 0, -4]);
  panel(0x3a2a1e, 1, 12, 12, [0, -4, 0]);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(room, 0.03).texture;
  pm.dispose();
  return tex;
}
