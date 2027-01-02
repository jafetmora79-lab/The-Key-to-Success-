import * as THREE from '../vendor/three.module.js';
import { makePayEnvelope, makeBill, notesFor, makeApartment, makeEnvelope, makeKeyCard, makeCarton, VISE_POS, RACK, CRT, DOOR_X, EXPRESS, SOUTH, TABLE } from './apartment.js';
import { linesFor } from './pixel.js';
import { Key } from './keys.js';
import { typeById } from './keytypes.js';
import { BLADE, cutProfile, randomDepths, scoreKey } from './profile.js';
import { KEY, MM, BENCH } from './dims.js';
import { ORIGINAL, WORK_Y, SKEW, LIFT } from './vise.js';
import { see } from './see.js';
import { box, mat } from './build.js';
import { inLens, drawLens } from './lens.js';
import { environment } from './light.js';
import { Rig, stepTweens, tween, flyTo, wait, easeOut } from './rig.js';
import { Shavings } from './shavings.js';
import { Placing, Clamping, Marking, Filing, Brushing, Inspecting, Workpiece } from './filing.js';
import { WheelWork, Duplicating } from './powered.js';
import { Equipment } from './equipment.js';
import * as eco from './economy.js';
import * as jobs from './jobs.js';
import * as saves from './save.js';
import { partOf, putPart, touched } from './keep.js';
import { GRACE, WARNINGS } from './balance.js';
import { music } from './music.js';
import { film, epilogue } from './film.js';
import { toolPic, storePic, artIcon } from './art.js';
import { inkMenu } from './inkmenu.js';
import { makeMenuScene, emblem } from './menuscene.js';
import * as limitless from './limitless.js';
import { initAudio, setMuted, setVolumes, ambience, suction, sfx } from './audio.js';
import { ui, dollars } from './ui.js';
import { icon } from './icons.js';
import { shot, setRenderer } from './shots.js';
import { makeChisel } from './tools.js';
import { OS, paintDesk, deskKey } from './os.js';
import { levelOf, levelName, progress, goals, unlocksAt } from './levels.js';
import { showSummary } from './summary.js';
import * as aims from './aims.js';
import { makeSalvage, dropBox } from './salvage.js';
import { makeCabinet, madeModel, CABINET } from './cabinet.js';
import { keepBest } from './collection.js';
import * as lot000 from './vault.js';
import { makeVaultWork, makeVault } from './vaultroom.js';
import { makeTechBench } from './techbench.js';
import { productById, takeParts, techScore } from './tech.js';
import { makeBackroom } from './backroom.js';
import * as line from './line.js';
import * as market from './market.js';
import { thingById, boxById } from './items.js';
import { makeContainer, makeItem } from './containers.js';
import { makeTable } from './table.js';
import { makePorter } from './delivery.js';
import { senderOf } from './clients.js';
import { storyById } from './story.js';

const $ = (id) => document.getElementById(id);
// The loading screen: a key cut a little further with every thing that is ready. Lets the page draw before the next piece of work.
function step(k, text) { $('load-bar').style.setProperty('--k', k); $('load').setAttribute('aria-valuenow', Math.round(k * 100)); if (text) $('load-text').textContent = text; return new Promise((r) => { const t = setTimeout(r, 60); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r(); }, 0)); }); }
const canvas = $('view');
const V = (x, y, z) => new THREE.Vector3(x, y, z), E = (x, y, z) => new THREE.Euler(x, y, z);
const K = KEY / MM, TOP = BENCH.top;
// Development only: ?dev on this computer. Nothing in the game itself leads here.
const DEV = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('dev');

// ---------- renderer ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch (err) {
  $('load-text').textContent = 'This browser can’t show 3D (WebGL is off)';
  throw err;
}
let strain = 1; // drops on slow machines
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07090d);
scene.environment = environment(renderer);
setRenderer(renderer, scene.environment);
scene.environmentIntensity = 0.62;
const camera = new THREE.PerspectiveCamera(45, 1, 0.03, 30);
scene.add(camera);
const rig = new Rig(camera);

const hemi = new THREE.HemisphereLight(0xa3b2c8, 0x4a4036, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc07a, 1.9); // the lamp's light, thrown from wherever a close-up needs it
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
sun.shadow.radius = 1.5;
scene.add(sun, sun.target);
const lamp = new THREE.SpotLight(0xffb45e, 4.2, 2.6, 0.95, 0.75, 1.6);
scene.add(lamp, lamp.target);
// One light follows the action, so close-ups get crisp shadows from the same small map.
function lightOn(center, size, from = [-0.9, 2.9, 1.5]) {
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
const mood = { siren: 0, quiet: false };
let state = saves.load();
await step(0.45, 'Finding the light switch');
const room = makeApartment(scene);
await step(0.6, 'Sweeping the floor');
const gear = new Equipment(scene, room.homes);
const { work, world } = gear;
lamp.position.copy(room.lampBulb); lamp.target.position.copy(VISE_POS).add(V(0.05, 0, 0.06));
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

// The extractor runs while filings are flying and a little after, and pulls them in at its nozzle
const mouthAt = V(0, 0, 0); let slurps = 0;
function runVac(dt) {
  const v = eco.owns(state, 'vac') && room.extras.vac.userData.life; if (!v) return;
  const mode = game.sweeping ? 'sweep' : game.active instanceof Filing && (shavings.idle < 1.6 || (shavings.idle < 6 && shavings.left())) ? 'work' : 'off';
  v.run(dt, mode, rig.calm); suction(v.speed);
  if (v.speed < 0.3) return;
  const n = shavings.suck(dt, work.worldToLocal(mouthAt.copy(v.mouth())), v.speed * (mode === 'sweep' ? 3 : 1)); v.swallow(n);
  if (n && (slurps -= n) < 0) { slurps = 4; sfx.slurp(); }
}

// Blanks already fetched for this order are on the tray, not on the hooks
const onWall = (id) => Math.max(0, (state.stock[id] || 0) - (game?.spares || []).filter((k) => k.type.id === id).length);
// The strip light over the bench: 0 off, 1 on. Always in the scene, so that buying it costs no new shaders
const strip = new THREE.PointLight(0xffecd0, 0, 4.6, 1.1), TUBE = [new THREE.Color(0x2c2a26), new THREE.Color(0xfff0cf)]; strip.position.set(0.3, 2.2, -1.1); scene.add(strip);
let glow = 0;
function stripLight(k) { glow = k; strip.intensity = $('title').hidden ? STRIP * k : 0; room.extras.fitout.userData.tube.color.lerpColors(...TUBE, k); scene.environmentIntensity = envLight(); }
const STRIP = 5, envLight = () => 0.62 + 0.12 * glow + 0.12 * eco.owns(state, 'fitout2');
function applyState() {
  gear.sync(state);
  inLens(gear.vise.group);
  for (const b of room.boards) b.setStock(state.families.includes(b.type.id) ? onWall(b.type.id) : null);
  for (const [id, o] of Object.entries(room.extras)) o.visible = eco.owns(state, id);
  back.sync(); cabinet.sync(state); lastLock.sync(); stripLight(+eco.owns(state, 'fitout'));
  room.door.setHatch(eco.owns(state, 'hatch'));
  applyMoney();
  paintTube();
}
// The monitor across the room shows the desktop itself, laid out as you will find it when you sit down
let tubeSize = [960, 720], tubeKey = '';
// Called with the camera at the monitor: how large the desktop is there, so the picture of it matches
function measureTube() { const r = os.hooks.rect(); tubeSize = r.w < innerWidth ? [r.w, r.h] : [800, 595]; paintTube(); }
function paintTube() {
  tubeKey = deskKey(state);
  if (menuScene?.on) { tubeKey = deskKey(state); room.crt.show((q) => emblem(q, 960, 720), 960, 720, false); return; }
  room.crt.show((q, flash) => paintDesk(q, state, ...tubeSize, flash), ...tubeSize, state.mail.some((m) => !m.read && !m.gone));
}
const persist = () => { game?.keep?.(); saves.save(state); }; // game.keep: writes down what is half done in your hands
for (const e of ['pagehide', 'visibilitychange']) addEventListener(e, () => { if (game?.living && (e === 'pagehide' || document.hidden)) persist(); });
function applySettings() {
  const s = state.settings;
  see.enabled = !s.solid; rig.hand = s.left ? -1 : 1;
  document.body.classList.toggle('left', s.left);
  $('lens-toggle').setAttribute('aria-pressed', !s.noLens); $('lens-toggle').dataset.tip = s.noLens ? 'Magnifier is off' : 'Magnifier is on';
}

// ---------- cameras ----------
const view = (min, max, yaw, pitch, fov, light, pad) => ({ min, max, yaw, pitch, fov, light, pad });
const atWork = (x, y, z) => V(x, y, z).multiplyScalar(KEY).add(work.position);
const atBench = (x, y, z) => V(x, y, z).add(V(VISE_POS.x, TOP, VISE_POS.z));
const FRONTAL = [-0.9, 1.7, 2.9]; // at the wall, light comes from behind you so nothing throws a long shadow
const TASK = [-1.5, 2.8, 1.5]; // the lamp end: shadows of hand and tool fall away from the notch
const precise = (x0, x1, y0, y1, pad) => ({ ...view(atWork(x0, y0, 0), atWork(x1, y1, 0), 0, 0, 14, 0.13, pad), skew: SKEW, lift: LIFT, still: true, sun: 1.5 });
const STATIONS = {
  // Over the desk, close: the paper of the menu lies on the left, so the subject keeps to the right
  title: { ...view(V(-1.02, 0.42, -1.5), V(1.36, 1.86, -1.5), 0, 0.3, 56, 2.1, 1), menu: true },
  home: view(V(-1.62, 0.72, -1.3), V(1.94, 1.95, -1.3), 0, 0.2, 52, 2.4, 1),
  crt: view(V(0, 0, 0), V(0, 0, 0), CRT.yaw, 0, 30, 0.7, 0.95),
  door: view(V(DOOR_X - 0.62, 0.5, 1.7), V(DOOR_X + 0.62, 2.0, 1.7), Math.PI, 0.06, 46, 1.5),
  floor: view(V(DOOR_X - 0.3, -0.42, 1.2), V(DOOR_X + 1.45, 1.15, 1.6), Math.PI - 0.12, 0.34, 46, 1.6),
  back: view(V(DOOR_X - 0.35, 0.3, 1.5), V(1.9, 2.05, 1.5), Math.PI + 0.3, 0.2, 54, 1.9),
  bed: view(V(1.3, 0.2, 0.0), V(2.1, 0.9, 1.6), Math.PI * 1.45, 0.5, 46, 1.2),
  slot: view(V(DOOR_X - 0.24, 0.72, 1.6), V(DOOR_X + 0.24, 1.08, 1.6), Math.PI + 0.1, 0.5, 38, 0.6),
  wall: { ...view(V(RACK.x - RACK.w / 2, RACK.y - RACK.h / 2, -1.78), V(RACK.x + RACK.w / 2, RACK.y + RACK.h / 2, -1.78), 0, 0, 40, 1.1, 1.22), from: FRONTAL, sun: 1.15 },
  bench: view(atBench(-0.56, -0.05, -0.1), atBench(0.46, 0.32, 0.24), -0.04, 0.46, 38, 0.8),
  vise: view(atBench(-0.12, -0.02, 0), atBench(0.16, 0.15, 0.13), -0.42, 0.32, 30, 0.4, 1.2),
  // Precision: the blade fills two thirds of the width, the original right above it
  work: { ...precise(-4.6, 13.8, -1.9, 10, 1), from: TASK },
  mark: { ...precise(-5.6, 16, -5.6, 10, 1), from: TASK },
  sweep: { ...precise(-6, 19, -6, 9, 1), from: TASK },
  // Workbench: step back from the same place to see the vise and the files around it
  around: view(atBench(-0.24, -0.08, -0.1), atBench(0.25, 0.23, 0.14), -0.12, 0.38, 32, 0.45),
};
const TALL = { title: [V(0.2, 0.92, -1.3), V(0.84, 2.1, -1.3)], home: [V(-0.5, 0.75, -1.45), V(0.92, 1.9, -1.45)], bench: [atBench(-0.45, -0.06, -0.1), atBench(0.24, 0.2, 0.24)], wall: [V(RACK.x - RACK.w / 2, RACK.y - RACK.h / 2, -1.78), V(RACK.x + RACK.w / 2, RACK.y + RACK.h / 2, -1.78)], floor: [V(DOOR_X - 0.1, -0.42, 1.2), V(DOOR_X + 1.0, 1.15, 1.6)] };
{ // straight on to the glass of the tube
  const c = room.crt.center, h = CRT.h / 2 + 0.002, w = CRT.w / 2 + 0.002;
  STATIONS.crt.min.set(c.x - w * Math.cos(CRT.yaw), c.y - h, c.z); STATIONS.crt.max.set(c.x + w * Math.cos(CRT.yaw), c.y + h, c.z);
}
function stationOf(b) { // room on the left for the key you are matching
  return { ...view(b.box[0].clone().add(V(-0.095, -0.012, 0)), b.box[1].clone().add(V(0.01, 0.012, 0)), 0, 0, 34, 0.4), from: FRONTAL, sun: 1.1 };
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
let atTable = false; // the whole table in view: phones get a finer picture there, where everything is small
const onPhone = () => matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 600;
let sharp = false; // close work is drawn with more lines, so small cuts stay readable
let relit = 0;
async function goTo(station, seconds = 0.8) {
  let s = typeof station === 'string' ? STATIONS[station] : station;
  // Upright screens: a wider lens and a narrower subject, or the camera would have to stand in the next room
  if (camera.aspect < 0.9 && !s.still && s !== STATIONS.crt) { const t = TALL[station]; s = { ...s, ...(t && { min: t[0], max: t[1] }), fov: station === 'wall' ? 64 : Math.min(64, s.fov * 1.38), ...(station === 'wall' && { pad: 1.02 }) }; }
  const c = V(0, 0, 0).addVectors(s.min, s.max).multiplyScalar(0.5);
  const relight = () => { lightOn(s.menu ? V(0.4, TOP, -1.15) : c, s.light, s.from); sun.intensity = s.sun ?? 1.9; lamp.intensity = s.still ? 1.1 : 4.2; menuLight(!!s.menu, V(0.4, TOP, -1.15)); };
  clearTimeout(relit); if (!seconds) relight(); else relit = setTimeout(relight, seconds * 500); // only the last move sets the light
  document.body.classList.toggle('precise', !!s.still);
  const table = typeof station !== 'string' || ['home', 'bench', 'title'].includes(station); // or a box on the side table, full of small things
  const fine = !!(s.still || s.menu);
  if (fine !== sharp || (table !== atTable && onPhone())) { sharp = fine; atTable = table; setTimeout(resize, seconds * 600); }
  document.body.classList.toggle('wall', station === 'wall');
  await rig.go(s, seconds);
}

// The menu has the desk to itself: cold stripes from the window, the lamp pulled over the keys, a greener tube
const menuScene = makeMenuScene(scene);
function menuLight(on, c) {
  if (on !== menuScene.on) { menuScene.show(on); room.crt.glow = on ? 0.8 : 1; paintTube(); }
  strip.intensity = on ? 0 : STRIP * glow; sun.color.set(on ? 0x7fb2e6 : 0xffc07a); hemi.intensity = on ? 0.85 : 1.25; hemi.color.set(on ? 0x5f8fd0 : 0xa3b2c8); hemi.groundColor.set(on ? 0x1c2740 : 0x4a4036); scene.environmentIntensity = on ? 0.4 : envLight();
  lamp.target.position.copy(on ? V(0.42, TOP, -1.12) : V(0.05, 0, 0.06).add(VISE_POS)); lamp.position.copy(on ? V(0.1, 1.5, -1.0) : room.lampBulb);
  if (!on) return;
  sun.position.copy(c).add(V(0.5, 1.15, -1.35)); lamp.intensity = 1.7; menuScene.blind.position.copy(c).add(V(0.16, 0.3, -0.5)); menuScene.blind.rotation.set(0, -0.35, 0);
}

// Bobbing pointer over whatever should be tapped next
const arrow = new THREE.Mesh(new THREE.ConeGeometry(1, 2.2, 4), new THREE.MeshStandardMaterial({ color: 0xe0a51c, emissive: 0xc47a00, emissiveIntensity: 1, flatShading: true }));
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
const overlayOpen = () => !$('menu').hidden || !$('result').hidden || !$('note').hidden || !$('summary').hidden;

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
  activePointer = e.pointerId; game.lesson = false;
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

// Six in the morning, with something still in your hands: every wait ends at once, and home() clears up behind it
class SunUp extends Error {}
// Wait for a tap on one of the objects, or on a button: [{ id, label, kind }]
// live: news (mail, a knock) ends the wait with 'news', so the caller can offer something else
function ask(objects, buttons = [], second = null, live = false) {
  if (game.sunrise) return Promise.reject(new SunUp());
  return new Promise((resolve, reject) => {
    const clear = () => { picking = secondary = game.news = game.answer = game.stop = null; game.ready = game.lesson = false; canvas.style.cursor = ''; ui.actions(); }, done = (o) => { clear(); resolve(o); };
    picking = { objects, done };
    game.answer = done; game.stop = () => { clear(); reject(new SunUp()); };
    if (live) game.news = () => done('news');
    secondary = second && ((e) => { const r = second(e); if (r) done(r); });
    ui.actions(buttons.map((b) => ({ ...b, onClick: () => done(b.id) })));
    game.ready = true;
  });
}
// Hand control to a controller until it finishes or a button ends the step.
// make(finish) builds it; buttons(finish, ctrl, redraw) lists what is offered.
async function hands(make, buttons) {
  if (game.sunrise) throw new SunUp();
  let finish;
  const done = new Promise((r, no) => { finish = r; game.stop = () => no(new SunUp()); });
  const ctrl = make(finish);
  handler = game.active = ctrl;
  const redraw = () => ui.actions(buttons ? buttons(finish, ctrl, redraw) : []);
  redraw();
  game.ready = true;
  try { return await done; } finally {
    game.ready = game.lesson = false; activePointer = null;
    handler = game.active = secondary = game.stop = null;
    canvas.style.cursor = '';
    ui.actions();
    await ctrl.dispose();
  }
}
const say = (title, text) => ui.task(title, text);
// Full instructions the first two times, a short reminder after that
function teach(title, long, short) {
  const n = (state.seen[title] = (state.seen[title] || 0) + 1);
  game.lesson = n === 1 && state.night === 1; // the first night holds its breath while you read something for the first time
  say(title, n <= 2 || !short ? long : short);
}

// ---------- shop menus ----------
function openMenu() {
  $('m-sound').checked = !state.settings.muted; $('m-quick').checked = state.settings.quick;
  $('m-see').checked = !state.settings.solid; $('m-lens').checked = !state.settings.noLens; $('m-left').checked = state.settings.left; $('m-remain').checked = state.settings.remain;
  for (const k of Object.keys(saves.VOL)) $(`v-${k}`).value = state.settings.vol[k];
  $('m-stats').textContent = `Jobs done: ${state.done}. Perfect matches: ${state.perfect}. Earned so far: $${state.earned}.`;
  $('m-quality').value = state.settings.quality;
  $('m-confirm').hidden = true; $('m-reset').hidden = false;
  $('menu').hidden = false;
  $('m-close').focus({ preventScroll: true });
}
$('open-menu').innerHTML = artIcon('menu', 26); $('open-menu').dataset.tip = 'Settings'; $('open-menu').onclick = openMenu;
$('lens-toggle').innerHTML = artIcon('zoom', 28);
$('m-close').onclick = () => { $('menu').hidden = true; };
$('m-sound').onchange = (e) => { state.settings.muted = !e.target.checked; setMuted(state.settings.muted); persist(); };
$('m-quick').onchange = (e) => { state.settings.quick = e.target.checked; persist(); };
const setting = (id, key, invert) => { $(id).onchange = (e) => { state.settings[key] = e.target.checked !== invert; applySettings(); persist(); if (key === 'left' && rig.station) goTo(rig.station, 0.4); }; };
for (const k of Object.keys(saves.VOL)) $(`v-${k}`).oninput = (e) => { state.settings.vol[k] = +e.target.value; setVolumes(state.settings.vol); persist(); };
$('m-quality').onchange = (e) => { state.settings.quality = e.target.value; resize(); persist(); };
setting('m-see', 'solid', true); setting('m-lens', 'noLens', true); setting('m-left', 'left', false); setting('m-remain', 'remain', false); $('m-remain').addEventListener('change', () => applyMoney());
$('lens-toggle').onclick = () => { state.settings.noLens = !state.settings.noLens; sfx.click(); applySettings(); persist(); };
$('m-reset').onclick = () => { $('m-confirm').hidden = false; $('m-reset').hidden = true; $('m-keep').focus(); };
$('m-keep').onclick = () => { $('m-confirm').hidden = true; $('m-reset').hidden = false; };
// A copy of the game as a file: to keep, or to carry on in another browser or the Windows version
$('m-export').onclick = () => { persist(); const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' })), download: `key-to-success-night-${state.night}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
$('m-import').onclick = () => $('m-file').click();
$('m-file').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const s = saves.fromFile(await f.text()); if (!s) { ui.note('That is not a saved game', 'Choose a file made with “Save a copy”.', undefined, false); return; }
  if (await ui.confirm('Load this game?', `Night ${s.night}, ${s.done} jobs done, $${s.money.toLocaleString('en-US')}. It takes the place of the game you have open.`, 'Load it')) { state = s; saves.save(s); location.reload(); }
};
$('m-erase').onclick = () => { saves.reset(); location.reload(); };
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('menu').hidden) $('menu').hidden = true; else if (os.open) game.leave?.(); else if (game.living && !overlayOpen()) openMenu();
});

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

