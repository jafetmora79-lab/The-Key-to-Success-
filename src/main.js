import * as THREE from '../vendor/three.module.js';
import { makeBooth, VISE_POS } from './booth.js';
import { Customer, randomLook } from './customer.js';
import { Key } from './keys.js';
import { typeById } from './keytypes.js';
import { BLADE, cutProfile, randomDepths, scoreKey } from './profile.js';
import { KEY, MM, BENCH } from './dims.js';
import { ORIGINAL, WORK_Y, SKEW, LIFT } from './vise.js';
import { see } from './see.js';
import { inLens, drawLens } from './lens.js';
import { environment } from './light.js';
import { Rig, stepTweens, tween, flyTo, wait, easeOut } from './rig.js';
import { Shavings } from './shavings.js';
import { Placing, Clamping, Marking, Filing, Brushing, Inspecting, Workpiece } from './filing.js';
import { WheelWork, Duplicating } from './powered.js';
import { Equipment } from './equipment.js';
import * as eco from './economy.js';
import * as saves from './save.js';
import { initAudio, setMuted, sfx } from './audio.js';
import { ui } from './ui.js';

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const V = (x, y, z) => new THREE.Vector3(x, y, z), E = (x, y, z) => new THREE.Euler(x, y, z);
const K = KEY / MM, TOP = BENCH.top;
// Development only: ?dev on this computer. Nothing in the game itself leads here.
const DEV = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('dev');

// ---------- renderer ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  $('start').textContent = 'This browser can’t show 3D (WebGL is off)';
  throw err;
}
let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8a6a48);
scene.environment = environment(renderer);
scene.environmentIntensity = 0.8;
const camera = new THREE.PerspectiveCamera(45, 1, 0.03, 30);
scene.add(camera);
const rig = new Rig(camera);

scene.add(new THREE.HemisphereLight(0xfff6ea, 0x8d7660, 0.95));
const sun = new THREE.DirectionalLight(0xffe9cb, 2.7);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
sun.shadow.radius = 3.5; // soft edges
scene.add(sun, sun.target);
const lamp = new THREE.SpotLight(0xffd6a0, 0.2, 1.6, 0.85, 0.9, 2);
lamp.position.set(-0.19, TOP + 0.35, VISE_POS.z - 0.16);
lamp.target.position.copy(VISE_POS).add(V(0.02, 0.09, 0));
scene.add(lamp, lamp.target);
// One light follows the action, so close-ups get crisp shadows from the same small map.
function lightOn(center, size, from = [-1.1, 2.9, 1.9]) {
  sun.target.position.copy(center);
  sun.position.copy(center).add(V(...from));
  const c = sun.shadow.camera;
  c.left = c.bottom = -size; c.right = c.top = size;
  c.near = 0.5; c.far = 7;
  c.updateProjectionMatrix();
  sun.shadow.normalBias = size * 0.004;
  sun.shadow.bias = -0.0004;
}

// ---------- world ----------
let state = saves.load();
const booth = makeBooth(scene);
const gear = new Equipment(scene, booth.homes);
const { work, world } = gear;
const half = (BLADE.thickness / 2);
// Filings settle on the jaws, the vise bed, or the bench beside it
const shavings = new Shavings(work, {
  ground: (x, z) => (x > 0.2 && x < 19.5 && Math.abs(z) > half && Math.abs(z) < 8 ? 0.85 : x > 0.5 && x < 19 && z > -11 && z < 34 ? -8.3 : (TOP - VISE_POS.y - WORK_Y * MM) / KEY + 0.5),
  near: (b) => b.p[1] > 0,
});
const sparks = {}; // the same, one per powered machine
function dust(id, groundY) {
  return (sparks[id] ??= new Shavings(gear.machines[id].group, { size: 5, ground: () => groundY }));
}

function applyState() {
  gear.sync(state);
  inLens(gear.vise.group);
  for (const b of booth.boards) b.setStock(state.families.includes(b.type.id) ? state.stock[b.type.id] || 0 : null);
  lamp.intensity = eco.owns(state, 'maglamp') ? 0.5 : 0.2;
  ui.setMoney(state.money);
  $('open-catalog').classList.toggle('glow', eco.CATALOG.some((i) => !eco.owns(state, i.id) && i.price <= state.money) && !state.seen.catalog);
}
const persist = () => saves.save(state);
function applySettings() {
  const s = state.settings;
  see.enabled = !s.solid; rig.hand = s.left ? -1 : 1;
  document.body.classList.toggle('left', s.left);
  $('lens-toggle').setAttribute('aria-pressed', !s.noLens);
}

