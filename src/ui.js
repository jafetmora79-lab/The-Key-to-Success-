// DOM overlay: task card, buttons, speech bubble, result ticket.
import { BLADE } from './profile.js';
const $ = (id) => document.getElementById(id);
const STEPS = 6;

export const ui = {
  money: 0,
  task(step, title, text) {
    $('hud').hidden = false;
    $('steps').innerHTML = Array.from({ length: STEPS }, (_, i) => `<li class="${i + 1 < step ? 'done' : i + 1 === step ? 'now' : ''}"></li>`).join('');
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
  setMoney(v) { this.money = v; $('money').textContent = `$${v.toFixed(2)}`; },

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

  result({ target, copy, score, pay }) {
    $('r-title').textContent = pay.title;
    $('r-match').textContent = `${score.match}% match`;
    const sx = (x) => 14 + (x / 10) * 372, sy = (y) => 128 - ((y - 0.4) / 2.9) * 112;
    const line = (p) => {
      const pts = [];
      for (let i = p.index(0.05); i < p.n; i++) pts.push(`${sx(p.xAt(i)).toFixed(1)},${sy(p.h[i]).toFixed(1)}`);
      return pts.join(' ');
    };
    const c = line(copy);
    $('r-plot').innerHTML = `
      <polygon points="${sx(0)},140 ${c} ${sx(BLADE.x1)},140" fill="#22665b" opacity=".25"/>
      <polyline points="${c}" fill="none" stroke="#22665b" stroke-width="3.5" stroke-linejoin="round"/>
      <polyline points="${line(target)}" fill="none" stroke="#a3282c" stroke-width="3.5" stroke-linejoin="round" stroke-dasharray="7 4"/>`;
    $('r-tip').textContent = advice(score);
    const rows = [['Key cut', pay.price]];
    if (pay.tip) rows.push(['Tip', pay.tip]);
    if (pay.waste) rows.push(['Wrong blanks', -pay.waste]);
    const fmt = (v) => `${v < 0 ? '−' : ''}$${Math.abs(v).toFixed(2)}`;
    $('r-pay').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${fmt(v)}</dd>`).join('') +
      `<dt class="total">Total</dt><dd class="total">${fmt(pay.total)}</dd>`;
    $('result').hidden = false;
    $('again').focus({ preventScroll: true });
    return new Promise((done) => ($('again').onclick = () => { $('result').hidden = true; done(); }));
  },
};

function advice({ match, notches }) {
  const worst = notches.reduce((w, n, i) => (n.score < notches[w].score ? i : w), 0);
  const n = notches[worst];
  const name = `Notch ${worst + 1} from the head`;
  if (match >= 97) return 'Every notch is spot on.';
  if (n.depthError > 0.1) return `${name} isn’t deep enough.`;
  if (n.depthError < -0.1) return `${name} is filed too deep.`;
  return `${name} is a little out of place or the wrong width.`;
}