// ---------- an envelope of work, start to finish ----------
// Carry an envelope in front of you while you turn round with it
const carry = (env, seconds = 0.5) => { hold.position.set(0, 0, 0); pivot.rotation.set(0, 0, 0); pivot.add(env); return flyTo(env, camera, { p: held() ? V(0, -0.13, -0.5) : V(0.05, -0.1, -0.34), r: E(0.85, 0, 0.06), seconds }); };
const atSpot = (env, spot, seconds = 0.7) => flyTo(env, world, { p: spot.p, r: spot.r, arc: 0.05, seconds });

function originalOf(job) {
  const type = typeById(job.family), target = cutProfile(type, job.depths);
  return { type, target, original: prop(new Key(type, target, { original: true, finish: job.worn ? (/brass/i.test(type.finish) ? 'agedBrass' : 'steel') : type.finish })) };
}
// A copy finished before the game was closed
function rebuilt(made) {
  const key = prop(new Key(typeById(made.family))); key.profile.h.set(made.h); key.blade.refresh(); key.scale.setScalar(KEY); key.visible = false; scene.add(key);
  return { key, right: made.input.right, score: made.score, input: made.input };
}

// Through the slot, into the basket
async function dropIn(env, n = 0) {
  const d = room.door, to = d.basket(n);
  world.add(env); env.position.copy(d.outside); env.rotation.set(0, Math.PI, 0);
  sfx.slot();
  tween(0.25, (k) => d.flap(-k)).then(() => tween(0.35, (k) => d.flap(k - 1)));
  await flyTo(env, world, { p: d.slotIn, r: E(-0.3, Math.PI, 0), seconds: 0.3 });
  await flyTo(env, world, { p: to.p, r: to.r, seconds: 0.35 });
  sfx.paper();
}

// Held up in front of you, flap towards you and mouth at the top. Keys slide in and out along it.
const FRONT = { r: E(Math.PI / 2 - 0.22, 0, 0) };
function envelopeUp(env, seconds = 0.7, above = false) { // above: leave room over it for a card of keys
  const fov = rig.station.fov, far = Math.max(inView(fov, above ? 0.44 : 0.33), inView(fov, 0.25) / camera.aspect);
  hold.position.set(0, 0, 0); pivot.rotation.set(0, 0, 0);
  const p = V(0, above ? -0.085 : -0.045, -far);
  return Object.assign(flyTo(env, camera, { p, r: FRONT.r, arc: 0.03, seconds }), { p });
}
const inPocket = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0))); // flat between the sheets, head towards the mouth
const pocketSpot = (env, out, i = 0) => V(i * 0.02 - 0.004, 0.0043, out ? -env.userData.depth / 2 - 0.05 : 0.002);

async function openEnvelope(order, env) {
  game.step = 'open-env';
  env.userData.flap(0);
  const there = goTo('bench', 0.9); const up = envelopeUp(env, 0.9); await Promise.all([there, up]);
  teach('Open the envelope', 'Tap it to lift the flap.', 'Tap it.');
  if (!state.settings.quick) await ask([env]);
  const { type, target, original } = originalOf(order);
  Object.assign(game, { type, target, original });
  original.scale.setScalar(KEY); env.add(original); original.position.copy(pocketSpot(env)); original.quaternion.copy(inPocket);
  sfx.tear();
  await tween(0.45, (k) => env.userData.flap(k));
  sfx.paper();
  await flyTo(original, env, { p: pocketSpot(env, true), q: inPocket, s: KEY, seconds: 0.55 }); // up and out of the mouth
  sfx.clink();
  const spot = benchSpots[0], down = () => { tween(0.8, (k) => env.userData.flap(1 - 0.1 * k)); return atSpot(env, spot, 0.8); }; // the flap may not go through the table
  if (state.settings.quick) { world.attach(original); await down(); } else {
    game.step = 'look';
    sizeHold(0.12, 0.1);
    // One movement: the key turns to face you while the envelope goes down on the bench
    down(); holdUp(original, { seconds: 0.8 });
    teach('Look it over', 'Drag to turn it. Note the head, the hole, the groove and the metal.', 'Drag to turn it.');
    await hands(() => new Inspecting(pivot, { yaw: 0, pitch: 0 }), (done) => [{ label: 'Find a blank', onClick: done }]);
  }
  return original;
}

// Orders of several keys: blanks for all of them are fetched at once and wait on the tray, and every finished
// copy goes on to a card with a place for each.
Object.assign(game, { spares: [], route: null, marks: null, keep: null, props: new Set() }); // props: every loose key and card on the bench, in case the night ends under your hands
const prop = (o) => (game.props.add(o), o);
const spareSpot = (i) => ({ p: room.blankSpot.p.clone().add(V(0.004 * (i % 2), 0.0035 * Math.floor(i / 2), i % 2 ? 0.026 : -0.026)), r: room.blankSpot.r });
const CARD = { p: V(0.3, TOP + 0.001, -1.27), r: E(0, -0.12, 0) };
const clearSpares = () => { if (!game.spares.length) return; game.spares.forEach((k) => k.dispose()); game.spares = []; applyState(); };
const cardUp = (card, seconds = 0.5) => { const fov = rig.station.fov; return flyTo(card, camera, { p: V(0, 0.005, -Math.max(inView(fov, 0.27), inView(fov, 0.215) / camera.aspect)), r: FRONT.r, arc: 0.02, seconds }); };
const onCard = (key, card, i, seconds = 0.45) => flyTo(key, card, { p: card.userData.spot(i), q: inPocket, s: KEY, seconds });
async function stow(key, card, i, last) {
  say(last ? 'That’s the set' : `Key ${i} is done`, last ? 'Every copy is on the card.' : 'It goes on the card with its number.');
  if (state.settings.quick) { await onCard(key, card, i); sfx.clink(); return; }
  await cardUp(card, 0.4); await onCard(key, card, i, 0.4); sfx.clink();
  if (!last) { await wait(0.25); flyTo(card, world, { ...CARD, seconds: 0.5 }).then(() => sfx.paper()); }
}

async function workOrder(order, env) {
  order.now = 0; game.order = order;
  Object.assign(game, { clock: order.secs || 0, ticking: true });
  shavings.clear();
  gear.vise.set(0);
  ui.slip(order);
  clearSpares(); game.route = game.marks = null;
  const card = order.copies > 1 ? prop(makeKeyCard(order.no, order.copies)) : null;
  if (card) { world.add(card); card.position.copy(CARD.p); card.rotation.copy(CARD.r); }
  const original = await openEnvelope(order, env), copies = order.made.map(rebuilt);
  if (card) copies.forEach((c, i) => { card.add(c.key); c.key.visible = true; c.key.position.copy(card.userData.spot(i + 1)); c.key.quaternion.copy(inPocket); });
  while (copies.length < order.copies) {
    order.now = copies.length;
    ui.slip(order);
    const copy = await cutOne(order, original);
    if (!copy) break;
    copies.push(copy);
    order.made.push({ family: copy.key.type.id, h: Array.from(copy.key.profile.h, (v) => Math.round(v * 1e4) / 1e4), score: copy.score, input: copy.input }); persist();
    if (card) { ui.slip({ ...order, now: copies.length }); game.step = 'stow'; if (copies.length < order.copies) toHolder(original, 0.6); await stow(copy.key, card, copies.length, copies.length === order.copies); }
    if (copy.aside) break;
  }
  clearSpares();
  game.ticking = false; order.secs = game.clock;
  if (copies.length < order.copies) { // set aside: everything goes back in its envelope
    for (const k of [original, ...copies.map((c) => c.key)]) k.dispose();
    card?.removeFromParent(); env.userData.flap(0); ui.slip(null);
    return null;
  }
  return pack(order, original, copies, env, card);
}

