// The Workshop program: Ferrow's equipment catalogue. Shelves of illustrated cards, a page for each thing, and a receipt when you buy.
import { CATALOG, TIERS, owns, outdone, blocked, pending, packOf, itemById, FILES_FROM, FILE_NAMES } from './economy.js';
import { TOOLS } from './profile.js';
import { LEVELS, levelOf, progress, unlocksAt } from './levels.js';
import * as jobs from './jobs.js';
import * as line from './line.js';
import * as market from './market.js';
import * as pace from './pace.js';
import { typeById } from './keytypes.js';
import { BOXTYPES as BOXES } from './items.js';
import { storePic, artIcon } from './art.js';
import { el, bar } from './os.js';
import { dollars } from './ui.js';
import { sfx } from './audio.js';

// ---------- what a purchase changes, in numbers taken from the game itself
const ROUGH = (r) => (r > 0.6 ? 'Rough' : r > 0.35 ? 'A few marks' : r > 0.15 ? 'Fairly smooth' : 'Smooth');
const KEY = typeById('larch'), DIAL = BOXES.find((b) => b.id === 'trunk'), secs = (n) => `${n < 10 ? Math.round(n * 2) / 2 : Math.round(n)} s`;
// Times by hand are estimates for an ordinary key; the rest are the game's own settings
const MEASURES = [
  ['One key by hand, about', (s) => secs(pace.copySeconds(s, KEY) - pace.cleanSeconds(s))], ['Marking a key, about', (s) => secs(pace.markSeconds(s, KEY))], ['Clamping, about', (s) => secs(pace.clampSeconds(s))], ['Brushing off, about', (s) => secs(pace.brushSeconds(s))], ['A mirror shine, about', (s) => (pace.shineSeconds(s) ? secs(pace.shineSeconds(s)) : 'Out of reach')], ['Opening a dial lock, about', (s) => secs(pace.lockSeconds(s, DIAL.lock, DIAL.hard))],
  ['Jobs in hand', (s) => jobs.slots(s)], ['Commissions on the board', (s) => jobs.boardSize(s)], ['A gap on the board', (s) => `${jobs.refill(s)} seconds`], ['Box of blanks', (s) => `${packOf(s).size} for ${dollars(packOf(s).price)}`], ['Unopened containers', (s) => market.room(s)],
  ['Orders on the line', (s) => line.capacity(s)], ['Orders made at once', (s) => line.workers(s)], ['A key on the line', (s) => (line.has(s) ? `${line.speed(s).toFixed(1).replace('.0', '')} s, while you work elsewhere` : 'By hand only')], ['Running on overnight', (s) => (line.overnightFor({ ...s, clock: 600 }) ? `Up to ${line.overnightFor({ ...s, clock: 600 })} s` : 'No')], ['Match off the line', (s) => (line.has(s) ? `${line.quality(s).match}%` : 'None')], ['Finish off the line', (s) => (line.has(s) ? `${Math.round(line.quality(s).finish * 100)}%` : 'None')],
];
const WORDS = {
  caliper: ['Depth of a notch', 'Judged by eye', 'Measured, clicks when right'], jig: ['Each tap marks', 'One notch', 'Two, with their depth'], maglamp: ['Closest view', 'Bare eyes', 'Much closer'], vac: ['Filings', 'Brushed off by hand', 'Gone as you work'], vise2: ['While filing', 'The file wanders', 'Steadier, holds its mark'],
  organizer: ['Finding the blank', 'You compare them all', 'Two likeliest lit up'], polisher: ['Best finish', 'No shine', 'Mirror shine, with a tip'], mpress: ['Marking', 'One notch at a time', 'All of them, one pull'], deburr: ['Edges of the cut', 'As the file left them', 'Smooth, in seconds'], duplicator: ['Copying', 'Marked and filed', 'Guided, except antiques'],
  annex: ['Floor space', 'One room', 'Two rooms'], packer: ['Finished orders', 'You post them', 'Posted by themselves'], display: ['Shelves for finds', 'None', 'Four'], display2: ['Shelves for finds', 'Four', 'Eight'], autobench: ['Vehicle keys', 'Turned away', 'Accepted'], elecbench: ['Remotes and passes', 'Turned away', 'Accepted'], assembly: ['Parts', 'You line them up', 'They find their place'],
  restock: ['Out of blanks', 'The line stops', 'A box is bought'], assistant: ['Work for the line', 'You queue it', 'Queued by itself'], express: ['Deliveries', 'Minutes', 'Moments'], network: ['Four-key contracts', 'None', 'Offered'], hatch: ['Locked objects', 'Turned away', 'Accepted at the door'], picks: ['Mechanisms', 'No hints', 'One thing revealed'], stand: ['Seals', 'As found', 'Hold one more blow'], heavy: ['Safes', 'Too heavy', 'Accepted'],
};
export function gains(s, id) {
  const before = []; for (let n = itemById(id).needs; n; n = itemById(n).needs) before.push(n); // compared with what it is built on, even if you don't have that yet
  s = { ...s, tools: [...s.tools.filter((t) => t !== id), ...before.filter((n) => !owns(s, n))] };
  const then = { ...s, tools: [...s.tools, id] }, f = FILES_FROM[id]?.[0], rows = [];
  if (f) {
    const was = TOOLS[s.equipped] || TOOLS.worn, now = TOOLS[f], rub = (t) => t.push + t.pull, name = FILE_NAMES[s.equipped] || FILE_NAMES.worn;
    rows.push(['In your hand', name, FILE_NAMES[f]]);
    if (now.power) rows.push(['Cutting', was.power ? 'Powered' : 'By your arm', now.guided ? 'Powered, stops at depth' : 'Powered']); else rows.push(['Metal each rub', '100%', `${Math.round(rub(now) / rub(was) * 100)}%`]);
    if (f === 'half') rows.push(['On round-tipped keys', 'The same', 'Half as fast again']); if (f === 'premium') rows.push(['Coarse file in the same roll', 'No', `${Math.round(rub(TOOLS.coarse) / rub(was) * 100)}% metal a rub`]);
    rows.push(['Surface left', ROUGH(was.rough), ROUGH(now.rough)]);
  }
  for (const [name, of] of MEASURES) { const a = String(of(s)), b = String(of(then)); if (a !== b) rows.push([name, a, b]); }
  if (WORDS[id]) rows.unshift(WORDS[id]);
  return rows;
}

