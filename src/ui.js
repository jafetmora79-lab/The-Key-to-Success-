// DOM overlay: task card, buttons, result ticket.
import { KEY_TYPES, FINISHES } from './keytypes.js';
import { headOutline } from './keys.js';
const $ = (id) => document.getElementById(id);

export const ui = {
  money: 0,
  task(title, text) {
    $('hud').hidden = false;
    $('task-title').textContent = title;
    $('task-text').textContent = text;
  },
  // buttons: [{label, kind, disabled, onClick}] -> element list
  actions(buttons = []) {
    $('actions').replaceChildren(...buttons.map((b) => {
      const el = document.createElement('button');
      el.textContent = b.label;
      el.className = b.kind || 'primary';
      el.disabled = !!b.disabled;
      el.onclick = b.onClick;
      return el;
    }));
    return [...$('actions').children];
  },
  toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  },
  setMoney(v) { this.money = v; $('money').textContent = `$${Math.round(v)}`; },
  setHeat(n) { const h = $('heat'); [...h.children].forEach((e, i) => e.classList.toggle('on', i < n)); h.setAttribute('aria-label', `Heat ${n} of 5`); },
  // A page held up to read. buttons: [{ id, label, kind }] -> the one chosen
  note(title, text, buttons = [{ id: 'ok', label: 'Put it down' }]) {
    $('n-title').textContent = title; $('n-text').textContent = text; $('note').hidden = false;
    return new Promise((done) => { $('n-row').replaceChildren(...buttons.map((b) => { const e = document.createElement('button'); e.textContent = b.label; e.className = b.kind || 'primary'; e.onclick = () => { $('note').hidden = true; done(b.id); }; return e; })); $('n-row').lastElementChild.focus({ preventScroll: true }); });
  },
  slip(order) {
    $('slip').hidden = !order;
    if (!order) return;
    $('slip').classList.toggle('rush', !!order.rush);
    $('slip-no').textContent = `JOB ${String(order.no || 1).padStart(3, '0')}`;
    const type = KEY_TYPES.find((t) => t.id === order.family);
    $('slip-pic').innerHTML = type ? keyIcon(type, `#${FINISHES[type.finish].color.toString(16)}`) : '';
    $('slip-name').textContent = order.name;
    const bits = [];
    if (order.copies > 1) bits.push(`Copy ${Math.min(order.copies, (order.now || 0) + 1)} of ${order.copies}`);
    if (order.needs?.match) bits.push(`${order.needs.match}% match or better`);
    if (order.needs?.finish) bits.push('Smooth finish');
    bits.push(`$${order.price}${order.copies > 1 ? ' each' : ''}`);
    $('slip-info').textContent = bits.join(', ');
    $('slip-time').textContent = '';
  },
  clock(order, seconds) {
    const left = Math.ceil(order.rush - seconds), t = left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Running late';
    if ($('slip-time').textContent !== t) $('slip-time').textContent = t;
  },
  // files: [{id, name}] to switch between
  chips(files = [], current, pick) {
    $('chips').replaceChildren(...(files.length > 1 ? files : []).map((f) => {
      const el = document.createElement('button');
      el.textContent = f.name;
      if (f.role) { const r = document.createElement('small'); r.textContent = f.role; el.append(r); }
      el.setAttribute('role', 'radio');
      el.setAttribute('aria-checked', f.id === current);
      el.onclick = () => { pick(f.id); this.chips(files, f.id, pick); };
      return el;
    }));
    $('chips').querySelector('[aria-checked="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  },
  readout(text) { $('readout').hidden = !text; if (text && $('readout').textContent !== text) $('readout').textContent = text; },

  result({ target, copy, score, pay, order, news }) {
    $('r-title').textContent = pay.title;
    $('r-match').textContent = `${pay.points} points of 100${order.copies > 1 ? `, average of ${order.copies} copies` : ''}`;
    $('r-plot').innerHTML = plot(target, copy);
    $('r-tip').textContent = pay.graded[pay.worst].parts[0].of === 0 ? 'The blank was the wrong shape. Compare the head, the hole and the groove.' : advice(score);
    const cells = (list) => list.flatMap(([tag, text, cls]) => { const el = document.createElement(tag); el.textContent = text; if (cls) el.className = cls; return el; });
    $('r-parts').replaceChildren(...cells(pay.graded[pay.worst].parts.flatMap((p) => [['dt', p.label], ['dd', p.note], ['dd', p.of ? `${p.got}/${p.of}` : '', 'n']])));
    const rows = [[order.copies > 1 ? `${order.copies} keys` : 'Key cut', `$${pay.price}`]];
    if (pay.tip) rows.push(['Tip', `$${pay.tip}`]);
    if (pay.rush) rows.push(['Rush bonus', `$${pay.rush}`]);
    for (const n of pay.notes) rows.push([n, '']);
    rows.push(['Reputation', pay.rep > 0 ? `+${pay.rep}` : pay.rep < 0 ? `−${-pay.rep}` : 'no change']);
    $('r-pay').replaceChildren(...cells([...rows.flatMap(([k, v]) => [['dt', k], ['dd', v]]), ['dt', 'Total', 'total'], ['dd', `$${pay.total}`, 'total']]));
    $('r-news').textContent = news || '';
    $('result').hidden = false;
    $('result').scrollTop = 0;
    $('again').focus({ preventScroll: true });
    return new Promise((done) => ($('again').onclick = () => { $('result').hidden = true; done(); }));
  },

};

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
