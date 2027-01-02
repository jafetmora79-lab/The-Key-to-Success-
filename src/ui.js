// The HUD and the overlays: one set of parts (buttons, panels, belt, notices, dialogs) used everywhere.
import { FINISHES, typeById } from './keytypes.js';
import { headOutline } from './keys.js';
import { icon as glyph } from './icons.js';
import { hasArt, artIcon } from './art.js';
// The drawn icon where there is one, a plain glyph otherwise
const icon = (name, size) => (hasArt(name) ? artIcon(name, size) : glyph(name, size));
const $ = (id) => document.getElementById(id);

// { label, kind: primary|secondary|danger, icon, only (icon without text), more (kept in the drawer), need (why it can't be used), fresh, disabled, tip, onClick }
export function button(b) {
  const e = document.createElement('button'); e.type = 'button';
  e.className = `btn ${b.kind || 'primary'}${b.only ? ' icon' : ''}${b.need ? ' locked' : ''}${b.fresh ? ' fresh' : ''}`;
  if (b.need || b.icon) e.insertAdjacentHTML('beforeend', icon(b.need ? 'lock' : b.icon, b.only ? 30 : 24));
  const t = document.createElement('span'); t.textContent = b.label; if (b.only) t.className = 'sr'; e.append(t);
  if (b.need) { const n = document.createElement('small'); n.textContent = b.need; e.append(n); }
  e.disabled = !!b.disabled || !!b.need;
  if (b.tip || b.only) e.dataset.tip = b.tip || b.label;
  e.onclick = b.onClick;
  return e;
}
let drawer = null;
const shut = () => { drawer?.remove(); drawer = null; };
addEventListener('pointerdown', (e) => { if (drawer && !e.target.closest('#more, .more-btn')) shut(); }, true);

