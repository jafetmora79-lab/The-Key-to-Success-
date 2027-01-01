import * as THREE from '../vendor/three.module.js';
import { makeBooth, KEY_SCALE, PRESS_POS } from './booth.js';
import { Customer } from './customer.js';
import { Key } from './keys.js';
import { KEY_TYPES } from './keytypes.js';
import { HeightProfile, cutProfile, randomDepths, scoreKey } from './profile.js';
import { KEY } from './dims.js';
import { makePress, WORK, ORIGINAL, WORK_PITCH } from './tools.js';
import { Rig, stepTweens, tween, flyTo, wait, easeOut } from './rig.js';
import { Shavings } from './shavings.js';
import { Filing, Marking, Workpiece } from './filing.js';
import { initAudio, setMuted, sfx } from './audio.js';
import { ui } from './ui.js';

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const S = KEY;
const payFor = (match, wrong) => ({ title: `${match}%`, price: 5, tip: match > 89 ? 3 : 0, mood: 'happy', line: 'Thanks!', waste: wrong / 2, total: 5 - wrong / 2 + (match > 89 ? 3 : 0) });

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
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8a6a48);
const camera = new THREE.PerspectiveCamera(45, 1, 0.03, 30);
scene.add(camera);
const rig = new Rig(camera);

// Warm reflections for the metal, baked from a tiny room of light panels.
{
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x9a8672);
  const panel = (color, k, w, h, p) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  panel(0xffe7c0, 7, 5, 2, [0, 5, 1]);
  panel(0xffd9a0, 4, 2, 4, [-5, 1.5, 3]);
  panel(0xfff0dd, 3, 3, 1.2, [4, 2, 4]);
  panel(0x7fb0b8, 1.2, 4, 3, [5, 0, -4]);
  panel(0x2a180e, 1, 12, 12, [0, -4, 0]);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, 0.03).texture;
  scene.environmentIntensity = 0.55;
  pm.dispose();
}

scene.add(new THREE.HemisphereLight(0xffe9c9, 0x8a5a38, 1.25));
const sun = new THREE.DirectionalLight(0xffdcae, 2.3);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
scene.add(sun, sun.target);
const lamp = new THREE.PointLight(0xffb765, 0.22, 1.6, 2);
lamp.position.set(-0.28, 1.1, -1.42);
scene.add(lamp);
// One light follows the action, so close-ups get crisp shadows from the same small map.
function lightOn(center, size) {
  sun.target.position.copy(center);
  sun.position.copy(center).add(V(-1.1, 2.9, 1.9));
  const c = sun.shadow.camera;
  c.left = c.bottom = -size; c.right = c.top = size;
  c.near = 0.5; c.far = 7;
  c.updateProjectionMatrix();
  sun.shadow.normalBias = size * 0.004;
  sun.shadow.bias = -0.0004;
}

// ---------- world ----------
const booth = makeBooth(scene);
const press = makePress();
press.group.scale.setScalar(S);
press.group.position.copy(PRESS_POS);
scene.add(press.group);
const shavings = new Shavings(press.group);

const customer = new Customer({ hair: 'bun', hairColor: 0x8d8178, skin: 0xc98a5e, top: 0xb5562f, shirt: 0xf3e3c3, extras: ['glasses'] });
customer.rotation.y = Math.PI;
scene.add(customer);

