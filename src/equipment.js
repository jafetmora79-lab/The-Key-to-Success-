// What stands on the bench. Tools and machines appear here the moment they are owned.
import * as THREE from '../vendor/three.module.js';
import { makeVise, WORK_Y } from './vise.js';
import { makeFile, makeChisel, makeHammer, makeBrush } from './tools.js';
import { MODELS, makeRotary, makeAssistHead } from './machines.js';
import { contactShadows } from './build.js';
import { KEY, MM, BENCH } from './dims.js';
import { tremble } from './life.js';
import { VISE_POS } from './apartment.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TOP = BENCH.top;
const MACHINES = {
  maglamp: [0.135, -1.69, 0], caliper: [-0.76, -1.22, 0.1], jig: [-0.78, -1.4, 0.3], rotary: [1.27, -1.34, 0], assist: [1.84, -1.5, 0],
  duplicator: [1.5, -1.5, 0], mpress: [-0.98, -1.62, 0], polisher: [-1.25, -1.55, 0], deburr: [-1.53, -1.55, 0],
};
const FILES = { worn: 'worn', tri: 'tri', needle: 'needle', flat: 'flat', half: 'half', premium: 'premium', coarse: 'premium' };

export class Equipment {
  constructor(scene, homes) {
    this.world = new THREE.Group(); // in metres
    scene.add(this.world);
    // Hands-on space: key units, origin at the shoulder of the clamped blank
    this.work = new THREE.Group();
    this.work.scale.setScalar(KEY);
    this.work.position.copy(VISE_POS).y += WORK_Y * MM;
    scene.add(this.work);
    this.homes = { ...homes, rotary: { p: V(1.27, TOP + 0.026, -1.385), r: new THREE.Euler(0.16, 0, 0) }, assist: { p: V(1.84, TOP + 0.109, -1.62), r: new THREE.Euler() } };
    this.tools = {};
    this.machines = {};
    this.#tool('chisel', makeChisel());
    this.#tool('hammer', makeHammer());
    this.#tool('brush', makeBrush());
  }
  #tool(id, obj) {
    const home = this.homes[id];
    obj.scale.setScalar(MM);
    obj.position.copy(home.p); obj.rotation.copy(home.r);
    this.world.add(obj);
    this.tools[id] = { obj, home };
  }
  // Bring the bench in line with what the player owns
  sync(state) {
    const has = (id) => state.tools.includes(id);
    for (const [id, from] of Object.entries(FILES)) if (has(from) && !this.tools[id]) this.#tool(id, makeFile(id));
    for (const [id, [x, z, yaw]] of Object.entries(MACHINES)) {
      if (!has(id) || this.machines[id]) continue;
      const m = (this.machines[id] = MODELS[id]());
      m.group.scale.setScalar(MM);
      m.group.position.set(x, TOP, z); m.group.rotation.y = yaw; m.still = m.group.position.clone();
      this.world.add(m.group);
      const b = new THREE.Box3().setFromObject(m.group), w = b.max.x - b.min.x, d = b.max.z - b.min.z;
      contactShadows(this.world, [[(b.min.x + b.max.x) / 2, TOP + 0.001, (b.min.z + b.max.z) / 2, w * 1.25 + 0.02, d * 1.25 + 0.02]]);
      if (id === 'rotary') this.#tool('rotary', makeRotary());
      if (id === 'assist') this.#tool('assist', makeAssistHead());
    }
    const precision = has('vise2');
    if (!this.vise || this.precision !== precision) {
      this.vise?.group.removeFromParent();
      this.precision = precision;
      this.vise = makeVise({ precision });
      this.vise.group.scale.setScalar(MM);
      this.vise.group.position.copy(VISE_POS);
      this.world.add(this.vise.group);
    }
  }
  // What moves by itself. now: { working, tool, pressed, depth, calm }
  update(dt, t, now) {
    for (const m of Object.values(this.machines)) {
      m.life?.(dt, t, now); if (!m.wheel) continue;
      // Anything with a wheel shakes on its feet for as long as the wheel turns
      const a = m.wheel.rotation.x, v = dt ? Math.min(1, Math.abs(a - (m.was ?? a)) / dt / 42) : 0; m.was = a;
      if (v > 0.02 && !now.calm) { m.shook = true; tremble(m.group, m.still, v, t); } else if (m.shook) { m.shook = false; m.group.position.copy(m.still); }
    }
    const hot = now.pressed ? 1 : 0; this.spin = (this.spin || 0) + (hot - (this.spin || 0)) * Math.min(1, dt * (hot ? 12 : 3));
    const burr = this.tools.rotary?.obj.userData.spin; if (burr && now.tool === 'rotary') burr.rotation.z += dt * 70 * this.spin;
  }
  // Bounds of a machine in metres, for framing it
  boxOf(id) { const b = new THREE.Box3().setFromObject(this.machines[id].group); return b; }
}
