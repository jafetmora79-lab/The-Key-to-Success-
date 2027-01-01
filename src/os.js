// HOLLOW/OS: what you see when you lean in to the monitor. Real text at native size, laid over the tube's glass.
import { CATALOG, TIERS, LEVELS, levelOf, owns, blocked, pending, packOf, canStock, FILE_NAMES } from './economy.js';
import { KEY_TYPES } from './keytypes.js';
import { CLIENTS, senderOf, portrait, clientById } from './clients.js';
import { storyById } from './story.js';
import * as jobs from './jobs.js';
import { keyIcon } from './ui.js';
import { sfx } from './audio.js';

const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'html') e.innerHTML = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); }
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return e;
};
const face = (id) => { const c = clientById(id), src = portrait(c); return src ? el('img', { src, alt: '', width: 136, height: 136 }) : el('img', { src: BLANK, alt: '' }); };
const BLANK = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#062310" d="M0 0h16v16H0z"/><path fill="#2b9a48" d="M2 4h12v8H2zM3 5v1h1v1h1v1h2v1h2V8h2V7h1V6h1V5z"/></svg>');
const btn = (text, onclick, kind = '', props = {}) => el('button', { type: 'button', className: `key ${kind}`, textContent: text, onclick, ...props });
const APPS = ['INBOX', 'JOBS', 'SUPPLIER', 'EQUIPMENT', 'INVENTORY', 'CONTACTS', 'ACCOUNT', 'SETTINGS'];
const STATUS = { coming: 'On its way to you', slot: 'In the basket by the door', bench: 'On your bench', visiting: 'Somebody is at the door', left: 'Left inside your door', table: 'On the side table' };
const needsText = (j) => [j.needs?.match && `${j.needs.match}% match or better`, j.needs?.finish && 'smooth finish', j.rush && `bonus if done in ${Math.round(j.rush / 60 * 10) / 10} min`].filter(Boolean).join(', ');