// Keys back in, flap down, out through the slot
async function pack(order, original, copies, env, card) {
  game.step = 'pack';
  const all = [original, ...copies.map((c) => c.key)];
  await goTo('bench', 0.6);
  if (card) { // the set, strapped down, slides in as one
    say('Pack the set', 'The original goes back on the left.');
    await cardUp(card, 0.35); await onCard(original, card, 0); sfx.clink();
    teach('Pack the set', `The original and ${copies.length} copies, each in its place. Tap the card to strap them down.`, 'Tap the card to strap them down.');
    if (!state.settings.quick) await ask([card]);
    sfx.strap(); await tween(0.22, (k) => card.userData.strap(k)); await wait(0.2);
    tween(0.6, (k) => env.userData.flap(0.9 + 0.1 * k));
    const up = envelopeUp(env, 0.6, true), above = V(0, 0.0017, -env.userData.depth - 0.002).applyEuler(FRONT.r).add(up.p); // straight over the mouth
    flyTo(card, camera, { p: above, r: FRONT.r, seconds: 0.5 }); await up; await wait(0.12); sfx.paper();
    await flyTo(card, env, { p: V(0, 0.0017, 0.001), r: E(0, 0, 0), seconds: 0.6 });
  } else {
  say('Pack it up', 'Both keys go back in the envelope.');
  tween(0.6, (k) => env.userData.flap(0.9 + 0.1 * k)); await envelopeUp(env, 0.6);
  for (const [i, k] of all.entries()) { const x = Math.min(2, i) - Math.min(2, all.length - 1) / 2; await flyTo(k, env, { p: pocketSpot(env, true, x), q: inPocket, s: KEY, seconds: 0.45 }); await flyTo(k, env, { p: pocketSpot(env, false, x), q: inPocket, s: KEY, seconds: 0.3 }); sfx.clink(); }
  }
  teach('Seal it', 'Tap the envelope to press the flap down.', 'Tap to seal.');
  if (!state.settings.quick) await ask([env]);
  sfx.paper();
  await tween(0.35, (k) => env.userData.flap(1 - k));
  sfx.click();
  all.forEach((k) => (k.visible = false)); card?.removeFromParent();
  game.step = 'post';
  carry(env);
  await goTo('slot', 1);
  teach('Send it back', 'Tap the mail slot. Somebody will collect it.', 'Tap the slot.');
  if (!state.settings.quick) await ask([room.door.slotHit, env]);
  sfx.slot();
  tween(0.3, (k) => room.door.flap(k)).then(() => tween(0.5, (k) => room.door.flap(1 - k)));
  await flyTo(env, world, { p: room.door.slotIn, r: E(0, Math.PI, 0), seconds: 0.3 });
  await flyTo(env, world, { p: room.door.outside.clone().add(V(0, -0.02, 0.1)), r: E(0.2, Math.PI, 0), seconds: 0.25 });
  env.visible = false;
  return { original, all, copies, seconds: game.clock };
}

// ---------- living here: the desk, the computer, the door ----------
const envs = new Map(), cartons = new Map(); // what is lying about, by job or parcel number
const benchSpots = [room.envelopeSpot, ...[0, 1, 2].map((i) => ({ p: V(-1.0, TOP + 0.013 + i * 0.06, -1.27), r: E(0, 0.05, 0) }))];
const withStatus = (...st) => state.jobs.filter((j) => st.includes(j.status));
const envOf = (job) => envs.get(job.no) || envs.set(job.no, makeEnvelope(job.no)).get(job.no);
function cartonOf(o) {
  if (!cartons.has(o.no)) {
    const big = o.kind === 'tool' && eco.itemById(o.id).tier >= 3, c = makeCarton(...(o.kind !== 'tool' ? [0.24, 0.13, 0.19] : big ? [0.46, 0.34, 0.4] : [0.34, 0.22, 0.27]), o.kind === 'tool' ? 'FERROW' : 'BLANKS');
    cartons.set(o.no, c); world.add(c);
  }
  return cartons.get(o.no);
}
function layOut() { // put everything the save says is here where it belongs
  withStatus('slot').forEach((j, i) => { const e = envOf(j), t = room.door.basket(i); world.add(e); e.position.copy(t.p); e.rotation.copy(t.r); });
  withStatus('bench').forEach((j, i) => { const e = envOf(j), t = benchSpots[i]; world.add(e); e.position.copy(t.p); e.rotation.copy(t.r); });
  state.orders.filter((o) => o.here).forEach((o, i) => { const c = cartonOf(o); c.position.copy(room.door.crate(i)); c.rotation.y = Math.PI + 0.2 * (i % 3) - 0.15; });
}

// ---------- the shift ----------
const nn = (n) => String(n).padStart(2, '0');
// Time stands still whenever you can't be expected to be working
const halted = () => overlayOpen() || document.hidden || !!game.story || !!game.lesson || !!game.porter || (state.night === 1 && !state.done && !jobs.active(state).length);
// Anything that earns starts the night, if the button hasn't
function beginShift() { if (!jobs.startNight(state)) return false; sfx.clunk(); ui.toast(`Night ${nn(state.night)} has begun. The clock is running.`); applyMoney(); persist(); return true; }
// One piece of work, from picking it up to putting it down. At six it may be finished, and nothing else
async function onTheJob(fn) { beginShift(); game.op = true; try { return await fn(); } finally { game.op = false; if (state.phase === 'closing') game.sunrise = true; } }
function showLines() { ui.lines(game.living && line.has(state) ? line.report(state) : null, state.line.out.length, () => { if (game.step !== 'home') return; if (state.line.out.length && back && !eco.owns(state, 'packer')) back.sendAll(); else game.answer?.('line'); showLines(); }); }
function sixOClock() { persist(); sfx.bell(); if (!game.op) return sunUp(); game.grace = GRACE; ui.toast('Six o’clock. Finish what is in your hands.'); applyMoney(); }
function sunUp() { game.keep?.(); game.grace = 0; game.sunrise = true; if (os.open) game.leave?.(); game.stop?.(); }
// Whatever was lying about when the night ended under your hands goes back where it lives
async function tidy() {
  game.keep?.(); game.keep = null; persist(); handler = game.active = null; game.ticking = game.story = false; game.route = game.marks = null; game.spares = [];
  for (const o of game.props) { o.dispose ? o.dispose() : o.removeFromParent(); } game.props.clear();
  for (const e of envs.values()) { e.visible = true; e.userData.flap(0); }
  gear.vise.set(0); shavings.clear(); const d = gear.machines.duplicator; if (d) { d.left.set(0); d.right.set(0); d.carriage.position.set(0, 0, 0); }
  ui.slip(null); ui.belt(); ui.readout(''); ui.buff(null); pointAt(null); rig.zoom.k = 1; rig.zoom.x = rig.zoom.y = 0; hintLamps.forEach((l) => (l.intensity = 0)); document.body.classList.remove('reading-item');
  mood.quiet = false; document.body.classList.remove('showing'); porter.reset(); table.reset(); salvage.reset(); if (back.inside) await back.leave(); applyState(); layOut();
}

function news(e) {
  if (e.closing) return sixOClock();
  if (e.aim) { sfx.stamp(); ui.toast(`Tonight’s aim: ${e.aim.text.toLowerCase()}. ${e.aim.prize}.`, 'good'); applyState(); persist(); return; }
  if (e.mile) { sfx.level(); ui.toast(`You have earned your first ${dollars(e.mile)}.`, 'good'); persist(); return; }
  if (e.warn) { if (e.warn === 'hour') ui.toast(WARNINGS.hour); sfx.chime(e.warn === 'hour' ? 1 : 2); return; }
  if (e.line) { if (e.line.made || e.line.blank) { if (!e.line.made && game.step !== 'pick') for (const b of room.boards) if (b.type.id === e.line.blank.family) b.setStock(onWall(b.type.id)); return back.event(e.line); } back.event(e.line); applyMoney(); persist(); if (['home', 'annex', 'line'].includes(game.step)) game.news?.(); return; }
  if (e.mail) { sfx.mail(); paintTube(); if (os.open) os.draw(); else if (game.step === 'home') ui.toast(`Mail from ${senderOf(e.mail.from).name}`); }
  if (e.board) { paintTube(); if (os.open) os.draw(); if (game.step === 'home') game.news?.(); persist(); return; } // pinned up without a word
  if (e.slot) dropIn(envOf(e.slot), withStatus('slot').length - 1);
  if (e.parcel) { sfx.knock(2); setTimeout(() => sfx.thump(), 900); layOut(); ui.toast('A delivery, inside your door.'); }
  if (e.crate) salvage.arrive(e.crate);
  e.visit && table.knock(e.visit); e.left && table.left(e.left);
  applyMoney(); persist();
  game.news?.();
}
function applyMoney() { ui.setMoney(state.money - (game.owed || 0), !game.living); ui.setHeat(state.heat); ui.setRep(state.rep); const rk = limitless.rank(state); if (rk) { ui.setLevel(rk, 'Limitless', limitless.toNext(state)); if (game.rank && rk > game.rank) { sfx.level(); ui.toast(`Limitless, rank ${rk}. Every job pays 5% more, and asks for more.`, 'good'); } game.rank = rk; } else ui.setLevel(levelOf(state), levelName(levelOf(state)), progress(state).k); ui.setNight({ n: state.night, time: jobs.stamp(state), k: jobs.spent(state), left: game.grace || jobs.left(state), phase: game.grace ? 'grace' : state.phase, held: state.phase === 'shift' && halted(), show: state.settings.remain, parcels: state.orders.filter((o) => !o.here).length }); }

const os = new OS({
  accept(no) { beginShift(); const ok = jobs.accept(state, no); if (ok) { sfx.click(); applyMoney(); persist(); if (jobs.inHand(state).length >= jobs.slots(state) || !jobs.offers(state).length) setTimeout(() => game.leave?.(), 650); } else sfx.wrong(); return ok; },
  toLine(no) { beginShift(); const ok = jobs.acceptToLine(state, no); if (ok) { sfx.clunk(); applyState(); persist(); } else sfx.wrong(); return ok; },
  decline(no) { jobs.decline(state, no); sfx.key(); persist(); },
  answer(id, i) { const ok = jobs.answer(state, id, i); if (ok) { sfx.key(); applyMoney(); persist(); } else sfx.wrong(); return ok; },
  order(kind, id) { const o = eco.order(state, kind, id); if (o) { jobs.ship(state, o); sfx.buy(); applyMoney(); persist(); } else sfx.wrong(); return o; },
  full() { state.settings.full = !state.settings.full; persist(); os.place(); },
  // The production line: send, take back, take on wholesale, post what is finished
  line(what, no) { beginShift(); const r = what === 'send' ? back.sendAll() ?? true : line[what](state, no); if (r) { if (what !== 'send') sfx.clunk(); for (const [n, e] of envs) if (!withStatus('slot', 'bench').some((j) => j.no === n)) { e.removeFromParent(); envs.delete(n); } layOut(); applyState(); persist(); } else sfx.wrong(); return !!r; },
  buyVault() { const ok = lot000.buy(state); if (ok) { sfx.cash(); sfx.thump(); applyState(); persist(); ui.toast('The Black Vault. It is waiting in your back room.', 'good'); } else sfx.wrong(); return ok; }, vault: () => shot('black-vault', () => makeVault().g, { w: 112, h: 74, yaw: 0.5, pitch: 0.25 }), made: (id) => shot(`m-${id}`, () => madeModel(id), { w: 92, h: 54, yaw: 0.5, pitch: 0.9 }),
  cabinet() { game.toCabinet = true; game.leave?.(); },
  drop() { const c = market.buyDrop(state); if (c) { jobs.shipCrate(state, c); sfx.buy(); applyMoney(); persist(); } else sfx.wrong(); return !!c; },
  bid(no) { const c = market.buyLot(state, no); if (c) { jobs.shipCrate(state, c); sfx.buy(); applyMoney(); persist(); } else sfx.wrong(); return !!c; },
  // Anything done to things you own: sell, appraise, mend, use, keep. fn changes the state and says whether it worked.
  salvage(fn, sound = 'click') { const r = fn(); if (r) { sfx[sound](); applyState(); persist(); } else sfx.wrong(); return r; },
  thing: (id) => { const d = thingById(id); return shot(`t-${id}`, () => makeItem(d), { w: 92, h: 54, yaw: 0.6, pitch: 0.75 }); }, crate: (kind) => shot(`c-${kind}`, () => (kind === 'mystery' ? dropBox({ no: 1, cond: 0 }).root : makeContainer(kind).group), { w: 112, h: 74, yaw: 0.55, pitch: 0.42 }),
  read() { paintTube(); persist(); }, settings: openMenu, leave: () => game.leave?.(),
  rect() { // the glass, as it lies on the screen; the whole screen where that would be too small to read
    if (innerWidth < 760 || innerHeight < 520 || state.settings.full) return { x: 0, y: 0, w: innerWidth, h: innerHeight };
    const c = room.crt.center, at = (sx, sy) => V(c.x + Math.cos(CRT.yaw) * sx * CRT.w / 2, c.y + sy * CRT.h / 2, c.z - Math.sin(CRT.yaw) * sx * CRT.w / 2).project(camera), a = at(-1, 1), b = at(1, -1);
    const x = (a.x + 1) * innerWidth / 2, y = (1 - a.y) * innerHeight / 2; return { x, y, w: (b.x + 1) * innerWidth / 2 - x, h: (1 - b.y) * innerHeight / 2 - y };
  },
});
document.addEventListener('contextmenu', (e) => { if (os.open && e.target.closest('#os')) { e.preventDefault(); game.leave?.(); } });

async function useComputer(app) {
  game.step = 'crt-go';
  sfx.click();
  await goTo('crt', 0.7);
  rig.update(0);
  measureTube();
  document.body.classList.add('at-crt');
  game.step = 'crt'; game.ready = true;
  await new Promise((done) => { game.leave = done; os.show(state, app); });
  game.leave = null; game.ready = false;
  os.hide(); document.body.classList.remove('at-crt');
  sfx.click(); paintTube(); persist();
}

// Heat you can hear. Nothing here costs you anything; it's the city noticing.
let uneasy = 70, sirenLeft = 0;
function unease(dt) {
  if (!game.living || overlayOpen() || state.phase !== 'shift') return;
  sirenLeft = Math.max(0, sirenLeft - dt); mood.siren += ((sirenLeft ? 1 : 0) - mood.siren) * Math.min(1, dt * 0.9);
  if (state.heat < 2 || withStatus('visiting').length || (uneasy -= dt * (state.heat - 1)) > 0) return;
  uneasy = 110 + Math.random() * 130;
  const k = Math.random();
  if (k < 0.5) sirenLeft = 9 + state.heat * 2;
  else if (k < 0.75 || state.heat < 3) { sfx.steps(5); setTimeout(() => { if (game.step === 'home') ui.toast('Footsteps in the corridor. They stop at your door, and go on.'); }, 2300); } else { sfx.knock(2); room.door.knock = 1; setTimeout(() => { if (game.step === 'home') ui.toast('Two knocks. Nobody says anything.'); }, 1200); }
}

// What would be worth doing now, for the line at the bottom
function prompt() {
  if (state.phase === 'prep') return ['Before the shift', 'The clock is stopped at ten. Buy, read and look round. Starting any work starts the night.'];
  const bench = withStatus('bench'), slot = withStatus('slot'), here = state.orders.some((o) => o.here), unread = state.mail.filter((m) => !m.read && !m.gone).length, n = (j) => String(j.no).padStart(3, '0');
  if (withStatus('visiting').length) return ['Somebody is at the door', 'Three knocks. Then nothing.'];
  if (withStatus('left').length) return ['Something heavy is inside your door', 'They let themselves out.'];
  if (slot.length) return [slot.length > 1 ? `${slot.length} envelopes in the basket` : `Job ${n(slot[0])} is in the basket`, 'Turn round to the door and collect it.'];
  if (here) return ['A box by the door', 'Ferrow Supply has been. Go and open it.'];
  if (salvage.here().length && !salvage.busy()) return [boxById(salvage.here()[0].kind).name, salvage.here()[0].price ? 'It’s outside your door. Fetch it when you like.' : 'It came out of the other one. Put it on the side table when you like.'];
  if (salvage.onTable()) return ['There is a box on the side table', salvage.onTable().open ? 'You haven’t emptied it.' : 'Yours. Still shut.'];
  if (withStatus('table').length) return ['It’s still on the side table', 'Closed, for now.'];
  if (state.line.out.length) return [state.line.out.length > 1 ? `${state.line.out.length} orders are finished` : `${state.line.out[0].name}: finished`, 'In the out tray in the back room. Post them to be paid.'];
  if (bench.length) return [`Job ${n(bench[0])} is on the bench`, 'Tap the envelope when you’re ready.'];
  if (unread) return [unread > 1 ? `${unread} unread messages` : 'One unread message', 'Tap the computer to read your mail.'];
  if (withStatus('coming').length) return ['On its way', 'Listen for the mail slot.'];
  if (state.orders.length) return ['Waiting for Ferrow Supply', 'There is work on the board meanwhile.'];
  const open = jobs.offers(state).length;
  if (open) return [open > 1 ? `${open} commissions on the board` : 'One commission on the board', state.done === 1 && state.tools.length < 2 ? 'And a better file is under Workshop, if you can spare the money.' : 'Take your pick on the computer.'];
  return ['Another job in a moment', 'The board fills itself. Look in on the computer.'];
}

