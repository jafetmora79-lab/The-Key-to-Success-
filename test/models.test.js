import './dom-stub.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { KEY_TYPES } from '../src/keytypes.js';
import { Key, headOutline, holeOutline, wallGeometry } from '../src/keys.js';
import { HeightProfile, BLADE, TOOLS, toolShape } from '../src/profile.js';
import { makeVise, JAW, ORIGINAL, SKEW } from '../src/vise.js';
import { makeFile, fileSection } from '../src/tools.js';
import { KEY, TARGET_MM as T } from '../src/dims.js';
import { fitDistance } from '../src/rig.js';

const within = (v, [a, b], what) => assert.ok(v >= a && v <= b, `${what}: ${v.toFixed(1)} mm not in ${a}-${b}`);
const size = (o) => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
const mm = KEY * 1000;
const inside = (p, poly) => poly.reduce((c, a, i) => { const b = poly[(i + 1) % poly.length]; return (a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x ? !c : c; }, false);

test('every key family has real-world proportions', () => {
  assert.ok(KEY_TYPES.length >= 12);
  for (const t of KEY_TYPES) {
    const k = new Key(t);
    const s = size(k), h = size(k.bow);
    const n = `${t.name}`;
    within(s.x * mm, [t.id === 'mailbox' ? 42 : T.keyLength[0], T.keyLength[1]], `${n} length`);
    within(h.y * mm, T.keyHead, `${n} head`);
    within((t.blade.x1 || BLADE.x1) * mm, T.bladeLength, `${n} blade length`);
    within(BLADE.height * mm, T.bladeWidth, `${n} blade width`);
    if (!t.plastic) within(s.z * mm, T.keyThickness, `${n} thickness`);
    assert.ok(t.cuts.at(-1) < (t.blade.x1 || BLADE.x1) - 1.2, `${n} last cut is clear of the tip`);
  }
});

test('heads are sound: closed outline, real hole inside, joined to the blade', () => {
  for (const t of KEY_TYPES) {
    const o = headOutline(t), h = holeOutline(t.hole);
    assert.ok(THREE.ShapeUtils.area(o) > 0, `${t.name} outline winds the right way`);
    for (const p of h) assert.ok(inside(p, o), `${t.name} hole lies within the head`);
    const k = new Key(t);
    const bow = new THREE.Box3().setFromObject(k.bow), blade = k.blade.geometry.boundingBox;
    assert.ok(bow.max.x > blade.min.x + 0.05, `${t.name} head overlaps the blade root`);
    for (const g of [k.bow.geometry, k.blade.geometry, wallGeometry(t)]) assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.ok(wallGeometry(t).attributes.position.count / 3 < 420, `${t.name} wall key stays cheap`);
  }
});

test('silhouettes differ from each other', () => {
  const sig = KEY_TYPES.map((t) => { const o = headOutline(t); return Array.from({ length: 24 }, (_, i) => Array.from({ length: 24 }, (_, j) => inside({ x: -9 + (i * 9) / 24, y: -5 + (j * 10) / 24 }, o) && !inside({ x: -9 + (i * 9) / 24, y: -5 + (j * 10) / 24 }, holeOutline(t.hole)))).flat(); });
  for (let a = 0; a < sig.length; a++) for (let b = 0; b < a; b++) {
    const diff = sig[a].filter((v, i) => v !== sig[b][i]).length;
    assert.ok(diff >= 20, `${KEY_TYPES[a].name} and ${KEY_TYPES[b].name} look alike (${diff})`);
  }
});

test('filing reshapes the blade mesh, and only downwards', () => {
  const k = new Key(KEY_TYPES[0]);
  const top = () => { const a = k.blade.geometry.attributes.position.array; let m = -9; for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - 4.8) < 0.03) m = Math.max(m, a[i + 1]); return m; };
  const before = top();
  for (let i = 0; i < 400; i++) k.profile.file(4.8, 0.005);
  k.blade.refresh();
  assert.ok(before > 2.9 && top() < before - 0.5);
});

test('vise and files are workshop sized, and a file is several keys long', () => {
  for (const precision of [false, true]) {
    const v = makeVise({ precision });
    v.set(1);
    const s = size(v.group);
    within(s.z, T.viseLength, 'vise length');
    within(JAW.width, T.viseJaw, 'jaw width');
    within(JAW.top, T.viseHeight, 'vise height');
    // The moving jaw travels exactly as far as the screw does
    const j1 = v.jaw.position.z, s1 = v.screw.position.z;
    v.set(0);
    assert.ok(Math.abs(v.jaw.position.z - j1 - (v.screw.position.z - s1)) < 1e-6 && v.jaw.position.z > 5);
  }
  for (const k of ['worn', 'tri', 'needle', 'flat', 'half', 'premium', 'coarse']) {
    const s = size(makeFile(k));
    within(s.z, T.fileLength, `${k} file`);
    assert.ok(s.z > 3 * 57 && s.x < 30);
  }
});

test('camera framing fits the whole box at any aspect', () => {
  const min = new THREE.Vector3(-0.1, 0.9, -1.5), max = new THREE.Vector3(0.1, 1.1, -1.3);
  for (const aspect of [1366 / 768, 390 / 844]) for (const [yaw, pitch] of [[0, 0.35], [Math.PI, 0.1], [-0.5, 0.5]]) {
    const d = fitDistance(min, max, yaw, pitch, 30, aspect, 1);
    const cam = new THREE.PerspectiveCamera(30, aspect, 0.001, 50);
    const c = min.clone().add(max).multiplyScalar(0.5);
    cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(d).add(c);
    cam.rotation.set(-pitch, yaw, 0, 'YXZ'); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).project(cam);
      assert.ok(Math.abs(p.x) < 1.001 && Math.abs(p.y) < 1.001 && p.z < 1);
    }
  }
});