// ---------- cameras ----------
const view = (min, max, yaw, pitch, fov, light, pad) => ({ min, max, yaw, pitch, fov, light, pad });
const atWork = (x, y, z) => V(x, y, z).multiplyScalar(KEY).add(work.position);
const atBench = (x, y, z) => V(x, y, z).add(V(VISE_POS.x, TOP, VISE_POS.z));
const FRONTAL = [-1.3, 1.5, 2.9]; // at the wall, light comes from behind you so the shelf throws no long shadow
const TASK = [-1.5, 2.8, 1.5]; // the lamp end: shadows of hand and tool fall away from the notch
const precise = (x0, x1, y0, y1, pad) => ({ ...view(atWork(x0, y0, 0), atWork(x1, y1, 0), 0, 0, 14, 0.13, pad), skew: SKEW, lift: LIFT, still: true });
const STATIONS = {
  title: view(V(-1.25, 0.6, 0.9), V(1.25, 2.3, 0.9), 0.16, 0.06, 42, 2.6),
  counter: view(V(-0.36, 1.05, 1.5), V(0.36, 1.85, 1.5), Math.PI, 0.08, 40, 1.1),
  pad: view(V(-0.14, 0.99, 0.72), V(0.14, 1.0, 0.92), Math.PI, 0.95, 34, 0.5),
  wall: { ...view(V(-1.3, 1.22, -1.75), V(1.3, 2.13, -1.75), 0, 0, 44, 1.5), from: FRONTAL },
  bench: view(atBench(-0.25, -0.1, -0.12), atBench(0.25, 0.25, 0.14), -0.12, 0.32, 34, 0.5),
  vise: view(atBench(-0.06, 0.01, 0), atBench(0.1, 0.12, 0.13), -0.42, 0.3, 28, 0.3, 1.2),
  // Precision: the blade fills two thirds of the width, the original right above it
  work: { ...precise(-2.6, 11.8, -0.6, 8.7, 1), from: TASK },
  mark: { ...precise(-4.5, 15.5, -5.2, 8.6, 1), from: TASK },
  sweep: { ...precise(-6, 19, -6, 9, 1), from: TASK },
  // Workbench: step back from the same place to see the vise and the files around it
  around: view(atBench(-0.24, -0.08, -0.1), atBench(0.25, 0.23, 0.14), -0.12, 0.38, 32, 0.45),
};
function stationOf(b) {
  const pad = 0.025;
  return { ...view(b.box[0].clone().addScalar(-pad), b.box[1].clone().addScalar(pad), 0, 0, 34, 0.45), from: FRONTAL };
}
function machineView(id, yaw, pitch, { min, max } = gear.boxOf(id), fov = 28) {
  return view(min, max, yaw, pitch, fov, 0.35);
}
// A box round a point on a machine, given in the machine's millimetres
const near = (id, [x, y, z], [w, h, d]) => {
  const g = gear.machines[id].group;
  g.updateWorldMatrix(true, false);
  const c = g.localToWorld(V(x, y, z)), s = V(w, h, d).multiplyScalar(MM / 2);
  return { min: c.clone().sub(s), max: c.clone().add(s) };
};
async function goTo(station, seconds = 0.8) {
  const s = typeof station === 'string' ? STATIONS[station] : station;
  const c = V(0, 0, 0).addVectors(s.min, s.max).multiplyScalar(0.5);
  if (!seconds) lightOn(c, s.light, s.from); else setTimeout(() => lightOn(c, s.light, s.from), seconds * 500);
  document.body.classList.toggle('precise', !!s.still);
  document.body.classList.toggle('wall', s === STATIONS.wall);
  customer && (customer.visible = Math.abs(s.yaw) > 2);
  await rig.go(s, seconds);
}

// Bobbing pointer over whatever should be tapped next
const arrow = new THREE.Mesh(new THREE.ConeGeometry(1, 2.2, 4), new THREE.MeshStandardMaterial({ color: 0xffb52e, emissive: 0xc46a00, emissiveIntensity: 0.7, flatShading: true }));
arrow.rotation.x = Math.PI;
arrow.visible = false;
scene.add(arrow);
let arrowAt = null;
const pointAt = (pos, size) => { arrowAt = pos && { pos, size }; arrow.visible = !!pos; };

// ---------- input ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const game = { step: 'title', clock: 0 };
let handler = null;   // { down, move, up } for hands-on steps
let picking = null;   // { objects, done } for "tap that" steps
let secondary = null; // right-click: look closer, or step back
let activePointer = null, lastType = 'mouse';
let last = { x: 0, y: 0 };
const overlayOpen = () => !$('catalog').hidden || !$('menu').hidden || !$('result').hidden;

function event(e) {
  const nx = (e.clientX / innerWidth) * 2 - 1, ny = 1 - (e.clientY / innerHeight) * 2;
  const out = { nx, ny, dx: e.clientX - last.x, dy: e.clientY - last.y, touch: e.pointerType !== 'mouse' };
  last = { x: e.clientX, y: e.clientY };
  return out;
}
function hitTest(e, objects) {
  ray.setFromCamera(ndc.set(e.nx, e.ny), camera);
  const hit = ray.intersectObjects(objects, true)[0];
  if (!hit) return null;
  let o = hit.object;
  while (!objects.includes(o)) o = o.parent;
  return o;
}
canvas.addEventListener('pointerdown', (e) => {
  lastType = e.pointerType;
  if (activePointer !== null || e.button > 0) return;
  activePointer = e.pointerId;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  initAudio();
  const ev = event(e);
  handler?.down?.(ev, handler.targets && hitTest(ev, handler.targets));
});
canvas.addEventListener('pointermove', (e) => {
  if (activePointer !== null && e.pointerId !== activePointer) return;
  if (handler && activePointer !== null && e.getCoalescedEvents) {
    // Fast scrubbing reverses between frames; coalesced events keep that distance.
    const list = e.getCoalescedEvents();
    for (const c of list.length ? list : [e]) handler.move?.(event(c));
    return;
  }
  const ev = event(e);
  handler?.move?.(ev);
  const objects = picking?.objects || handler?.targets;
  if (e.pointerType === 'mouse') canvas.style.cursor = objects && hitTest(ev, objects) ? 'pointer' : '';
});
function release(e, cancelled) {
  if (e.pointerId !== activePointer) return;
  activePointer = null;
  const ev = event(e);
  if (cancelled) { if (!(handler instanceof Marking)) handler?.up?.(ev); return; }
  handler?.up?.(ev);
  const o = picking && hitTest(ev, picking.objects);
  if (o) picking.done(o);
}
canvas.addEventListener('wheel', (e) => {
  if (!handler?.wheel) return;
  e.preventDefault();
  handler.wheel({ nx: (e.clientX / innerWidth) * 2 - 1, ny: 1 - (e.clientY / innerHeight) * 2, delta: e.deltaY * (e.deltaMode ? 20 : 1) });
}, { passive: false });
canvas.addEventListener('pointerup', (e) => release(e, false));
canvas.addEventListener('pointercancel', (e) => release(e, true));
canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (lastType !== 'mouse') return; // a long press is not a right-click
  secondary?.({ nx: (e.clientX / innerWidth) * 2 - 1, ny: 1 - (e.clientY / innerHeight) * 2 });
});