export class OS {
  // hooks: { accept(no), decline(no), answer(id, i), order(kind, id), settings(), leave(), rect() }
  constructor(hooks) { this.hooks = hooks; this.app = 'INBOX'; this.open = false; this.reading = null; }
  async show(state) {
    this.state = state; this.open = true;
    this.root = el('section', { id: 'os', role: 'dialog', 'aria-label': 'Computer' });
    document.body.append(this.root); this.place();
    if (!state.booted) { state.booted = true; await this.#boot(); }
    if (!this.open) return;
    const first = state.mail.find((m) => !m.read);
    if (first && matchMedia('(min-width: 701px)').matches) { this.app = 'INBOX'; this.reading = first.id; }
    this.draw();
    this.root.querySelector('[aria-current="true"], #os-bar button')?.focus({ preventScroll: true });
  }
  hide() { this.open = false; this.root?.remove(); this.root = null; }
  place() { if (!this.root) return; const r = this.hooks.rect(); Object.assign(this.root.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` }); }
  #boot() {
    const lines = ['HOLLOW/OS 2.1', '', 'MEMORY 640K ........ OK', 'DISK A ............. OK', 'MODEM .............. CONNECTED', 'CLOCK .............. LATE', '', '1 UNREAD MESSAGE'];
    const pre = el('div', { id: 'os-boot' }); this.root.append(pre); sfx.boot();
    return new Promise((done) => {
      let n = 0, over = false; const end = () => { if (!over) { over = true; clearInterval(t); done(); } };
      const t = setInterval(() => { if (n < lines.length) { pre.textContent += `${lines[n++]}\n`; sfx.key(); } else end(); }, 230);
      this.root.onclick = end;
    }).then(() => { if (this.root) this.root.onclick = null; });
  }
  go(app) { this.app = app; this.reading = null; sfx.key(); this.draw(); }
  // A full redraw keeps the scroll positions, so nothing jumps when mail comes in
  draw() {
    if (!this.root) return;
    const s = this.state, keep = ['.os-list', '.os-pane'].map((q) => this.root.querySelector(q)?.scrollTop || 0), focus = document.activeElement?.dataset?.f;
    const unread = s.mail.filter((m) => !m.read).length;
    const bar = el('nav', { id: 'os-bar' }, APPS.map((a) => el('button', { type: 'button', textContent: a === 'INBOX' && unread ? `INBOX(${unread})` : a, 'aria-selected': a === this.app, 'data-f': a, onclick: () => this.go(a) })),
      el('span', { id: 'os-clock', textContent: `$${s.money}  ${jobs.stamp(s.t)}` }), el('button', { type: 'button', textContent: 'LEAVE', 'data-f': 'LEAVE', onclick: () => this.hooks.leave() }));
    const body = el('div', { id: 'os-body' });
    this.root.replaceChildren(bar, body);
    if (this.app === 'INBOX') this.#inbox(body); else { const pane = el('div', { className: 'os-pane' }); body.append(pane); this[`_${this.app.toLowerCase()}`](pane); }
    ['.os-list', '.os-pane'].forEach((q, i) => { const e = this.root.querySelector(q); if (e) e.scrollTop = this.fresh && i ? 0 : keep[i]; });
    this.fresh = false;
    if (focus) this.root.querySelector(`[data-f="${focus}"]`)?.focus({ preventScroll: true });
  }
  #inbox(body) {
    const s = this.state;
    const m = s.mail.find((x) => x.id === this.reading);
    if (m && !m.read) { m.read = true; this.hooks.read(); }
    body.classList.toggle('reading', !!m);
    const list = el('div', { className: 'os-list' }, s.mail.filter((x) => !x.gone).map((x) => {
      const j = x.job && jobs.jobOf(s, x.job);
      return el('button', { type: 'button', className: `mail ${x.read ? '' : 'new'}`, 'data-f': `m${x.id}`, 'aria-current': x.id === this.reading, onclick: () => { this.reading = x.id; this.fresh = true; sfx.key(); this.draw(); } },
        face(x.from), el('span', { className: 'who', textContent: senderOf(x.from).name }), el('span', { textContent: jobs.stamp(x.at) }), el('span', { className: 'sub', textContent: x.subject }), el('span', { textContent: j?.status === 'offered' ? `$${j.price * j.copies}` : x.cash ? `${x.cash > 0 ? '+' : '-'}$${Math.abs(x.cash)}` : '' }));
    }));
    if (!list.childElementCount) list.append(el('p', { textContent: 'No messages.', style: 'padding:12px' }));
    const pane = el('div', { className: 'os-pane' });
    body.append(list, pane);
    if (!m) { pane.append(el('p', { textContent: 'Select a message.' })); return; }
    const from = senderOf(m.from), j = m.job && jobs.jobOf(s, m.job), e = m.ref && storyById(m.ref);
    const L = el('div', { className: 'letter' }, face(m.from), el('div', {}, el('h2', { textContent: m.subject }), el('p', { textContent: `FROM: ${from.name}` }), el('p', { textContent: `NIGHT ${jobs.clockOf(m.at).night}, ${jobs.stamp(m.at)}` }), from.role && el('p', { textContent: from.role })), el('p', { className: 'body', textContent: m.body }));
    const facts = [], row = el('div', { className: 'os-row' });
    if (j) {
      facts.push(['PAYMENT', `$${j.price * j.copies}`]);
      facts.push(['WORK', j.box ? `Open a ${BOXES[j.box]}` : j.copies > 1 ? `${j.copies} copies` : '1 copy']);
      const n = needsText(j); if (n) facts.push(['TERMS', n]);
      if (j.box) { facts.push(['ARRIVES', j.large ? 'Carried up and left inside your door' : 'In person, at the hatch']); if (e.box.preserve) facts.push(['CONDITION', 'To be opened without damage']); if (e.box.clue) facts.push(['NOTE', e.box.clue]); }
      if (j.heat) facts.push(['RISK', 'Taking this on raises HEAT by 1']);
    }
    if (m.cash) facts.push([m.cash > 0 ? 'RECEIVED' : 'PAID', `$${Math.abs(m.cash)}`]);
    if (facts.length) L.append(el('dl', { className: 'facts' }, facts.flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b, className: a === 'RISK' ? 'warn' : '' })])));
    if (j?.status === 'offered') {
      const full = jobs.active(s).length >= jobs.slots(s), twoBoxes = j.box && jobs.active(s).some((x) => x.box);
      row.append(btn('ACCEPT', () => { if (this.hooks.accept(j.no)) this.draw(); }, 'go', { disabled: full || twoBoxes, 'data-f': 'yes' }), btn('DECLINE', () => { this.hooks.decline(j.no); m.gone = true; this.reading = null; this.draw(); }));
      if (full || twoBoxes) L.append(el('p', { className: 'warn', style: 'grid-column:1/-1', textContent: twoBoxes ? 'One locked object at a time. There is only one side table.' : `You have ${jobs.slots(s)} job${jobs.slots(s) > 1 ? 's' : ''} in hand, which is all you have room for. Finish one first.` }));
    } else if (j) L.append(el('p', { style: 'grid-column:1/-1;margin-top:10px', textContent: j.status === 'done' ? '[ Job done ]' : j.status === 'declined' ? '[ Turned down ]' : `[ Accepted. ${STATUS[j.status]}. ]` }));
    if (e?.ask && !m.answered) e.ask.forEach((a, i) => { const hints = [a.cash && `$${-a.cash}`, a.heat && `HEAT ${a.heat > 0 ? '+' : ''}${a.heat}`].filter(Boolean).join(', '); row.append(btn(`${a.label}${hints ? ` (${hints})` : ''}`, () => { if (this.hooks.answer(m.id, i)) this.draw(); }, '', { disabled: !!a.cash && s.money < -a.cash })); });
    if (m.answered) L.append(el('p', { style: 'grid-column:1/-1;margin-top:10px', textContent: `[ You answered: ${m.answered} ]` }));
    if (!j || ['done', 'declined'].includes(j.status)) if (!e?.ask || m.answered) row.append(btn('ARCHIVE', () => { m.gone = true; this.reading = null; sfx.key(); this.hooks.read(); this.draw(); }));
    row.append(btn('BACK', () => { this.reading = null; this.draw(); }, 'os-back'));
    L.append(row); pane.append(L);
  }
  _jobs(p) {
    const list = jobs.active(this.state), s = this.state;
    p.append(el('h2', { textContent: `Jobs in hand: ${list.length} of ${jobs.slots(s)}` }));
    for (const j of list) p.append(el('div', { className: 'os-item' }, el('div', {}, el('h3', { textContent: `${String(j.no).padStart(3, '0')}  ${j.name}` }), el('p', { textContent: `${clientById(j.client).name}. ${STATUS[j.status]}.${j.copies > 1 ? ` ${j.made.length} of ${j.copies} cut.` : ''} ${needsText(j)}` })), el('span', { textContent: `$${j.price * j.copies}` })));
    if (!list.length) p.append(el('p', { style: 'margin-top:10px', textContent: jobs.offers(s).length ? 'Nothing accepted. There are offers in the inbox.' : 'Nothing accepted.' }));
  }
  #item(p, { name, text, price, state: st, label, pic, act }) {
    p.append(el('div', { className: `os-item ${pic ? 'pic' : ''}` }, pic && el('span', { html: pic }), el('div', {}, el('h3', { textContent: name }), el('p', { textContent: text })),
      st ? el('span', { className: 'have', textContent: st }) : btn(label || `$${price}`, () => { if (act()) this.draw(); }, '', { disabled: this.state.money < price, 'aria-label': `Order ${name} for $${price}`, 'data-f': name })));
  }
  _supplier(p) {
    const s = this.state, pack = packOf(s), lvl = levelOf(s.rep);
    p.append(el('h2', { textContent: 'Ferrow Supply: key blanks' }), el('p', { textContent: `Delivered to your door${owns(s, 'express') ? ' within moments' : ''}. New patterns bring new clients.` }));
    const onWay = (kind, id) => pending(s, kind, id) && 'On its way';
    p.append(el('h4', { textContent: 'ON YOUR RACK' }));
    for (const t of KEY_TYPES.filter((k) => s.families.includes(k.id))) this.#item(p, { name: `${t.name} ${t.code}`, text: `${s.stock[t.id] || 0} left`, price: pack.price, label: `${pack.size} for $${pack.price}`, state: onWay('blanks', t.id), pic: keyIcon(t, '#5dff7c'), act: () => this.hooks.order('blanks', t.id) });
    p.append(el('h4', { textContent: 'NEW PATTERNS' }));
    for (const t of KEY_TYPES.filter((k) => !s.families.includes(k.id))) this.#item(p, { name: `${t.name} ${t.code}`, text: 'Comes with 24 blanks.', price: t.price, state: onWay('family', t.id) || (!canStock(s, t) && `Standing ${t.level + 1}`), pic: keyIcon(t, '#2b9a48'), act: () => this.hooks.order('family', t.id) });
    void lvl;
  }
  _equipment(p) {
    const s = this.state;
    p.append(el('h2', { textContent: 'Ferrow Supply: equipment' }));
    for (const t of [1, 2, 3, 4, 5]) { p.append(el('h4', { textContent: TIERS[t].toUpperCase() })); for (const i of CATALOG.filter((c) => c.tier === t)) this.#item(p, { ...i, state: owns(s, i.id) ? 'Owned' : pending(s, 'tool', i.id) ? 'On its way' : blocked(s, i), act: () => this.hooks.order('tool', i.id) }); }
  }
  _inventory(p) {
    const s = this.state;
    p.append(el('h2', { textContent: 'In the room' }), el('h4', { textContent: 'BLANKS' }));
    for (const t of KEY_TYPES.filter((k) => s.families.includes(k.id))) p.append(el('div', { className: 'os-item pic' }, el('span', { html: keyIcon(t, '#5dff7c') }), el('h3', { textContent: `${t.name} ${t.code}` }), el('span', { textContent: String(s.stock[t.id] || 0) })));
    p.append(el('h4', { textContent: 'TOOLS AND FITTINGS' }), el('p', { textContent: [FILE_NAMES.worn, ...CATALOG.filter((c) => owns(s, c.id)).map((c) => c.name)].join('\n') }));
    if (s.orders.length) p.append(el('h4', { textContent: 'DELIVERIES' }), el('p', { textContent: s.orders.map((o) => `${o.kind === 'tool' ? CATALOG.find((c) => c.id === o.id).name : `${KEY_TYPES.find((t) => t.id === o.id).name} blanks, ${o.size}`}: ${o.here ? 'in a box by the door' : 'on its way'}`).join('\n') }));
  }
  _contacts(p) {
    const s = this.state, met = CLIENTS.filter((c) => s.mail.some((m) => m.from === c.id) || s.rel[c.id] !== undefined || s.finished.some((id) => storyById(id)?.from === c.id));
    p.append(el('h2', { textContent: `People: ${met.length} of ${CLIENTS.length}` }));
    for (const c of met) { const r = s.rel[c.id] || 0; p.append(el('div', { className: 'contact' }, face(c.id), el('div', {}, el('h2', { textContent: c.name }), el('p', { textContent: c.role }), el('p', { style: 'opacity:.75', textContent: r >= 6 ? 'Trusts you completely.' : r >= 3 ? 'Trusts you.' : r >= 1 ? 'Pleased with your work.' : r <= -3 ? 'Finished with you, or nearly.' : r < 0 ? 'Disappointed.' : 'Hasn’t decided about you.' })))); }
  }
  _account(p) {
    const s = this.state, l = levelOf(s.rep), next = LEVELS[l + 1];
    p.append(el('h2', { textContent: 'Account' }), el('dl', { className: 'facts' }, [['CASH', `$${s.money}`], ['EARNED', `$${s.earned}`], ['JOBS', `${s.done}, of which ${s.perfect} perfect${s.boxes ? `, ${s.boxes} opened` : ''}`], ['STANDING', `${l + 1}${next ? ` (${next - s.rep} reputation to ${l + 2})` : ''}`], ['REPUTATION', String(s.rep)], ['HEAT', `${s.heat} of 5`], ['RENT', `About $${24 + 6 * l}, due in ${8 - (s.done % 8)} job${8 - (s.done % 8) > 1 ? 's' : ''}. If you’re short, Odessa takes what there is.`]].flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })])),
      el('p', { style: 'margin-top:14px', textContent: 'Reputation comes from clean, accurate, punctual work. It opens new clients, patterns and equipment.\n\nHeat comes from suspicious jobs and from things you choose to do. Ordinary work cools it, one step for every five jobs. At four, the shadier clients stop writing until it does.' }));
  }
  _settings(p) { p.append(el('h2', { textContent: 'Settings' }), el('p', { textContent: 'Picture, sound, and how the tools behave.' }), el('div', { className: 'os-row' }, btn('OPEN SETTINGS', () => this.hooks.settings(), 'go'))); }
}
export const BOXES = { jewelry: 'jewelry box', cashbox: 'metal cash box', briefcase: 'leather briefcase', chest: 'wooden chest', suitcase: 'hard-shell suitcase', case: 'equipment case', safe: 'metal safe', puzzle: 'puzzle box' };
