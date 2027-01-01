// The programs on the computer. Each: { id, name, icon, when(state), badge(state), split, page(element, os) }.
import { CATALOG, TIERS, owns, blocked, pending, packOf, canStock, stockNeed, FILE_NAMES, HEADINGS, net } from './economy.js';
import { KEY_TYPES } from './keytypes.js';
import { CLIENTS, senderOf, portrait, clientById } from './clients.js';
import { storyById } from './story.js';
import * as jobs from './jobs.js';
import { LEVELS, levelOf, progress, unlocksAt } from './levels.js';
import { keyIcon, dollars } from './ui.js';
import { icon } from './icons.js';
import { el, btn, facts, item, bar } from './os.js';
import { sfx } from './audio.js';

export const BOXES = { jewelry: 'jewelry box', cashbox: 'metal cash box', briefcase: 'leather briefcase', chest: 'wooden chest', suitcase: 'hard-shell suitcase', case: 'equipment case', safe: 'metal safe', puzzle: 'puzzle box' };
const face = (id) => { const src = portrait(clientById(id)); return src ? el('img', { src, alt: '', width: 136, height: 136 }) : el('span', { html: icon('mail', 44) }); };
const h = (p, t) => p.append(el('h4', { textContent: t }));
const say = (p, t, cls = '') => p.append(el('p', { textContent: t, className: cls }));
const STATUS = { coming: 'on its way to you', slot: 'in the basket by the door', bench: 'on your bench', visiting: 'somebody is at the door', left: 'left inside your door', table: 'on the side table' };
export const needsText = (j) => [j.needs?.match && `${j.needs.match}% match or better`, j.needs?.finish && 'smooth finish', j.rush && `bonus if done in ${Math.round(j.rush / 60 * 10) / 10} min`].filter(Boolean).join(', ');
const dueText = (s, j) => (j.due <= s.night ? 'Before you end tonight' : j.due === s.night + 1 ? 'By tomorrow night' : `By night ${j.due}`);
const nameOf = (o) => (o.kind === 'tool' ? CATALOG.find((c) => c.id === o.id).name : `${KEY_TYPES.find((t) => t.id === o.id).name} blanks, ${o.size}`);