// Wait for a tap on one of the objects, or on a button: [{ id, label, kind }]
function ask(objects, buttons = [], second = null) {
  return new Promise((resolve) => {
    const done = (o) => { picking = secondary = null; game.ready = false; canvas.style.cursor = ''; ui.actions(); resolve(o); };
    picking = { objects, done };
    secondary = second && ((e) => { const r = second(e); if (r) done(r); });
    ui.actions(buttons.map((b) => ({ ...b, onClick: () => done(b.id) })));
    game.ready = true;
  });
}
// Hand control to a controller until it finishes or a button ends the step.
// make(finish) builds it; buttons(finish, ctrl, redraw) lists what is offered.
async function hands(make, buttons) {
  let finish;
  const done = new Promise((r) => (finish = r));
  const ctrl = make(finish);
  handler = game.active = ctrl;
  const redraw = () => ui.actions(buttons ? buttons(finish, ctrl, redraw) : []);
  redraw();
  game.ready = true;
  const out = await done;
  game.ready = false;
  handler = game.active = secondary = null;
  canvas.style.cursor = '';
  ui.actions();
  await ctrl.dispose();
  return out;
}
const say = (step, title, text) => ui.task(step, title, text);
// Full instructions the first two times, a short reminder after that
function teach(step, title, long, short) {
  const n = (state.seen[title] = (state.seen[title] || 0) + 1);
  say(step, title, n <= 2 || !short ? long : short);
}

// ---------- shop menus ----------
const sale = (ok) => { if (ok) { sfx.buy(); applyState(); persist(); game.onSale?.(); } else sfx.wrong(); return ok; };
function openCatalog(tab) {
  state.seen.catalog = true;
  $('open-catalog').classList.remove('glow');
  sfx.paper();
  ui.catalog(state, {
    buyTool: (id) => sale(eco.buy(state, id)),
    buyFamily: (id) => sale(eco.buyFamily(state, id)),
    restock: (id) => sale(eco.restock(state, id)),
  }, tab);
  $('c-close').focus({ preventScroll: true });
}
const closeCatalog = () => { $('catalog').hidden = true; sfx.paper(); game.onCatalogClosed?.(); };
$('c-close').onclick = closeCatalog;
$('open-catalog').onclick = () => openCatalog();
// Nothing on the bench may change while a key is being worked on
const allowShopping = (on) => { $('open-catalog').hidden = !on; };

function openMenu() {
  $('m-sound').checked = !state.settings.muted; $('m-quick').checked = state.settings.quick;
  $('m-see').checked = !state.settings.solid; $('m-lens').checked = !state.settings.noLens; $('m-left').checked = state.settings.left;
  $('m-stats').textContent = `Orders done: ${state.done}. Perfect matches: ${state.perfect}. Earned so far: $${state.earned}.`;
  $('m-confirm').hidden = true; $('m-reset').hidden = false;
  $('menu').hidden = false;
  $('m-close').focus({ preventScroll: true });
}
$('open-menu').onclick = openMenu;
$('m-close').onclick = () => { $('menu').hidden = true; };
$('m-sound').onchange = (e) => { state.settings.muted = !e.target.checked; setMuted(state.settings.muted); persist(); };
$('m-quick').onchange = (e) => { state.settings.quick = e.target.checked; persist(); };
const setting = (id, key, invert) => { $(id).onchange = (e) => { state.settings[key] = e.target.checked !== invert; applySettings(); persist(); if (key === 'left' && rig.station) goTo(rig.station, 0.4); }; };
setting('m-see', 'solid', true); setting('m-lens', 'noLens', true); setting('m-left', 'left', false);
$('lens-toggle').onclick = () => { state.settings.noLens = !state.settings.noLens; sfx.click(); applySettings(); persist(); };
$('m-reset').onclick = () => { $('m-confirm').hidden = false; $('m-reset').hidden = true; $('m-keep').focus(); };
$('m-keep').onclick = () => { $('m-confirm').hidden = true; $('m-reset').hidden = false; };
$('m-erase').onclick = () => { saves.reset(); location.reload(); };
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('menu').hidden) $('menu').hidden = true; else if (!$('catalog').hidden) closeCatalog();
});

// ---------- customers ----------
let customer = null;
async function walk(from, to) {
  await tween(1.15, (k, t) => {
    customer.position.set(from + (to - from) * k, Math.abs(Math.sin(t * 13)) * 0.018, 1.72);
    customer.rotation.y = Math.PI + (from + (to - from) * k) * -0.35;
  });
}
const reach = (to, s = 0.45) => { const c = customer, a = c.reach; return tween(s, (k) => (c.reach = a + (to - a) * k)); };

// Something held up in front of you, free to turn over. Keys hang off `pivot`, centred on it.
const hold = new THREE.Group(), pivot = new THREE.Group();
hold.add(pivot);
camera.add(hold);
const inView = (fov, size) => size / (2 * Math.tan((fov * Math.PI) / 360)); // distance at which `size` metres fills the height
const CENTRE = (type) => -((type.blade.x1 ?? BLADE.x1) - 8.5) / 2;
function holdUp(key, { x = 0, y = 0, upright = false, seconds = 0.6 } = {}) {
  const c = CENTRE(key.type), a = upright ? -Math.PI / 2 : 0, px = c * KEY, py = -1.5 * KEY;
  return flyTo(key, pivot, { p: V(x + px * Math.cos(a) - py * Math.sin(a), y + px * Math.sin(a) + py * Math.cos(a), 0), r: E(0, 0, a), s: KEY, arc: 0.02, seconds });
}
const sizeHold = (width, height) => { // hold `pivot` where width x height metres fits the free middle of the screen
  const fov = rig.station.fov;
  hold.position.set(0, 0, -Math.max(inView(fov, height), inView(fov, width) / camera.aspect));
  pivot.rotation.set(0, 0, 0);
};

