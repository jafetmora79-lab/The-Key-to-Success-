// The side table: what comes through the hatch, how it gets opened, and what you do about what's inside.
import * as THREE from '../vendor/three.module.js';
import { makeContainer, makeItem, keyPlate, Rings, Sweep, Cells, Force } from './containers.js';
import { TABLE, DOOR_X } from './apartment.js';
import { storyById } from './story.js';
import { clientById } from './clients.js';
import { typeById } from './keytypes.js';
import { cutProfile, BLADE } from './profile.js';
import { Key } from './keys.js';
import { KEY } from './dims.js';
import { owns } from './economy.js';
import { BOXES } from './apps.js';
import * as jobs from './jobs.js';
import { ui } from './ui.js';
import { sfx } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), E = (x, y, z) => new THREE.Euler(x, y, z), FRONT = Math.PI / 2;
const TEXT = {
  rings: ['Turn the rings', 'Line up every gap under the yellow arrow. Each ring drags the next one in, the other way. Start outside.', 'Line the gaps up. Outermost first.'],
  sweep: ['Catch the needle', 'Press while the needle crosses the amber band. A miss lets one catch slip back.', 'Press while the needle is on the band.'],
  cells: ['Nine pegs', 'Press a peg and its neighbours move too. Amber rings are still out. All nine want to be in.', 'Get all nine pegs in.'],
};
const LINES = { ruined: 'That went through more than the lock.', open: 'It gives.', forced: 'The plate comes away.' };