function mailPage(body, os) {
  const s = os.state, m = s.mail.find((x) => x.id === os.at.mail && !x.gone);
  if (m && !m.read) { m.read = true; os.hooks.read(); }
  body.classList.toggle('reading', !!m);
  const list = el('div', { className: 'os-list' }, s.mail.filter((x) => !x.gone).map((x) => {
    const j = x.job && jobs.jobOf(s, x.job);
    return el('button', { type: 'button', className: `mail ${x.read ? '' : 'new'}`, 'data-f': `m${x.id}`, 'aria-current': x === m, onclick: () => { os.at.mail = x.id; os.fresh = true; sfx.key(); os.draw(); } },
      face(x.from), el('span', { className: 'who', textContent: senderOf(x.from).name }), el('span', { textContent: x.at }), el('span', { className: 'sub', textContent: x.subject }), el('span', { textContent: j?.status === 'offered' ? dollars(j.price * j.copies) : x.cash ? `${x.cash > 0 ? '+' : ''}${dollars(x.cash)}` : '' }));
  }));
  if (!list.childElementCount) list.append(el('p', { textContent: 'No messages.', style: 'padding:12px' }));
  const pane = el('div', { className: 'os-pane' });
  body.append(list, pane);
  if (!m) { say(pane, 'Select a message.'); return; }
  const from = senderOf(m.from), j = m.job && jobs.jobOf(s, m.job), e = m.ref && storyById(m.ref);
  const L = el('div', { className: 'letter' }, face(m.from), el('div', {}, el('h2', { textContent: m.subject }), el('p', { textContent: `From ${from.name}` }), el('p', { className: 'dimmed', textContent: `Night ${m.night}, ${m.at}` }), from.role && el('p', { className: 'dimmed', textContent: from.role })), el('p', { className: 'body', textContent: m.body }));
  const rows = [], row = el('div', { className: 'os-row' });
  if (j) {
    rows.push(['Payment', dollars(j.price * j.copies), 'good'], ['Work', j.box ? `Open a ${BOXES[j.box]}` : j.copies > 1 ? `${j.copies} copies` : '1 copy']);
    const n = needsText(j); if (n) rows.push(['Terms', n]);
    if (j.box) { rows.push(['Arrives', j.large ? 'Carried up and left inside your door' : 'In person, at the hatch']); if (e.box.preserve) rows.push(['Condition', 'To be opened without damage']); if (e.box.clue) rows.push(['Note', e.box.clue]); }
    rows.push(['Due', jobs.active(s).includes(j) ? dueText(s, j) : j.rush ? 'Tonight' : j.ref ? 'Within three nights' : 'By tomorrow night']);
    if (j.heat) rows.push(['Risk', 'Taking this on raises heat by 1', 'warn']);
  }
  if (m.cash) rows.push([m.cash > 0 ? 'Received' : 'Paid', dollars(Math.abs(m.cash))]);
  if (rows.length) L.append(facts(rows));
  const wide = 'grid-column:1/-1;margin-top:10px';
  if (j?.status === 'offered') {
    const full = jobs.active(s).length >= jobs.slots(s), two = j.box && jobs.active(s).some((x) => x.box);
    row.append(btn('Accept', () => { if (os.hooks.accept(j.no)) os.draw(); }, 'go', { disabled: full || two, 'data-f': 'yes' }), btn('Decline', () => { os.hooks.decline(j.no); m.gone = true; os.at.mail = null; os.draw(); }));
    if (full || two) L.append(el('p', { className: 'warn', style: wide, textContent: two ? 'One locked object at a time. There is only one side table.' : `You have ${jobs.slots(s)} job${jobs.slots(s) > 1 ? 's' : ''} in hand, which is all you have room for. Finish one first.` }));
  } else if (j) L.append(el('p', { style: wide, className: 'dimmed', textContent: j.status === 'done' ? 'Job done.' : j.status === 'declined' ? 'Turned down.' : `Accepted: ${STATUS[j.status]}.` }));
  if (e?.ask && !m.answered) e.ask.forEach((a, i) => { const hints = [a.cash && dollars(-a.cash), a.heat && `heat ${a.heat > 0 ? '+' : ''}${a.heat}`].filter(Boolean).join(', '); row.append(btn(`${a.label}${hints ? ` (${hints})` : ''}`, () => { if (os.hooks.answer(m.id, i)) os.draw(); }, '', { disabled: !!a.cash && s.money < -a.cash })); });
  if (m.answered) L.append(el('p', { style: wide, className: 'dimmed', textContent: `You answered: ${m.answered}` }));
  if (!j || ['done', 'declined'].includes(j.status)) if (!e?.ask || m.answered) row.append(btn('Archive', () => { m.gone = true; os.at.mail = null; sfx.key(); os.hooks.read(); os.draw(); }));
  row.append(btn('All messages', () => { os.at.mail = null; os.draw(); }, 'os-back'));
  L.append(row); pane.append(L);
}
function contracts(p, os) {
  const s = os.state, list = jobs.active(s), open = jobs.offers(s);
  p.append(el('h2', { textContent: `In hand: ${list.length} of ${jobs.slots(s)}` }));
  for (const j of list) item(os, p, { name: `${String(j.no).padStart(3, '0')}  ${j.name}`, text: [`${clientById(j.client).name}, ${STATUS[j.status]}`, dueText(s, j), j.copies > 1 && `${j.made.length} of ${j.copies} cut`, needsText(j)].filter(Boolean).join('. '), state: dollars(j.price * j.copies) });
  if (!list.length) say(p, 'Nothing accepted.', 'dimmed');
  h(p, 'On offer');
  for (const j of open) item(os, p, { name: j.name, text: `${clientById(j.client).name}. ${j.box ? `Open a ${BOXES[j.box]}` : j.copies > 1 ? `${j.copies} copies` : '1 copy'}${needsText(j) ? `, ${needsText(j)}` : ''}`, label: `Read, ${dollars(j.price * j.copies)}`, act: () => { os.go('mail', s.mail.find((m) => m.job === j.no)?.id); return false; } });
  if (!open.length) say(p, 'Nothing more on offer.', 'dimmed');
}
function supplier(p, os) {
  const s = os.state, pack = packOf(s), way = (kind, id) => pending(s, kind, id) && 'On its way';
  p.append(el('h2', { textContent: 'Ferrow Supply' })); say(p, 'Blanks by the box, brought to your door.', 'dimmed');
  h(p, 'On your rack');
  for (const t of KEY_TYPES.filter((k) => s.families.includes(k.id))) item(os, p, { name: `${t.name} ${t.code}`, text: `${s.stock[t.id] || 0} left`, price: pack.price, label: `${pack.size} for ${dollars(pack.price)}`, state: way('blanks', t.id), pic: keyIcon(t, '#8dffa4'), act: () => os.hooks.order('blanks', t.id) });
  h(p, 'New patterns');
  for (const t of KEY_TYPES.filter((k) => !s.families.includes(k.id))) item(os, p, { name: `${t.name} ${t.code}`, text: 'Comes with 24 blanks. New clients use it.', price: t.price, state: way('family', t.id), need: !canStock(s, t) && stockNeed(t), pic: keyIcon(t, '#2b9a48'), act: () => os.hooks.order('family', t.id) });
}
// The whole road, from the worn file to the end of it. Nothing is hidden; what is missing says what it needs.
function tree(p, os) {
  const s = os.state, n = levelOf(s), g = progress(s);
  p.append(el('p', { textContent: g.next ? `Level ${n}, ${LEVELS[n - 1].name}. ${g.left} XP to level ${g.next}.` : `Level ${n}, ${LEVELS[n - 1].name}.`, style: 'margin-top:12px' }), bar(g.k));
  LEVELS.forEach((l, i) => {
    const at = i + 1, ul = el('ul', {}, unlocksAt(at).map((u) => { const have = u.id && owns(s, u.id), c = u.id && CATALOG.find((x) => x.id === u.id), why = c && !have && at <= n && blocked(s, c); return el('li', { className: have || (u.activity && at <= n) ? 'have' : '', textContent: u.activity ? u.name : `${u.name}, ${have ? 'installed' : dollars(u.price)}${why ? `. ${why}` : ''}` }); }));
    p.append(el('div', { className: `step ${at < n ? 'done' : at === n ? 'now' : ''}` }, el('b', { textContent: at }), el('div', {}, el('h3', { textContent: l.name }), at > n && el('p', { className: 'dimmed', textContent: `${l.xp - s.xp} XP away` }), ul)));
  });
}
function workshop(p, os) {
  const s = os.state;
  p.append(el('h2', { textContent: 'Workshop equipment' }));
  const tab = os.at.workshop || 'tree';
  p.append(el('div', { className: 'seg' }, [['tree', 'Levels'], ...Object.entries(TIERS)].filter(([t]) => t === 'tree' || CATALOG.some((c) => c.tier === +t)).map(([t, name]) => el('button', { type: 'button', textContent: name, 'aria-selected': String(t) === String(tab), 'data-f': `t${t}`, onclick: () => { os.at.workshop = +t || t; sfx.key(); os.draw(); } }))));
  if (tab === 'tree') return tree(p, os);
  for (const i of CATALOG.filter((c) => c.tier === tab)) item(os, p, { ...i, pic: os.hooks.pic(i.id), state: owns(s, i.id) ? 'Installed' : pending(s, 'tool', i.id) ? 'On its way' : null, need: !owns(s, i.id) && blocked(s, i), act: () => os.hooks.order('tool', i.id) });
}
function inventory(p, os) {
  const s = os.state;
  p.append(el('h2', { textContent: 'In the room' }));
  if (s.orders.length) { h(p, 'Deliveries'); for (const o of s.orders) item(os, p, { name: nameOf(o), state: o.here ? 'In a box by the door' : 'On its way' }); }
  h(p, 'Blanks');
  for (const t of KEY_TYPES.filter((k) => s.families.includes(k.id))) item(os, p, { name: `${t.name} ${t.code}`, pic: keyIcon(t, '#8dffa4'), state: String(s.stock[t.id] || 0) });
  h(p, 'Tools and fittings');
  for (const c of [{ id: 'worn', name: FILE_NAMES.worn, text: 'It came with the room.' }, ...CATALOG.filter((x) => owns(s, x.id))]) item(os, p, { name: c.name, text: c.text, pic: os.hooks.pic(c.id) });
}
function contacts(p, os) {
  const s = os.state, met = CLIENTS.filter((c) => s.mail.some((m) => m.from === c.id) || s.rel[c.id] !== undefined || s.finished.some((id) => storyById(id)?.from === c.id));
  p.append(el('h2', { textContent: `People: ${met.length} of ${CLIENTS.length}` }));
  for (const c of met) { const r = s.rel[c.id] || 0; p.append(el('div', { className: 'contact' }, face(c.id), el('div', {}, el('h2', { textContent: c.name }), el('p', { textContent: c.role }), el('p', { className: 'dimmed', textContent: r >= 6 ? 'Trusts you completely.' : r >= 3 ? 'Trusts you.' : r >= 1 ? 'Pleased with your work.' : r <= -3 ? 'Finished with you, or nearly.' : r < 0 ? 'Disappointed.' : 'Hasn’t decided about you.' })))); }
}
function records(p, os) {
  const s = os.state;
  p.append(el('h2', { textContent: 'Financial records' }), facts([['Cash', dollars(s.money)], ['Earned in all', dollars(s.earned)], ['Jobs', `${s.done}, of which ${s.perfect} perfect${s.boxes ? `, ${s.boxes} opened` : ''}`], ['Reputation', String(s.rep)], ['Heat', `${s.heat} of 5`], ['Rent', jobs.rentOf(s) ? `${dollars(jobs.rentOf(s))} a night` : 'Free until night 3']]));
  const now = Object.entries(HEADINGS).filter(([k]) => s.books[k]);
  h(p, `Night ${s.night}, so far`); if (now.length) p.append(facts([...now.map(([k, n]) => [n, dollars(s.books[k])]), ['Net', dollars(net(s.books)), 'good']], 'money')); else say(p, 'Nothing yet.', 'dimmed');
  if (s.history.length) { h(p, 'Nights before'); p.append(facts(s.history.slice(-20).reverse().map((x) => [`Night ${x.night}, ${x.done} job${x.done === 1 ? '' : 's'}`, dollars(x.net)]), 'money')); }
}
function settings(p, os) { p.append(el('h2', { textContent: 'Settings' })); say(p, 'Picture, sound, and how the tools behave.', 'dimmed'); p.append(el('div', { className: 'os-row' }, btn('Open settings', () => os.hooks.settings(), 'go'))); }

const unread = (s) => s.mail.filter((m) => !m.read && !m.gone).length;
export const APPS = [
  { id: 'mail', name: 'Mail', icon: 'mail', split: true, badge: unread, page: mailPage },
  { id: 'contracts', name: 'Active contracts', icon: 'contract', badge: (s) => jobs.active(s).length, page: contracts },
  { id: 'supplier', name: 'Tool supplier', icon: 'truck', page: supplier },
  { id: 'workshop', name: 'Workshop', icon: 'tree', page: workshop },
  { id: 'inventory', name: 'Inventory', icon: 'crate', page: inventory },
  { id: 'contacts', name: 'Contacts', icon: 'people', page: contacts },
  { id: 'records', name: 'Financial records', icon: 'book', page: records },
  { id: 'settings', name: 'Settings', icon: 'gear', page: settings },
];