test('each file, rocked as it is in play, sweeps the notch the simulation cuts', () => {
  for (const kind of ['worn', 'tri', 'needle', 'flat', 'half', 'premium', 'coarse']) {
    const { pts, rock = 0, shift = 0 } = fileSection(kind), tool = TOOLS[kind];
    // Lowest point of the metal at sideways distance d (mm), over the whole rocking motion
    const reach = (d) => {
      let low = Infinity;
      for (let k = -10; k <= 10; k++) {
        const a = (k / 10) * rock, off = (-k / 10) * shift;
        const p = pts.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a) + off, x * Math.sin(a) + y * Math.cos(a)]);
        p.forEach(([x0, y0], i) => { const [x1, y1] = p[(i + 1) % p.length]; if ((x0 <= d) !== (x1 <= d)) low = Math.min(low, y0 + ((d - x0) / (x1 - x0)) * (y1 - y0)); });
      }
      return low;
    };
    for (let d = 0; d < tool.reach * 3 - 0.35; d += 0.15) {
      const sim = toolShape(tool, d / 3) * 3;
      assert.ok(Math.abs(reach(d) - sim) < 0.34, `${kind} at ${d.toFixed(2)} mm: metal ${reach(d).toFixed(2)}, simulated ${sim.toFixed(2)}`);
    }
  }
});

test('precision view: shoulders line up, and files pass under the original', () => {
  assert.ok(Math.abs(ORIGINAL.x + ORIGINAL.z * SKEW) < 1e-9);
  for (const kind of ['worn', 'tri', 'needle', 'flat', 'half', 'premium', 'coarse']) {
    const top = Math.max(...fileSection(kind).pts.map((p) => p[1])) / 3;
    assert.ok(BLADE.height + top < ORIGINAL.y, `${kind} clears the original`);
  }
});

test('the extractor hose goes round the bench, not through it', async () => {
  const { VAC_HOSE, VAC_R } = await import('../src/extractor.js'), { Vector3, CatmullRomCurve3 } = await import('../vendor/three.module.js');
  const solid = { top: [-1.7, 0.24, 0.855, 0.9, -1.8, -1.15], rail: [-1.66, 1.96, 0.8, 0.85, -1.2275, -1.1925], leg: [0.2725, 0.3275, 0, 0.85, -1.2375, -1.1825], carton: [-0.25, 0, 0.23, 0.47, -1.6, -1.3] };
  for (const p of new CatmullRomCurve3(VAC_HOSE.map((q) => new Vector3(...q))).getPoints(400)) for (const [name, [x0, x1, y0, y1, z0, z1]] of Object.entries(solid)) assert.ok(!(p.x > x0 - VAC_R && p.x < x1 + VAC_R && p.y > y0 - VAC_R && p.y < y1 + VAC_R && p.z > z0 - VAC_R && p.z < z1 + VAC_R), `${name} at ${p.toArray().map((v) => v.toFixed(3))}`);
});

test('the extractor: the nozzle goes to work with the hose on it, filings go in, and it all comes to rest again', async () => {
  const { extractor, POSES } = await import('../src/extractor.js'), { Shavings } = await import('../src/shavings.js'), THREE = await import('../vendor/three.module.js'), { bake } = await import('../src/build.js');
  const o = new THREE.Group(), v = extractor(o); bake(o);
  const hoses = () => { const list = []; o.traverse((m) => { if (m.geometry?.type === 'TubeGeometry') list.push(m); }); return list; };
  assert.equal(hoses().length, 1, 'the hose is still a part of its own after baking');
  const s = new Shavings(new THREE.Group(), { ground: () => 0, near: () => true }); for (let i = 0; i < 60; i++) s.spawn(i / 6, 2, 0, 1, new THREE.Color(1, 1, 1), 0.4);
  assert.ok(s.left() + s.bits.filter((b) => b.live).length === 60);
  let eaten = 0; for (let i = 0; i < 150; i++) { v.run(1 / 30, 'work'); eaten += s.suck(1 / 30, { x: 14, y: 4, z: 0 }, v.speed); s.update(1 / 30); }
  assert.ok(eaten > 50, `${eaten} of 60 went in`); assert.ok(v.speed > 0.95);
  const P = hoses()[0].geometry.attributes.position; let near = 9; for (let i = P.count - 8; i < P.count; i++) near = Math.min(near, Math.hypot(P.getX(i) - POSES.work.p.x, P.getY(i) - POSES.work.p.y, P.getZ(i) - POSES.work.p.z));
  assert.ok(near < 0.02, 'the hose ends at the nozzle');
  for (let i = 0; i < 400; i++) v.run(1 / 30, 'off'); assert.equal(v.speed, 0);
});

test('every moving part on the bench machines stays finite and in place', async () => {
  const { MODELS } = await import('../src/machines.js'), THREE = await import('../vendor/three.module.js');
  for (const id of ['maglamp', 'caliper', 'jig', 'assist']) {
    const m = MODELS[id](), was = new THREE.Box3().setFromObject(m.group); m.strike?.(1);
    for (let i = 0; i < 90; i++) m.life(1 / 30, i / 30, { working: true, tool: 'assist', pressed: true, depth: 4.4 });
    const now = new THREE.Box3().setFromObject(m.group); for (const k of ['min', 'max']) for (const a of ['x', 'y', 'z']) assert.ok(Math.abs(now[k][a] - was[k][a]) < 60, `${id} ${k}.${a}`);
  }
});