// The blind over the window. Tap the window, or press B.
let blindMove = 0;
function toggleBlind() { const me = ++blindMove, from = room.window.blind, to = (state.settings.blind = !state.settings.blind) ? 1 : 0; for (let i = 0; i < 5; i++) setTimeout(() => sfx.ratchet(), i * 70); tween(0.55, (k) => { if (me === blindMove) room.window.setBlind(from + (to - from) * k); }); persist(); }
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'b' && !e.repeat && !overlayOpen() && !os.open && game.living && !e.target.closest?.('input,select')) toggleBlind(); });
const QUICK = [{ id: 'crt', label: 'Computer', icon: 'computer' }, { id: 'inventory', label: 'Inventory', icon: 'bag' }, { id: 'workshop', label: 'Workshop upgrades', icon: 'wrench' }, { id: 'night', label: 'End the night', icon: 'moon' }];
// Nothing in hand and nothing on its way
const calm = () => jobs.left(state) < 60 && !jobs.active(state).length && !jobs.offers(state).length && !state.orders.length && !state.crates.length;
async function endNight() {
  if (state.phase !== 'shift') return;
  const open = jobs.unfinished(state), offers = jobs.offers(state).filter((j) => !j.ref).length, n = (j) => `${String(j.no).padStart(3, '0')} ${j.name}`;
  const text = [...open.map((u) => `${n(u.job)}: ${['line', 'tray'].includes(u.job.status) ? line.overnightFor(state) ? `on the line, which runs on for ${Math.round(line.overnightFor(state))} seconds` : 'on the line, where it waits until tomorrow' : u.lost ? 'will be lost, and noticed' : u.nights > 1 ? `keeps until night ${u.job.due}` : 'keeps until tomorrow night'}`), offers ? `${offers} offer${offers > 1 ? 's' : ''} you haven’t taken will go elsewhere.` : '', jobs.rentOf(state) ? `Rent tonight: $${jobs.rentOf(state)}.` : ''].filter(Boolean).join('\n') || 'Everything is done. The rest can wait.';
  if (!await ui.confirm('End the night?', text, 'End night', { no: 'Stay up', danger: open.some((u) => u.lost) })) return;
  await closeShift();
}
// The one way a night ends, whether you went to bed or the sun came up
async function closeShift(sunrise = false) {
  game.step = 'sleep'; game.living = false; game.op = false; game.grace = 0; ui.goal(); ui.quick(); document.body.classList.remove('quick-on');
  if (sunrise) { say('Six o’clock', 'That’s the shift.'); await goTo('home', 0.5); await wait(0.9); }
  sfx.click(); goTo('bed', 1.2); await wait(0.9);
  const black = $('black'); black.classList.add('on'); await wait(0.7);
  jobs.endNight(state); game.sunrise = false; persist();
  await morning();
  black.classList.remove('on');
}
// Also after a reload half-way through: the books are closed once, the page can be read again
async function morning() {
  for (const [no, e] of envs) if (!withStatus('slot', 'bench').some((j) => j.no === no)) { e.removeFromParent(); envs.delete(no); }
  layOut(); table.lay();
  if (state.page) { const g = goals(state, eco).find((x) => x[0] === 'Next purchase'); await showSummary({ ...state.page, buy: g && `${g[1]}. You have ${dollars(state.money)}.` }, state.xp); }
  state.page = null; persist(); applyState(); game.living = true;
  if (state.mail.some((m) => !m.read)) sfx.mail();
}
async function home() {
  for (;;) {
    if (state.phase === 'closing') await closeShift(true);
    goTo('home', 0.9);
    try { await evening(); } catch (e) { if (!(e instanceof SunUp)) throw e; await tidy(); }
  }
}
async function evening() {
  for (;;) {
    if (state.phase === 'closing') return;
    if (state.night === 1 && state.done && !state.seen.shift) { state.seen.shift = 1; persist(); await ui.note('Ten to six', 'Your shift ends at 6 AM. Better tools mean more jobs before sunrise.\n\nThe clock at the top shows how much of the night is left.', undefined, false); }
    game.step = 'home'; ui.slip(null); ui.goal([...goals(state, eco), ...aims.view(state).map((a) => ['Tonight', a.text + (a.done ? '. Done' : ''), a.done ? 1 : a.late ? null : a.of / a.n])]);
    say(...prompt());
    const bench = withStatus('bench'), visit = withStatus('visiting')[0], left = table.waiting()[0], onTable = withStatus('table')[0] || salvage.onTable(), crate = !salvage.busy() && salvage.here()[0], door = visit || left || withStatus('slot').length || state.orders.some((o) => o.here);
    mood.quiet = !!visit;
    const b = [], prep = state.phase === 'prep';
    if (prep) b.push({ id: 'start', label: `Start night ${nn(state.night)}`, icon: 'moon' });
    if (door) b.push({ id: 'door', label: visit ? 'Answer the door' : 'Go to the door', icon: 'door' });
    if (onTable) b.push({ id: 'table', label: 'Side table', kind: door ? 'secondary' : 'primary' });
    if (crate) b.push({ id: 'crate', label: crate.price ? 'Get the package' : 'Put it on the table', icon: crate.price ? 'door' : 'crate', kind: door ? 'secondary' : 'primary' });
    bench.forEach((j, i) => b.push({ id: j.no, label: `Start job ${String(j.no).padStart(3, '0')}`, kind: door || onTable || crate || i ? 'secondary' : 'primary' }));
    const open = jobs.offers(state).length, free = jobs.inHand(state).length < jobs.slots(state); if (open && free && state.done && !prep) b.push({ id: 'board', label: `Job board (${open})`, icon: 'contract', kind: b.length ? 'secondary' : 'primary' });
    if (eco.owns(state, 'annex')) b.push({ id: 'annex', label: state.line.out.length ? `Back room (${state.line.out.length})` : 'Back room', icon: 'factory', kind: 'secondary' });
    if (!b.length) b.push({ id: 'door', label: 'Turn round', kind: 'secondary', icon: 'door' });
    if (prep) for (const x of b) if (x.id !== 'start') x.kind = 'secondary';
    if (!prep && calm()) b.push({ id: 'night', label: 'End the night', icon: 'moon' });
    ui.quick(QUICK.filter((q) => q.id !== 'night' || !prep).map((q) => ({ ...q, badge: q.id === 'crt' ? state.mail.filter((m) => !m.read && !m.gone).length : 0 })), (id) => game.answer?.(id)); document.body.classList.add('quick-on');
    const o = await ask([room.crt.hit, room.door.hit, room.window.hit, ...bench.map((j) => envs.get(j.no))], b, null, true);
    ui.quick(); document.body.classList.remove('quick-on');
    if (o === 'news') continue;
    if (o === room.window.hit) { toggleBlind(); continue; }
    if (o === 'crt' || o === room.crt.hit) { await useComputer(); await atCabinet(); goTo('home', 0.6); continue; }
    if (o === 'start') { beginShift(); continue; }
    if (o === 'night') { await endNight(); goTo('home', 0.9); continue; }
    if (game.toCabinet) game.toCabinet = false;
    if (o === 'annex') { await backRoom(); goTo('home', 0.9); continue; }
    if (['inventory', 'workshop', 'board', 'line'].includes(o)) { await useComputer(o); goTo('home', 0.6); continue; }
    if (o === 'crate') { await onTheJob(() => salvage.haul(crate)); goTo('home', 0.9); continue; }
    if (o === 'table') { await onTheJob(() => (onTable.price !== undefined && onTable.at ? salvage : table).work(onTable)); goTo('home', 0.9); continue; }
    if (o === 'door' || o === room.door.hit) { const job = await atDoor(); if (job) await onTheJob(() => doJob(job)); layOut(); goTo('home', 0.9); continue; }
    const job = bench.find((j) => j.no === o || envs.get(j.no) === o);
    if (job) { await onTheJob(() => doJob(job)); layOut(); goTo('home', 0.9); }
  }
}

async function atCabinet() {
  if (!game.toCabinet) return; game.toCabinet = false; game.step = 'cabinet'; const two = eco.owns(state, 'display2'), mid = (CABINET.min.z + CABINET.max.z) / 2, tall = held();
  const stop = (z0, z1) => goTo(view(V(CABINET.min.x, CABINET.min.y - 0.02, z0), V(CABINET.max.x, CABINET.max.y, z1), -Math.PI / 2, 0.02, 36, 1.5, 1.02), 1); let right = false;
  for (;;) { tall || !two ? await stop(right ? mid : CABINET.min.z, right ? CABINET.max.z : mid) : await stop(CABINET.min.z, CABINET.max.z); say('The cabinet', `${Object.keys(state.shown).length} things behind glass.`); const a = await ask([], [{ id: 'back', label: 'Step back', kind: 'secondary' }, ...(two && tall ? [{ id: 'other', label: 'Other case' }] : [])]); if (a !== 'other') return; right = !right; }
}
async function backRoom() { for (;;) {  const job = await back.visit(async (app) => { await useComputer(app); }, () => withStatus('bench').filter((j) => j.tech)); if (!job) return; if (job === 'vault') { game.story = true; try { await lastLock.work(); } finally { game.story = false; } applyState(); layOut(); continue; } await back.leave(); await onTheJob(() => doJob(job)); layOut(); } }
// Everything that comes in comes in here. Returns a job if you carried exactly one to an empty bench.
async function atDoor() {
  const left = () => !salvage.busy() && table.waiting()[0], visit = () => withStatus('visiting')[0], parcels = () => state.orders.filter((o) => o.here), slot = () => withStatus('slot');
  let first = true;
  for (;;) {
    if (visit()) { await onTheJob(() => table.answerDoor(visit())); return null; }
    const only = slot().length && !parcels().length && !left();
    const idle = !slot().length && !parcels().length && !left();
    if (idle && !first) return null;
    game.step = only ? 'collect' : 'door';
    await goTo(only ? 'slot' : idle ? (held() ? 'door' : 'back') : 'floor', first ? 1 : 0.6);
    first = false;
    if (only) teach('Collect it', 'Tap the envelope in the basket.', 'Tap the envelope.');
    else say(parcels().length ? 'Open the delivery' : left() ? 'Something outside' : 'The other side of the room', parcels().length ? 'Tap a box to cut the tape.' : left() ? 'They left it in the corridor.' : state.phase === 'prep' ? 'Nothing by the door. The shift hasn’t started.' : 'Nothing by the door. Tap the bed or the clock to end the night.');
    const boxes = parcels().map((o) => cartonOf(o)), mine = slot().map((j) => envs.get(j.no)), big = left();
    const o = await ask([...boxes, ...mine, ...(idle && state.phase === 'shift' ? [room.bed.hit, room.door.clockHit] : [])], [{ id: 'back', label: 'Turn back', kind: 'secondary' }, ...(mine.length && !only ? [{ id: 'mail', label: 'Collect the mail', kind: 'secondary' }] : []), ...(boxes.length ? [{ id: 'box', label: 'Open a box' }] : []), ...(big ? [{ id: 'big', label: 'Open the door', icon: 'door' }] : []), ...(idle && state.phase === 'shift' ? [{ id: 'sleep', label: 'End the night', icon: 'moon', kind: 'secondary' }] : [])], () => 'back', true);
    if (o === 'news') { first = true; continue; }
    if (o === 'back') return null;
    if (o === 'sleep' || o === room.bed.hit || o === room.door.clockHit) { await endNight(); return null; }
    if (o === 'big') { await onTheJob(() => table.haul(left())); return null; }
    if (o === 'box' || boxes.includes(o)) { await openParcel(parcels()[Math.max(0, boxes.indexOf(o))]); if (!parcels().length && !slot().length && !left()) return null; continue; }
    // Take the whole basket at once
    const list = slot(), had = withStatus('bench').length;
    sfx.paper();
    list.forEach((j) => { j.status = 'bench'; });
    persist();
    list.forEach((j, i) => { const e = envs.get(j.no); setTimeout(() => carry(e), i * 120); });
    goTo('bench', 1);
    await wait(0.75);
    await Promise.all(list.map((j, i) => atSpot(envs.get(j.no), benchSpots[had + i])));
    sfx.paper();
    return list.length === 1 && !had ? list[0] : null;
  }
}