// ---------- where you stand with it
const isNew = (s, c) => !owns(s, c.id) && !pending(s, 'tool', c.id) && !blocked(s, c) && !s.seen[`cat-${c.id}`] && levelOf(s) === c.lvl;
export function standing(s, c) {
  if (owns(s, c.id)) return { id: 'owned', text: 'Owned' };
  if (pending(s, 'tool', c.id)) return { id: 'coming', text: 'On its way' };
  const why = blocked(s, c); if (why) return { id: 'locked', text: why };
  return s.money >= c.price ? { id: 'can', text: 'Buy' } : { id: 'short', text: `${dollars(c.price - s.money)} more` };
}
function needs(s, c) {
  const out = [[`Level ${c.lvl}`, levelOf(s) >= c.lvl]];
  if (c.needs) out.push([itemById(c.needs).name, owns(s, c.needs)]); if (c.rep) out.push([`Reputation ${c.rep}`, s.rep >= c.rep]);
  return out;
}
const label = (st) => el('span', { className: `mark ${st.id}`, html: `${st.id === 'owned' ? artIcon('check', 22) : st.id === 'locked' ? artIcon('lock', 22) : ''}<span>${st.text}</span>` });
const art = (c, size) => el('span', { className: 'art' }, el('img', { src: storePic(c.id), alt: '', width: size, height: size, draggable: false, loading: 'lazy' }));