// c: what main.js lends out. See the call for the list.
import { lockState, setLock } from './keep.js';
export function makeTable(c) {
  const { world, room, state, rig, goTo, view, ask, hands, say, teach, tween, wait, flyTo, persist, hold, pivot, sizeHold, Inspecting, mood } = c, door = room.door;
  const shown = new Map(); // job number -> container
  const meshOf = (job) => shown.get(job.no)?.group;
  const top = () => TABLE.y + (owns(state, 'stand') ? 0.027 : 0.003);
  const out = (job) => (job.out ||= { opened: false, broke: false, ruined: false, looked: [], took: [], read: false });
  function boxOf(job) {
    let b = shown.get(job.no);
    if (!b) { b = makeContainer(job.box); b.entry = storyById(job.ref); shown.set(job.no, b); world.add(b.group); if (b.entry.box.lock === 'key') b.keyed = keyPlate(b.plate); else { b.idle = new { rings: Rings, sweep: Sweep, cells: Cells }[b.entry.box.lock](b.plate, { rig, finish() {}, sfx: mute, seed: job.no, hard: b.entry.box.hard }); setLock(b.idle, job.lock); b.idle.update(0); } }
    return b;
  }
  const mute = new Proxy({}, { get: () => () => {} });
  const onTable = { get p() { return V(TABLE.x, top(), TABLE.z); }, r: E(0, FRONT, 0) };
  const inDoor = (b) => ({ p: V(DOOR_X + 0.78, 0, 1.55), r: E(0, Math.PI + 0.25, 0), b });
  const put = (b, t) => { world.attach(b.group); b.group.position.copy(t.p); b.group.rotation.copy(t.r); b.group.scale.setScalar(1); };
  const drop = (job) => { shown.get(job.no)?.group.removeFromParent(); shown.delete(job.no); };
  const around = (pad = 0.1, pitch = 0.36, yaw = FRONT, b = null, up = 0) => { const s = b.size; return view(V(TABLE.x - s.z / 2, TABLE.y - 0.02 - s.x * 0.3, TABLE.z - s.x / 2 - pad), V(TABLE.x + s.z / 2, TABLE.y + s.y + pad + up, TABLE.z + s.x / 2 + pad), yaw, pitch, 32, 0.9); };
  function plateView(b) { b.plate.updateWorldMatrix(true, false); const m = V(0, -0.08, 0).applyMatrix4(b.plate.matrixWorld), s = b.plate.scale.x * 1.5; return { ...view(V(m.x, m.y - s, m.z - s), V(m.x, m.y + s, m.z + s), FRONT, 0.14, 22, 0.35), still: true, sun: 1.7, from: [2.6, 2.4, 1.2] }; }

  const api = {
    meshOf, help: { around, plateView, seatAt: (b) => seatAt(b), TEXT, top }, update(dt) { for (const b of shown.values()) if (b.seat) b.seat(dt); },
    reset() { for (const b of shown.values()) b.group.removeFromParent(); shown.clear(); door.slide(0); door.turnLatch(0); door.visitor.visible = false; api.lay(); },
    lay() { // after loading a save
      for (const j of state.jobs) { if (j.status === 'left') put(boxOf(j), inDoor()); if (j.status === 'table') { const b = boxOf(j); put(b, onTable); if (out(j).opened) afterOpen(b, j); } }
    },
    knock(job) { void job; mood.quiet = true; setTimeout(() => { sfx.knock(3); door.knock = 1.5; }, 900); },
    left(job) { put(boxOf(job), inDoor()); sfx.steps(4); setTimeout(() => sfx.thump(), 1700); ui.toast('Something heavy is set down inside your door.'); },

    // ---------- the hatch ----------
    async fitHatch() {
      await goTo('door', 0.9);
      say('The service hatch', 'Bolts out, plate off, a saw. It takes most of an hour.');
      for (let i = 0; i < 4; i++) { setTimeout(() => { sfx.ratchet(); sfx.clunk(); }, i * 210); }
      await wait(0.9); sfx.smash(0.7); door.knock = 1;
      door.setHatch(true); door.slide(1); await wait(0.35);
      await goTo(hatchView(), 0.8);
      sfx.shutter(); await tween(0.6, (k) => door.slide(1 - k)); door.turnLatch(1); sfx.latch(); await tween(0.2, (k) => door.turnLatch(1 - k));
    },
    async answerDoor(job) {
      const b = boxOf(job), nobody = /^Nobody is there/.test(b.entry.box.say || ''), me = clientById(job.client);
      game('knock'); await goTo(hatchView(0.25), 1.1);
      sfx.knock(3); door.knock = 1.2;
      teach('Three knocks', 'Tap the latch to open the hatch.', 'Tap the hatch.');
      await ask([door.hatchHit, door.hit], [{ id: 'ok', label: 'Open the hatch' }]);
      sfx.latch(); await tween(0.25, (k) => door.turnLatch(k));
      const v = door.visitor; v.visible = !nobody; v.position.x = 0;
      world.add(b.group); const o = door.shelfOut, i = door.shelfIn, turned = E(0, 0, 0);
      b.group.position.copy(o).add(V(0, 0, 0.28)); b.group.rotation.copy(turned); b.group.visible = nobody;
      if (nobody) b.group.position.copy(i);
      sfx.shutter(); await tween(0.6, (k) => door.slide(k)); mood.quiet = false;
      await wait(0.5);
      if (!nobody) {
        b.group.visible = true; const arms = v.userData.arms; tween(0.7, (k) => arms.forEach((a) => (a.position.z = 0.1 + k * 0.16)));
        await flyTo(b.group, world, { p: i, r: turned, seconds: 0.75 }); sfx.thump();
        tween(0.5, (k) => arms.forEach((a) => (a.position.z = 0.26 - k * 0.16)));
      }
      say(nobody ? 'The corridor' : me.name === 'Nobody' ? 'A man in a dark coat' : `Somebody sent by ${me.name}`, b.entry.box.say || 'They nod, once.');
      await wait(0.3);
      await ask([b.hit, door.hatchHit], [{ id: 'take', label: `Take the ${BOXES[job.box]}` }]);
      if (!nobody) { sfx.steps(5); tween(0.9, (k) => { v.position.x = -k * 0.9; }).then(() => (v.visible = false)); }
      job.status = 'table'; persist();
      await flyTo(b.group, c.camera, { p: V(0, -0.2, -0.62), r: E(0.5, 0, 0), seconds: 0.6 });
      sfx.shutter(); tween(0.5, (k) => door.slide(1 - k)).then(() => { sfx.latch(); tween(0.2, (k) => door.turnLatch(1 - k)); });
      await seatAt(b);
      await api.work(job);
    },
    async haul(job) {
      const b = boxOf(job); job.status = 'table'; persist(); sfx.thump();
      await flyTo(b.group, c.camera, { p: V(0, -0.28, -0.95), r: E(0.35, 0, 0), seconds: 0.9 });
      await seatAt(b); rig.shake = 0.02;
      await api.work(job);
    },

    // ---------- opening it ----------
    async work(job) {
      const b = boxOf(job), o = out(job), e = b.entry, lock = e.box.lock; ui.slip({ ...job, family: null });
      game('table');
      goTo(around(0.1, 0.36, FRONT, b), 0.9);
      while (!o.opened) {
        say(job.name, lock === 'key' ? `It takes a key that no longer exists. ${e.box.clue}` : `${e.box.preserve ? 'They asked for it undamaged.' : 'They didn’t ask you to be gentle.'} Tap the plate to start.`);
        const a = await ask([b.hit], [{ id: 'back', label: 'Leave it', kind: 'secondary' }, { id: 'refuse', label: 'Return it unopened', kind: 'secondary', more: true }, { id: 'force', label: 'Force it', kind: 'danger', more: true }, { id: 'go', label: lock === 'key' ? 'Cut a key' : 'Work on it' }]);
        if (a === 'back') { ui.slip(null); return; }
        if (a === 'refuse') { if (await ui.note('Return it unopened?', 'You won’t be paid. Nobody will hold it against you, exactly.', [{ id: 'no', label: 'Keep it here', kind: 'secondary' }, { id: 'yes', label: 'Send it back' }], false) === 'yes') { await away(job, b); jobs.giveBack(state, job.no); persist(); ui.slip(null); return; } continue; }
        if (a === 'force') { if (e.box.preserve && await ui.note('Force it?', `They asked for no damage. Breaking the plate halves the pay ($${job.price} becomes $${Math.round(job.price / 2)}) and they’ll remember it.`, [{ id: 'no', label: 'Put the hammer down', kind: 'secondary' }, { id: 'yes', label: 'Force it' }], false) !== 'yes') continue; await force(job, b); continue; }
        if (lock === 'key') await tryKey(job, b); else await puzzle(job, b, lock);
        if (!o.opened) goTo(around(0.1, 0.36, FRONT, b), 0.5);
      }
      await inside(job, b);
    },
  };
  const game = (step) => { c.game.step = step; };
  const hatchView = (wide = 0) => view(V(DOOR_X - 0.36 - wide, 1.02 - wide * 0.4, 1.6), V(DOOR_X + 0.36 + wide, 1.66 + wide * 0.7, 1.6), Math.PI, 0.12, 40, 1);
  async function seatAt(b) { const go = goTo(around(0.1, 0.36, FRONT, b), 1); await wait(0.45); await flyTo(b.group, world, { ...at(onTable), arc: 0.08, seconds: 0.7 }); sfx.thump(); await go; }
  const at = (t) => ({ p: t.p, r: t.r });

  async function puzzle(job, b, lock) {
    game('puzzle'); b.idle?.g.removeFromParent(); b.idle = null;
    await goTo(plateView(b), 0.7);
    teach(...TEXT[lock]);
    let r; c.game.keep = () => { job.lock = lockState(b.mech); if (!job.lock) delete job.lock; };
    try { r = await hands((done) => (b.mech = c.game.mech = new { rings: Rings, sweep: Sweep, cells: Cells }[lock](b.plate, { rig, finish: done, sfx, seed: job.no, hard: b.entry.box.hard, help: owns(state, 'picks') }), setLock(b.mech, job.lock), b.mech), (done, m) => [{ label: 'Step back', kind: 'secondary', onClick: () => done('back') }, ...(lock === 'sweep' ? [{ label: 'Press', onClick: () => m.down() }] : [])]); } finally { c.game.keep(); c.game.keep = null; }
    if (r === 'open') return lift(job, b);
    b.idle = b.mech;
  }
  async function force(job, b) {
    game('force'); for (const m of [b.idle, b.mech]) m?.g.removeFromParent(); b.keyed?.g.removeFromParent(); b.idle = null;
    await goTo(plateView(b), 0.7);
    teach('Force it', 'Hold to draw the hammer back, let go to strike. Amber breaks a seal. Red breaks a seal and whatever is behind it.', 'Hold, and let go on amber.');
    const o = out(job), r = await hands((done) => (b.mech = c.game.mech = new Force(b.plate, { rig, finish: done, sfx, help: owns(state, 'stand') })));
    o.broke = true; o.ruined = r === 'ruined';
    await lift(job, b, r);
  }
  // A pattern with one cut missing, and a line of text that says what it was
  async function tryKey(job, b) {
    const k = b.entry.box.key, type = typeById(k.family), target = cutProfile(type, k.depths);
    await ui.note('The pattern', `${b.entry.box.clue}\n\nThe drawing has been cut out of tin for you, with cut ${k.hide + 1} left blank. Cuts are counted from the head of the key.`, [{ id: 'ok', label: 'To the bench' }]);
    const pattern = new Key(type, cutProfile(type, k.depths.map((d, i) => (i === k.hide ? 0 : d))), { original: true, finish: 'steel' });
    pattern.scale.setScalar(KEY); world.add(pattern); pattern.position.set(0, 1.0, -1.3);
    Object.assign(c.game, { type, target: pattern.profile, original: pattern });
    let made = await c.cutKey(job, pattern);
    while (made) {
      const key = made.key; key.visible = true; pattern.visible = false; world.attach(pattern); game('try'); await goTo(plateView(b), 1);
      say('Try it', 'Tap the keyhole.'); const s = b.plate.scale.x, rotor = b.keyed.rotor;
      await flyTo(key, b.plate, { p: V(0, -1.5 * KEY / s, 1.55 + 10 * KEY / s), r: E(0, FRONT, 0), s: KEY / s, seconds: 0.6 });
      if (!state.settings.quick) await ask([b.hit]);
      const miss = made.right ? type.cuts.map((x, i) => ({ i, d: lowest(key.profile, x) - (BLADE.height - k.depths[i]) })).filter((q) => q.d > 0.17 || q.d < -0.36).sort((p, q) => p.d - q.d)[0] : { wrong: true };
      const deep = miss ? 0.45 : 1; sfx.clink();
      await tween(0.45, (u) => { key.position.z = (1.55 - u * deep * 1.35) + 10 * KEY / s * (1 - u * deep); });
      if (!miss) {
        rotor.attach(key); sfx.latch(); await tween(0.5, (u) => { rotor.rotation.z = -u * 1.45; }); sfx.unlock(); pattern.dispose(); await wait(0.4); return lift(job, b);
      }
      sfx.slip(); await tween(0.35, (u) => { rotor.rotation.z = Math.sin(u * 19) * 0.05 * (1 - u); });
      const high = miss.d > 0;
      const a = await ui.note(miss.wrong ? 'Wrong blank' : high ? `Cut ${miss.i + 1} binds` : `Cut ${miss.i + 1} is too deep`, miss.wrong ? 'The groove is wrong. It won’t even go in.' : high ? `The key stops at the ${nth(miss.i)} cut from the head. It wants to be deeper.${miss.i === k.hide ? ` ${b.entry.box.clue}` : ''}` : 'Metal doesn’t come back. That one needs a fresh blank.', [{ id: 'stop', label: 'Leave it for now', kind: 'secondary' }, { id: 'more', label: miss.wrong || !high ? 'Start a new key' : 'File it deeper' }]);
      world.attach(key); pattern.visible = true;
      if (a === 'stop') { key.dispose(); break; }
      if (high && !miss.wrong) made = await c.recut(job, pattern, key); else { key.dispose(); made = await c.cutKey(job, pattern); }
    }
    pattern.dispose();
  }
  const lowest = (p, x) => Math.min(...[-0.2, -0.1, 0, 0.1, 0.2].map((d) => p.heightAt(x + d)));
  const nth = (i) => ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'][i];

  // ---------- what's inside ----------
  function fill(b, job) {
    const o = out(job), items = b.entry.box.items; b.items = items.map((it, i) => { const m = makeItem(it); b.group.add(m); const fit = Math.min(1, b.room / Math.max(m.userData.size.x, m.userData.size.z)); m.scale.setScalar(fit); m.position.copy(b.spot(i, items.length)); m.rotation.y = ((i * 37) % 9 - 4) * 0.05; m.visible = !o.took.includes(it.name); Object.assign(m.userData, { it, home: m.position.clone(), turn: m.rotation.clone(), fit }); return m; });
  }
  function scar(b) { if (!b.scarred) { b.scarred = true; b.plate.rotation.z = -0.34; b.plate.position.y -= 0.008; b.plate.rotation.x = 0.16; } }
  function afterOpen(b, job) { fill(b, job); b.open(1); b.idle?.g && !out(job).broke; if (out(job).broke) scar(b); }
  async function lift(job, b, how = 'open') {
    const o = out(job); o.opened = true; if (o.broke) scar(b); fill(b, job); persist();
    game('open-box');
    goTo(around(0.1, job.box === 'safe' ? 0.34 : 0.72, FRONT, b, 0.06), 1);
    say(LINES[how], how === 'ruined' ? 'Something inside is broken.' : 'Slowly.');
    await wait(0.45); sfx.hinge(); await tween(1.1, (k) => b.open(k * k * (3 - 2 * k))); if (b.entry.box.pay > 600 || !b.items.length) sfx.sting();
  }
  async function inside(job, b) {
    const o = out(job), items = b.items;
    goTo(around(0.05, job.box === 'safe' ? 0.3 : 0.85, FRONT, b, 0.02), 0.6);
    for (;;) {
      game('inside');
      const here = items.filter((m) => m.visible), todo = here.filter((m) => !o.looked.includes(m.userData.it.name));
      say(items.length ? job.name : 'It’s empty', items.length ? (o.ruined ? 'Some of it didn’t survive. ' : '') + (todo.length ? 'Tap something to look at it. Or don’t.' : 'You’ve seen everything. Close it when you’re ready.') : 'Velvet, pressed into the shape of something that isn’t there. It’s still warm.');
      const a = await ask(here.map((m) => m.userData.hit), [{ id: 'back', label: 'Leave it open', kind: 'secondary' }, { id: 'close', label: 'Close it and return it' }]);
      if (a === 'back') { ui.slip(null); return; }
      if (a === 'close') {
        const took = o.took.length, text = [took ? `You are keeping: ${o.took.join(', ')}. They will count.` : items.length ? 'Everything they sent is still inside.' : 'There is nothing to put back.', o.read ? 'The seal is broken.' : items.some((m) => m.userData.it.inside) ? 'The seal is whole.' : '', o.broke ? 'The lock plate is broken.' : ''].filter(Boolean).join('\n');
        if (await ui.note('Return it?', text, [{ id: 'no', label: 'Not yet', kind: 'secondary' }, { id: 'yes', label: 'Return it' }], false) !== 'yes') continue;
        return finish(job, b);
      }
      await lookAt(job, b, here.find((m) => m.userData.hit === a));
    }
  }
  async function lookAt(job, b, m) {
    const o = out(job), { it, size } = m.userData; game('item'); sfx.paper();
    const broken = o.ruined && ['watch', 'tape', 'necklace', 'smallbox', 'photo'].includes(it.m);
    sizeHold(Math.max(size.x, size.z) * 2.2, Math.max(size.x, size.z) * 2.1);
    await flyTo(m, pivot, { p: V(0, Math.max(size.x, size.z) * 0.22, 0), r: E(1.15, 0, 0), s: 1, arc: 0.04, seconds: 0.5 });
    if (!o.looked.includes(it.name)) o.looked.push(it.name); persist();
    for (;;) {
      const open = it.inside && o.read, text = broken ? `Broken by the last blow. ${it.text}` : open ? it.inside : it.text;
      say(it.name, text);
      document.body.classList.add('reading-item');
      const r = await hands(() => new Inspecting(pivot, { yaw: 0, pitch: 0 }), (done) => [
        ...(it.value ? [{ label: `Keep it (+$${it.value}, heat +1)`, kind: 'danger', onClick: () => done('take') }] : []),
        ...(it.inside && !o.read ? [{ label: 'Break the seal (heat +1)', kind: 'danger', onClick: () => done('read') }] : []),
        { label: 'Put it back', onClick: () => done('back') }]);
      document.body.classList.remove('reading-item');
      if (r === 'read') { o.read = true; sfx.tear(); persist(); continue; }
      if (r === 'take') { o.took.push(it.name); sfx.clink(); persist(); await flyTo(m, c.camera, { p: V(0, -0.5, -0.3), s: 0.6, seconds: 0.4 }); b.group.add(m); m.visible = false; return; }
      await flyTo(m, b.group, { p: m.userData.home, r: m.userData.turn, s: m.userData.fit, arc: 0.05, seconds: 0.45 }); sfx.click(); return;
    }
  }
  async function away(job, b) {
    game('return');
    if (job.large) {
      await flyTo(b.group, c.camera, { p: V(0, -0.28, -0.95), r: E(0.35, 0, 0), seconds: 0.7 }); goTo('floor', 1); await wait(0.6);
      await flyTo(b.group, world, { ...at(inDoor()), seconds: 0.7 }); sfx.thump(); say('By the door', 'They’ll let themselves in. They always do.'); await wait(1.1); sfx.steps(3);
      await tween(0.6, (k) => { b.group.position.y = -k * 0.001; b.group.scale.setScalar(1 - k * 0.999); });
    } else {
      await flyTo(b.group, c.camera, { p: V(0, -0.2, -0.62), r: E(0.5, 0, 0), seconds: 0.6 }); await goTo(hatchView(), 0.9);
      sfx.latch(); door.turnLatch(1); sfx.shutter(); await tween(0.5, (k) => door.slide(k));
      await flyTo(b.group, world, { p: door.shelfIn, r: E(0, 0, 0), seconds: 0.5 }); sfx.thump();
      const v = door.visitor; v.visible = true; v.position.x = -0.9; await tween(0.6, (k) => (v.position.x = -0.9 + k * 0.9)); await wait(0.25);
      await flyTo(b.group, world, { p: door.shelfOut.clone().add(V(0, 0, 0.3)), r: E(0, 0, 0), seconds: 0.5 }); b.group.visible = false;
      sfx.shutter(); await tween(0.5, (k) => door.slide(1 - k)); v.visible = false; sfx.latch(); door.turnLatch(0); sfx.steps(5);
    }
    drop(job);
  }
  async function finish(job, b) {
    const o = out(job);
    sfx.hinge(); await tween(0.7, (k) => b.open(1 - k)); sfx.clunk();
    const items = b.entry.box.items, pay = jobs.finishBox(state, job.no, { broke: o.broke, ruined: o.ruined, looked: o.looked, read: o.read, took: items.filter((i) => o.took.includes(i.name)).map((i) => ({ name: i.name, value: i.value || 0 })) });
    persist(); c.game.owed = pay?.total || 0; await away(job, b); ui.slip(null);
    if (!pay) { c.apply(); return; }
    rig.shake = 0; if (pay.total > 0) { await goTo('slot', 0.8); await c.payday(pay.total); } c.apply();
    await ui.note(job.name, [`Paid: $${pay.total}${pay.halved ? ' (half, for the damage)' : pay.ruined ? ' (less, for what broke)' : ''}`, pay.stolen ? `Kept: $${pay.stolen}` : '', pay.rep ? `Reputation: +${pay.rep}` : '', o.took.length || o.read ? `Heat: ${state.heat} of 5` : ''].filter(Boolean).join('\n'), [{ id: 'ok', label: 'Back to work' }]);
  }
  return api;
}