const levelNews = (n) => (n ? `Workshop level ${n}: ${levelName(n)}${unlocksAt(n).length ? `\nNow open: ${unlocksAt(n).map((u) => u.name.toLowerCase()).join(', ')}` : ''}` : '');
// A key cut from a pattern you are given, straight into the jaws. Returns what is kept of it.
async function cutTo(job) {
  const { type, target, original } = originalOf(job); let key, out = 'restart'; Object.assign(game, { type, target, original, order: job }); world.add(original); original.scale.setScalar(KEY); original.position.copy(room.envelopeSpot.p).add(V(0, 0.05, 0)); sfx.tear();
  while (out === 'restart') { key = job.part ? resumed(job) : withGrab(new Key(type)); key.scale.setScalar(KEY); world.add(key); key.position.copy(room.blankSpot.p).add(V(0, 0.08, 0)); out = await workOn(job, original, key, true); if (out === 'restart') { scrap(); gear.vise.set(0); key.dispose(); } }
  original.dispose(); key.removeFromParent(); return { key, made: { family: type.id, h: Array.from(key.profile.h, (v) => Math.round(v * 1e4) / 1e4), score: out.score, input: out.input } };
}
async function cutLastKey() { shavings.clear(); gear.vise.set(0); const { key, made } = await cutTo({ no: 0, name: 'The last key', family: 'veykey', depths: [3, 1, 4, 2, 4, 1].slice(0, typeById('veykey').cuts.length), price: 100, copies: 1, now: 0, made: [] }); key.dispose(); return made; }
// A vehicle key or a gadget: cut the blade here if it has one, then put it together next door
async function techJob(job) {
  const p = productById(job.tech), env = envs.get(job.no); Object.assign(game, { clock: job.secs || 0, ticking: true, order: job }); job.now = 0; ui.slip(job); shavings.clear(); gear.vise.set(0);
  if (!job.parts) { job.parts = true; takeParts(state, p); applyMoney(); persist(); }
  let key = null;
  if (p.blade && !job.made.length) { const got = await cutTo(job); key = got.key; job.made.push(got.made); persist();
  } else if (p.blade) key = rebuilt(job.made[0]).key;
  env.visible = false; await back.enter(); const done = await techWork(job, key); key?.dispose(); game.ticking = false; await back.leave();
  if (!done) { env.visible = true; ui.slip(null); return; }
  const blade = job.made[0]?.input, match = techScore(done.slips, blade ? blade.match : null), pay = (game.pay = jobs.finish(state, job.no, [{ match, right: true, excess: 0, finish: blade ? blade.finish : 1, clean: blade ? blade.clean : true }], game.clock)); persist(); envs.delete(job.no); env.removeFromParent();
  if (pay) { game.owed = pay.total; applyState(); pay.graded[0].parts[0].label = 'Assembly and test'; pay.graded[0].parts[0].note = done.slips ? `${done.slips} slip${done.slips > 1 ? 's' : ''}${blade ? `, blade ${blade.match}%` : ''}` : blade ? `no slips, blade ${blade.match}%` : 'no slips'; if (!blade) pay.graded[0].parts.length = 1; const best = pay.grade === 'perfect' && keepBest(state, job.tech); if (best) { ui.toast('A second one goes in your collection.', 'good'); persist(); } pay.tip_text = ''; await goTo('slot', 0.9); await payday(pay.total, 'slot', pay.says); await ui.result({ pay, order: job, news: levelNews(pay.up) }); }
  ui.slip(null);
}
// Somebody pays you: an envelope back through the slot, the notes out of it, and into your pocket. The money is already
// in the books and in the save; only the figure in the corner waits for it. The clock stands still meanwhile.
async function payday(sum, from = 'slot', says = '') {
  if (!(sum > 0)) return;
  const door = room.door, env = prop(makePayEnvelope()), list = notesFor(sum), bills = list.map((v) => prop(makeBill(v))); game.owed = sum; game.story = true; game.step = 'paid'; applyMoney(); ui.belt();
  try {
    say('Somebody’s at the slot', ''); sfx.steps(2); world.add(env); env.position.copy(door.outside).add(V(0, -0.02, 0.1)); env.rotation.set(0.2, 0, 0); env.visible = false; bills.forEach((b) => (b.visible = false));
    await wait(from === 'slot' ? 0.55 : 0.05); env.visible = true; sfx.slot(); tween(0.2, (k) => door.flap(k)).then(() => wait(0.35)).then(() => tween(0.4, (k) => door.flap(1 - k)));
    await flyTo(env, world, { p: door.slotIn.clone(), r: E(0.2, 0, 0), seconds: 0.25 });
    const up = envelopeUp(env, 0.55), at = up.p.clone().add(V(0, -0.025, 0)); await up; await flyTo(env, camera, { p: at, r: FRONT.r, seconds: 0.15 });
    say('Your money', says ? `“${says.split('\n')[0]}”` : 'Tap to open it.'); game.story = true; if (!state.settings.quick) await ask([env], [{ id: 'open', label: 'Open it' }]);
    sfx.paper(); await tween(0.28, (k) => env.userData.flap(k));
    const n = bills.length, wide = Math.min(0.034, 0.15 / n), d = env.userData.depth, last = sum - list.reduce((a, b) => a + b, 0); let shown = 0; document.body.classList.add('paying');
    await Promise.all(bills.map(async (b, i) => {
      env.add(b); b.position.set(0, 0.004 + i * 0.0002, 0.01); b.scale.setScalar(1);
      await wait(0.02 + i * 0.13); b.visible = true;
      await flyTo(b, env, { p: V((i - (n - 1) / 2) * wide * 0.5, 0.0045 + i * 0.0006, -d / 2 - 0.05), r: E(0, 0, 0), seconds: 0.16 });
      flyTo(b, env, { p: V((i - (n - 1) / 2) * wide, 0.016 + i * 0.0012, -d / 2 - 0.045 + Math.abs(i - (n - 1) / 2) * 0.0035), r: E(0, -(i - (n - 1) / 2) * 0.1, 0), seconds: 0.2 });
      shown += list[i] + (i === n - 1 ? last : 0); ui.readout(dollars(shown)); sfx.note(i);
    }));
    say('Your money', `${dollars(sum)}, in your hand.`); sfx.cash(); await wait(state.settings.quick ? 0.35 : 0.75);
    flyTo(env, camera, { p: at.clone().add(V(0, -0.3, 0.05)), r: FRONT.r, seconds: 0.4 }); ui.payIn(Math.min(7, n + 1)); const h = Math.tan(rig.station.fov * Math.PI / 360) * 0.3; // up into the corner, where the total is
    bills.forEach((b, i) => wait(0.01 + i * 0.035).then(() => flyTo(b, camera, { p: V(-h * camera.aspect, h * 1.05, -0.3), r: FRONT.r, s: 0.3, seconds: 0.4 })).then(() => (b.visible = false)));
    await wait(0.34); game.owed = 0; applyMoney(); await wait(0.45);
  } finally { game.owed = 0; game.story = false; document.body.classList.remove('paying'); ui.readout(''); ui.task(''); applyMoney(); for (const o of [env, ...bills]) { o.removeFromParent(); game.props.delete(o); } }
}
async function doJob(job) {
  if (job.tech) return techJob(job);
  const env = envs.get(job.no);
  // The one being worked on gets the good spot under the lamp
  const here = withStatus('bench').find((j) => j !== job && envs.get(j.no).position.distanceTo(benchSpots[0].p) < 0.05);
  if (here) atSpot(envs.get(here.no), benchSpots[1 + withStatus('bench').indexOf(here) % 3]);
  const out = await workOrder(job, env); game.keep = null;
  if (!out) { persist(); return; }
  const { copies, original, all, seconds } = out;
  const pay = (game.pay = jobs.finish(state, job.no, copies.map((c) => c.input), seconds));
  persist();
  envs.delete(job.no);
  if (pay) {
    game.score = copies[pay.worst].score;
    game.owed = pay.total; applyState(); if (pay.total > 0) await payday(pay.total, 'slot', pay.says); else sfx.wrong();
    await ui.result({ target: original.profile, copy: copies[pay.worst].key.profile, score: game.score, pay, order: job, news: levelNews(pay.up) });
  }
  ui.slip(null);
  all.forEach((k) => k.dispose()); env.removeFromParent();
}

// ---------- deliveries ----------
const boundsOf = (o, pad = 0.1) => { const b = new THREE.Box3().setFromObject(o); return { min: b.min.addScalar(-pad), max: b.max.addScalar(pad) }; };
async function openParcel(o) {
  const c = cartonOf(o), { min, max } = boundsOf(c, 0.06);
  game.step = 'parcel';
  await goTo(view(min, max, Math.PI - 0.25, 0.75, 34, 0.6), 0.6);
  const name = o.kind === 'tool' ? eco.itemById(o.id).name : `${typeById(o.id).name} blanks`;
  say(name, 'Tap to cut the tape.');
  await ask([c]);
  sfx.tape();
  await tween(0.55, (k) => c.userData.lid(k));
  const got = eco.unpack(state, o.no);
  persist(); cartons.delete(o.no);
  if (got) await (got.kind === 'tool' ? install(got.id, c) : shelve(got, c));
  await tween(0.25, (k) => { c.scale.set(1, 1 - k * 0.97, 1); });
  c.removeFromParent(); layOut();
}
async function shelve(o, carton) {
  const type = typeById(o.id), board = room.boards.find((b) => b.type === type), was = board.hung; game.step = 'shelve';
  applyState(); // the rack knows where they will hang; they are kept out of sight until each has arrived
  const fresh = Math.max(0, board.hung - was), name = `${type.name} ${type.code}`; board.draw(fresh); sfx.clink();
  const keys = Array.from({ length: fresh }, () => prop(board.loose()));
  keys.forEach((k, i) => { world.add(k); k.position.copy(carton.position).add(V(((i % 6) - 2.5) * 0.02, 0.04, (Math.floor(i / 6) % 3 - 1) * 0.02)); k.rotation.set(0, i * 0.7, 0); });
  say(name, o.kind === 'family' ? 'A new pattern on the rack. People who use it will start writing.' : `${o.size} blanks, each to its own hook.`);
  const there = goTo(stationOf(board), 1.15), gap = Math.min(0.085, 1.9 / Math.max(1, fresh)), cols = Math.min(8, fresh);
  await Promise.all(keys.map(async (k, i) => {
    await wait(0.01 + i * 0.012); await flyTo(k, world, { p: V(board.x + ((i % cols) - (cols - 1) / 2) * 0.036, board.y - 0.13 - Math.floor(i / cols) * 0.03, -1.5), r: E(0, 0, -Math.PI / 2), s: KEY, arc: 0.3, seconds: 0.95 }); // a tidy row in front of the rack
    await wait(0.12 + i * gap); const to = board.slot(was + i); await flyTo(k, world, { ...to, s: KEY, arc: 0.03, seconds: 0.26 });
    k.removeFromParent(); game.props.delete(k); board.draw(fresh - 1 - i); sfx.hook(i);
  }));
  await there; board.draw(); if (fresh) { sfx.ping(); }
  say(name, o.kind === 'family' ? 'A new pattern on the rack. People who use it will start writing.' : `${state.stock[type.id]} in stock.${state.stock[type.id] > board.hung ? ` ${state.stock[type.id] - board.hung} wait in their box.` : ''}`);
  await wait(0.9);
}
// Where to stand to see something big, or something on a wall, without backing into the one behind you: [middle, size, yaw, pitch, lens, light, where the light is from]
const SEEN = {
  express: [V(EXPRESS.x - 0.02, EXPRESS.y - 0.16, SOUTH), V(0.72, 0.9, 0), Math.PI + 0.16, 0.06, 40, 0.9, [-0.5, 0.8, -1.5]],
  cabinet: [V(-1.9, 0.66, -0.72), V(0, 1.42, 0.8), Math.PI / 2 - 0.25, 0.3, 50, 1.3],
  fitout: [V(0.85, 1.26, -1.4), V(1.9, 2.75, 0), 0.06, 0.02, 62, 2.2, [0.6, 1.7, 2.6]],
  restock: [V(2.68, 0.9, -1.35), V(0.6, 2, 0), 0.12, 0.04, 54, 1.5],
  assistant: [V(4.15, 1.75, -1.04), V(1.7, 1.1, 0), 0.25, -0.12, 56, 1.6],
};
const seen = (id) => { const [mid, size, yaw, pitch, fov, light, from] = SEEN[id], s = size.clone().multiplyScalar(0.5); if (held() && id !== 'express') { s.x *= 0.62; s.z *= 0.62; } return { ...view(mid.clone().sub(s), mid.clone().add(s), yaw, pitch, fov, light), from }; };
// Out of the carton, across the room, on to the bench
async function install(id, carton) {
  const item = eco.itemById(id);
  game.step = 'install'; document.body.classList.add('showing');
  say(item.name, 'On its way in.');
  if (id === 'hatch') { await table.fitHatch(); applyState(); } else if (['annex', ...Object.keys(LINE_SPOT)].includes(id)) await installNext(id, carton); else if (id === 'display' || id === 'display2') { // carried over in one piece
    const i = +(id === 'display2'), mid = (CABINET.min.z + CABINET.max.z) / 2; if (carton) carton.visible = false;
    await goTo(view(V(CABINET.min.x, CABINET.min.y, i ? mid : CABINET.min.z), V(CABINET.max.x, CABINET.max.y, i ? CABINET.max.z : mid), -Math.PI / 2, 0.04, 40, 1.5, 1.15), 1.2); applyState(); sfx.thump(); rig.shake = 0.02; await wait(0.3);
  } else {
    applyState();
    const files = (eco.FILES_FROM[id] || []).map((f) => gear.tools[f]?.obj).filter(Boolean);
    const things = gear.machines[id] ? [gear.machines[id].group] : files.length ? files : id === 'vise2' ? [gear.vise.group] : [room.extras[id]];
    const fixed = things[0] === room.extras[id], ends = things.map((t) => ({ p: t.position.clone(), q: t.quaternion.clone(), s: t.scale.x }));
    const target = boundsOf(things[0], gear.machines[id] ? 0.07 : 0.14);
    if (!fixed) things.forEach((t, i) => { t.position.copy(carton.position).add(V(0, 0.1 + i * 0.03, 0)); t.scale.setScalar(ends[i].s * 0.5); });
    else things[0].visible = false;
    if (id === 'fitout') stripLight(0);
    if (!fixed) await Promise.all(things.map((t, i) => flyTo(t, world, { p: t.position.clone().add(V(0, 0.28, -0.1)), q: ends[i].q, s: ends[i].s * 0.62, seconds: 0.6 })));
    const yaw = id === 'heavy' || id === 'stand' || id === 'picks' ? Math.PI / 2 : -0.1;
    goTo(SEEN[id] ? seen(id) : view(target.min, target.max, yaw, 0.3, 34, 0.7), 1.2);
    if (fixed) { await wait(1.1); things[0].visible = true; await tween(0.45, (k) => things[0].position.set(0, 0.22 * (1 - k), 0), (t) => t * t); } else await Promise.all(things.map((t, i) => flyTo(t, world, { p: ends[i].p, q: ends[i].q, s: ends[i].s, arc: 0.3, seconds: 1.3 })));
    sfx.clunk(); sfx.thump(); rig.shake = 0.012;
    if (id === 'fitout') { await wait(0.45); for (const [k, secs] of [[0.7, 0.07], [0, 0.22], [0.5, 0.05], [0, 0.34], [0.85, 0.09], [0.15, 0.12], [1, 0.3]]) { if (k > 0.2) sfx.click(); stripLight(k); await wait(secs); } } // it stutters, and catches
  }
  sfx.level();
  say(item.name, item.text);
  await ask([], [{ id: 'ok', label: 'Good' }]); document.body.classList.remove('showing'); if (back.inside) await back.leave();
}

// Things for the room next door are too big to carry: you go and look at them
const LINE_SPOT = { semi: 'semi', auto: 'auto', feeder: 'feeder', finisher: 'finisher', packer: 'packer', restock: 'restock', assistant: 'assistant', line2: 'line2', autobench: 'autobench', elecbench: 'elecbench', assembly: 'autobench', fitout2: null };
async function installNext(id, carton) {
  if (carton) carton.visible = false;
  if (id === 'annex') {
    say('The room next door', 'Odessa has sent somebody with a crowbar.');
    await goTo(view(V(2.1, 0.3, -1.1), V(2.2, 2.05, -0.2), -Math.PI / 2, 0.06, 46, 1.4), 1.1); for (let i = 0; i < 3; i++) { sfx.smash(0.7); rig.shake = 0.02; await wait(0.45); }
    const b = room.planks; await tween(0.7, (k) => { b.position.y = -2.1 * k * k; }); b.position.y = 0; sfx.thump(); applyState(); await back.enter(); await back.go('hub', 0.9); return;
  }
  await back.go('hub', 0.5); applyState(); const spot = LINE_SPOT[id], part = spot && back.annex.parts[spot];
  if (part) { const o = part.g || part, y = o.position.y, b = back.annex.box(spot), bench = ['autobench', 'elecbench'].includes(spot); if (bench) back.go(spot === 'autobench' ? 'auto' : 'elec', 1); else goTo(SEEN[id] ? seen(id) : view(b.min.addScalar(-0.1), b.max.addScalar(0.12), -0.3, 0.25, 40, 0.9), 1); await tween(1.1, (k) => { o.position.y = y + 0.5 * (1 - k); }, (t) => t * t); o.position.y = y; }
  sfx.clunk(); sfx.thump(); rig.shake = 0.02;
}
const held = () => camera.aspect < 0.9;
async function carryOriginal(original, seconds = 0.8) {
  // In your left hand at the wall, or along the bottom on a narrow screen
  hold.position.set(0, 0, -0.2);
  pivot.rotation.set(0, 0, 0);
  const halfH = 0.2 * Math.tan((40 * Math.PI) / 360), halfW = halfH * camera.aspect;
  return held() ? holdUp(original, { y: -halfH * 0.47, seconds }) : holdUp(original, { x: -halfW * 0.72, y: -halfH * 0.12, upright: true, seconds });
}