// ---------- the order, start to finish ----------
async function playOrder() {
  const order = (game.order = eco.makeOrder(state));
  const type = typeById(order.family);
  const target = cutProfile(type, randomDepths(type, Math.random, order.spread));
  const brass = /brass/i.test(type.finish);
  const original = new Key(type, target, { original: true, finish: order.worn ? (brass ? 'agedBrass' : 'steel') : type.finish });
  Object.assign(game, { type, target, original, clock: 0, ticking: false });
  order.now = 0; order.no = state.done + 1;
  shavings.clear();
  gear.vise.set(0);
  allowShopping(true);

  // 1. Customer arrives and hands over the key
  game.step = 'greet';
  say(1, 'Customer coming', 'Someone needs a key copied.');
  customer = new Customer(randomLook());
  customer.setMood('happy');
  customer.position.set(2.4, 0, 1.72);
  scene.add(customer);
  const hand = customer.giveHand;
  hand.add(original);
  original.scale.setScalar(KEY);
  original.position.set(0.018, 0.026, 0.012);
  original.rotation.set(-1.25, 0, 0.5);
  original.visible = false;
  await walk(2.2, 0);
  sfx.bell();
  ui.say(order.line);
  original.visible = true;
  await reach(1, 0.5);
  sfx.clink();
  teach(1, 'Take the key', 'Tap the key in the customer’s hand.', 'Tap the key.');
  const keyPos = V(0, 0, 0);
  pointAt(() => original.getWorldPosition(keyPos).add(V(0, 0.045, 0)), 0.01);
  for (;;) {
    const o = await ask([original, hand, booth.catalog]);
    if (o !== booth.catalog) break;
    openCatalog();
  }
  pointAt(null);
  sfx.clink();
  ui.say('');
  ui.slip(order);
  game.ticking = true;
  reach(0, 0.6);

  // 2. Look it over
  if (!state.settings.quick) {
    game.step = 'look';
    goTo('pad', 0.6);
    await wait(0.05);
    sizeHold(0.09, 0.075);
    holdUp(original);
    teach(1, 'Look it over', 'Drag to turn the key. Notice the head, the hole and the groove. The order card shows the order.', 'Drag to turn it.');
    await hands(() => new Inspecting(pivot, { yaw: 0, pitch: 0 }), (done) => [{ label: 'Find a blank', onClick: done }]);
  }

  const copies = [];
  while (copies.length < order.copies) {
    order.now = copies.length;
    ui.slip(order);
    const copy = await cutOne(order, original);
    if (!copy) break;
    copies.push(copy);
  }
  await deliver(order, original, copies);
}

const held = () => camera.aspect < 0.9;
async function carryOriginal(original, seconds = 0.8) {
  // In your left hand at the wall, or along the bottom on a narrow screen
  hold.position.set(0, 0, -0.2);
  pivot.rotation.set(0, 0, 0);
  const halfH = 0.2 * Math.tan((44 * Math.PI) / 360), halfW = halfH * camera.aspect;
  return held() ? holdUp(original, { y: -halfH * 0.47, seconds }) : holdUp(original, { x: -halfW * 0.72, y: -halfH * 0.12, upright: true, seconds });
}

// Returns { key, right } for a finished copy, or null if the player gives the order up.
async function cutOne(order, original) {
  for (;;) {
    const blank = await pickBlank(order, original);
    if (!blank) return null;
    const out = await workOn(order, original, blank);
    if (out === 'restart') { blank.dispose(); continue; }
    return out;
  }
}

async function pickBlank(order, original) {
  game.step = 'pick';
  allowShopping(true);
  const narrow = held();
  // The wall camera's field of view changes on approach, so the held key is re-placed each time
  const showHeld = (fov, seconds) => tween(seconds, (k) => { const to = -0.2 * (Math.tan((44 * Math.PI) / 360) / Math.tan((fov * Math.PI) / 360)); hold.position.z += (to - hold.position.z) * k; });
  carryOriginal(original);
  await goTo('wall', 0.9);
  game.onSale = () => {};
  try {
    for (;;) {
      const boards = booth.boards.filter((b) => b.stock > 0);
      const mine = booth.boards.find((b) => b.type === original.type);
      if (mine.stock < 1) {
        // Never stuck: the supplier sends a few samples when you can't pay for a box
        teach(2, 'Out of blanks', `The ${original.type.name} hooks are empty. Order more from the catalog.`);
        if (state.money < eco.PACK.price) { eco.rescue(state, original.type.id); applyState(); persist(); ui.toast('Your supplier sent six samples, free of charge.'); continue; }
        const b = await ask([], [{ id: 'order', label: `Order ${eco.PACK.size} for $${eco.PACK.price}` }]);
        if (b) sale(eco.restock(state, original.type.id));
        continue;
      }
      teach(2, 'Find the matching blank', 'Compare the key in your hand with the wall. Tap a panel to walk up to it.', 'Tap a panel to walk up to it.');
      const hit = await ask(boards.map((b) => b.hit), [{ id: 'giveup', label: 'Turn the job down', kind: 'secondary' }], (e) => hitTest(e, boards.map((b) => b.hit)));
      if (hit === 'giveup') return null;
      const board = boards.find((b) => b.hit === hit);
      sfx.click();
      showHeld(34, 0.6);
      await goTo(stationOf(board), 0.6);
      teach(2, `${board.type.name} ${board.type.code}`, 'Same head? Same hole? Same groove and metal? A wrong blank can’t be fixed later.', `${board.stock} on the hooks.`);
      const pick = await ask([board.hit], [{ id: 'back', label: 'Step back', kind: 'secondary' }, { id: 'take', label: 'Take this one' }], () => 'back');
      if (pick === 'back') { showHeld(44, 0.5); await goTo('wall', 0.5); continue; }
      const from = board.front();
      const blank = new Key(board.type);
      blank.position.copy(from.p); blank.rotation.copy(from.r); blank.scale.setScalar(KEY);
      world.add(blank);
      state.stock[board.type.id]--;
      board.setStock(state.stock[board.type.id]);
      persist();
      sfx.clink();
      await flyTo(blank, world, { p: from.p.clone().add(V(0, 0.004, 0.06)), r: E(0, 0, -Math.PI / 2), s: KEY, seconds: 0.35 });
      // Easier to grab than a real 8 mm blade
      const grab = new THREE.Mesh(new THREE.BoxGeometry(24, 12, 9), new THREE.MeshBasicMaterial({ visible: false }));
      grab.position.set(1, 1.5, 0);
      blank.add(grab);
      blank.userData.grab = grab;
      if (narrow) hold.position.z = -0.2;
      return blank;
    }
  } finally { game.onSale = null; allowShopping(false); }
}

