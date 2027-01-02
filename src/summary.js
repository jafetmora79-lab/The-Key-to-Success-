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
  const line = (label, value) => steps.push(() => { row(label, value); }), head = (text) => steps.push(() => { const d = document.createElement('dt'); d.className = 'sec'; d.textContent = text; rows.append(d); });
  const cash = (label, n, cls = '', secs = 0.28) => steps.push(() => count(row(label, '', cls || (n < 0 ? 'out' : 'in')), n, false, secs)), { gross = 0, costs = 0, profit = page.net, tools = 0 } = page;
  // Each step appends its line, then may return something to count up
  const shift = Math.round((page.worked / page.length) * 32) * 15, mins = page.worked / 60, many = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;
  head('The work');
  line('Working time', `${Math.floor(shift / 60)} h ${two(shift % 60)} min`);
  line('Commissions completed', `${page.done}${page.done && mins > 1 ? `, ${(page.done / mins).toFixed(1)} a minute` : ''}`);
  if (page.keys) line('Keys by hand', `${page.keys}, about ${page.each} s each`);
  if (page.auto) line('Keys by machine', `${page.auto}${page.machines?.keys ? `, ${page.machines.keys} after hours` : ''}`);
  if (page.boxes) line('Containers opened', page.boxes);
  head('The money');
  for (const k of ['work', 'auto', 'salvage', 'other']) if (page.books[k]) cash(HEADINGS[k], page.books[k]);
  if (costs) cash('Gross income', gross, 'sub');
  for (const k of ['materials', 'crates', 'fees', 'rent']) if (page.books[k]) cash(HEADINGS[k], page.books[k]);
  cash('Net profit', profit, `total ${profit < 0 ? 'out' : ''}`, 0.7);
  if (page.last !== null && page.last !== undefined) steps.push(() => { const d = profit - page.last; row('The night before', `${money(page.last)} (${money(d, true)})`); });
  if (profit > 0 && page.night > 1 && page.best !== undefined) steps.push(() => { if (profit > page.best) { const b = row('Best night so far', 'This one'); b.classList.add('best'); sfx.stamp(); } else row('Best night so far', money(page.best)); });
  if (tools) { cash('Equipment, yours to keep', -tools, 'kept'); }
  if (tools) cash('Change in cash', page.net, page.net < 0 ? 'out' : 'in');
  head('The workshop');
  steps.push(() => { row('Reputation', `${page.rep < 0 ? '' : '+'}${page.rep}`); });
  steps.push(() => {
    row('Workshop XP', `+${page.xp}`);
    const d = block('s-level', '<span></span><span class="bar"><i></i></span><b></b>'), n = levelAt(xp), a = LEVELS[n - 1].xp, b = LEVELS[n]?.xp ?? xp, from = page.to > page.from ? 0 : Math.max(0, (xp - page.xp - a) / (b - a || 1)), i = d.querySelector('i');
    d.firstChild.textContent = page.to > page.from ? `Workshop level ${page.from} to ${page.to}` : `Workshop level ${n}`; d.lastChild.textContent = levelName(n);
    i.style.transition = 'none'; i.style.width = `${from * 100}%`; void i.offsetWidth; i.style.transition = ''; i.style.width = `${Math.min(1, (xp - a) / (b - a || 1)) * 100}%`;
    if (page.to > page.from) { d.classList.add('up'); sfx.level(); }
  });
  if (gross && page.books.auto > 0) line('The machines brought in', `${Math.round(page.books.auto / gross * 100)}% of it`);
  const list = (title, text, cls) => () => { const d = block(`s-box ${cls}`, '<span class="tag"></span><p></p>'); d.firstChild.textContent = title; d.lastChild.textContent = text; sfx.clunk(); };
  if (page.miles?.length) steps.push(list('Milestone', `Your first ${money(page.miles.at(-1))}, in everything you have ever earned.`, 'new'));
  const aims = (page.aims || []).filter((a) => a.done); if (aims.length) steps.push(list(aims.length > 1 ? 'Tonight’s aims' : 'Tonight’s aim', aims.map((a) => `${a.text}. ${a.prize}.`).join(' '), 'new'));
  if (page.lost.length) steps.push(list('Not finished in time', page.lost.join(', '), 'bad'));
  if (page.unlocked.length) steps.push(list(page.unlocked.length > 1 ? 'New unlocks' : 'New unlock', page.unlocked.join(', '), 'new'));
  if (page.next) steps.push(list('Next unlock', `${page.next.name}. Needs workshop level ${page.next.level}${page.next.price ? `, then ${money(page.next.price)}` : ''}.`, ''));
  if (page.buy) steps.push(list('Next purchase', page.buy, ''));
  if (page.vault) steps.push(() => { const v = page.vault, d = block('s-level s-vault', '<span>The Black Vault</span><span class="bar"><i></i></span><b></b>'); d.lastChild.textContent = `${money(page.cash)} of ${money(v.price)}, ${v.marks} of 5 marks`; d.querySelector('i').style.width = `${Math.min(1, page.cash / v.price) * 100}%`; });
  return new Promise((done) => {
    let i = 0, fast = still.matches, counting = null, t0 = 0, timer = null, over = false;
    const settle = () => { if (counting) { counting.el.textContent = money(counting.to); counting = null; } };
    const next = () => {
      clearTimeout(timer); settle();
      if (i >= steps.length) { over = true; $('s-skip').hidden = true; $('s-go').hidden = false; $('s-go').focus({ preventScroll: true }); return; }
      counting = steps[i++]() || null; if (!fast) sfx.tap(); rows.parentElement.scrollTop = 1e5;
      if (fast) return next();
      if (counting) { t0 = performance.now(); requestAnimationFrame(roll); } else timer = setTimeout(next, 170);
    };
    const roll = (now) => { if (!counting) return; const k = Math.min(1, (now - t0) / 1000 / counting.secs); counting.el.textContent = money(Math.round(counting.to * k)); if (k < 1) requestAnimationFrame(roll); else { if (counting.secs > 0.5) sfx.cash(); timer = setTimeout(next, 130); } };
    $('s-go').hidden = true; $('s-skip').hidden = false;
    $('s-skip').onclick = () => { if (!over) { fast = true; next(); } };
    $('s-go').onclick = () => { sfx.click(); root.hidden = true; document.body.classList.remove('at-summary'); done(); };
    timer = setTimeout(next, fast ? 0 : 350);
  });
}