// One off the tray if it was fetched with the others, or a walk to the wall
async function nextBlank(order, original) {
  const k = game.spares[0];
  if (!k || !(state.stock[k.type.id] > 0)) { clearSpares(); return pickBlank(order, original); }
  game.spares.shift(); state.stock[k.type.id]--; applyState(); persist();
  return withGrab(k);
}

// A key the morning took out of your hands, exactly as it was
function resumed(order) {
  const p = order.part, key = withGrab(new Key(typeById(p.family))); putPart(key.profile, p); key.blade.refresh(); key.scale.setScalar(KEY); world.add(key); key.position.copy(room.blankSpot.p).add(V(0, 0.05, 0)); key.rotation.copy(room.blankSpot.r);
  key.userData.part = p; return key;
}
// Returns { key, right } for a finished copy, or null if the player gives the order up.
async function cutOne(order, original) {
  game.order = order;
  let blank = order.part ? resumed(order) : await nextBlank(order, original), swap = false;
  for (;;) {
    if (!blank) return null;
    const out = await workOn(order, original, blank, swap);
    if (out !== 'restart') return out;
    scrap(); game.route = null;
    const type = blank.type;
    gear.vise.set(0); blank.dispose();
    // The right family is already known, so nobody has to walk to the wall again
    swap = type === original.type && state.stock[type.id] > 0;
    if (!swap) { ui.toast(type === original.type ? 'That was the last blank.' : 'Find the right blank this time.'); blank = await pickBlank(order, original); continue; }
    state.stock[type.id]--; applyState(); persist();
    blank = withGrab(new Key(type)); blank.scale.setScalar(KEY); world.add(blank); blank.position.copy(room.blankSpot.p).add(V(0, 0.08, 0));
  }
}
// Easier to grab than a real 8 mm blade
function withGrab(blank) {
  prop(blank);
  const grab = new THREE.Mesh(new THREE.BoxGeometry(24, 12, 9), new THREE.MeshBasicMaterial({ visible: false }));
  grab.position.set(1, 1.5, 0); blank.add(grab); blank.userData.grab = grab;
  return blank;
}

// One off the hook, turned over next to the original
async function compareInHand(original, board) {
  const from = board.front(), sample = prop(new Key(board.type));
  sample.position.copy(from.p); sample.rotation.copy(from.r); sample.scale.setScalar(KEY); world.add(sample);
  board.draw(1); sfx.clink();
  sizeHold(0.085, 0.098);
  await Promise.all([holdUp(original, { y: 0.019, seconds: 0.5 }), holdUp(sample, { y: -0.014, seconds: 0.5 })]);
  say('Compare them', 'Yours is on top, with the red dot. Drag to turn both.');
  const r = await hands(() => new Inspecting(pivot, { yaw: 0, pitch: 0 }), (done) => [{ label: 'Put it back', kind: 'secondary', onClick: () => done('back') }, { label: 'Use this one', onClick: () => done('take') }]);
  await flyTo(sample, world, { p: from.p, r: from.r, s: KEY, seconds: 0.3 });
  sample.dispose(); board.draw();
  return r;
}

// The organizer's lamps: the right family and one decoy, if you own it
const hintLamps = [0, 1].map(() => { const l = new THREE.PointLight(0x6dff5a, 0, 0.5, 1.2); scene.add(l); return l; });
function hintLights(type, boards) {
  const on = eco.owns(state, 'organizer') && boards.length > 2, others = boards.filter((b) => b.type !== type);
  const two = on ? [boards.find((b) => b.type === type), others[type.cuts.length % others.length]].filter(Boolean) : [];
  hintLamps.forEach((l, i) => { l.intensity = two[i] ? 0.5 : 0; if (two[i]) l.position.set(two[i].x, two[i].y - 0.02, -1.66); });
}

async function pickBlank(order, original) {
  game.step = 'pick';
  const narrow = held();
  carryOriginal(original);
  await goTo('wall', 0.9);
  try {
    for (;;) {
      const boards = room.boards.filter((b) => b.stock > 0);
      hintLights(original.type, boards);
      const mine = room.boards.find((b) => b.type === original.type);
      if (mine.stock < 1) {
        const pack = eco.packOf(state);
        teach('Out of blanks', `The ${original.type.name} hooks are empty. A runner can bring a box now.`);
        if (state.money < pack.price) { eco.rescue(state, original.type.id); applyState(); persist(); ui.toast('Ferrow Supply pushed six samples through the slot. No charge.'); continue; }
        const b = await ask([], [{ id: 'giveup', label: 'Set the job aside', kind: 'secondary' }, { id: 'order', label: `${pack.size} for $${pack.price}` }]);
        if (b === 'giveup') return null;
        eco.book(state, 'materials', -pack.price); state.stock[original.type.id] += pack.size; sfx.slot(); sfx.buy(); applyState(); persist();
        continue;
      }
      const lit = hintLamps.some((l) => l.intensity);
      teach('Find the matching blank', `Compare the key in your hand with the wall. ${lit ? 'It is one of the two lit panels.' : 'Tap a panel to walk up to it.'}`, lit ? 'It is one of the two lit panels.' : 'Tap a panel to walk up to it.');
      const hit = await ask(boards.map((b) => b.hit), [{ id: 'giveup', label: 'Set the job aside', kind: 'secondary' }], (e) => hitTest(e, boards.map((b) => b.hit)));
      if (hit === 'giveup') return null;
      const board = boards.find((b) => b.hit === hit);
      sfx.click();
      // Hold the original against the rack, at the same size and angle as the blanks
      // in the free strip between two families, level with the top row
      flyTo(original, world, { p: V(board.x - 0.154 - 1.5 * KEY, board.y + 0.052 + (original.type.hole.x - 0.9) * KEY, board.box[0].z + 0.008), r: E(0, 0, -Math.PI / 2), s: KEY, seconds: 0.6 });
      await goTo(stationOf(board), 0.6);
      teach(`${board.type.name} ${board.type.code}`, 'Yours hangs on the left. Same head? Same hole? Same groove and metal? A wrong blank can’t be fixed later.', `${board.stock} on the hooks.`);
      const many = Math.max(1, Math.min(board.stock, (order.copies || 1) - (order.now || 0)));
      let pick = await ask([board.hit], [{ id: 'back', label: 'Step back', kind: 'secondary' }, { id: 'hold', label: 'Compare in hand', kind: 'secondary' }, { id: 'take', label: many > 1 ? `Take ${many}` : 'Take this one' }], () => 'back');
      if (pick === 'hold') pick = await compareInHand(original, board);
      if (pick === 'back') { carryOriginal(original, 0.5); await goTo('wall', 0.5); continue; }
      // The last one on the rack comes off first, then the one before it: each leaves its own hook empty
      const from = board.front(), rest = Array.from({ length: many - 1 }, (_, i) => board.front(i + 1)), blank = new Key(board.type);
      blank.position.copy(from.p); blank.rotation.copy(from.r); blank.scale.setScalar(KEY); world.add(blank);
      state.stock[board.type.id]--; board.setStock(onWall(board.type.id)); persist(); sfx.clink();
      await flyTo(blank, world, { p: from.p.clone().add(V(0, 0.004, 0.06)), r: E(0, 0, -Math.PI / 2), s: KEY, seconds: 0.35 });
      withGrab(blank);
      for (const [i, at] of rest.entries()) { // the rest of the order's blanks come along
        const k = new Key(board.type), to = spareSpot(i); k.position.copy(at.p); k.rotation.copy(at.r); k.scale.setScalar(KEY); world.add(k); game.spares.push(k); board.setStock(onWall(board.type.id)); sfx.clink();
        flyTo(k, world, { p: at.p.clone().add(V(0, 0.004, 0.05)), r: E(0, 0, -Math.PI / 2), s: KEY, seconds: 0.3 }).then(() => wait(0.1)).then(() => { if (k.parent) flyTo(k, world, { ...to, s: KEY, arc: 0.06, seconds: 0.9 }); });
        await wait(0.16);
      }
      if (narrow) hold.position.z = -0.2;
      return blank;
    }
  } finally { hintLamps.forEach((l) => (l.intensity = 0)); }
}

const toTray = (key, seconds = 0.8) => flyTo(key, world, { p: room.blankSpot.p, r: room.blankSpot.r, s: KEY, arc: 0.03, seconds });
const toHolder = (original, seconds = 0.9) => flyTo(original, work, { p: V(ORIGINAL.x * rig.hand, ORIGINAL.y, ORIGINAL.z), arc: 0.03, seconds });

async function workOn(order, original, blank, swap = false) {
  const piece = (game.work = new Workpiece(blank));
  if (blank.userData.recut) piece.filed = 1; // already cut once: no marking again
  inLens(blank);
  const has = (id) => eco.owns(state, id);
  const right = blank.type === original.type, part = blank.userData.part; delete blank.userData.part;
  game.step = 'place';
  toHolder(original);
  toTray(blank);
  await goTo('bench', 0.9);
  sfx.clink();
  // The second key of an order repeats what you set up for the first: same machine, same marks, no fiddling with the jaws
  const dup = has('duplicator') && eco.clampable(order), rep = (order.now || 0) > 0, machines = dup || has('mpress'), copied = rep && game.marks?.length;
  let route = 'vise', stage = 'place';
  game.keep = () => { if (order.part === null) return; if (touched(piece) || stage === 'finish' || route === 'dup') order.part = partOf(blank, piece, stage === 'finish' ? 'finish' : 'file', route); order.secs = game.clock; };
  if (part) { route = part.route === 'dup' && part.stage === 'file' && dup ? 'dup' : 'vise'; piece.filed = part.filed; } else if (rep && game.route) route = game.route;
  else if (machines) {
    say('Choose how to cut it', has('duplicator') && !dup ? 'An antique: too thin for the duplicator’s clamps. Yours to cut by hand.' : 'By hand in the vise, or use a machine you own.');
    const b = [{ id: 'vise', label: 'Use the vise', kind: 'secondary' }];
    if (has('mpress')) b.push({ id: 'press', label: 'Marking press' });
    if (dup) b.push({ id: 'dup', label: 'Duplicator' });
    route = await ask([], b);
  }
  game.route = route;
  if (part && part.stage === 'finish') { say('Where you left off', 'It only wants finishing.'); stage = 'finish'; await wait(0.6); }
  else if (route === 'dup') { await duplicate(original, blank, rep || !!part); stage = 'finish'; }
  else if (part) {
    say('Where you left off', 'Back in the jaws, exactly as it was.'); game.step = 'seat';
    await flyTo(blank, work, { p: V(0, 0, 0), arc: 0.03, seconds: 0.5 }); await tween(0.35, (k) => gear.vise.set(k, 0.45)); sfx.clunk();
    for (const m of part.marks) if (piece.addMark(m.x, has('jig') ? original.profile.heightAt(m.x) : undefined)) { piece.marks.at(-1).nicked = true; if (!m.nicked) piece.profile.nick(m.x); }
    blank.blade.refresh(); piece.refresh(); stage = 'file';
  }
  else if (route === 'press' && !copied) await pressMarks(original, blank, piece);
  else if (rep || (swap && !machines)) { // straight into the jaws
    game.step = 'seat';
    await flyTo(blank, work, { p: V(0, 0, 0), arc: 0.03, seconds: 0.5 });
    await tween(0.35, (k) => gear.vise.set(k, 0.45)); sfx.clunk();
    if (copied) {
      say('Marks copied', 'Same places as your last key.');
      for (const x of game.marks) { if (piece.addMark(x, has('jig') ? original.profile.heightAt(x) : undefined)) { sfx.tap(); piece.marks.at(-1).nicked = true; piece.profile.nick(x); blank.blade.refresh(); piece.refresh(); await wait(0.09); } }
    } else if (await mark(original, piece) === 'restart') return 'restart';
    stage = 'file';
  }

  for (;;) {
    if (stage === 'place') {
      await clampIn(original, blank);
      if (!piece.marks.length && !piece.filed && await mark(original, piece) === 'restart') return 'restart';
      stage = 'file';
    }
    if (stage === 'file') {
      const r = await file(original, piece);
      if (r === 'restart') return r;
      if (r === 'marks') { if (await mark(original, piece) === 'restart') return 'restart'; continue; }
      await brush(piece);
      if (piece.marks.length) game.marks = piece.marks.map((m) => m.x);
      if ((order.copies || 1) > 1) { game.step = 'seat'; goTo('vise', 0.4); sfx.creak(); await tween(0.4, (k) => gear.vise.set(1 - k, 0.45)); await toTray(blank, 0.5); } else await openVise(blank);
      piece.clearMarks();
      stage = 'finish';
    }
    await finishing(blank);
    const verdict = await lookOver(original, blank, (order.copies || 1) - (order.now || 0) - 1);
    if (verdict === 'again') {
      toHolder(original, 0.7); toTray(blank, 0.7);
      await goTo('bench', 0.7);
      stage = 'place';
      continue;
    }
    if (verdict === 'restart') return 'restart';
    game.keep = null; delete order.part;
    blank.userData.grab.removeFromParent();
    const score = scoreKey(original.type, original.profile, blank.profile);
    return { aside: verdict === 'aside', key: blank, right, score, input: { match: score.match, excess: score.excess, finish: blank.profile.finish(), right, clean: !blank.userData.dirty } };
  }
}

// 3-4. Into the jaws, and turn the handle
async function clampIn(original, blank) {
  const { vise } = gear;
  game.step = 'place';
  rig.zoom.k = 1;
  teach('Place the blank', 'Drag the blank from the tray to the open jaws, or just tap it.', 'Tap or drag the blank to the jaws.');
  const at = V(0, 0, 0);
  pointAt(() => blank.getWorldPosition(at).add(V(0.006, 0.025, 0)), 0.006);
  await hands((done) => new Placing({ space: work, rig }, blank, done));
  pointAt(null);
  game.step = 'clamp';
  await goTo('vise', 0.5);
  teach('Tighten the vise', 'Grab the T-handle and drag around it, clockwise. Or tap it a few times.', 'Turn the T-handle clockwise.');
  const hub = V(0, 0, 0);
  pointAt(() => vise.screw.localToWorld(hub.copy(vise.hub)).add(V(0, 0.026, 0)), 0.006);
  await hands((done) => new Clamping({ rig, vise, precision: gear.precision }, 1, done));
  pointAt(null);
}