let counting = 0;
export const ui = {
  money: 0,
  task(title, text) {
    $('hud').hidden = false;
    $('task-title').textContent = title; $('task-text').textContent = text; $('task').classList.toggle('bare', !text);
  },
  actions(buttons = []) {
    shut();
    const main = buttons.filter((b) => !b.more), rest = buttons.filter((b) => b.more), list = main.map(button);
    if (rest.length) {
      const m = button({ label: 'More', icon: 'more', only: true, kind: 'secondary', onClick: () => {
        if (drawer) return shut();
        drawer = document.createElement('div'); drawer.id = 'more'; drawer.className = 'panel';
        drawer.append(...rest.map((b) => button({ ...b, only: false, onClick: () => { shut(); b.onClick(); } })));
        $('tray').append(drawer); drawer.firstElementChild.focus({ preventScroll: true });
      } });
      m.classList.add('more-btn'); list.unshift(m);
    }
    $('actions').replaceChildren(...list);
  },
  toast(text, kind = '') {
    const t = $('toast');
    t.textContent = text; t.className = ''; void t.offsetWidth; t.className = `show ${kind}`; if (kind === 'good') t.insertAdjacentHTML('afterbegin', icon('check', 24));
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('show'), 1700 + text.length * 32);
  },
  // Money rolls to its new value, with the difference beside it for a moment
  setMoney(v, quiet = false) {
    const from = this.money, d = v - from; this.money = v;
    if (quiet || !d) { if (quiet) counting++; if (quiet || !counting) $('money').textContent = dollars(v); return; }
    const me = ++counting, t0 = performance.now(), n = $('delta');
    n.textContent = `${d > 0 ? '+' : '−'}${dollars(Math.abs(d))}`; n.className = d > 0 ? 'up' : 'down'; void n.offsetWidth; n.classList.add('show');
    const step = (t) => { if (me !== counting) return; const k = Math.min(1, (t - t0) / 600); $('money').textContent = dollars(Math.round(from + d * k)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
    clearTimeout(this.deltaTimer); this.deltaTimer = setTimeout(() => n.classList.remove('show'), 2200);
  },
  // Notes flying up to the cash in the corner. from: [x, y] on the page, or the middle of the bottom edge
  payIn(n = 4, from) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = $('cash').getBoundingClientRect(), [x, y] = from || [innerWidth / 2, innerHeight * 0.8];
    for (let i = 0; i < n; i++) { const b = document.createElement('img'); b.src = 'assets/ui/icons/cash.png'; b.alt = ''; b.className = 'fly-cash'; document.body.append(b); b.animate([{ transform: `translate(${x - 18 + (i - n / 2) * 26}px, ${y}px) scale(1.3)`, opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: `translate(${(x + c.x) / 2 + 60}px, ${Math.min(y, c.y + 160) * 0.7}px) scale(1.15)`, offset: 0.55 }, { transform: `translate(${c.x + 8}px, ${c.y}px) scale(.8)`, opacity: 1 }], { duration: 620, delay: i * 70, easing: 'cubic-bezier(.5,0,.7,1)', fill: 'both' }).finished.then(() => { b.remove(); $('cash').classList.remove('hit'); void $('cash').offsetWidth; $('cash').classList.add('hit'); }); }
  },
  setHeat(n) { const h = $('heat'); [...h.children].forEach((e, i) => e.classList.toggle('on', i < n)); h.setAttribute('aria-label', `Heat ${n} of 5`); },
  setRep(n) { $('rep').textContent = n; },
  setLevel(n, name, k) { $('lvl').hidden = false; $('lvl-n').textContent = n; $('lvl-name').textContent = name; $('xp').style.width = `${Math.round(k * 100)}%`; },
  // k: how much of the shift is gone. left: seconds of play. phase: prep, shift, closing or grace
  setNight({ n, time, k, left, phase, held, show, parcels }) {
    const put = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; }, el = $('night');
    put('night-n', `Night ${String(n).padStart(2, '0')}`); put('night-t', time);
    const late = phase === 'prep' ? 'prep' : phase !== 'shift' || k >= 450 / 480 ? 'red' : k >= 420 / 480 ? 'orange' : k >= 360 / 480 ? 'amber' : ''; if (el.dataset.late !== late) el.dataset.late = late;
    el.classList.toggle('held', !!held); $('night-bar').firstChild.style.width = `${Math.round((1 - Math.min(1, k)) * 100)}%`;
    const s = Math.ceil(left), text = phase === 'prep' ? 'Not started' : phase === 'grace' ? `Finish up, ${s}s` : held ? 'Clock stopped' : `${s >= 60 ? `${Math.floor(s / 60)}m ` : ''}${String(s % 60).padStart(s >= 60 ? 2 : 1, '0')}s left`;
    $('night-l').hidden = !show && phase === 'shift'; put('night-l', text);
    if (this.parcels !== parcels) { this.parcels = parcels; $('night-d').hidden = !parcels; $('night-d').innerHTML = `${icon('truck')}<span>${parcels > 1 ? parcels : ''}</span>`; $('night-d').title = 'Delivery on its way'; }
  },
  // Shortcuts, bottom right: [{ id, label, icon, badge }]
  quick(list, pick) {
    $('quick').replaceChildren(...(list || []).map((q) => { const b = button({ ...q, only: true, kind: 'secondary', onClick: () => pick(q.id) }); if (q.badge) { const n = document.createElement('i'); n.className = 'badge'; n.textContent = q.badge; b.append(n); } b.dataset.id = q.id; return b; }));
  },
  // The machines, in one look. rows: [{ name, text, k, wait }]
  lines(rows, tray = 0, open) {
    const e = $('lines'), sig = JSON.stringify([rows?.map((q) => [q.name, q.text, Math.round(q.k * 50)]), tray]); e.hidden = !rows?.length; if (e.hidden || this.ran === sig) return; this.ran = sig; e.onclick = open;
    e.replaceChildren(...rows.map((q, i) => { const d = document.createElement('span'); d.className = q.wait ? 'wait' : ''; d.innerHTML = '<b></b><span></span><span class="bar"><i></i></span>'; d.children[0].textContent = `${rows.length > 1 ? `Line ${i + 1}: ` : 'Line: '}${q.name}`; d.children[1].textContent = q.text; d.querySelector('i').style.width = `${Math.round(q.k * 100)}%`; return d; }));
    if (tray) { const t = document.createElement('em'); t.textContent = `${tray} finished, to post`; e.append(t); }
  },
  // What you are working towards: [[label, text, 0..1 or null]]
  goal(rows) {
    const g = $('goal'); g.hidden = !rows?.length; if (g.hidden) return;
    const top = rows[0].slice(0, 2).join(); if (this.aim && this.aim !== top) { g.classList.remove('fresh'); void g.offsetWidth; g.classList.add('fresh'); } this.aim = top;
    g.title = 'Everything you are working towards'; g.onclick = () => g.setAttribute('aria-expanded', g.getAttribute('aria-expanded') !== 'true');
    g.replaceChildren(...rows.map(([label, text, k]) => { const r = document.createElement('span'); r.innerHTML = '<span class="tag"></span><span></span>'; r.firstChild.textContent = label; r.lastChild.textContent = text; if (k !== null && k !== undefined) r.insertAdjacentHTML('beforeend', `<span class="bar"><i style="width:${Math.round(Math.min(1, k) * 100)}%"></i></span>`); return r; }));
  },
  // A page held up to read. buttons: [{ id, label, kind }] -> the one chosen
  note(title, text, buttons = [{ id: 'ok', label: 'Put it down' }], plain = true) {
    $('n-title').textContent = title; $('n-text').textContent = text; $('note').hidden = false; $('note').classList.toggle('dialog', !plain);
    return new Promise((done) => { $('n-row').replaceChildren(...buttons.map((b) => button({ ...b, onClick: () => { $('note').hidden = true; done(b.id); } }))); $('n-row').lastElementChild.focus({ preventScroll: true }); });
  },
  confirm(title, text, yes, { no = 'Cancel', danger = false } = {}) { return this.note(title, text, [{ id: 'no', label: no, kind: 'secondary' }, { id: 'yes', label: yes, kind: danger ? 'danger' : 'primary' }], false).then((r) => r === 'yes'); },
  slip(order) {
    $('slip').hidden = !order; document.body.classList.toggle('has-slip', !!order);
    if (!order) return;
    $('slip').classList.toggle('rush', !!order.rush);
    $('slip-no').textContent = `Job ${String(order.no || 1).padStart(3, '0')}`;
    const type = !(order.tech && !order.blade) && order.family && typeById(order.family);
    $('slip-pic').innerHTML = type ? keyIcon(type, `#${FINISHES[type.finish].color.toString(16)}`) : '';
    $('slip-name').textContent = order.name;
    const bits = [`$${order.price * (order.copies || 1)}`];
    if (order.copies > 1) bits.push(`key ${Math.min(order.copies, (order.now || 0) + 1)} of ${order.copies}`);
    if (order.needs?.match) bits.push(`${order.needs.match}% match or better`);
    if (order.needs?.finish) bits.push('smooth finish');
    $('slip-info').textContent = bits.join(', ');
    $('slip-time').textContent = '';
    $('slip-bar').hidden = !(order.copies > 1); $('slip-bar').firstElementChild.style.width = `${Math.round(((order.now || 0) / (order.copies || 1)) * 100)}%`;
  },
  clock(order, seconds) {
    const left = Math.ceil(order.rush - seconds), t = left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} for the bonus` : 'Past the bonus time';
    if ($('slip-time').textContent !== t) $('slip-time').textContent = t;
  },
  // The equipment belt. tools: [{ id, name, text, pic, group }]
  belt(tools = [], current, pick, aids = []) {
    const el = $('belt'); document.body.classList.toggle('has-belt', tools.length > 0);
    clearTimeout(this.beltTimer); let group = null;
    el.replaceChildren(...tools.flatMap((t, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'slot'; b.setAttribute('role', 'radio'); b.dataset.slot = i + 1; b.setAttribute('aria-checked', t.id === current); b.setAttribute('aria-label', `${t.name}. ${t.text}`); b.dataset.tool = t.id;
      const img = document.createElement('img'); img.src = t.pic; img.alt = ''; img.draggable = false; b.append(img);
      const k = document.createElement('kbd'); k.textContent = i + 1; b.append(k);
      b.onclick = () => { pick(t.id); el.querySelectorAll('[data-slot]').forEach((s) => s.setAttribute('aria-checked', s === b)); this.about(t, b); };
      b.onpointerenter = (e) => { if (e.pointerType === 'mouse') this.about(t, b, true); }; b.onpointerleave = (e) => { if (e.pointerType === 'mouse') this.about(null); };
      const cut = group !== null && t.group !== group; group = t.group;
      if (!cut) return [b]; const s = document.createElement('span'); s.className = 'split'; return [s, b];
    }));
    if (aids.length && tools.length) el.append(Object.assign(document.createElement('span'), { className: 'split' }), ...aids.map((t) => { // always at work, never picked up
      const b = document.createElement('span'); b.className = 'slot aid'; b.setAttribute('role', 'img'); b.setAttribute('aria-label', `${t.name}. ${t.text}`);
      const img = document.createElement('img'); img.src = t.pic; img.alt = ''; b.append(img);
      b.onpointerenter = () => this.about(t, b, true); b.onpointerleave = () => this.about(null); return b;
    }));
    const on = el.querySelector('[aria-checked="true"]'); on?.scrollIntoView({ inline: 'center', block: 'nearest' });
  },
  about(t, slot, stay) { // the card above a belt slot
    clearTimeout(this.beltTimer); const c = $('tip');
    if (!t) { c.hidden = true; return; }
    c.replaceChildren(Object.assign(document.createElement('b'), { textContent: t.name }), Object.assign(document.createElement('span'), { textContent: t.text }));
    c.hidden = false; placeTip(c, slot); if (!stay) this.beltTimer = setTimeout(() => (c.hidden = true), 2600);
  },
  // The polishing wheel: how bright each stretch of blade is, where the wheel is, and how hot it is there
  buff(b) {
    const el = $('buff'); el.hidden = !b; if (!b) return;
    const row = el.firstElementChild; if (!row.children.length) for (let i = 0; i < b.cells.length; i++) row.append(document.createElement('i'));
    b.cells.forEach((v, i) => { const c = row.children[i]; c.className = v === null ? 'none' : v >= 0.995 ? 'bright' : ''; c.style.setProperty('--v', v ?? 0); });
    row.style.setProperty('--at', `${b.at * 100}%`);
    const bar = el.lastElementChild; bar.hidden = b.heat === null; if (b.heat !== null) { bar.firstElementChild.style.left = `${Math.min(1, b.heat) * 100}%`; bar.dataset.hot = b.heat > 0.85 ? '1' : ''; }
  },
  readout(text) { $('readout').hidden = !text; if (text && $('readout').textContent !== text) $('readout').textContent = text; },

  result({ target, copy, score, pay, order, news }) {
    $('r-title').textContent = pay.title; $('result').dataset.grade = pay.grade;
    $('r-match').textContent = `${pay.points} points of 100${order.copies > 1 ? ` (${pay.graded.map((g) => g.points).join(', ')})` : ''}`;
    $('r-plot').style.display = $('r-legend').style.display = target ? '' : 'none';
    if (target) $('r-plot').innerHTML = plot(target, copy);
    $('r-tip').textContent = !target ? (pay.tip_text || '') : pay.graded[pay.worst].parts[0].of === 0 ? 'The blank was the wrong shape. Compare the head, the hole and the groove.' : advice(score);
    const cells = (list) => list.flatMap(([tag, text, cls]) => { const el = document.createElement(tag); el.textContent = text; if (cls) el.className = cls; return el; });
    $('r-parts').replaceChildren(...cells(pay.graded[pay.worst].parts.flatMap((p) => [['dt', p.label], ['dd', p.note], ['dd', p.of ? `${p.got}/${p.of}` : '', 'n']])));
    const rows = [[order.copies > 1 ? `${order.copies} keys` : target ? 'Key cut' : 'Work', `$${pay.price}`]];
    if (pay.tip) rows.push(['Tip', `$${pay.tip}`]);
    if (pay.rush) rows.push(['Rush bonus', `$${pay.rush}`]);
    for (const n of pay.notes) rows.push([n, '']);
    rows.push(['Reputation', pay.rep > 0 ? `+${pay.rep}` : pay.rep < 0 ? `−${-pay.rep}` : 'no change']);
    if (pay.xp) rows.push(['Workshop XP', `+${pay.xp}`]);
    $('r-pay').replaceChildren(...cells([...rows.flatMap(([k, v]) => [['dt', k], ['dd', v]]), ['dt', 'Total', 'total'], ['dd', `$${pay.total}`, 'total']]));
    $('r-news').textContent = news || '';
    $('result').hidden = false;
    $('result').scrollTop = 0;
    $('again').focus({ preventScroll: true });
    return new Promise((done) => ($('again').onclick = () => { $('result').hidden = true; done(); }));
  },
};
export const dollars = (v) => `${v < 0 ? '−' : ''}$${Math.abs(Math.round(v)).toLocaleString('en-US')}`;

// One tooltip for everything that carries data-tip
const placeTip = (c, el) => { const r = el.getBoundingClientRect(), w = c.offsetWidth, h = c.offsetHeight, above = r.top > h + 20; c.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`; c.style.top = `${above ? r.top - h - 10 : r.bottom + 10}px`; };
addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const el = e.target.closest?.('[data-tip]'), c = $('tip'); if (!el) { if (!e.target.closest?.('.slot')) c.hidden = true; return; } c.textContent = el.dataset.tip; c.hidden = false; placeTip(c, el); });
addEventListener('pointerdown', () => { $('tip').hidden = true; }, true);
// Number keys choose a tool
addEventListener('keydown', (e) => { if (/^[1-9]$/.test(e.key) && !e.target.closest?.('input,select')) $('belt').querySelector(`[data-slot="${e.key}"]`)?.click(); });

