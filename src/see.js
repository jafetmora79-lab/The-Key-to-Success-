// Seeing past the tool in your hand: its material thins out softly, only around the point where it touches
// the metal. The tool stays one solid object everywhere else, and keeps writing depth, so nothing needs sorting.
import * as THREE from '../vendor/three.module.js';

const u = { uSeeAt: { value: new THREE.Vector2(-9999, 0) }, uSeeR: { value: new THREE.Vector2(1, 1) }, uSee: { value: 0 } };
const patched = new Map();
function thin(material) {
  if (!patched.has(material)) {
    const m = material.clone();
    m.transparent = true; m.depthWrite = true;
    m.onBeforeCompile = (s) => {
      material.onBeforeCompile(s);
      Object.assign(s.uniforms, u);
      s.fragmentShader = `uniform vec2 uSeeAt; uniform vec2 uSeeR; uniform float uSee;\n${s.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.a *= mix(1.0, mix(0.34, 1.0, smoothstep(0.3, 1.0, length((gl_FragCoord.xy - uSeeAt) / uSeeR))), uSee);`);
    };
    m.customProgramCacheKey = () => `see${material.customProgramCacheKey()}`;
    patched.set(material, m);
  }
  return patched.get(material);
}
export const HIDE_FROM_LENS = 2; // the magnifier only draws objects on this layer
export function seeThrough(obj) {
  obj.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.material = thin(o.material); o.renderOrder = 2; } });
  return obj;
}

const p = new THREE.Vector3();
export const see = {
  enabled: true, want: 0,
  // point: world position of the contact. rx, ry: how far the thinning reaches, in metres.
  at(point, rx, ry = rx, amount = 1) { p.copy(point); this.rx = rx; this.ry = ry; this.want = this.enabled ? amount : 0; },
  update(dt, renderer, rig) {
    u.uSee.value += (this.want - u.uSee.value) * (1 - Math.exp(-dt * 9));
    this.want = 0; // whoever is working asks again every frame
    if (u.uSee.value < 0.01) return;
    const { width, height } = renderer.domElement, q = p.clone().project(rig.camera), px = height / rig.viewHeight();
    u.uSeeAt.value.set((q.x + 1) * width / 2, (q.y + 1) * height / 2);
    u.uSeeR.value.set(this.rx * px, this.ry * px);
  },
};
