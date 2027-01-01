// DOM overlay: task card, buttons, speech bubble, result ticket.
import { CATALOG, TIERS, PACK, LEVELS, levelOf } from './economy.js';
import { KEY_TYPES, FINISHES } from './keytypes.js';
import { headOutline } from './keys.js';
const $ = (id) => document.getElementById(id);

export const ui = {
  money: 0,
  task(step, title, text) {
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
  slip(order) {
    $('slip').hidden = !order;
    if (!order) return;
    $('slip').classList.toggle('rush', !!order.rush);
    $('slip-no').textContent = `Order ${String(order.no || 1).padStart(2, '0')}`;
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
      el.setAttribute('role', 'radio');
      el.setAttribute('aria-checked', f.id === current);
      el.onclick = () => { pick(f.id); this.chips(files, f.id, pick); };
      return el;
    }));
  },
  readout(text) { $('readout').hidden = !text; if (text && $('readout').textContent !== text) $('readout').textContent = text; },

  say(text) {
    const b = $('bubble');
    b.hidden = !text;
    clearInterval(this.typing);
    this.talking = false;
    if (!text) return;
    const span = b.firstElementChild;
    // Lay the whole line out at once so the bubble does not resize while it types.
    span.textContent = text;
    const w = b.offsetWidth;
    b.style.minWidth = `${w}px`;
    b.style.minHeight = '';
    b.style.minHeight = `${b.offsetHeight}px`;
    let n = 0;
    this.talking = true;
    this.typing = setInterval(() => {
      n += 2;
      span.textContent = text.slice(0, n);
      if (n % 6 === 0) this.onSpeak?.();
      if (n >= text.length) { clearInterval(this.typing); this.talking = false; }
    }, 40);
    b.style.minWidth = '0px';
    b.style.width = `${w}px`;
    setTimeout(() => (b.style.width = 'auto'), 0);
    b.style.minWidth = `${w}px`;
  },
  placeBubble(x, y) {
    const b = $('bubble');
    if (b.hidden) return;
    const w = b.offsetWidth, h = b.offsetHeight;
    const left = Math.max(10, Math.min(innerWidth - w - 10, x - 30));
    const top = Math.max(10, y - h - 20);
    b.style.transform = `translate(${left}px, ${top}px)`;
  },

  result({ target, copy, score, pay, order, news, onCatalog }) {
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
    $('r-catalog').onclick = onCatalog;
    return new Promise((done) => ($('again').onclick = () => { $('result').hidden = true; done(); }));
  },

  // actions: { buyTool, buyFamily, restock } return true when the sale went through
  catalog(state, actions, tab = 'tools') {
    const level = levelOf(state.rep), next = LEVELS[level + 1];
    $('c-money').textContent = `$${state.money}`;
    $('c-rep').textContent = `Reputation level ${level + 1}${next ? `, ${next - state.rep} more to reach level ${level + 2}` : ''}. Better work brings better-paid orders.`;
    for (const b of $('c-tabs').children) { b.setAttribute('aria-selected', b.dataset.tab === tab); b.onclick = () => this.catalog(state, actions, b.dataset.tab); }
    const list = $('c-list'), keep = list.dataset.tab === tab ? list.scrollTop : 0;
    list.dataset.tab = tab;
    list.replaceChildren();
    const item = ({ name, text, price, have, pic, label, lock, act }) => {
      const row = document.createElement('div');
      row.className = pic ? 'item pic' : 'item';
      if (pic) row.innerHTML = pic;
      const info = document.createElement('div'), h = document.createElement('strong'), p = document.createElement('p');
      h.textContent = name; p.textContent = text; info.append(h, p); row.append(info);
      if (have || lock) { const s = document.createElement('span'); s.className = 'have'; s.textContent = have || lock; row.append(s); } else {
        const b = document.createElement('button');
        b.textContent = label || `$${price}`;
        b.setAttribute('aria-label', `Buy ${name} for $${price}`);
        b.disabled = state.money < price;
        b.onclick = () => { if (act()) this.catalog(state, actions, tab); };
        row.append(b);
      }
      list.append(row);
    };
    const heading = (t) => { const h = document.createElement('h3'); h.textContent = t; list.append(h); };
    if (tab === 'tools') {
      for (const t of [1, 2, 3]) { heading(TIERS[t]); for (const i of CATALOG.filter((c) => c.tier === t)) item({ ...i, have: state.tools.includes(i.id) && 'On bench', act: () => actions.buyTool(i.id) }); }
    } else {
      heading('On your wall');
      for (const t of KEY_TYPES.filter((k) => state.families.includes(k.id))) item({ name: `${t.name} ${t.code}`, text: `${state.stock[t.id] || 0} left`, price: PACK.price, label: `+${PACK.size} for $${PACK.price}`, pic: keyIcon(t), act: () => actions.restock(t.id) });
      const more = KEY_TYPES.filter((k) => !state.families.includes(k.id));
      if (more.length) heading('New lines');
      for (const t of more) item({ name: `${t.name} ${t.code}`, text: `New customers will ask for it. Comes with ${PACK.size} blanks.`, price: t.price, pic: keyIcon(t), lock: level < t.level && `Level ${t.level + 1}`, act: () => actions.buyFamily(t.id) });
    }
    list.scrollTop = keep;
    $('catalog').hidden = false;
  },
};

// Flat silhouette for the catalog page
const icons = new Map();
function keyIcon(type, fill = '#8a6a3a') {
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
  return `<polygon points="${sx(0)},140 ${c} ${sx(copy.x1)},140" fill="#22665b" opacity=".25"/>
    <polyline points="${c}" fill="none" stroke="#22665b" stroke-width="3.5" stroke-linejoin="round"/>
    <polyline points="${line(target)}" fill="none" stroke="#a3282c" stroke-width="3.5" stroke-linejoin="round" stroke-dasharray="7 4"/>`;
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
