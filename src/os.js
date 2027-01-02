// FERRO OS: what you see when you lean in to the monitor. Real text at native size, laid over the tube's glass.
// This file is the shell (desktop, windows, dock, the shared parts of a page); the programs are in apps.js.
import * as jobs from './jobs.js';
import { APPS } from './apps.js';
import { icon, inkIcon } from './icons.js';
import { dollars } from './ui.js';
import { sfx } from './audio.js';

export const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'html') e.innerHTML = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); }
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false && k !== ''));
  return e;
};
export const btn = (text, onclick, kind = '', props = {}) => el('button', { type: 'button', className: `key ${kind}`, textContent: text, onclick, ...props });
export const facts = (rows, cls = '') => el('dl', { className: `facts ${cls}` }, rows.flatMap(([a, b, c]) => [el('dt', { textContent: a }), el('dd', { textContent: b, className: c || '' })]));
export const bar = (k) => el('span', { className: 'bar', html: `<i style="width:${Math.round(Math.max(0, Math.min(1, k)) * 100)}%"></i>` });
// One line of a list: { name, text, price, label, state (instead of a button), need (why not), pic (svg or picture url), fresh, act, acts }
export function item(os, p, i) {
  const pic = i.pic && el('span', { html: i.pic.startsWith('<') ? i.pic : `<img alt="" src="${i.pic}">` });
  const side = i.need ? el('span', { className: 'have need', textContent: i.need }) : i.state ? el('span', { className: 'have', textContent: i.state })
    : i.acts ? el('span', { className: 'os-row', style: 'margin:0;grid-column:auto;flex-wrap:nowrap' }, i.acts.map((a) => btn(a.label, () => { if (a.act()) os.draw(); }, a.kind || '', { disabled: !!a.disabled, 'data-f': `${i.name}${a.label}` })))
      : i.act ? btn(i.label || dollars(i.price), () => { if (i.act()) os.draw(); }, i.kind || '', { disabled: i.disabled ?? (i.price !== undefined && os.state.money < i.price), 'aria-label': `${i.verb || 'Buy'} ${i.name}${i.price !== undefined ? ` for ${dollars(i.price)}` : ''}`, 'data-f': i.name }) : el('span');
  const e = el('div', { className: `os-item ${pic ? 'pic' : ''}` }, pic, el('div', {}, el('h3', {}, i.name, i.fresh && el('span', { className: 'new', textContent: 'NEW' })), i.text && el('p', { textContent: i.text }), i.gain && el('p', { className: 'gain', textContent: i.gain }), i.bar !== undefined && bar(i.bar)), side);
  p.append(e); return e;
}

// Where things lie on the desktop, for the real one and for the picture of it on the monitor across the room
const BAR = 46;
function desk(w, h) {
  const big = h >= 800 && w >= 1100, cw = big ? 138 : 104, ch = big ? 116 : 90, pad = w < 500 ? 8 : 14, rows = Math.max(3, Math.floor((h - BAR - pad * 2) / ch));
  return { big, cw, ch, pad, rows, icon: big ? 60 : 48, cols: Math.ceil(12 / rows), room: h - BAR };
}
const appsOf = (s) => APPS.filter((a) => !a.when || a.when(s));
const short = (a) => a.short || a.name;
// Everything the picture depends on, to know when it needs painting again
export const deskKey = (s) => `${s.money} ${jobs.stamp(s)} ${appsOf(s).map((a) => `${a.id}${a.badge?.(s) || ''}`).join()}`;
export function paintDesk(q, s, w, h, flash) {
  const d = desk(w, h), up = (x, y, a, b) => { q.fillStyle = '#0b3a1a'; q.fillRect(x, y, a, b); q.fillStyle = '#2b9a48'; q.fillRect(x, y, a, 2); q.fillRect(x, y, 2, b); };
  q.fillStyle = '#0a2c15'; q.fillRect(0, 0, w, h); q.fillStyle = '#0d361b'; for (let y = 0; y < d.room; y += 8) for (let x = (y / 8) % 2 * 4; x < w; x += 8) q.fillRect(x, y, 2, 2);
  q.textBaseline = 'middle'; q.textAlign = 'center'; q.font = `${d.big ? 24 : 20}px "Crt", monospace`;
  appsOf(s).forEach((a, i) => {
    const x = d.pad + Math.floor(i / d.rows) * d.cw, y = d.pad + (i % d.rows) * d.ch, n = a.badge?.(s), left = x + (d.cw - d.icon) / 2;
    q.fillStyle = '#8dffa4'; inkIcon(q, a.icon, left, y + 6, d.icon); q.fillText(short(a), x + d.cw / 2, y + d.icon + 19);
    if (n) { q.fillStyle = flash && a.id === 'mail' ? '#fff0c4' : '#ffbf47'; q.fillRect(left + d.icon - 12, y + 2, 24, 22); q.fillStyle = '#04160a'; q.fillText(n, left + d.icon, y + 14); }
  });
  q.font = '22px "Crt", monospace'; up(0, d.room, w, BAR); up(5, d.room + 6, 96, BAR - 11); q.fillStyle = '#8dffa4'; inkIcon(q, 'computer', 13, d.room + 13, 20); q.fillText('Start', 65, d.room + BAR / 2 + 1);
  q.textAlign = 'right'; q.fillStyle = '#d6ffdf'; q.fillText(`${dollars(s.money)}   ${jobs.stamp(s)}`, w - 16, d.room + BAR / 2 + 1);
}