const toTray = (key, seconds = 0.8) => flyTo(key, world, { p: booth.blankSpot.p, r: booth.blankSpot.r, s: KEY, arc: 0.03, seconds });
const toHolder = (original, seconds = 0.9) => flyTo(original, work, { p: V(ORIGINAL.x * rig.hand, ORIGINAL.y, ORIGINAL.z), arc: 0.03, seconds });

async function workOn(order, original, blank) {
  const piece = (game.work = new Workpiece(blank));
  inLens(blank);
  const has = (id) => eco.owns(state, id);
  const right = blank.type === original.type;
  game.step = 'place';
  toHolder(original);
  toTray(blank);
  await goTo('bench', 0.9);
  sfx.clink();
  let route = 'vise', stage = 'place';
  if (has('duplicator') || has('mpress')) {
    say(3, 'Choose how to cut it', 'By hand in the vise, or use a machine you own.');
    const b = [{ id: 'vise', label: 'Use the vise', kind: 'secondary' }];
    if (has('mpress')) b.push({ id: 'press', label: 'Marking press' });
    if (has('duplicator')) b.push({ id: 'dup', label: 'Duplicator' });
    route = await ask([], b);
  }
  if (route === 'dup') { await duplicate(original, blank); stage = 'finish'; }
  if (route === 'press') await pressMarks(original, blank, piece);

  for (;;) {
    if (stage === 'place') {
      await clampIn(original, blank);
      if (!piece.marks.length && !piece.filed) await mark(original, piece);
      stage = 'file';
    }
    if (stage === 'file') {
      const r = await file(original, piece);
      if (r === 'marks') { await mark(original, piece); continue; }
      await brush(piece);
      await openVise(blank);
      piece.clearMarks();
      stage = 'finish';
    }
    await finishing(blank);
    const verdict = await lookOver(original, blank);
    if (verdict === 'again') {
      toHolder(original, 0.7); toTray(blank, 0.7);
      await goTo('bench', 0.7);
      stage = 'place';
      continue;
    }
    if (verdict === 'restart') return 'restart';
    blank.userData.grab.removeFromParent();
    const score = scoreKey(original.type, original.profile, blank.profile);
    return { key: blank, right, score, input: { match: score.match, excess: score.excess, finish: blank.profile.finish(), right, clean: !blank.userData.dirty } };
  }
}

// 3-4. Into the jaws, and turn the handle
async function clampIn(original, blank) {
  const { vise } = gear;
  game.step = 'place';
  rig.zoom.k = 1;
  teach(3, 'Place the blank', 'Drag the blank from the tray to the open jaws, or just tap it.', 'Tap or drag the blank to the jaws.');
  const at = V(0, 0, 0);
  pointAt(() => blank.getWorldPosition(at).add(V(0.006, 0.025, 0)), 0.006);
  await hands((done) => new Placing({ space: work, rig }, blank, done));
  pointAt(null);
  game.step = 'clamp';
  await goTo('vise', 0.5);
  teach(3, 'Tighten the vise', 'Grab the T-handle and drag around it, clockwise. Or tap it a few times.', 'Turn the T-handle clockwise.');
  const hub = V(0, 0, 0);
  pointAt(() => vise.screw.localToWorld(hub.copy(vise.hub)).add(V(0, 0.026, 0)), 0.006);
  await hands((done) => new Clamping({ rig, vise, precision: gear.precision }, 1, done));
  pointAt(null);
}

// 5. Chisel marks by eye
async function mark(original, piece) {
  game.step = 'mark';
  teach(4, 'Mark the notches', 'Look at the key above. Tap the blank right below each notch to chisel a line.', 'Chisel a line below each notch.');
  goTo('mark', 0.6);
  const jig = eco.owns(state, 'jig');
  let redraw = () => {};
  await hands(() => new Marking({ space: work, rig, tools: gear.tools, cuts: original.type.cuts, jig }, piece, (ok) => { if (!ok) ui.toast('There’s already a mark there.'); redraw(); }),
    (done, ctrl, again) => { redraw = again; return [
      { label: 'Undo mark', kind: 'secondary', disabled: !piece.marks.length, onClick: () => { piece.undoMark(); sfx.click(); again(); } },
      { label: 'Start filing', disabled: !piece.marks.length, onClick: done },
    ]; });
  for (const m of piece.marks) if (!m.nicked) { m.nicked = true; piece.profile.nick(m.x); }
  piece.key.blade.refresh();
  piece.refresh();
}

