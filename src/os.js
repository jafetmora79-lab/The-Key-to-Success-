// FERRO OS: what you see when you lean in to the monitor. Real text at native size, laid over the tube's glass.
// This file is the shell (desktop, windows, dock, the shared parts of a page); the programs are in apps.js.
import * as jobs from './jobs.js';
import { APPS } from './apps.js';
import { icon } from './icons.js';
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

export class OS {
  // hooks: everything a program may ask the game to do; see main.js
  constructor(hooks) { this.hooks = hooks; this.app = null; this.open = false; this.back = []; this.at = {}; }
  get apps() { return APPS.filter((a) => !a.when || a.when(this.state)); }
  async show(state, app) {
    this.state = state; this.open = true;
    this.root = el('section', { id: 'os', role: 'dialog', 'aria-label': 'Computer' });
    document.body.append(this.root); this.place();
    if (!state.booted) { state.booted = true; await this.#boot(); }
    if (!this.open) return;
    const unread = state.mail.find((m) => !m.read && !m.gone);
    this.back = []; this.at = {};
    this.app = app || (unread ? 'mail' : null);
    if (this.app === 'mail' && unread && matchMedia('(min-width: 701px)').matches) this.at.mail = unread.id;
    this.draw();
    this.root.querySelector('[aria-current="true"], #os-body button, #os-desk button')?.focus({ preventScroll: true });
  }
  hide() { this.open = false; this.root?.remove(); this.root = null; }
  place() { if (!this.root) return; const r = this.hooks.rect(); Object.assign(this.root.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` }); }
  #boot() {
    const lines = ['FERRO OS 3.0', '', 'MEMORY 640K ........ OK', 'DISK A ............. OK', 'MODEM .............. CONNECTED', 'CLOCK .............. LATE', '', '1 UNREAD MESSAGE'];
    const pre = el('div', { id: 'os-boot' }); this.root.append(pre); sfx.boot();
    return new Promise((done) => {
      let n = 0, over = false; const end = () => { if (!over) { over = true; clearInterval(t); done(); } };
      const t = setInterval(() => { if (n < lines.length) { pre.textContent += `${lines[n++]}\n`; sfx.key(); } else end(); }, 190);
      this.root.onclick = end;
    }).then(() => { if (this.root) this.root.onclick = null; });
  }
  // at: which thing inside the program (a letter, a listing, a category)
  go(app, at) { this.back.push([this.app, this.at[this.app]]); if (this.back.length > 20) this.back.shift(); this.app = app; if (app) this.at[app] = at; this.fresh = true; sfx.key(); this.draw(); }
  into(at) { this.go(this.app, at); }
  goBack() { const b = this.back.pop(); if (!b) { this.app = null; } else { this.app = b[0]; if (b[0]) this.at[b[0]] = b[1]; } this.fresh = true; sfx.key(); this.draw(); }
  // A full redraw keeps the scroll positions, so nothing jumps when mail comes in
  draw() {
    if (!this.root) return;
    const s = this.state, app = this.apps.find((a) => a.id === this.app), keep = ['.os-list', '.os-pane'].map((q) => this.root.querySelector(q)?.scrollTop || 0), focus = document.activeElement?.dataset?.f;
    const w = (name, label, act) => el('button', { type: 'button', className: 'w', 'aria-label': label, 'data-f': label, html: icon(name, 22), onclick: act });
    const top = el('header', { id: 'os-top' }, app && w('back', 'Back', () => this.goBack()), el('b', { textContent: app ? app.name.toUpperCase() : 'FERRO OS' }),
      el('span', { textContent: `${dollars(s.money)}   ${jobs.stamp(s)}` }), innerWidth >= 760 && innerHeight >= 520 && w('full', s.settings.full ? 'Back to the monitor' : 'Full screen', () => { this.hooks.full(); this.draw(); }), app && w('close', 'Close the program', () => { this.app = null; this.back = []; sfx.key(); this.draw(); }), el('button', { type: 'button', className: 'w', textContent: 'Leave', 'data-f': 'leave', onclick: () => this.hooks.leave() }));
    this.root.replaceChildren(top);
    if (!app) this.root.append(el('div', { id: 'os-desk' }, this.apps.map((a) => { const n = a.badge?.(s); return el('button', { type: 'button', 'data-f': a.id, onclick: () => this.go(a.id) }, el('span', { html: icon(a.icon, 48) }), el('span', { textContent: a.name }), n ? el('span', { className: 'n', textContent: n }) : null); })));
    else {
      const body = el('div', { id: 'os-body' }); this.root.append(body);
      if (app.split) app.page(body, this); else { const pane = el('div', { className: 'os-pane' }); body.append(pane); app.page(pane, this); }
      this.root.append(el('nav', { id: 'os-dock', 'aria-label': 'Programs' }, this.apps.map((a) => el('button', { type: 'button', title: a.name, 'aria-label': a.name, 'aria-current': a === app, 'data-f': `dock-${a.id}`, onclick: () => this.go(a.id) }, el('span', { html: icon(a.icon, 22) }), a.badge?.(s) ? el('span', { className: 'n' }) : null))));
    }
    ['.os-list', '.os-pane'].forEach((q, i) => { const e = this.root.querySelector(q); if (e) e.scrollTop = this.fresh && i ? 0 : keep[i]; });
    this.fresh = false;
    if (focus) this.root.querySelector(`[data-f="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  }
}