export class OS {
  // hooks: everything a program may ask the game to do; see main.js
  constructor(hooks) { this.hooks = hooks; this.open = false; this.wins = []; this.at = {}; this.big = false; }
  get apps() { return appsOf(this.state); }
  // The window in front, and the program in it. wins is the pile, front one last: { id, x, y, back, min }
  get front() { return this.wins.findLast((w) => !w.min); }
  get app() { return this.front?.id ?? null; }
  show(state, app) {
    this.state = state; this.open = true; this.wins = []; this.bar = []; this.at = {}; this.menu = false;
    this.root = el('section', { id: 'os', role: 'dialog', 'aria-label': 'Computer' });
    this.root.addEventListener('pointerdown', (e) => { if (this.menu && !e.target.closest('#os-start, [data-f="start"]')) { this.menu = false; this.root.querySelector('#os-start')?.remove(); this.root.querySelector('[data-f="start"]').setAttribute('aria-expanded', 'false'); } });
    document.body.append(this.root); this.place();
    if (app) this.raise(app);
    this.draw();
    this.root.querySelector('#os-body [aria-current="true"], #os-body button, #os-desk button')?.focus({ preventScroll: true });
  }
  hide() { this.open = false; this.root?.remove(); this.root = null; }
  place() { if (!this.root) return; const r = this.hooks.rect(); Object.assign(this.root.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` }); }
  raise(id) {
    let w = this.wins.find((x) => x.id === id);
    if (w) this.wins.splice(this.wins.indexOf(w), 1); else { w = { id, back: [], step: this.wins.length % 4 }; this.bar.push(id); }
    w.min = false; this.wins.push(w); return w;
  }
  // at: which thing inside the program (a letter, a listing, a category)
  go(app, at) {
    if (app === 'mail' && !at && !this.at.mail && matchMedia('(min-width: 701px)').matches) at = this.state.mail.find((m) => !m.read && !m.gone)?.id; // room for both: the first unread letter lies open
    const had = this.wins.some((w) => w.id === app), w = this.raise(app);
    if (at !== undefined) { if (had) { w.back.push(this.at[app]); if (w.back.length > 20) w.back.shift(); } this.at[app] = at; this.fresh = true; }
    this.menu = false; sfx.key(); this.draw(); }
  into(at) { this.go(this.app, at); }
  goBack() { const w = this.front; if (!w) return; if (w.back.length) this.at[w.id] = w.back.pop(); else if (this.at[w.id] != null) this.at[w.id] = null; else return this.shut(w.id); this.fresh = true; sfx.key(); this.draw(); }
  shut(id) { this.wins = this.wins.filter((w) => w.id !== id); this.bar = this.bar.filter((x) => x !== id); delete this.at[id]; sfx.key(); this.draw(); }
  tuck(w) { w.min = true; sfx.key(); this.draw(); }
  // The title bar moves the window; some of it always stays within reach
  hold(e, w, box) {
    if (e.button || e.target.closest('button') || this.big || box.classList.contains('full')) return;
    const r = this.hooks.rect(), sx = e.clientX - box.offsetLeft, sy = e.clientY - box.offsetTop, head = e.currentTarget; head.setPointerCapture(e.pointerId);
    head.onpointermove = (m) => { w.x = Math.max(120 - box.offsetWidth, Math.min(r.w - 120, m.clientX - sx)); w.y = Math.max(0, Math.min(r.h - BAR - 42, m.clientY - sy)); box.style.left = `${w.x}px`; box.style.top = `${w.y}px`; };
    head.onpointerup = head.onpointercancel = () => { head.onpointermove = null; };
  }
  window(w, d, r, narrow) {
    const a = this.apps.find((x) => x.id === w.id), front = w === this.front, full = narrow || this.big, W = r.w, H = d.room, tool = (name, label, act) => el('button', { type: 'button', className: 'w', 'aria-label': label, title: label, 'data-f': label, html: icon(name, 18), onclick: act });
    const x0 = d.pad + d.cw + 6, wide = Math.min(W - x0 - 12, Math.max(700, W * 0.68)), high = H < 700 ? H - 18 : H * 0.86, x = Math.min(w.x ?? x0 + w.step * 26, W - 120), y = Math.min(w.y ?? 10 + w.step * 26, H - 42);
    const head = el('header', { className: 'os-head' }, el('span', { html: icon(a.icon, 20) }), el('b', { textContent: a.name }), !narrow && tool('minimize', 'Put it away', () => this.tuck(w)), !narrow && tool('window', this.big ? 'Smaller window' : 'Fill the screen', () => { this.big = !this.big; sfx.key(); this.draw(); }), tool('close', 'Close the program', () => this.shut(w.id)));
    const body = el('div', { id: front ? 'os-body' : '', className: 'os-body' }), deep = w.back.length;
    const box = el('section', { className: `os-win ${front ? 'front' : ''} ${full ? 'full' : ''}`, 'aria-label': a.name, 'data-w': w.id, style: full ? '' : `left:${x}px;top:${y}px;width:${Math.min(wide, W - 12)}px;height:${Math.min(high, w.y === undefined ? H - y - 8 : high)}px` }, head,
      deep && !a.split ? el('div', { className: 'os-tools' }, el('button', { type: 'button', 'data-f': 'Back', html: `${icon('back', 18)}<span>Back</span>`, onclick: () => this.goBack() })) : null, body);
    head.onpointerdown = (e) => { if (front) this.hold(e, w, box); };
    head.ondblclick = (e) => { if (!narrow && !e.target.closest('button')) { this.big = !this.big; this.draw(); } };
    if (a.split) a.page(body, this); else { const pane = el('div', { className: 'os-pane' }); body.append(pane); a.page(pane, this); }
    if (!front) { body.inert = true; box.addEventListener('click', (e) => { if (!e.target.closest('.w')) { this.raise(w.id); sfx.key(); this.draw(); } }); }
    return box;
  }
  // A full redraw keeps the scroll positions, so nothing jumps when mail comes in
  draw() {
    if (!this.root) return;
    const s = this.state, r = this.hooks.rect(), d = desk(r.w, r.h), narrow = innerWidth <= 700 || r.w < 620, keep = {}, focus = document.activeElement?.dataset?.f, parts = ['.os-list', '.os-pane', '.os-body'];
    for (const e of this.root.querySelectorAll('.os-win')) keep[e.dataset.w] = parts.map((q) => e.querySelector(q)?.scrollTop || 0);
    this.wins = this.wins.filter((w) => this.apps.some((a) => a.id === w.id));
    const from = this.root.querySelector('#os-desk')?.scrollLeft || 0, start = (a, text, act, f) => el('button', { type: 'button', role: 'menuitem', 'data-f': f, onclick: act }, el('span', { html: icon(a, 24) }), el('span', { textContent: text }));
    const tracks = `grid-template-rows:repeat(${d.rows},${d.ch}px);grid-auto-columns:${d.cw}px;padding:${d.pad}px`;
    const field = el('div', { id: 'os-desk', className: d.big ? 'big' : '', style: tracks }, this.apps.map((a) => { const n = a.badge?.(s); return el('button', { type: 'button', 'data-f': a.id, 'aria-label': n ? `${a.name}, ${n}` : a.name, onclick: () => this.go(a.id) }, el('span', { className: 'pic', html: icon(a.icon, d.icon) }, n ? el('span', { className: 'n', textContent: n }) : null), el('span', { className: 'nm', textContent: short(a) })); }));
    // The front window is made first, so a message meant for it is not read out by one behind
    const shown = this.wins.filter((w) => !w.min), made = new Map([...shown].reverse().filter((w, i) => !narrow || !i).map((w) => [w, this.window(w, d, r, narrow)]));
    const tray = el('div', { className: 'tray' }, innerWidth >= 760 && innerHeight >= 520 && el('button', { type: 'button', className: 'w', 'aria-label': s.settings.full ? 'Back to the monitor' : 'Full screen', title: s.settings.full ? 'Back to the monitor' : 'Full screen', 'data-f': 'full', html: icon('full', 20), onclick: () => { this.hooks.full(); this.draw(); } }), el('b', { textContent: dollars(s.money) }), el('span', { textContent: jobs.stamp(s) }), el('button', { type: 'button', className: 'w', textContent: 'Leave', title: 'Leave the computer', 'data-f': 'leave', onclick: () => this.hooks.leave() }));
    const bar = el('footer', { id: 'os-bar' }, el('button', { type: 'button', className: 'start', 'data-f': 'start', 'aria-haspopup': 'menu', 'aria-expanded': String(this.menu), onclick: () => { this.menu = !this.menu; sfx.key(); this.draw(); if (this.menu) this.root.querySelector('#os-start button').focus({ preventScroll: true }); } }, el('span', { html: icon('computer', 20) }), el('span', { className: 'nm', textContent: 'Start' })),
      el('nav', { 'aria-label': 'Open programs' }, this.bar.map((id) => this.wins.find((w) => w.id === id)).filter(Boolean).map((w) => { const a = this.apps.find((x) => x.id === w.id); return el('button', { type: 'button', title: a.name, 'aria-label': a.name, 'aria-current': w === this.front, 'data-f': `task-${a.id}`, onclick: () => { if (w === this.front) return this.tuck(w); this.raise(w.id); sfx.key(); this.draw(); } }, el('span', { html: icon(a.icon, 20) }), el('span', { className: 'nm', textContent: a.name })); })), tray);
    const menu = this.menu && el('div', { id: 'os-start', role: 'menu', 'aria-label': 'Start' }, el('b', { textContent: 'FERRO OS' }), el('div', {}, this.apps.map((a) => start(a.icon, a.badge?.(s) ? `${a.name} (${a.badge(s)})` : a.name, () => this.go(a.id), `start-${a.id}`)), el('hr'), start('door', 'Leave the computer', () => this.hooks.leave(), 'start-leave')));
    this.root.replaceChildren(field, el('span', { id: 'os-mark', textContent: 'FERRO OS', 'aria-hidden': 'true' }), ...shown.map((w) => made.get(w)).filter(Boolean), ...(menu ? [menu] : []), bar);
    field.scrollLeft = from;
    for (const e of this.root.querySelectorAll('.os-win')) { const k = keep[e.dataset.w]; if (k) parts.forEach((q, i) => { const t = e.querySelector(q); if (t) t.scrollTop = this.fresh && i && e.classList.contains('front') ? 0 : k[i]; }); }
    this.fresh = false;
    if (focus) { const q = `[data-f="${CSS.escape(focus)}"]`; (this.root.querySelector(`.os-win.front ${q}`) || this.root.querySelector(q))?.focus({ preventScroll: true }); }
  }
}
