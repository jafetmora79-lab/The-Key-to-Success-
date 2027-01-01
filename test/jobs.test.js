import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as jobs from '../src/jobs.js';
import * as eco from '../src/economy.js';
import { STORY, storyById } from '../src/story.js';
import { CLIENTS, clientById, SENDERS, portrait } from '../src/clients.js';
import { KEY_TYPES, typeById } from '../src/keytypes.js';
import { freshState, readState, VERSION } from '../src/save.js';
import { mulberry } from '../scripts/simulate.js';

const top = { match: 99, excess: 0, finish: 1, right: true, clean: true };
const run = (s, secs, r) => { const out = []; for (let i = 0; i < secs; i++) out.push(...jobs.tick(s, 1, r)); return out; };
const first = (r) => { const s = freshState(); jobs.begin(s, r); return s; };

test('the cast and the script are complete', () => {
  assert.equal(CLIENTS.length, 20);
  for (const c of CLIENTS) { assert.ok(existsSync(new URL(`../${portrait(c)}`, import.meta.url)), c.name); assert.ok(c.ok.length && c.meh.length && c.bad.length && c.role); for (const a of c.asks) assert.ok(eco.orderById(a[0]) && a[1] && a[2]); }
  const work = STORY.filter((e) => e.job || e.box);
  assert.ok(work.length >= 40, `${work.length} written commissions`);
  assert.ok(new Set(work.map((e) => e.from)).size >= 18);
  assert.equal(new Set(STORY.map((e) => e.id)).size, STORY.length);
  const flags = new Set(STORY.flatMap((e) => [...(e.ask || []).map((a) => a.flag), ...['took', 'read', 'broke', 'ok', 'bad', 'no'].map((k) => `${k}:${e.id}`)]));
  for (const e of STORY) {
    assert.ok(clientById(e.from) || SENDERS[e.from], e.id); assert.ok(e.subject && e.body && e.when);
    for (const id of e.when.after || []) assert.ok(storyById(id), `${e.id} follows ${id}`);
    for (const f of [e.when.flag, ...(e.when.not || [])].filter(Boolean)) assert.ok(flags.has(f), `${e.id} waits for ${f}`);
    if (e.box?.key) { const k = e.box.key; assert.equal(k.depths.length, typeById(k.family).cuts.length); assert.ok(eco.levelOf(0) >= typeById(k.family).level); }
  }
  const follow = STORY.filter((e) => e.when.after?.length || e.when.flag);
  assert.ok(follow.length >= 20);
});

test('the first night: one message, accept, envelope, pay once', () => {
  const r = mulberry(1), s = first(r);
  assert.equal(s.mail.length, 1); assert.equal(s.mail[0].from, 'miles'); assert.equal(jobs.offers(s)[0].price, 18);
  const no = s.mail[0].job;
  assert.equal(jobs.finish(s, no, [top], 60), null, 'nothing is paid for a job you have not taken');
  assert.ok(jobs.accept(s, no)); assert.equal(jobs.accept(s, no), false);
  assert.ok(run(s, 6, r).some((e) => e.slot?.no === no)); assert.equal(jobs.jobOf(s, no).status, 'slot');
  const pay = jobs.finish(s, no, [top], 60), money = s.money;
  assert.ok(pay.total >= 18); assert.equal(jobs.finish(s, no, [top], 60), null); assert.equal(s.money, money);
  const mail = run(s, 30, r).filter((e) => e.mail).map((e) => e.mail);
  assert.ok(mail.some((m) => m.from === 'miles' && m.cash === pay.total), 'a receipt'); assert.ok(jobs.offers(s).length >= 1, 'more work');
});

test('trays limit what you can hold, and only one locked object at a time', () => {
  const r = mulberry(4), s = first(r); jobs.refill(s, r); jobs.refill(s, r); s.done = 5; jobs.refill(s, r);
  const [a, b] = jobs.offers(s);
  assert.ok(jobs.accept(s, a.no)); assert.equal(jobs.accept(s, b.no), false);
  s.tools.push('slots2', 'slots3', 'hatch'); assert.ok(jobs.accept(s, b.no));
  s.jobs.push({ ...a, no: 900, box: 'safe', status: 'table' }, { ...a, no: 901, box: 'case', status: 'offered' });
  assert.equal(jobs.accept(s, 901), false);
});