// 6. File. Stop, look and go again as often as you like.
async function file(original, piece) {
  game.step = 'file';
  teach(5, 'File the notches', 'Aim at a mark, hold, and rub up and down. Let go to compare with the key above. Metal never grows back!', 'Hold and rub. Let go to compare.');
  goTo('work', 0.6);
  const own = eco.filesOwned(state);
  const caliper = eco.owns(state, 'caliper');
  let away = false, redraw = () => {};
  const stepBack = () => { away = !away; goTo(away ? 'around' : 'work', 0.45); redraw(); };
  const out = await hands(() => {
    const f = new Filing({ space: work, rig, tools: gear.tools, shavings, steady: gear.precision, magnify: eco.owns(state, 'maglamp') }, piece, original.profile, state.equipped);
    secondary = () => (f.close < 1 ? f.look() : stepBack());
    ui.chips(own.map((id) => ({ id, name: eco.FILE_NAMES[id] })), f.kind, (id) => { f.setTool(id); state.equipped = id; sfx.click(); persist(); });
    if (caliper) f.tick = () => { const mm = (p) => ((BLADE.height - p.heightAt(f.x)) * 3).toFixed(1); ui.readout(`Depth here: original ${mm(original.profile)} mm, yours ${mm(piece.profile)} mm`); };
    return f;
  }, (done, f, again) => { redraw = again; return [
    { label: 'Marks', kind: 'secondary', onClick: () => { piece.filed = (piece.filed || 0) + f.removed; f.removed = 0; done('marks'); } },
    { label: away ? 'Lean in' : 'Step back', kind: 'secondary', onClick: stepBack },
    ...(away ? [] : [{ label: 'Look closer', kind: 'secondary', onClick: () => f.look() }]),
    { label: 'Finished', onClick: () => ((piece.filed = (piece.filed || 0) + f.removed, f.removed = 0, piece.filed > 0.2) ? done('ok') : ui.toast('You haven’t filed anything yet.')) },
  ]; });
  ui.chips(); ui.readout('');
  return out;
}

// 7. Sweep up
async function brush(piece) {
  piece.key.userData.dirty = shavings.left() > 12;
  if (!piece.key.userData.dirty || state.settings.quick) { piece.key.userData.dirty = false; return; }
  game.step = 'brush';
  teach(6, 'Brush it off', 'Hold and sweep the filings off the vise. You can skip this, but customers like a clean key.', 'Sweep the filings away.');
  goTo('sweep', 0.5);
  const r = await hands((done) => new Brushing({ space: work, rig, tools: gear.tools, shavings }, piece, done), (done) => [{ label: 'Skip', kind: 'secondary', onClick: () => done('skip') }]);
  if (r === 'clean') piece.key.userData.dirty = false;
}

// 8. Back the screw off
async function openVise(blank) {
  game.step = 'open';
  goTo('vise', 0.6);
  teach(6, 'Open the vise', 'Turn the handle the other way to let the key go.', 'Turn the handle back.');
  await hands((done) => new Clamping({ rig, vise: gear.vise, precision: gear.precision }, -1, done));
  await toTray(blank, 0.5);
}

// 9. Powered finishing, if you own it
async function finishing(blank) {
  for (;;) {
    const b = [];
    if (eco.owns(state, 'deburr')) b.push({ id: 'deburr', label: 'Deburr', kind: 'secondary' });
    if (eco.owns(state, 'polisher')) b.push({ id: 'polisher', label: 'Polish', kind: 'secondary' });
    if (!b.length) return;
    game.step = 'finishing';
    goTo('bench', 0.6);
    say(6, 'Finishing touches', `The cut is ${Math.round(blank.profile.finish() * 100)}% smooth. A wheel takes the file marks off.`);
    const id = await ask([], [...b, { id: 'skip', label: 'It’s done' }]);
    if (id === 'skip') return;
    const m = gear.machines[id], c = m.contact;
    game.step = id;
    teach(6, id === 'polisher' ? 'Polish the edge' : 'Deburr the edge', 'Hold to press the key on the wheel, and slide left and right along the whole blade.', 'Hold, and slide along the blade.');
    goTo({ ...machineView(id, id === 'polisher' ? 0.55 : 0.4, 0.5, near(id, [c.x, c.y, c.z + 6], [110, 90, 60]), 26), light: 0.25 }, 0.7);
    await hands(() => { const w = new WheelWork({ rig }, m, blank, dust(id, 3), () => ui.toast('The whole blade is smooth.')); w.start(); return w; }, (done) => [{ label: 'Done', onClick: () => done() }]);
    blank.userData.dirty = false;
    await toTray(blank, 0.5);
  }
}

// 10. Compare the two before you let it go
async function lookOver(original, blank) {
  game.step = 'check';
  allowShopping(false);
  goTo('bench', 0.5);
  sizeHold(0.085, 0.098);
  await Promise.all([holdUp(original, { y: 0.0255, seconds: 0.5 }), holdUp(blank, { y: -0.0055, seconds: 0.5 })]);
  teach(7, 'Check your work', 'The original is on top, with the red dot. Drag to turn them. Happy with the copy?', 'Original on top. Happy with it?');
  return hands(() => new Inspecting(pivot, { yaw: 0, pitch: 0 }), (done) => [
    { label: 'New blank', kind: 'secondary', onClick: () => done('restart') },
    { label: 'Back to the vise', kind: 'secondary', onClick: () => done('again') },
    { label: 'It’s ready', onClick: () => done('ok') },
  ]);
}