// Spoiled it? Bin the blank and take another, for a small fee
const startAgain = (done) => ({ label: `Start again (-$${eco.scrapFee(game.order)})`, kind: 'danger', more: true, onClick: async () => {
  const yes = await ui.note('Start this key again?', `The blank goes in the scrap tin and $${eco.scrapFee(game.order)} goes with it. You get a fresh one, ready to mark.`, [{ id: 'no', label: 'Keep going', kind: 'secondary' }, { id: 'yes', label: 'Start again', kind: 'danger' }], false) === 'yes';
  if (yes) done('restart');
} });
function scrap() { game.keep = null; delete game.order.part;  state.tonight.spoiled++; eco.book(state, 'fees', -eco.scrapFee(game.order)); sfx.clunk(); shavings.clear(); applyMoney(); persist(); }

// 5. Chisel marks by eye
async function mark(original, piece) {
  game.step = 'mark'; const depth = eco.owns(state, 'jig') ? (x) => { gear.machines.jig?.strike(x / original.profile.x1); return original.profile.heightAt(x); } : null;
  teach('Mark the notches', `Tap each notch in the key above.${depth ? ' The jig strikes two at a time.' : ' The yellow line shows where the chisel will strike the blank.'}`, 'Tap each notch in the key above.');
  goTo('mark', 0.6);
  const count = () => ui.readout(`Marks: ${piece.marks.length} of ${original.type.cuts.length}`);
  count();
  let redraw = () => {};
  const out = await hands(() => new Marking({ space: work, rig, tools: gear.tools, cuts: original.type.cuts, depth }, piece, (ok) => { if (!ok) ui.toast('There’s already a mark there.'); count(); redraw(); }),
    (done, ctrl, again) => { redraw = again; return [
      startAgain(done),
      { label: 'Undo mark', kind: 'secondary', icon: 'undo', only: true, disabled: !piece.marks.length, onClick: () => { piece.undoMark(); sfx.click(); count(); again(); } },
      { label: 'Start filing', disabled: !piece.marks.length, onClick: () => done('ok') },
    ]; });
  ui.readout('');
  if (out === 'restart') return out;
  for (const m of piece.marks) if (!m.nicked) { m.nicked = true; piece.profile.nick(m.x); }
  piece.key.blade.refresh();
  piece.refresh();
}

// 6. File. Stop, look and go again as often as you like.
async function file(original, piece) {
  game.step = 'file';
  teach('File the notches', 'Aim at a mark, hold, and rub up and down. Let go to compare with the key above. Metal never grows back!', 'Hold and rub. Let go to compare.');
  goTo('work', 0.6);
  const own = Object.keys(eco.FILE_ROLES).filter((id) => eco.filesOwned(state).includes(id));
  const caliper = eco.owns(state, 'caliper');
  let away = false, redraw = () => {};
  const stepBack = () => { away = !away; goTo(away ? 'around' : 'work', 0.45); redraw(); };
  const out = await hands(() => {
    const f = new Filing({ space: work, rig, tools: gear.tools, shavings, steady: gear.precision, magnify: eco.owns(state, 'maglamp') }, piece, original.profile, state.equipped);
    secondary = () => (f.close < 1 ? f.look() : stepBack());
    ui.belt(own.map((id) => ({ id, name: eco.FILE_NAMES[id], group: eco.FILE_ROLES[id][0], text: eco.FILE_ROLES[id][1], pic: toolPic(id) })), f.kind, (id) => { f.setTool(id); state.equipped = id; sfx.click(); persist(); },
      [['caliper', 'Measures this notch on both keys, all the time.'], ['maglamp', 'You can lean in much closer.']].filter(([id]) => eco.owns(state, id)).map(([id, text]) => ({ name: eco.itemById(id).name, text, pic: storePic(id) })));
    if (caliper) f.tick = () => { game.depth = f.close < 1 ? Math.max(0, (BLADE.height - piece.profile.heightAt(f.x)) * 3) : 0; const mm = (p) => ((BLADE.height - p.heightAt(f.x)) * 3).toFixed(1); ui.readout(`Depth here: original ${mm(original.profile)} mm, yours ${mm(piece.profile)} mm`); const c = original.type.cuts.find((x) => Math.abs(x - f.x) < 0.35), ok = c !== undefined && Math.abs(piece.profile.heightAt(c) - original.profile.heightAt(c)) < 0.1; if (ok && f.right !== c && f.pressed) { sfx.ratchet(); navigator.vibrate?.(10); } f.right = ok ? c : null; };
    // Each time you lift the file: how that notch is coming along
    f.lifted = (x) => {
      const cuts = original.type.cuts, i = cuts.reduce((a, c, k) => (Math.abs(c - x) < Math.abs(cuts[a] - x) ? k : a), 0), goal = original.profile.heightAt(cuts[i]);
      if (Math.abs(cuts[i] - x) > 0.6 || goal > BLADE.height - 0.2) return ui.toast(Math.abs(cuts[i] - x) > 0.6 ? 'You’re between notches here.' : 'The pattern doesn’t show this one.');
      const d = piece.profile.heightAt(cuts[i]) - goal, rough = piece.profile.rough[piece.profile.index(cuts[i])];
      ui.toast(`Notch ${i + 1}: ${d > 0.45 ? 'keep going' : d > 0.12 ? 'nearly there, go gently' : d > -0.16 ? `that matches${rough > 0.25 && own.includes('needle') ? '. A few strokes with the needle file will smooth it' : ''}` : 'deeper than the original'}.`);
    };
    return f;
  }, (done, f, again) => { redraw = again; return [
    startAgain(done),
    { label: 'Add or move marks', kind: 'secondary', more: true, onClick: () => { piece.filed = (piece.filed || 0) + f.removed; f.removed = 0; done('marks'); } },
    { label: away ? 'Lean in' : 'Step back', kind: 'secondary', icon: 'eye', only: !away, onClick: stepBack },
    ...(away ? [] : [{ label: 'Look closer', kind: 'secondary', icon: 'zoom', only: true, onClick: () => f.look() }]),
    { label: 'Finished', onClick: () => ((piece.filed = (piece.filed || 0) + f.removed, f.removed = 0, piece.filed > 0.2) ? done('ok') : ui.toast('You haven’t filed anything yet.')) },
  ]; });
  game.depth = 0; ui.belt(); ui.readout('');
  return out;
}

// 7. Sweep up
async function brush(piece) {
  if (eco.owns(state, 'vac')) { // the nozzle comes over the jaws and takes the last of it
    piece.key.userData.dirty = false;
    if (shavings.left() > 3 && !state.settings.quick) { game.step = 'vac'; game.sweeping = true; goTo('sweep', 0.5); for (let i = 0; i < 26 && (i < 15 || shavings.left()); i++) await wait(0.1); game.sweeping = false; await wait(0.25); }
    shavings.clear(); return;
  }
  piece.key.userData.dirty = shavings.left() > 12;
  if (!piece.key.userData.dirty || state.settings.quick) { piece.key.userData.dirty = false; return; }
  game.step = 'brush';
  teach('Brush it off', 'Hold and sweep the filings off the vise. You can skip this, but a clean key pays better.', 'Sweep the filings away.');
  goTo('sweep', 0.5);
  const r = await hands((done) => new Brushing({ space: work, rig, tools: gear.tools, shavings }, piece, done), (done) => [{ label: 'Skip', kind: 'secondary', onClick: () => done('skip') }]);
  if (r === 'clean') piece.key.userData.dirty = false;
}

// 8. Back the screw off
async function openVise(blank) {
  game.step = 'open';
  goTo('vise', 0.6);
  teach('Open the vise', 'Turn the handle the other way to let the key go.', 'Turn the handle back.');
  await hands((done) => new Clamping({ rig, vise: gear.vise, precision: gear.precision }, -1, done));
  await toTray(blank, 0.5);
}

// 9. Powered finishing, if you own it
async function finishing(blank) {
  for (;;) {
    const smooth = blank.profile.finish(), shiny = smooth >= 0.95, wheel = eco.owns(state, 'polisher') && !shiny, rough = eco.owns(state, 'deburr') && (smooth < 0.74 || blank.userData.dirty);
    const b = [];
    if (wheel) b.push({ id: 'polisher', label: 'Polish', kind: rough ? 'secondary' : 'primary' });
    if (rough) b.push({ id: 'deburr', label: 'Deburr', kind: 'primary' });
    if (!b.length) return;
    game.step = 'finishing';
    goTo('bench', 0.6);
    say('Finishing touches', `The cut is ${Math.round(smooth * 100)}% smooth. ${shiny ? 'You can see your face in it.' : rough ? (wheel ? 'Deburr it first, and it polishes far quicker.' : 'The wheel takes the burrs off.') : wheel ? 'A mirror shine earns a tip.' : 'Smooth and clean.'}`);
    const id = await ask([], [{ id: 'skip', label: 'Leave it as it is', kind: 'secondary' }, ...b]);
    if (id === 'skip') return;
    const m = gear.machines[id], c = m.contact;
    game.step = id;
    id === 'polisher' ? teach('Polish the edge', 'Hold and slide slowly along the blade. Green heat gives the shine; let go before a spot burns.', 'Slow and even. Stay in the green.') : teach('Deburr the edge', 'Hold to press the key on the wheel, and slide along the whole blade.', 'Hold, and slide along the blade.');
    goTo({ ...machineView(id, id === 'polisher' ? 0.55 : 0.4, 0.5, near(id, [c.x, c.y, c.z + 6], [86, 70, 52]), 26), light: 0.25 }, 0.7);
    await hands(() => { const w = new WheelWork({ rig }, m, blank, dust(id, 3), { show: ui.buff, finish: () => ui.toast(m.soft ? 'A mirror shine, end to end.' : eco.owns(state, 'polisher') ? 'No burrs left. Now it will take a shine.' : 'No burrs left. Only a polishing wheel gets it brighter.', 'good'), burnt: () => ui.toast('Scorched. Let it cool, then polish that spot again.', 'bad') }); w.start(); return w; }, (done) => [{ label: 'Done', onClick: () => done() }]);
    blank.userData.dirty = false;
    await toTray(blank, 0.5);
  }
}

// 10. Compare the two before you let it go
async function lookOver(original, blank, left = 0) {
  game.step = 'check';
  goTo('bench', 0.5);
  sizeHold(0.085, 0.098);
  await Promise.all([holdUp(original, { y: 0.0255, seconds: 0.5 }), holdUp(blank, { y: -0.0055, seconds: 0.5 })]);
  teach('Check your work', 'The original is on top, with the red dot. Drag to turn them. Happy with the copy?', 'Original on top. Happy with it?');
  return hands(() => new Inspecting(pivot, { yaw: 0, pitch: 0 }), (done) => [
    startAgain(done),
    { label: 'Back to the vise', kind: 'secondary', icon: 'undo', onClick: () => done('again') },
    ...(left ? [{ label: 'Keep it, set the rest aside', kind: 'secondary', more: true, onClick: () => done('aside') }] : []),
    { label: left ? `Next key, ${left} to go` : 'It’s ready', onClick: () => done('ok') },
  ]);
}

// Marking press: lay the blank on the bed and pull the lever
async function pressMarks(original, blank, piece) {
  const m = gear.machines.mpress, mid = (blank.profile.x1 / 2) * K;
  game.step = 'press';
  goTo(machineView('mpress', 0.5, 0.35), 0.7);
  await flyTo(blank, m.group, { p: V(-mid, 42 + 1.4, 16 + 1.5 * K), r: E(-Math.PI / 2, 0, 0), s: K, arc: 0.04, seconds: 0.8 });
  sfx.clink();
  say('Pull the lever', 'The press copies every notch position onto the blank. Tap the press.');
  await ask([m.group]);
  await tween(0.3, (k) => m.set(k), (t) => t * t);
  sfx.clunk(); sfx.tap(); rig.shake = 0.02;
  for (const x of original.type.cuts) if (x < blank.profile.x1 - 0.5) piece.addMark(x, original.profile.heightAt(x));
  for (const k of piece.marks) { k.nicked = true; piece.profile.nick(k.x); }
  blank.blade.refresh(); piece.refresh();
  await tween(0.4, (k) => m.set(1 - k));
  await wait(0.3);
  toTray(blank, 0.7);
  await goTo('bench', 0.7);
}