test('play for two hundred jobs: always work on offer, nothing breaks, the story gets told', () => {
  const r = mulberry(7), s = first(r);
  for (let n = 0; n < 200; n++) {
    if (s.done === 12) { s.tools.push('hatch', 'heavy', 'slots2', 'network'); }
    const t = KEY_TYPES.find((k) => eco.canStock(s, k) && !s.families.includes(k.id)); if (t) { s.families.push(t.id); s.stock[t.id] = 999; }
    for (const f of s.families) s.stock[f] = 999;
    run(s, 40, r);
    const open = jobs.offers(s).sort((a, b) => !!b.ref - !!a.ref);
    assert.ok(open.length, `job ${n}: something to accept`);
    const j = open[0];
    assert.ok(s.families.includes(j.family) && j.price > 0 && j.depths.length === typeById(j.family).cuts.length);
    assert.ok(jobs.accept(s, j.no)); run(s, 12, r);
    if (j.box) { assert.ok(['visiting', 'left'].includes(j.status)); j.status = 'table'; assert.ok(jobs.finishBox(s, j.no, { looked: [], took: [], broke: false })); } else assert.ok(jobs.finish(s, j.no, Array(j.copies).fill(top), 100));
    for (const m of s.mail) { const a = storyById(m.ref)?.ask; if (a && !m.answered) jobs.answer(s, m.id, 0); m.read = true; }
    assert.ok(s.heat >= 0 && s.heat <= 5 && s.mail.length <= 61);
    assert.deepEqual(readState(JSON.stringify(s)).jobs, JSON.parse(JSON.stringify(s.jobs)), 'survives saving');
  }
  assert.ok(s.finished.includes('stranger-3'), 'the last box was opened');
  assert.ok(s.finished.length >= 44, `${s.finished.length} special commissions done`);
});

test('what you do with other people’s things follows you', () => {
  const go = (out) => { const r = mulberry(3), s = first(r); s.done = 14; s.tools.push('hatch'); s.finished.push('red-1'); s.used = STORY.map((e) => e.id).filter((id) => !id.startsWith('nobody-box') && !id.startsWith('l-after')); const m = jobs.offerStory(s, r); assert.equal(m.ref, 'nobody-box'); jobs.accept(s, m.job); run(s, 12, r); jobs.jobOf(s, m.job).status = 'table'; const pay = jobs.finishBox(s, m.job, out); const mail = run(s, 60, r).filter((e) => e.mail).map((e) => e.mail.ref); return { s, pay, mail }; };
  const good = go({ took: [], looked: [] }), thief = go({ took: [{ name: 'Banknotes', value: 120 }], looked: [] }), nosy = go({ took: [], looked: [], read: true }), rough = go({ took: [], looked: [], broke: true });
  assert.ok(good.mail.includes('l-after-1')); assert.ok(thief.mail.includes('l-after-2')); assert.ok(nosy.mail.includes('l-after-3'));
  assert.equal(thief.s.heat, good.s.heat + 1); assert.equal(nosy.s.heat, good.s.heat + 1); assert.ok(rough.pay.total < good.pay.total);
  const m = thief.s.mail.find((x) => x.ref === 'l-after-2'), cash = thief.s.money;
  assert.ok(jobs.answer(thief.s, m.id, 0)); assert.equal(thief.s.money, cash - 120); assert.equal(jobs.answer(thief.s, m.id, 1), false, 'one answer only');
});

test('heat pauses the shady work and cools with ordinary jobs', () => {
  const s = freshState(); s.done = 30; s.rep = 60; s.finished = ['stitch-1', 'nobody-1', 'miles-1']; s.heat = 4;
  const r = mulberry(2);
  for (let i = 0; i < 60; i++) { jobs.offerOrdinary(s, r); }
  assert.ok(s.jobs.every((j) => j.client !== 'stitch' && !j.heat));
  assert.equal(jobs.eligible(s, storyById('nobody-2')), false);
  for (const j of s.jobs.slice(0, 5)) { j.status = 'bench'; jobs.finish(s, j.no, Array(j.copies).fill(top), 60); }
  assert.equal(s.heat, 3);
});

test('a save from the mall comes along whole', () => {
  const old = { v: 1, money: 742, rep: 33, done: 21, perfect: 9, earned: 1800, tools: ['worn', 'tri', 'vise2', 'polisher'], equipped: 'tri', families: ['penny', 'larch', 'bell', 'octave'], stock: { penny: 3, larch: 20, bell: 0, octave: 11 }, lastOrder: 'flat', lastFamily: 'bell', seen: { a: 2 }, settings: { muted: true, quick: true, solid: false, noLens: true, left: true } };
  const s = readState(JSON.stringify(old));
  for (const k of ['money', 'rep', 'done', 'perfect', 'earned', 'tools', 'equipped', 'families', 'stock', 'seen']) assert.deepEqual(s[k], old[k], k);
  for (const k of Object.keys(old.settings)) assert.equal(s.settings[k], old.settings[k]);
  assert.equal(s.v, VERSION); assert.equal(s.heat, 0); assert.deepEqual(s.jobs, []);
  assert.equal(jobs.begin(s, mulberry(1)).from, 'miles');
});

test('closing the game half-way loses nothing and duplicates nothing', () => {
  const r = mulberry(9), s = first(r); jobs.accept(s, s.mail[0].job); s.money = 100;
  const o = eco.order(s, 'tool', 'tri'); // bought, but the delivery was never scheduled before the page closed
  const t = readState(JSON.stringify(s)), ev = run(t, 30, r);
  assert.equal(ev.filter((e) => e.slot).length, 1); assert.equal(ev.filter((e) => e.parcel?.no === o.no).length, 1);
  assert.equal(readState(JSON.stringify(t)).money, t.money);
});