function card(s, c, os) {
  const st = standing(s, c);
  return el('button', { type: 'button', className: `good ${st.id}`, 'data-f': c.id, 'aria-label': `${c.name}, ${dollars(c.price)}. ${st.id === 'locked' ? `Locked: ${st.text}` : st.text}`, onclick: () => { os.receipt = null; os.into(c.id); } },
    art(c, 150), isNew(s, c) && el('i', { className: 'sticker', textContent: 'NEW' }), el('b', { textContent: c.name }), el('span', { className: 'why', textContent: c.text }), el('span', { className: 'foot' }, el('span', { className: 'price', textContent: dollars(c.price) }), label(st)));
}
function receipt(r) {
  const c = itemById(r.id);
  return el('div', { className: 'receipt', role: 'status' }, el('b', { textContent: 'FERROW SUPPLY' }), el('span', { textContent: `Receipt ${String(r.no).padStart(4, '0')}   Night ${r.night}` }), el('dl', {}, [[c.name, dollars(c.price)], ['Carriage', 'Paid'], ['Cash left', dollars(r.left)]].flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })])), el('span', { textContent: 'It is on its way to your door.' }), el('i', { className: 'paid', textContent: 'PAID' }));
}
function page(p, os, c) {
  const s = os.state, st = standing(s, c), rows = gains(s, c.id), better = outdone(s, c.id), got = os.receipt?.id === c.id && os.receipt;
  if (st.id !== 'locked' && !s.seen[`cat-${c.id}`]) { s.seen[`cat-${c.id}`] = 1; os.hooks.read(); }
  const buy = el('button', { type: 'button', className: 'buy', disabled: st.id !== 'can', 'data-f': 'buy', textContent: st.id === 'can' ? `Buy for ${dollars(c.price)}` : st.id === 'short' ? `${dollars(c.price - s.money)} short` : st.text, 'aria-label': st.id === 'can' ? `Buy ${c.name} for ${dollars(c.price)}` : st.text,
    onclick: () => { const o = os.hooks.order('tool', c.id); if (o) { os.receipt = { id: c.id, no: o.no, night: s.night, left: s.money }; sfx.stamp(); } os.draw(); } });
  const list = (t, r) => [el('h4', { textContent: t }), r];
  p.append(el('div', { className: `sheet1 ${st.id}` },
    el('div', { className: 'plate' }, art(c, 300), st.id === 'owned' || st.id === 'locked' ? label(st) : null),
    el('div', { className: 'spec' }, el('small', { textContent: `${TIERS[c.tier]}   No. ${String(CATALOG.indexOf(c) + 1).padStart(3, '0')}` }), el('h2', { textContent: c.name }), el('p', { textContent: c.text }), better && el('p', { className: 'skip', textContent: `You don’t need this one: your ${better.name.toLowerCase()} already does its work.` }),
      rows.length ? list(st.id === 'owned' ? 'What it does for you' : 'Now, and with it', el('dl', { className: 'vs' }, rows.flatMap(([a, b, d]) => [el('dt', { textContent: a }), st.id === 'owned' ? el('dd', { className: 'none' }) : el('dd', { textContent: b }), el('dd', { className: 'then', textContent: d })]))) : null,
      st.id === 'locked' ? list('To order it', el('ul', { className: 'req' }, needs(s, c).map(([t, ok]) => el('li', { className: ok ? 'ok' : '', html: `${artIcon(ok ? 'check' : 'lock', 20)}<span>${t}</span>` })))) : null,
      got ? receipt(got) : st.id === 'owned' ? null : [el('dl', { className: 'bill' }, [['Price', dollars(c.price)], ['You have', dollars(s.money)], st.id === 'locked' && s.money >= c.price ? null : s.money >= c.price ? ['After buying', dollars(s.money - c.price)] : ['Still needed', dollars(c.price - s.money)]].filter(Boolean).flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })])), st.id !== 'locked' && buy],
      el('button', { type: 'button', className: 'back', 'data-f': 'shelf', textContent: 'Back to the catalogue', onclick: () => { os.receipt = null; if (os.front?.back.length) os.goBack(); else { os.at.workshop = c.tier; os.fresh = true; os.draw(); } } }))));
}
// The whole road, from the worn file to the end of it. Nothing is hidden; what is missing says what it needs.
function road(p, os) {
  const s = os.state, n = levelOf(s), g = progress(s);
  p.append(el('p', { className: 'intro', textContent: g.next ? `Level ${n}, ${LEVELS[n - 1].name}. ${g.left} XP to level ${g.next}.` : `Level ${n}, ${LEVELS[n - 1].name}.` }), bar(g.k));
  LEVELS.forEach((l, i) => {
    const at = i + 1, items = unlocksAt(at);
    p.append(el('div', { className: `rung ${at < n ? 'done' : at === n ? 'now' : ''}` }, el('b', { textContent: at }), el('div', {}, el('h3', { textContent: l.name }), at > n && el('p', { textContent: `${l.xp - s.xp} XP away` }),
      el('div', { className: 'chips' }, items.map((u) => (u.activity ? el('span', { textContent: u.name }) : el('button', { type: 'button', className: owns(s, u.id) ? 'have' : '', 'data-f': `r-${u.id}`, onclick: () => { os.receipt = null; os.into(u.id); } }, el('img', { src: storePic(u.id), alt: '', width: 40, height: 40, loading: 'lazy' }), el('span', { textContent: u.name }), owns(s, u.id) ? el('span', { html: artIcon('check', 18) }) : el('em', { textContent: dollars(u.price) }))))))));
  });
}
export function workshop(p, os) {
  const s = os.state, at = os.at.workshop || 1, c = itemById(at), tab = c ? c.tier : at; p.classList.add('cat');
  p.append(el('header', {}, el('div', {}, el('b', { textContent: 'Ferrow Supply' }), el('span', { textContent: 'Equipment catalogue. Trade only.' })), el('span', { className: 'cash', html: `${artIcon('coin', 26)}<span>${dollars(s.money)}</span>` })));
  p.append(el('nav', { className: 'seg', 'aria-label': 'Shelves' }, [...Object.entries(TIERS), ['tree', 'Levels']].map(([t, name]) => el('button', { type: 'button', 'aria-selected': String(t) === String(tab), 'data-f': `t${t}`, onclick: () => { os.at.workshop = +t || t; os.receipt = null; os.fresh = true; sfx.key(); os.draw(); } }, name, CATALOG.some((x) => x.tier === +t && isNew(s, x)) && el('i', { 'aria-label': 'new', role: 'img' })))));
  requestAnimationFrame(() => { const t = p.querySelector('.seg [aria-selected="true"]'); if (t) t.parentNode.scrollLeft = t.offsetLeft - 60; p.querySelector('.receipt')?.scrollIntoView({ block: 'nearest' }); });
  if (c) return page(p, os, c);
  if (tab === 'tree') return road(p, os);
  p.append(el('div', { className: 'goods' }, CATALOG.filter((x) => x.tier === tab).sort((a, b) => a.lvl - b.lvl || a.price - b.price).map((x) => card(s, x, os))));
}