const pressPoint = (x, y, z) => V(x, y, z).multiplyScalar(S).add(PRESS_POS);
const view = (min, max, yaw, pitch, fov) => ({ min, max, yaw, pitch, fov });
const STATIONS = {
  title: view(V(-1.25, 0.6, 0.9), V(1.25, 2.3, 0.9), 0.16, 0.06, 42),
  counter: view(V(-0.42, 1.0, 1.55), V(0.42, 1.85, 1.55), Math.PI, 0.05, 40),
  wall: view(V(-0.92, 1.15, -1.75), V(0.92, 2.25, -1.75), 0, 0, 44),
  bench: view(pressPoint(-9, 0, -4), pressPoint(14, 13, 11), 0, 0.42, 24),
  work: view(pressPoint(-3, 1, 0), pressPoint(11.5, 11, 0), 0, WORK_PITCH, 14),
};
const FOCUS = {
  title: [V(0, 0.9, 0), 2.6], counter: [V(0, 1.2, 1.4), 1.1], wall: [V(0, 1.6, -1.6), 1.5],
  bench: [pressPoint(2.6, 3, 1), 0.42], work: [pressPoint(3.5, 3, 0), 0.24],
};
async function goTo(name, seconds) {
  const [c, size] = FOCUS[name];
  if (!seconds) lightOn(c, size); else setTimeout(() => lightOn(c, size), seconds * 500);
  await rig.go(STATIONS[name], seconds);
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
let handler = null; // { down, move, up } for hands-on steps
let picking = null; // { objects, hover, done } for "tap that" steps
let activePointer = null;
let last = { x: 0, y: 0 };

function event(e) {
  const nx = (e.clientX / innerWidth) * 2 - 1, ny = 1 - (e.clientY / innerHeight) * 2;
  const out = { nx, ny, dx: e.clientX - last.x, dy: e.clientY - last.y, touch: e.pointerType !== 'mouse' };
  last = { x: e.clientX, y: e.clientY };
  return out;
}
function hitTest(e) {
  ray.setFromCamera(ndc.set(e.nx, e.ny), camera);
  const hit = ray.intersectObjects(picking.objects, true)[0];
  if (!hit) return null;
  let o = hit.object;
  while (!picking.objects.includes(o)) o = o.parent;
  return o;
}
function hover(e) {
  if (!picking) return;
  const o = hitTest(e);
  canvas.style.cursor = o ? 'pointer' : '';
  picking.hover?.(o);
}
canvas.addEventListener('pointerdown', (e) => {
  if (activePointer !== null || e.button > 0) return;
  activePointer = e.pointerId;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  initAudio();
  const ev = event(e);
  handler?.down(ev);
});
canvas.addEventListener('pointermove', (e) => {
  if (activePointer !== null && e.pointerId !== activePointer) return;
  if (handler && activePointer !== null && e.getCoalescedEvents) {
    // Fast scrubbing reverses between frames; coalesced events keep that distance.
    const list = e.getCoalescedEvents();
    for (const c of list.length ? list : [e]) handler.move(event(c));
    return;
  }
  const ev = event(e);
  handler?.move(ev);
  if (e.pointerType === 'mouse') hover(ev);
});
function release(e, cancelled) {
  if (e.pointerId !== activePointer) return;
  activePointer = null;
  const ev = event(e);
  if (cancelled) { handler?.cancel ? handler.cancel() : handler instanceof Filing && handler.up(ev); return; }
  handler?.up(ev);
  if (picking) {
    const o = hitTest(ev);
    if (o) picking.done(o);
  }
}
canvas.addEventListener('pointerup', (e) => release(e, false));
canvas.addEventListener('pointercancel', (e) => release(e, true));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const tap = (objects, hoverFn) => new Promise((resolve) => {
  game.ready = true;
  picking = {
    objects, hover: hoverFn,
    done(o) { picking = null; game.ready = false; canvas.style.cursor = ''; hoverFn?.(null); resolve(o); },
  };
});

// ---------- the order, start to finish ----------
const game = { step: 'title' };
let lastType = null;

async function customerWalk(from, to) {
  await tween(1.5, (k, t) => {
    customer.position.set(from + (to - from) * k, Math.abs(Math.sin(t * 15)) * 0.018, 1.72);
    customer.rotation.y = Math.PI + (from + (to - from) * k) * -0.35;
  });
}
const reach = (to, s = 0.5) => { const a = customer.reach; return tween(s, (k) => (customer.reach = a + (to - a) * k)); };

async function playOrder() {
  const type = KEY_TYPES.filter((t) => t !== lastType)[Math.floor(Math.random() * (lastType ? 2 : 3))];
  lastType = type;
  const target = cutProfile(type, randomDepths(type));
  const original = new Key(type, target, { original: true });
  Object.assign(game, { type, target, original, wrong: 0 });
  shavings.clear();
  press.setClamp(0);

  // 1. Customer hands over the key
  game.step = 'greet';
  ui.task(1, 'Customer coming', 'Someone needs a key copied.');
  customer.setMood('happy');
  customer.reach = 0;
  const hand = customer.giveHand;
  hand.add(original);
  original.scale.setScalar(S);
  original.position.set(0.02, 0.02, 0.075);
  original.rotation.set(0, 0, 0.12);
  original.visible = false;
  await customerWalk(2.1, 0);
  ui.say('Hi! Could you cut me a copy of this key?');
  original.visible = true;
  sfx.clink();
  await reach(1, 0.6);
  ui.task(1, 'Take the key', 'Tap the key in the customer’s hand.');
  const keyPos = new THREE.Vector3();
  pointAt(() => original.getWorldPosition(keyPos).add(V(0, 0.04, 0)), 0.01);
  await tap([original, hand]);
  pointAt(null);
  sfx.clink();
  ui.say('');
  const narrow = camera.aspect < 0.9;
  const held = flyTo(original, camera, { p: narrow ? V(0, -0.045, -0.2) : V(-0.1 * Math.min(1, camera.aspect / 1.7), -0.02, -0.2), r: new THREE.Euler(0.05, 0.25, narrow ? 0 : -Math.PI / 2), s: S, seconds: 0.7 });
  reach(0, 0.6);
  await held;

  // 2. Pick the matching blank
  game.step = 'pick';
  setTimeout(() => (customer.visible = false), 350); // on narrow screens the camera backs up past them
  await goTo('wall', 1.1);
  ui.task(2, 'Find the matching blank', 'Compare the head and the groove with the key in your hand, then tap a panel.');
  const fronts = booth.boards.map((b) => {
    const k = new Key(b.type);
    k.position.copy(b.hang.p); k.rotation.copy(b.hang.r); k.scale.setScalar(b.hang.s);
    k.userData = { board: b, out: 0, want: 0 };
    scene.add(k);
    return k;
  });
  game.fronts = fronts;
  const hits = booth.boards.map((b) => b.hit);
  const shakeNo = async (k) => {
    sfx.wrong();
    await tween(0.45, (t) => (k.rotation.z = k.userData.board.hang.r.z + Math.sin(t * 25) * 0.16 * (1 - t)));
  };
  let blank;
  while (!blank) {
    const h = await tap(hits, (o) => fronts.forEach((k, i) => (k.userData.want = o === hits[i] ? 1 : 0)));
    const k = fronts[hits.indexOf(h)];
    if (k.userData.board.type === type) blank = k;
    else {
      game.wrong++;
      ui.toast('Wrong blank, and it’s scratched now. −$0.50');
      k.userData.want = 1;
      await shakeNo(k);
      k.userData.want = 0;
    }
  }
  sfx.clink();
  game.fronts = [];

  // 3. Clamp both keys
  game.step = 'clamp';
  const inPress = V(0, 0, 0);
  const toBench = goTo('bench', 1.1);
  flyTo(original, press.group, { p: inPress.clone().copy(ORIGINAL), arc: .02, seconds: 1.1 });
  await flyTo(blank, press.group, { p: V(1.2, 0.45, 9.4), r: new THREE.Euler(-Math.PI / 2, 0, 0.12), arc: .03, seconds: 1.1 });
  await toBench;
  sfx.clink();
  fronts.filter((k) => k !== blank).forEach((k) => scene.remove(k));
  ui.task(3, 'Load the press', 'The original is in the top clip. Tap the blank to set it underneath.');
  pointAt(() => pressPoint(2.2, 2.6, 9.2), 0.003);
  await tap([blank]);
  pointAt(null);
  await flyTo(blank, press.group, { p: WORK.clone(), arc: .01, seconds: 0.7 });
  sfx.click();
  ui.task(3, 'Clamp it', 'Tap the red handle to tighten the screw.');
  pointAt(() => pressPoint(-3.9, 7.2, 7), 0.003);
  await tap([press.handle]);
  pointAt(null);
  for (let i = 0; i < 4; i++) setTimeout(() => sfx.click(), i * 170);
  await tween(0.8, (k) => press.setClamp(k));
  sfx.clunk();
  rig.shake = 0.01;

  // 4. Chisel marks by eye
  game.step = 'mark';
  await goTo('work', 0.9);
  const work = (game.work = new Workpiece(press.group, blank));
  let finish;
  const showMarkButtons = () => ui.actions([
    { label: 'Undo mark', kind: 'secondary', disabled: !work.marks.length, onClick: () => { work.undoMark(); sfx.click(); showMarkButtons(); } },
    { label: 'Start filing', disabled: !work.marks.length, onClick: () => finish() },
  ]);
  ui.task(4, 'Mark the notches', 'Look at the key above. Tap the blank right below each notch to chisel a line.');
  showMarkButtons();
  const marking = (handler = new Marking(work, rig, S, (ok) => { if (!ok) ui.toast('There’s already a mark there.'); showMarkButtons(); }));
  game.active = marking;
  await new Promise((r) => (finish = r));
  handler = null;
  marking.dispose();

  // 5. File
  game.step = 'file';
  const filing = (handler = game.active = new Filing(work, rig, S, shavings));
  work.marks.forEach((m) => work.profile.nick(m.x));
  blank.blade.refresh();
  ui.task(5, 'File the notches', 'Aim at a mark, hold, and rub up and down. Let go to compare with the key above. You can’t put metal back!');
  await new Promise((r) => ui.actions([{ label: 'Finished', onClick: () => (filing.removed > 0.2 ? r() : ui.toast('You haven’t filed anything yet.')) }]));
  handler = null;
  game.active = null;
  ui.actions();
  await filing.dispose();
  work.clearMarks();

  // 6. Hand over, score, pay
  game.step = 'deliver';
  setTimeout(() => (customer.visible = true), 1000);
  ui.task(6, 'Hand it over', 'Moment of truth…');
  sfx.clunk();
  await tween(0.4, (k) => press.setClamp(1 - k));
  customer.setMood('neutral');
  flyTo(original, camera, { p: V(-0.04, -0.05, -0.25), s: S, seconds: 1 });
  flyTo(blank, camera, { p: V(0.02, -0.05, -0.25), s: S, seconds: 1 });
  await goTo('counter', 1.2);
  reach(1, 0.5);
  await wait(0.45);
  flyTo(original, hand, { p: V(0.07, 0.045, 0.05), s: S, seconds: 0.5 });
  await flyTo(blank, hand, { p: V(0.02, 0.02, 0.075), s: S, seconds: 0.5 });
  sfx.clink();
  ui.say('Let’s see…');
  await wait(1);
  const score = scoreKey(type, target, work.profile);
  const pay = payFor(score.match, game.wrong);
  Object.assign(game, { score, pay });
  customer.setMood(pay.mood);
  ui.say(pay.line);
  pay.total > 0 ? sfx.cash() : sfx.wrong();
  const m0 = ui.money;
  await tween(0.7, (k) => ui.setMoney(m0 + pay.total * k), easeOut);
  await wait(1.5);
  ui.say('');
  await ui.result({ target, copy: work.profile, score, pay });

  await reach(0, 0.4);
  await customerWalk(0, -2.1);
  for (const k of [original, blank]) { k.removeFromParent(); k.blade.geometry.dispose(); k.bow.geometry.dispose(); }
}

// ---------- loop ----------
function resize() {
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  rig.resize();
}
addEventListener('resize', resize);

const headPos = new THREE.Vector3();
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
  game.fronts?.forEach((k) => {
    const u = k.userData;
    u.out += (u.want - u.out) * (1 - Math.exp(-dt * 14));
    k.position.z = u.board.hang.p.z + u.out * 0.07;
    k.scale.setScalar(u.board.hang.s * (1 + u.out * 0.12));
  });
  customer.update(dt, ui.talking);
  shavings.update(dt);
  rig.update(dt);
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
}

ui.onSpeak = () => sfx.blip(1.25);
$('mute').onclick = (e) => {
  const m = e.target.getAttribute('aria-pressed') !== 'true';
  e.target.setAttribute('aria-pressed', m);
  e.target.textContent = m ? 'Sound off' : 'Sound on';
  setMuted(m);
};

customer.position.set(2.6, 0, 1.72);
resize();
goTo('title', 0);
requestAnimationFrame(frame);
Object.assign(window, { game, gameView: { renderer, camera, rig } }); // handy for debugging and tests
$('start').disabled = false;
$('start').textContent = 'Open the booth';
$('start').onclick = async () => {
  initAudio();
  sfx.bell();
  $('title').hidden = true;
  ui.setMoney(0);
  await goTo('counter', 1.8);
  for (;;) await playOrder();
};