// Flat silhouette, for the order plate and the computer
const icons = new Map();
export function keyIcon(type, fill = '#8a6a3a') {
  const id = type.id + fill;
  if (!icons.has(id)) {
    const pts = headOutline(type).getPoints?.(8) || headOutline(type);
    const head = pts.map((p) => `${(p.x ?? p[0]).toFixed(2)},${(1.5 - (p.y ?? p[1])).toFixed(2)}`).join(' ');
    icons.set(id, `<svg viewBox="-10 -4 21 11" aria-hidden="true"><path fill="${fill}" d="M-1 0H${(type.blade.x1 ?? 10) - 1}l1 1.3v1l-1 .8H-1z"/><polygon fill="${fill}" points="${head}"/></svg>`);
  }
  return icons.get(id);
}

function plot(target, copy) {
  const sx = (x) => 14 + (x / 10) * 372, sy = (y) => 128 - ((y - 0.4) / 2.9) * 112;
  const line = (p) => {
    const pts = [];
    for (let i = p.index(0.05); i < p.n; i++) pts.push(`${sx(p.xAt(i)).toFixed(1)},${sy(p.h[i]).toFixed(1)}`);
    return pts.join(' ');
  };
  const c = line(copy);
  return `<polygon points="${sx(0)},140 ${c} ${sx(copy.x1)},140" fill="#4f6b4a" opacity=".45"/>
    <polyline points="${c}" fill="none" stroke="#8fd07a" stroke-width="3" shape-rendering="crispEdges"/>
    <polyline points="${line(target)}" fill="none" stroke="#e0a51c" stroke-width="3" shape-rendering="crispEdges" stroke-dasharray="7 4"/>`;
}

function advice({ match, notches }) {
  const worst = notches.reduce((w, n, i) => (n.score < notches[w].score ? i : w), 0);
  const n = notches[worst];
  const name = `Notch ${worst + 1} from the head`;
  if (match >= 97) return 'Every notch is spot on.';
  if (n.depthError > 0.1) return `${name} isn’t deep enough.`;
  if (n.depthError < -0.1) return `${name} is filed too deep.`;
  return `${name} is a little out of place or the wrong width.`;
}

// Right after a long rub on the canvas, mobile Chromium can deliver a touch on a button without ever
// sending its click. If none follows the touch, press the button ourselves.
let touched = null, pending = 0;
addEventListener('pointerdown', (e) => { touched = e.pointerType === 'mouse' ? null : e.target.closest?.('button'); }, true);
addEventListener('pointercancel', () => { touched = null; }, true);
addEventListener('click', () => clearTimeout(pending), true);
addEventListener('pointerup', (e) => {
  const b = touched;
  touched = null;
  if (!b || e.target.closest?.('button') !== b) return;
  clearTimeout(pending);
  pending = setTimeout(() => { if (b.isConnected && !b.disabled) b.click(); }, 90);
}, true);
