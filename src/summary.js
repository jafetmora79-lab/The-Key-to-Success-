// The page at the end of a night: the ledger, what you learned, and what opened up. Drawn line by line; any press finishes it.
import { HEADINGS } from './economy.js';
import { LEVELS, levelAt, levelName } from './levels.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)');
const money = (v, sign = false) => `${v < 0 ? '-' : sign ? '+' : ''}$${Math.abs(Math.round(v)).toLocaleString('en-US')}`;
const two = (n) => String(n).padStart(2, '0');

// page: what endNight returned. xp: experience now.
export function showSummary(page, xp) {
  const root = $('summary'), rows = $('s-rows'), foot = $('s-foot'), steps = [];
  $('s-title').textContent = `Night ${two(page.night)} complete`;
  rows.replaceChildren(); foot.replaceChildren(); root.hidden = false; document.body.classList.add('at-summary');
  const row = (label, value, cls = '') => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = label; b.textContent = value; a.className = b.className = cls; rows.append(a, b); return b; };
  const block = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; foot.append(d); return d; };
  const count = (el, to, sign, secs) => ({ el, to, sign, secs });
  // Each step appends its line, then may return something to count up
  steps.push(() => { row('Commissions completed', page.done); });
  for (const [k, name] of Object.entries(HEADINGS)) if (page.books[k]) steps.push(() => count(row(name, '', page.books[k] < 0 ? 'out' : 'in'), page.books[k], false, 0.28));
  steps.push(() => count(row('Net profit', '', `total ${page.net < 0 ? 'out' : ''}`), page.net, false, 0.7));
  steps.push(() => { row('Reputation', `${page.rep < 0 ? '' : '+'}${page.rep}`); });
  steps.push(() => {
    row('Workshop XP', `+${page.xp}`);
    const d = block('s-level', '<span></span><span class="bar"><i></i></span><b></b>'), n = levelAt(xp), a = LEVELS[n - 1].xp, b = LEVELS[n]?.xp ?? xp, from = page.to > page.from ? 0 : Math.max(0, (xp - page.xp - a) / (b - a || 1)), i = d.querySelector('i');
    d.firstChild.textContent = page.to > page.from ? `Workshop level ${page.from} to ${page.to}` : `Workshop level ${n}`; d.lastChild.textContent = levelName(n);
    i.style.transition = 'none'; i.style.width = `${from * 100}%`; void i.offsetWidth; i.style.transition = ''; i.style.width = `${Math.min(1, (xp - a) / (b - a || 1)) * 100}%`;
    if (page.to > page.from) { d.classList.add('up'); sfx.level(); }
  });
  const list = (title, text, cls) => () => { const d = block(`s-box ${cls}`, '<span class="tag"></span><p></p>'); d.firstChild.textContent = title; d.lastChild.textContent = text; sfx.clunk(); };
  if (page.lost.length) steps.push(list('Not finished in time', page.lost.join(', '), 'bad'));
  if (page.unlocked.length) steps.push(list(page.unlocked.length > 1 ? 'New unlocks' : 'New unlock', page.unlocked.join(', '), 'new'));
  if (page.next) steps.push(list('Next unlock', `${page.next.name}. Needs workshop level ${page.next.level}${page.next.price ? `, then ${money(page.next.price)}` : ''}.`, ''));
  return new Promise((done) => {
    let i = 0, fast = still.matches, counting = null, t0 = 0, timer = null, over = false;
    const settle = () => { if (counting) { counting.el.textContent = money(counting.to); counting = null; } };
    const next = () => {
      clearTimeout(timer); settle();
      if (i >= steps.length) { over = true; $('s-skip').hidden = true; $('s-go').hidden = false; $('s-go').focus({ preventScroll: true }); return; }
      counting = steps[i++]() || null; if (!fast) sfx.tap(); rows.parentElement.scrollTop = 1e5;
      if (fast) return next();
      if (counting) { t0 = performance.now(); requestAnimationFrame(roll); } else timer = setTimeout(next, 260);
    };
    const roll = (now) => { if (!counting) return; const k = Math.min(1, (now - t0) / 1000 / counting.secs); counting.el.textContent = money(Math.round(counting.to * k)); if (k < 1) requestAnimationFrame(roll); else { if (counting.secs > 0.5) sfx.cash(); timer = setTimeout(next, 130); } };
    $('s-go').hidden = true; $('s-skip').hidden = false;
    $('s-skip').onclick = () => { if (!over) { fast = true; next(); } };
    $('s-go').onclick = () => { sfx.click(); root.hidden = true; document.body.classList.remove('at-summary'); done(); };
    timer = setTimeout(next, fast ? 0 : 350);
  });
}