// Marking press: lay the blank on the bed and pull the lever
async function pressMarks(original, blank, piece) {
  const m = gear.machines.mpress, mid = (blank.profile.x1 / 2) * K;
  game.step = 'press';
  goTo(machineView('mpress', 0.5, 0.35), 0.7);
  await flyTo(blank, m.group, { p: V(-mid, 42 + 1.4, 16 + 1.5 * K), r: E(-Math.PI / 2, 0, 0), s: K, arc: 0.04, seconds: 0.8 });
  sfx.clink();
  say(4, 'Pull the lever', 'The press copies every notch position onto the blank. Tap the press.');
  await ask([m.group]);
  await tween(0.3, (k) => m.set(k), (t) => t * t);
  sfx.clunk(); sfx.tap(); rig.shake = 0.02;
  for (const x of original.type.cuts) if (x < blank.profile.x1 - 0.5) piece.addMark(x);
  for (const k of piece.marks) { k.nicked = true; piece.profile.nick(k.x); }
  blank.blade.refresh(); piece.refresh();
  await tween(0.4, (k) => m.set(1 - k));
  await wait(0.3);
  toTray(blank, 0.7);
  await goTo('bench', 0.7);
}

// Key duplicator: clamp both, switch on, guide the carriage
async function duplicate(original, blank) {
  const d = gear.machines.duplicator, seat = d.seat;
  game.step = 'load';
  d.carriage.position.set(0, 0, 0); d.left.set(0); d.right.set(0);
  goTo(machineView('duplicator', 0.12, 0.62), 0.8);
  say(3, 'Load the duplicator', 'Tap the left clamp for the original, then the right clamp for the blank.');
  const load = (key, side) => flyTo(key, side.group, { p: seat.clone(), r: d.pose, s: K, arc: 0.05, seconds: 0.55 });
  const sides = [[d.left, original], [d.right, blank]];
  for (const [side, key] of sides) {
    const at = V(0, 0, 0);
    pointAt(() => side.hit.getWorldPosition(at).add(V(0, 0.045, 0)), 0.006);
    await ask([side.hit]);
    await load(key, side);
    await tween(0.25, (k) => side.set(k));
    sfx.clunk();
  }
  pointAt(null);
  game.step = 'dup';
  goTo({ ...machineView('duplicator', 0.06, 1.0, near('duplicator', [-2, 86, -2], [168, 10, 56]), 24), light: 0.25 }, 0.7);
  teach(5, 'Cut the copy', 'Switch on, then hold and drag right, slowly. The pin on the left rides the original while the wheel cuts your blank.', 'Switch on, then drag right, slowly.');
  await hands(() => new Duplicating({ rig }, d, original, blank, dust('duplicator', 30)), (done, c, redraw) => [
    { label: c.on ? 'Switch off' : 'Switch on', kind: c.on ? 'secondary' : 'primary', onClick: () => { c.setPower(!c.on); redraw(); } },
    { label: 'Take the keys out', kind: c.on ? 'primary' : 'secondary', onClick: () => {
      if (c.progress() > 0.94 || c.warned) return done();
      c.warned = true; ui.toast('Some notches aren’t cut yet. Tap again to stop anyway.');
    } },
  ]);
  d.left.set(0); d.right.set(0);
  blank.userData.dirty = false;
  toHolder(original, 0.7);
  toTray(blank, 0.7);
  await goTo('bench', 0.7);
}

// 11. Hand over, hear the verdict, get paid
async function deliver(order, original, copies) {
  game.step = 'deliver';
  game.ticking = false;
  const seconds = game.clock, full = copies.length === order.copies;
  say(7, full ? 'Hand it over' : 'Sorry, not today', full ? 'Moment of truth…' : 'You give the key back.');
  hold.position.set(0, 0, -0.25);
  const all = [original, ...copies.map((c) => c.key)];
  all.forEach((k, i) => holdUp(k, { x: (i - (all.length - 1) / 2) * 0.03, y: -0.05, upright: true, seconds: 0.7 }));
  customer.setMood('neutral');
  await goTo('counter', 0.9);
  await reach(1, 0.4);
  const hand = customer.giveHand;
  await Promise.all(all.map((k, i) => flyTo(k, hand, { p: V(0.03 - i * 0.022, 0.026 + i * 0.004, 0.012), r: E(-1.35, 0, 0.9 - i * 0.35), s: KEY, seconds: 0.45 })));
  sfx.clink();
  let pay;
  if (full) {
    ui.say('Let’s see…');
    await wait(0.8);
    pay = eco.settle(order, copies.map((c) => c.input), seconds);
  } else pay = { total: 0, rep: -1, mood: 'sad', line: 'Oh. I’ll ask somewhere else, then.', grade: 'none' };
  game.pay = pay;
  customer.setMood(pay.mood);
  ui.say(pay.line);
  pay.total > 0 ? sfx.cash() : sfx.wrong();

  const level = eco.levelOf(state.rep), money = state.money;
  state.money += pay.total; state.earned += pay.total;
  state.rep = Math.max(0, state.rep + pay.rep);
  if (full) { state.done++; if (pay.grade === 'perfect') state.perfect++; }
  state.lastOrder = order.kind; state.lastFamily = order.family;
  persist();
  await tween(0.6, (k) => ui.setMoney(money + pay.total * k), easeOut);
  await wait(0.9);
  ui.say('');
  ui.slip(null);
  applyState();
  const now = eco.levelOf(state.rep);
  let news = '';
  if (now > level) { sfx.level(); news = `Your shop reached level ${now + 1}. New kinds of orders, and the catalog may have new key blanks.`; } else {
    const afford = eco.CATALOG.filter((i) => !eco.owns(state, i.id) && i.price <= state.money).pop();
    if (afford && !eco.owns(state, afford.id) && afford.price > money) news = `You can afford the ${afford.name.toLowerCase()} now.`;
  }
  if (full) {
    const c = copies[pay.worst];
    game.score = c.score;
    allowShopping(true);
    await ui.result({ target: original.profile, copy: c.key.profile, score: c.score, pay, order, news, onCatalog: () => openCatalog() });
  }
  await reach(0, 0.3);
  const gone = customer;
  await walk(0, -2.2);
  all.forEach((k) => k.dispose());
  gone.dispose();
}