// Key duplicator: clamp both, switch on, guide the carriage
async function duplicate(original, blank, again = false) {
  const d = gear.machines.duplicator, seat = d.seat;
  game.step = 'load';
  d.carriage.position.set(0, 0, 0); d.left.set(0); d.right.set(0);
  goTo(machineView('duplicator', 0.12, 0.62), 0.8);
  if (again) { say('Load the duplicator', 'Same again.'); await wait(0.5); } else say('Load the duplicator', 'Tap the left clamp for the original, then the right clamp for the blank.');
  const load = (key, side) => flyTo(key, side.group, { p: seat.clone(), r: d.pose, s: K, arc: 0.05, seconds: 0.55 });
  const sides = [[d.left, original], [d.right, blank]];
  for (const [side, key] of sides) {
    const at = V(0, 0, 0);
    if (!again) { pointAt(() => side.hit.getWorldPosition(at).add(V(0, 0.045, 0)), 0.006); await ask([side.hit]); }
    await load(key, side);
    await tween(0.25, (k) => side.set(k));
    sfx.clunk();
  }
  pointAt(null);
  game.step = 'dup';
  goTo({ ...machineView('duplicator', 0.06, 1.0, near('duplicator', [-2, 86, -2], [168, 10, 56]), 24), light: 0.25 }, 0.7);
  teach('Cut the copy', 'Switch on, then hold and drag right, slowly. The pin on the left rides the original while the wheel cuts your blank.', 'Switch on, then drag right, slowly.');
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

// Development only: straight to a hands-on step, with the first `done` notches already cut.
async function jump({ type: id = 'larch', stage = 'file', tool, done = 1, marks = true } = {}) {
  const type = typeById(id), depths = [1.2, 0.7, 1.45, 0.7, 0.95, 0.7].slice(0, type.cuts.length);
  const target = cutProfile(type, depths), original = new Key(type, target, { original: true }), blank = new Key(type);
  const order = { name: 'House key', copies: 1, price: 12, now: 0, no: 1, family: id };
  $('title').hidden = true;
  Object.assign(game, { type, target, original, order });
  state.seen = Object.fromEntries(['Mark the notches', 'File the notches', 'Brush it off'].map((k) => [k, 3]));
  if (tool) state.equipped = tool;
  ui.setMoney(state.money); ui.slip(order);
  for (const k of [original, blank]) { k.scale.setScalar(KEY); scene.add(k); }
  const grab = new THREE.Object3D(); blank.add(grab); blank.userData.grab = grab;
  const piece = (game.work = new Workpiece(blank));
  await Promise.all([toHolder(original, 0.01), flyTo(blank, work, { p: V(0, 0, 0), seconds: 0.01 })]);
  gear.vise.set(1, 0.45);
  type.cuts.slice(0, done).forEach((x, i) => { for (let y = BLADE.height; y > BLADE.height - depths[i]; y -= 0.02) blank.profile.press(x, y); blank.profile.press(x, BLADE.height - depths[i]); });
  if (marks) type.cuts.forEach((x) => piece.addMark(x));
  blank.blade.refresh(); piece.refresh(); inLens(blank);
  if (stage === 'mark') return mark(original, piece);
  if (stage === 'brush') { for (let i = 0; i < 260; i++) shavings.spawn(Math.random() * 12, 1, 0, Math.random() < 0.7 ? 1 : -1, blank.blade.fresh ? new THREE.Color(blank.blade.fresh) : undefined, 0.4); await wait(0.8); return brush(piece); }
  if (stage === 'file') return file(original, piece);
  if (stage === 'finish') { blank.userData.dirty = true; blank.profile.rough.fill(0.45); await toTray(blank, 0.01); return finishing(blank); }
  if (stage === 'check') { await toTray(blank, 0.01); return lookOver(original, blank); }
  return goTo(stage, 0);
}

// ---------- loop ----------
function resize() {
  // A whole number of screen pixels per picture pixel, so every square is the same size
  const dpr = window.devicePixelRatio || 1, high = innerHeight * dpr, n = Math.max(1, Math.round(high / (Math.max(linesFor(state.settings.quality, sharp), atTable && onPhone() ? 860 : 0) * strain)));
  renderer.setPixelRatio(dpr / n);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  rig.resize(); rig.update(0);
  os.place(); if (os.open) os.draw();
  if (warm < Infinity) renderer.render(scene, camera); // a new size empties the picture, so it is drawn again before anybody sees
}
addEventListener('resize', resize);


let prev = performance.now(), slow = 0, frames = 0, warm = Infinity; // the first seconds are spent loading and say nothing about the computer
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - prev) / 1000;
  prev = now;
  const dt = Math.min(0.05, Math.max(0.001, raw));

  // If this laptop is struggling, trade sharpness for smoothness.
  if (raw < 0.5 && now > warm && !rig.moving) { slow += raw; frames++; }
  if (frames >= 90) {
    if (slow / frames > 1 / 42 && strain > 0.6) { strain -= 0.15; resize(); }
    slow = frames = 0;
  }

  stepTweens(dt);
  game.active?.update(dt);
  game.active?.tick?.();
  // The one place where time passes. It uses the same step as your hands and the machines, so a slow computer loses nothing.
  if (game.living && !halted()) {
    if (game.ticking) { game.clock += dt; if (game.order.rush) ui.clock(game.order, game.clock); }
    jobs.tick(state, dt * (game.fast || 1)).forEach(news);
    if (game.grace > 0 && (game.grace -= dt) <= 0) sunUp();
    if ((game.lined = (game.lined || 0) + dt) > 0.5) { game.lined = 0; showLines(); }
    if ((game.saved = (game.saved || 0) + dt) > 20) { game.saved = 0; persist(); }
  }
  unease(dt);
  ambience(dt, { near: rig.station === STATIONS.crt ? 1 : 0.2, quiet: mood.quiet, siren: mood.siren, rain: mood.rain, dawn: mood.hours });
  music(dt, { hush: mood.quiet || sirenLeft > 0, busy: !game.living });
  room.door.time = state;
  if (game.living && Math.floor(now / 1000) !== game.sec) { game.sec = Math.floor(now / 1000); applyMoney(); }
  if (!os.open && deskKey(state) !== tubeKey) paintTube();
  mood.stock = state.stock; mood.hours = jobs.spent(state); mood.rain = 0.55 + 0.3 * Math.sin(state.night * 2.3 + mood.hours * 4) + 0.15 * Math.sin(mood.hours * 17); room.update(dt, mood);
  if (menuScene.on) sun.intensity = 7 * menuScene.outside(now / 1000, rig.calm);
  const filing = game.active instanceof Filing ? game.active : null;
  gear.update(dt, now / 1000, { working: !!filing || game.active instanceof Marking || game.sweeping, tool: filing?.kind, pressed: !!filing?.pressed, depth: game.depth, calm: rig.calm });
  porter.update(dt); table.update(dt, now / 1000); back.update(dt);
  salvage.update(dt);
  runVac(dt); shavings.update(dt);
  for (const s of Object.values(sparks)) s.update(dt);
  rig.update(dt);
  see.update(dt, renderer, rig);
  if (arrowAt) {
    arrow.position.copy(arrowAt.pos());
    arrow.position.y += Math.abs(Math.sin(now / 260)) * arrowAt.size * 1.2;
    arrow.rotation.y = now / 700;
    arrow.scale.setScalar(arrowAt.size);
  }
  renderer.render(scene, camera);
  const f = game.active, close = f instanceof Filing && rig.now.lift > 0.69, lens = close && !state.settings.noLens;
  if ($('lens').hidden === close) $('lens').hidden = !close;
  $('lens').classList.toggle('on', lens);
  if (lens) drawLens(renderer, scene, rig, work.localToWorld(lensAt.copy(f.eye)), $('lens-glass'), (f.magnify ? 1.9 : 1.15) * (innerWidth < 700 ? 2 : 1));
}
const lensAt = V(0, 0, 0);

setMuted(state.settings.muted); setVolumes(state.settings.vol);
game.beginShift = beginShift;
const back = makeBackroom({ state, goTo, view, ask, say, persist, room, camera, game, wait, apply: applyState }, scene);
const techWork = makeTechBench({ state, rig, goTo, view, ask, hands, say, teach, world, camera, game }, back);
const cabinet = makeCabinet(world, room.group.userData.shelf);
const lastLock = makeVaultWork({ state, rig, goTo, view, ask, hands, say, teach, persist, game, wait, apply: applyState, rebuilt, cut: cutLastKey, finale }, back);
const porter = makePorter({ world, room, rig, state, game, camera, goTo, view, ask, say, layOut, riders: () => withStatus('slot').map((j) => envs.get(j.no)).filter(Boolean), told(text) { ui.toast(text); persist(); game.news?.(); } });
const table = makeTable({ payday, porter,
  world, room, state, rig, camera, game, mood, goTo, view, ask, hands, say, teach, tween, wait, flyTo, persist, hold, pivot, sizeHold, Inspecting, apply: applyState,
  cutKey: cutOne, recut(job, original, key) { const grab = new THREE.Group(); key.add(grab); key.userData.grab = grab; key.userData.recut = true; return workOn(job, original, key).then((o) => (o === 'restart' ? (scrap(), gear.vise.set(0), key.dispose(), cutOne(job, original)) : o)); },
});
const salvage = makeSalvage({ porter, world, state, rig, camera, game, goTo, view, ask, hands, say, teach, tween, wait, flyTo, persist, pivot, sizeHold, Inspecting, apply: applyState }, table);
await step(0.72, 'Hanging up the keys');
applyState(); layOut(); table.lay(); salvage.lay(); porter.stand();
applySettings(); room.window.setBlind(state.settings.blind ? 1 : 0);
for (const l of scene.children) if (l.isLight) inLens(l);
inLens(shavings.mesh);
resize();
goTo('title', 0);
// Look once at every place you are about to go, behind the title, so nothing has to load on the way there
await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
for (const [i, at] of ['home', 'crt', 'slot', 'bench', 'wall', 'vise', 'title'].entries()) { await step(0.76 + i * 0.03, ['Switching on the lamp', 'Warming up the tube', 'Oiling the mail slot', 'Laying out the files', 'Counting the blanks', 'Opening the vise', 'Waiting for rain'][i]); goTo(at, 0); rig.update(0); if (at === 'crt') measureTube(); renderer.render(scene, camera); }
paintTube();
warm = performance.now() + 4000;
requestAnimationFrame(frame);
if (DEV) {
  Object.assign(window, {
    game, gameView: { renderer, camera, rig, scene, gear, goTo, STATIONS, work, machineView, room },
    dev: { jump, pay: async (n, at = 'slot') => { await goTo(at, 0.5); state.money += n; await payday(n); }, get state() { return state; }, grant(s = {}) { Object.assign(state, s); for (const f of state.families) state.stock[f] ??= 24; applyState(); layOut(); persist(); }, jobs, eco, news, entry: storyById, cut: cutProfile, lay() { applyState(); layOut(); table.lay(); salvage.lay(); porter.stand(); }, porter, table, market, salvage, line, back, os, room, gear, shavings },
  });
}
// ---------- the opening, the ending, and the title between them ----------
const spot = (x0, x1, y0, y1, z, yaw, pitch, fov = 38) => ({ ...view(V(x0, y0, z), V(x1, y1, z), yaw, pitch, fov, 1.6, 1.02) });
const WINDOW_FAR = spot(-0.25, 0.7, 1.28, 2.1, -1.8, 0.16, 0.02), WINDOW_NEAR = spot(0.02, 0.5, 1.45, 1.95, -1.8, -0.05, 0);
const RACK_A = spot(-1.66, -1.06, 1.62, 1.98, -1.75, 0.3, 0.02), RACK_B = spot(-1.34, -0.74, 1.62, 1.98, -1.75, -0.1, 0);
const BENCH_A = spot(-0.34, 0.2, 0.76, 1.1, -1.4, 0.5, 0.3, 32), BENCH_B = spot(-0.22, 0.2, 0.8, 1.06, -1.4, 0.1, 0.34, 32);
const DOOR_A = spot(DOOR_X - 0.5, DOOR_X + 0.5, 0.7, 1.9, 1.7, Math.PI + 0.25, 0.04, 42), DOOR_B = spot(DOOR_X - 0.26, DOOR_X + 0.26, 0.72, 1.14, 1.68, Math.PI + 0.05, 0.16);
const TUBE_A = spot(0.4, 0.96, 0.9, 1.3, -1.5, 0.1, 0.16), TUBE_B = spot(0.53, 0.83, 0.98, 1.22, -1.5, -0.24, 0.08, 34);
const HOME_A = spot(-0.9, 1.0, 0.85, 2.0, -1.4, 0.1, 0.12, 48), HOME_B = spot(-1.1, 1.2, 0.8, 2.05, -1.4, 0, 0.16, 50);
const letterFalls = () => { sfx.slot(); tween(0.3, (k) => room.door.flap(k)).then(() => tween(0.5, (k) => room.door.flap(1 - k))); };
const opening = () => film([
  { from: WINDOW_FAR, to: WINDOW_NEAR, secs: 4.6, text: 'Ten in the evening. It has rained since Tuesday.' },
  { from: RACK_A, to: RACK_B, secs: 4.8, text: 'The room came cheap: a bench, a wall of hooks, and a landlady who does not ask.' },
  { from: BENCH_A, to: BENCH_B, secs: 4.6, text: 'You came with twelve dollars, a worn file and steady hands.', act: () => sfx.clink() },
  { from: DOOR_A, to: DOOR_B, secs: 4.8, text: 'There is no sign on the door. People who need a key find the slot.', act: () => setTimeout(letterFalls, 1600) },
  { from: TUBE_A, to: TUBE_B, secs: 4.4, text: 'And on the first night, somebody wrote.', act: () => setTimeout(() => sfx.mail(), 700) },
  { from: HOME_A, to: HOME_B, secs: 4, card: { logo: true, lines: ['Night 1'] }, act: () => sfx.sting() },
], { goTo });
const ending = () => { const t = epilogue(state); return film([
  { from: DOOR_A, to: DOOR_B, secs: 5, text: t[0] }, { from: TUBE_A, to: TUBE_B, secs: 6, text: t[1] }, { from: RACK_A, to: RACK_B, secs: 5.5, text: t[2] },
  { from: WINDOW_NEAR, to: WINDOW_FAR, secs: 6, text: t[3] }, { from: BENCH_B, to: BENCH_A, secs: 5.5, text: t[4], act: () => sfx.clink() },
  { from: HOME_A, to: HOME_B, secs: 9, card: { logo: true, title: 'The End', lines: [`${state.night} nights`, `${state.done} jobs, ${state.perfect} of them perfect`, `$${Math.round(state.earned).toLocaleString('en-US')} earned`, `${state.opens} containers opened`] }, act: () => sfx.level() },
], { goTo }); };
const stay = () => ui.note('Limitless mode', 'The story is over. The work isn’t.\n\nCommissions never run out, and there is no rent. Every rank pays 5% more for every job, and clients ask for a closer match. There is no last rank.\n\nYou keep everything you own.', [{ id: 'later', label: 'Not now', kind: 'secondary' }, { id: 'go', label: 'Keep cutting' }], false).then((a) => { if (a === 'go' && limitless.start(state)) { persist(); applyState(); sfx.level(); } });
// Called from the vault, once its letter has been read
async function finale() {
  const living = game.living; game.living = false; game.step = 'ending';
  const curtain = await ending(); state.seen.ending = 1; persist();
  goTo('home', 0); await curtain(); await stay(); game.living = living;
}

const tin = () => `$${state.money.toLocaleString('en-US')}`;
const titleView = () => {
  const begun = state.done || state.night > 1 || state.seen.intro, over = limitless.can(state);
  const facts = limitless.on(state) ? [`Rank ${limitless.rank(state)}`, tin()] : begun ? [`Night ${String(state.night).padStart(2, '0')}`, tin()] : [];
  $('title-sub').replaceChildren(...facts.map((f) => Object.assign(document.createElement('em'), { textContent: f })));
  $('start').firstChild.textContent = begun ? 'Continue' : 'New game'; $('start').disabled = false;
  $('t-limitless').hidden = !over || limitless.on(state); $('t-new').hidden = !begun; $('t-film').firstChild.textContent = over ? 'Watch ending' : 'Watch intro'; $('t-film').hidden = !begun; $('t-quit').hidden = $('m-quit').hidden = !globalThis.desktop;
};
async function enter(first) {
  initAudio(); sfx.click(); $('title').hidden = true;
  if (state.page) { applyMoney(); $('hud').hidden = false; game.living = false; await morning(); return home(); }
  if (state.phase === 'closing') { applyMoney(); $('hud').hidden = false; jobs.endNight(state); persist(); game.living = false; await morning(); return home(); } // the page closed on the stroke of six
  const mail = jobs.begin(state).length; if (mail) { paintTube(); persist(); }
  if (first) { const curtain = await opening(); state.seen.intro = 1; persist(); applyMoney(); $('hud').hidden = false; goTo('home', 0); curtain(); } else if (mail) sfx.mail();
  if (state.night === 1) jobs.startNight(state);
  applyMoney(); $('hud').hidden = false; game.living = true;
  return home();
}
await Promise.all([...document.images].map((i) => i.decode?.().catch(() => {})));
await step(1, 'Come in');
titleView(); setTimeout(() => { $('load').classList.add('gone'); setTimeout(() => $('load').remove(), 600); }, 250);
inkMenu($('t-menu'), sfx);
$('start').onclick = () => enter(!(state.done || state.night > 1 || state.seen.intro));
$('t-limitless').onclick = async () => { initAudio(); await stay(); titleView(); if (limitless.on(state)) enter(false); };
$('t-film').onclick = async () => { initAudio(); $('title').hidden = true; const curtain = await (limitless.can(state) ? ending() : opening()); goTo('title', 0); $('title').hidden = false; curtain(); };
$('t-new').onclick = async () => { initAudio(); if (await ui.confirm('Start over from nothing?', 'This erases your money, tools, blanks and reputation. It can’t be undone. You can keep a copy of your game first, under Settings.', 'Erase and start', { danger: true })) { saves.reset(); location.reload(); } };
$('t-settings').onclick = openMenu;
$('t-quit').onclick = $('m-quit').onclick = () => { persist(); globalThis.desktop.quit(); };
