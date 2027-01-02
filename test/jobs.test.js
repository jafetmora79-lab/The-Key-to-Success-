import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as jobs from '../src/jobs.js';
import * as eco from '../src/economy.js';
import { STORY, storyById } from '../src/story.js';
import { CLIENTS, clientById, SENDERS, portrait } from '../src/clients.js';
import { KEY_TYPES, typeById } from '../src/keytypes.js';
import { freshState, readState, VERSION } from '../src/save.js';
import { levelOf, LEVELS } from '../src/levels.js';
import { mulberry } from '../scripts/simulate.js';

const top = { match: 99, excess: 0, finish: 1, right: true, clean: true };
const at = (n) => LEVELS[n - 1].xp;
// Work a night through to the morning and start the next one
const end = (s, r) => { jobs.startNight(s); const page = jobs.endNight(s, r); jobs.startNight(s); return page; };
const run = (s, secs) => { const out = []; for (let i = 0; i < secs; i++) out.push(...jobs.tick(s, 1)); return out; };
const first = (r) => { const s = freshState(); jobs.begin(s, r); jobs.startNight(s); return s; };

test('the cast and the script are complete', () => {
  assert.equal(CLIENTS.length, 20);
  for (const c of CLIENTS) { assert.ok(existsSync(new URL(`../${portrait(c)}`, import.meta.url)), c.name); assert.ok(c.ok.length && c.meh.length && c.bad.length && c.role); for (const a of c.asks) assert.ok(eco.orderById(a[0]) && a[1] && a[2]); }
  const work = STORY.filter((e) => e.job || e.box);
  assert.ok(work.length >= 40, `${work.length} written commissions`);
  assert.ok(new Set(work.map((e) => e.from)).size >= 18);
  assert.equal(new Set(STORY.map((e) => e.id)).size, STORY.length);
  const flags = new Set(['end', ...STORY.flatMap((e) => [...(e.ask || []).map((a) => a.flag), ...['took', 'read', 'broke', 'ok', 'bad', 'no'].map((k) => `${k}:${e.id}`)])]);
  for (const e of STORY) {
    assert.ok(clientById(e.from) || SENDERS[e.from], e.id); assert.ok(e.subject && e.body && e.when);
    for (const id of e.when.after || []) assert.ok(storyById(id), `${e.id} follows ${id}`);
    for (const f of [e.when.flag, ...(e.when.not || [])].filter(Boolean)) assert.ok(flags.has(f), `${e.id} waits for ${f}`);
    if (e.box?.key) { const k = e.box.key; assert.equal(k.depths.length, typeById(k.family).cuts.length); assert.equal(typeById(k.family).level, 0); }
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
  assert.ok(mail.some((m) => m.from === 'miles' && m.cash === pay.total), 'a receipt'); assert.equal(jobs.offers(s).filter((j) => !j.ref).length, 2, 'and two to choose from on the board');
});

test('trays limit what you can hold, and only one locked object at a time', () => {
  const r = mulberry(4), s = first(r); end(s, r);
  const [a, b] = jobs.offers(s);
  assert.ok(jobs.accept(s, a.no)); assert.equal(jobs.accept(s, b.no), false);
  s.tools.push('slots2', 'slots3', 'hatch'); assert.ok(jobs.accept(s, b.no));
  s.jobs.push({ ...a, no: 900, box: 'safe', status: 'table' }, { ...a, no: 901, box: 'case', status: 'offered' });
  assert.equal(jobs.accept(s, 901), false);
});

test('the board keeps a choice in front of you, fills itself quietly, and never runs dry', () => {
  const r = mulberry(11), s = first(r); s.stock.penny = s.stock.larch = 999; jobs.accept(s, s.mail[0].job); run(s, 3); jobs.finish(s, s.mail[0].job, [top], 60); run(s, 20);
  const plain = () => jobs.offers(s).filter((j) => !j.ref); assert.equal(plain().length, 2); const before = s.no; run(s, 60); assert.equal(plain().length, 2, 'waiting does not pile them up'); assert.ok(s.no <= before + 1);
  for (let i = 0; i < 25; i++) { s.clock = 100; const j = plain()[0], mail = s.mail.length; assert.ok(j.note && j.subject); assert.ok(jobs.decline(s, j.no)); const ev = run(s, 7); assert.ok(ev.some((e) => e.board)); assert.ok(plain().length >= 2); assert.ok(ev.filter((e) => e.mail).every((e) => e.mail.ref || e.mail.from)); assert.ok(s.mail.length <= mail + 1); }
  for (const [level, size] of [[1, 2], [3, 3], [6, 4], [8, 5], [11, 6]]) assert.equal(jobs.boardSize({ xp: at(level), tools: [] }), size); assert.equal(jobs.boardSize({ xp: at(1), tools: ['computer2'] }), 3);
  s.xp = at(6); s.clock = 600; for (let i = 0; i < 40; i++) jobs.offerOrdinary(s, r); assert.ok(!jobs.offers(s).slice(-40).some((j) => j.rush), 'no rush jobs when there is no time left for one');
  assert.ok(s.later.filter((x) => x.do === 'next').length <= 1);
});
test('people with something to say keep writing, a few each night', () => {
  const r = mulberry(5), s = first(r); s.done = 30; s.rep = 60; s.xp = at(6); s.tools.push('hatch', 'heavy', 'slots2'); for (let n = 0; n < 4; n++) { end(s, r); let got = 0; for (let i = 0; i < 590; i++) { for (const j of jobs.offers(s)) if (j.ref) jobs.decline(s, j.no); got += jobs.tick(s, 1, r).filter((e) => e.mail?.job).length; } assert.ok(got <= 2, `${got} letters with work`); }
});

test('ending a night: offers expire, accepted work has a deadline, the books balance', () => {
  const r = mulberry(5), s = first(r); end(s, r); end(s, r); // straight to night 3
  const [a, b] = jobs.offers(s).filter((j) => !j.rush); jobs.accept(s, a.no); const offers = jobs.offers(s).filter((j) => !j.ref).map((j) => j.no), due = a.due;
  assert.ok(due > 3); s.money = 200; s.tonight.start = 200; eco.book(s, 'materials', -8);
  const page = end(s, r);
  assert.equal(page.net, s.money - 200); assert.equal(page.net, Object.values(page.books).reduce((x, y) => x + y, 0)); assert.equal(page.books.rent, -5);
  for (const no of offers) assert.ok(!jobs.jobOf(s, no), 'gone elsewhere'); assert.ok(jobs.jobOf(s, a.no), 'still yours');
  while (s.night < due) end(s, r);
  s.rep = 5; assert.ok(jobs.unfinished(s)[0].lost); const last = end(s, r);
  assert.equal(last.lost.length, 1); assert.equal(s.rep, 4); assert.ok(!jobs.jobOf(s, a.no));
  s.money = 1; end(s, r); assert.equal(s.money, 0, 'rent never takes what you do not have'); assert.ok(b);
  const t = readState(JSON.stringify(s)); assert.deepEqual(t.page, s.page); assert.equal(t.night, s.night); assert.deepEqual(jobs.begin(t, r), [], 'a reload does not deal a new night or charge rent again'); assert.equal(t.money, s.money);
});

test('experience and reputation are separate, and every level says what it brings', () => {
  const r = mulberry(6), s = first(r), j = jobs.offers(s)[0]; jobs.accept(s, j.no); run(s, 3);
  const pay = jobs.finish(s, j.no, [top], 60); assert.equal(s.xp, pay.xp); assert.ok(s.rep < s.xp); assert.equal(s.tonight.xp, s.xp); assert.equal(pay.up, 2);
  const page = end(s, r); assert.equal(page.to, 2); assert.ok(page.unlocked.includes('Needle file')); assert.equal(page.next.level, 3);
  assert.equal(eco.blocked({ ...s, xp: 0 }, eco.itemById('duplicator')), 'Level 6'); assert.equal(LEVELS.length, 12); assert.equal(levelOf({ xp: 1e9 }), 12);
});

test('play for sixty nights: nothing breaks, the story gets told', () => {
  const r = mulberry(7), s = first(r);
  for (let n = 0; n < 60; n++) {
    if (s.done >= 12 && !s.tools.includes('hatch')) s.tools.push('hatch', 'heavy', 'slots2', 'network');
    const t = KEY_TYPES.find((k) => eco.canStock(s, k) && !s.families.includes(k.id)); if (t) { s.families.push(t.id); s.stock[t.id] = 999; }
    for (const f of s.families) s.stock[f] = 999;
    assert.ok(jobs.offers(s).length, `night ${s.night}: something to accept`);
    for (const half of [0, 1]) { if (half) run(s, 240, r); for (const j of jobs.offers(s).sort((a, b) => !!b.ref - !!a.ref)) {
      assert.ok(s.families.includes(j.family) && j.price > 0 && j.depths.length === typeById(j.family).cuts.length);
      assert.ok(jobs.accept(s, j.no)); run(s, 4);
      if (j.box) { assert.ok(['visiting', 'left'].includes(j.status)); j.status = 'table'; assert.ok(jobs.finishBox(s, j.no, { looked: [], took: [], broke: false })); } else assert.ok(jobs.finish(s, j.no, Array(j.copies).fill(top), 100));
    } }
    for (const m of s.mail) { const a = storyById(m.ref)?.ask; if (a && !m.answered) jobs.answer(s, m.id, 0); m.read = true; }
    assert.ok(s.heat >= 0 && s.heat <= 5 && s.mail.length <= 61);
    assert.deepEqual(readState(JSON.stringify(s)), JSON.parse(JSON.stringify(s)), 'survives saving');
    end(s, r);
  }
  assert.ok(s.finished.includes('stranger-3'), 'the last box was opened');
  assert.ok(s.finished.length >= 44, `${s.finished.length} special commissions done`);
});

test('what you do with other people’s things follows you', () => {
  const go = (out) => { const r = mulberry(3), s = first(r); s.done = 14; s.tools.push('hatch'); s.finished.push('red-1'); s.used = STORY.map((e) => e.id).filter((id) => !id.startsWith('nobody-box') && !id.startsWith('l-after')); s.xp = at(5); s.money = 500; const m = jobs.offerStory(s, r, null, 'box'); assert.equal(m.ref, 'nobody-box'); jobs.accept(s, m.job); run(s, 12, r); jobs.jobOf(s, m.job).status = 'table'; const pay = jobs.finishBox(s, m.job, out); run(s, 20); end(s, r); const mail = s.mail.map((e) => e.ref); return { s, pay, mail }; };
  const good = go({ took: [], looked: [] }), thief = go({ took: [{ name: 'Banknotes', value: 120 }], looked: [] }), nosy = go({ took: [], looked: [], read: true }), rough = go({ took: [], looked: [], broke: true });
  assert.ok(good.mail.includes('l-after-1')); assert.ok(thief.mail.includes('l-after-2')); assert.ok(nosy.mail.includes('l-after-3'));
  assert.equal(thief.s.heat, good.s.heat + 1); assert.equal(nosy.s.heat, good.s.heat + 1); assert.ok(rough.pay.total < good.pay.total);
  const m = thief.s.mail.find((x) => x.ref === 'l-after-2'), cash = thief.s.money;
  assert.ok(jobs.answer(thief.s, m.id, 0)); assert.equal(thief.s.money, cash - 120); assert.equal(jobs.answer(thief.s, m.id, 1), false, 'one answer only');
});

test('heat pauses the shady work and cools every quiet night', () => {
  const s = freshState(); s.done = 30; s.rep = 60; s.xp = at(6); s.finished = ['stitch-1', 'nobody-1', 'miles-1']; s.heat = 4;
  const r = mulberry(2); jobs.begin(s, r);
  for (let i = 0; i < 60; i++) { jobs.offerOrdinary(s, r); }
  assert.ok(s.jobs.every((j) => j.client !== 'stitch' && !j.heat));
  assert.equal(jobs.eligible(s, storyById('nobody-2')), false);
  end(s, r); assert.equal(s.heat, 3); jobs.raise(s, 1); end(s, r); assert.equal(s.heat, 4); end(s, r); assert.equal(s.heat, 3);
});

test('a save from the mall comes along whole', () => {
  const old = { v: 1, money: 742, rep: 33, done: 21, perfect: 9, earned: 1800, tools: ['worn', 'tri', 'vise2', 'polisher'], equipped: 'tri', families: ['penny', 'larch', 'bell', 'octave'], stock: { penny: 3, larch: 20, bell: 0, octave: 11 }, lastOrder: 'flat', lastFamily: 'bell', seen: { a: 2 }, settings: { muted: true, quick: true, solid: false, noLens: true, left: true } };
  const s = readState(JSON.stringify(old));
  for (const k of ['money', 'rep', 'done', 'perfect', 'earned', 'tools', 'equipped', 'families', 'stock', 'seen']) assert.deepEqual(s[k], old[k], k);
  for (const k of Object.keys(old.settings)) assert.equal(s.settings[k], old.settings[k]);
  assert.equal(s.v, VERSION); assert.equal(s.heat, 0); assert.deepEqual(s.jobs, []);
  assert.ok(levelOf(s) >= 3, 'what you had done counts'); assert.ok(jobs.begin(s, mulberry(1)).length >= 1);
  const v2 = readState(JSON.stringify({ ...old, v: 2, t: 2400 * 4 + 1200, done: 21, tools: ['worn', 'duplicator'], mail: [{ id: 1, from: 'miles', subject: 'x', body: 'y', at: 2500, read: true }], jobs: [{ no: 3, status: 'bench', family: 'penny', copies: 1, price: 20, depths: [1, 1, 1, 1, 1], client: 'miles', kind: 'home', name: 'House key' }], later: [{ at: 1, do: 'refill' }] }));
  assert.equal(v2.night, 5); assert.equal(levelOf(v2), 6); assert.equal(v2.mail[0].night, 2); assert.equal(v2.jobs[0].due, 7); assert.equal(v2.later.length, 0); assert.ok(eco.owns(v2, 'duplicator'));
});

test('closing the game half-way loses nothing and duplicates nothing', () => {
  const r = mulberry(9), s = first(r); jobs.accept(s, s.mail[0].job); s.money = 100;
  const o = eco.order(s, 'tool', 'tri'); // bought, but the delivery was never scheduled before the page closed
  const t = readState(JSON.stringify(s)), ev = run(t, 30, r);
  assert.equal(ev.filter((e) => e.slot).length, 1); assert.equal(ev.filter((e) => e.parcel?.no === o.no).length, 1);
  assert.equal(readState(JSON.stringify(t)).money, t.money);
});