// Development only: straight to a hands-on step, with the first `done` notches already cut.
async function jump({ type: id = 'larch', stage = 'file', tool, done = 1, marks = true } = {}) {
  const type = typeById(id), depths = [1.2, 0.7, 1.45, 0.7, 0.95, 0.7].slice(0, type.cuts.length);
  const target = cutProfile(type, depths), original = new Key(type, target, { original: true }), blank = new Key(type);
  const order = { name: 'House key', copies: 1, price: 12, now: 0, no: state.done + 1, family: id };
  $('title').hidden = true;
  Object.assign(game, { type, target, original, order });
  state.seen = Object.fromEntries(['Mark the notches', 'File the notches', 'Brush it off'].map((k) => [k, 3]));
  if (tool) state.equipped = tool;
  ui.setMoney(state.money); ui.slip(order); allowShopping(false);
  for (const k of [original, blank]) { k.scale.setScalar(KEY); scene.add(k); }
  const grab = new THREE.Object3D(); blank.add(grab); blank.userData.grab = grab;
  const piece = (game.work = new Workpiece(blank));
  await Promise.all([toHolder(original, 0.01), flyTo(blank, work, { p: V(0, 0, 0), seconds: 0.01 })]);
  gear.vise.set(1, 0.45);
  type.cuts.slice(0, done).forEach((x, i) => { for (let y = BLADE.height; y > BLADE.height - depths[i]; y -= 0.02) blank.profile.press(x, y); blank.profile.press(x, BLADE.height - depths[i]); });
  if (marks) type.cuts.forEach((x) => piece.addMark(x));
  blank.blade.refresh(); piece.refresh(); inLens(blank);
  if (stage === 'mark') return mark(original, piece);
  if (stage === 'file') return file(original, piece);
  if (stage === 'check') { await toTray(blank, 0.01); return lookOver(original, blank); }
  return goTo(stage, 0);
}

// ---------- loop ----------
function resize() {
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  rig.resize();
}
addEventListener('resize', resize);

const headPos = V(0, 0, 0);
let prev = performance.now(), slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - prev) / 1000;
  prev = now;
  const dt = Math.min(0.05, Math.max(0.001, raw));

  // If this laptop is struggling, trade sharpness for smoothness.
  if (raw < 0.5) { slow += raw; frames++; }
  if (frames >= 90) {
    if (slow / frames > 1 / 42 && pixelRatio > 0.8) { pixelRatio = Math.max(0.75, pixelRatio * 0.8); resize(); }
    slow = frames = 0;
  }

  stepTweens(dt);
  game.active?.update(dt);
  game.active?.tick?.();
  if (game.ticking && !overlayOpen() && !document.hidden) { game.clock += Math.min(raw, 1); if (game.order.rush) ui.clock(game.order, game.clock); }
  customer?.update(dt, ui.talking);
  shavings.update(dt);
  for (const s of Object.values(sparks)) s.update(dt);
  rig.update(dt);
  see.update(dt, renderer, rig);
  if (arrowAt) {
    arrow.position.copy(arrowAt.pos());
    arrow.position.y += Math.abs(Math.sin(now / 260)) * arrowAt.size * 1.2;
    arrow.rotation.y = now / 700;
    arrow.scale.setScalar(arrowAt.size);
  }
  if (!$('bubble').hidden) {
    customer.head.getWorldPosition(headPos).add(V(0, 0.19, 0)).project(camera);
    ui.placeBubble((headPos.x + 1) * innerWidth / 2, (1 - headPos.y) * innerHeight / 2);
  }
  renderer.render(scene, camera);
  const f = game.active, close = f instanceof Filing && rig.now.lift > 0.69, lens = close && !state.settings.noLens;
  if ($('lens').hidden === close) $('lens').hidden = !close;
  $('lens').classList.toggle('on', lens);
  if (lens) drawLens(renderer, scene, rig, work.localToWorld(lensAt.copy(f.eye)), $('lens-glass'), (f.magnify ? 1.9 : 1.15) * (innerWidth < 700 ? 2 : 1));
}
const lensAt = V(0, 0, 0);

ui.onSpeak = () => sfx.blip(1.25);
setMuted(state.settings.muted);
applyState();
applySettings();
for (const l of scene.children) if (l.isLight) inLens(l);
inLens(shavings.mesh);
resize();
goTo('title', 0);
requestAnimationFrame(frame);
if (DEV) {
  Object.assign(window, {
    game, gameView: { renderer, camera, rig, scene, gear, booth, goTo, STATIONS, work, machineView },
    dev: { jump, get state() { return state; }, grant(s = {}) { Object.assign(state, s); for (const f of state.families) state.stock[f] ??= 24; applyState(); persist(); } },
  });
}
$('start').disabled = false;
if (state.done) { $('title-sub').textContent = `${state.done} orders done, $${state.money} in the till.`; }
$('start').textContent = state.done ? 'Back to work' : 'Open the booth';
$('start').onclick = async () => {
  initAudio();
  sfx.bell();
  $('title').hidden = true;
  ui.setMoney(state.money);
  await goTo('counter', 1.4);
  for (;;) await playOrder();
};
