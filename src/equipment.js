// What stands on the bench. Tools and machines appear here the moment they are owned.
import * as THREE from '../vendor/three.module.js';
import { makeVise, WORK_Y } from './vise.js';
import { makeFile, makeChisel, makeHammer, makeBrush } from './tools.js';
import { MODELS, makeRotary, makeAssistHead } from './machines.js';
import { contactShadows } from './build.js';
import { KEY, MM, BENCH } from './dims.js';
import { VISE_POS } from './apartment.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TOP = BENCH.top;
const MACHINES = {
  maglamp: [0.135, -1.69, 0], caliper: [0.37, -1.27, 0.1], jig: [0.53, -1.29, -0.12], rotary: [0.67, -1.52, 0], assist: [0.86, -1.55, 0],
  duplicator: [1.17, -1.53, 0], mpress: [-0.76, -1.6, 0], polisher: [-1.06, -1.55, 0], deburr: [-1.38, -1.55, 0],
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
    this.homes = { ...homes, rotary: { p: V(0.67, TOP + 0.026, -1.565), r: new THREE.Euler(0.16, 0, 0) }, assist: { p: V(0.86, TOP + 0.109, -1.67), r: new THREE.Euler() } };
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
      m.group.position.set(x, TOP, z); m.group.rotation.y = yaw;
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
  // Bounds of a machine in metres, for framing it
  boxOf(id) { const b = new THREE.Box3().setFromObject(this.machines[id].group); return b; }
}
