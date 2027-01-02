// The programs on the computer. Each: { id, name, icon, when(state), badge(state), split, page(element, os) }.
import { CATALOG, owns, pending, packOf, canStock, stockNeed, FILE_NAMES, HEADINGS, net } from './economy.js';
import { KEY_TYPES, typeById } from './keytypes.js';
import { CLIENTS, senderOf, portrait, clientById } from './clients.js';
import { storyById } from './story.js';
import * as jobs from './jobs.js';
import { storePic, toolPic } from './art.js';
import { keyIcon, dollars } from './ui.js';
import { icon } from './icons.js';
import * as shelves from './collection.js';
import * as vault from './vault.js';
import * as line from './line.js';
import * as market from './market.js';
import * as pace from './pace.js';
import * as aims from './aims.js';
import { productById, BENCH } from './tech.js';
import { thingById, boxById, DROP, RARITY, CATS } from './items.js';
import { el, btn, facts, item } from './os.js';
import { workshop } from './store.js';
import { sfx } from './audio.js';

export const BOXES = { jewelry: 'jewelry box', cashbox: 'metal cash box', briefcase: 'leather briefcase', chest: 'wooden chest', suitcase: 'hard-shell suitcase', case: 'equipment case', safe: 'metal safe', puzzle: 'puzzle box' };
const face = (id) => { const src = portrait(clientById(id)); return src ? el('img', { src, alt: '', width: 136, height: 136 }) : el('span', { html: icon('mail', 44) }); };
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const h = (p, t) => p.append(el('h4', { textContent: t }));
const say = (p, t, cls = '') => p.append(el('p', { textContent: t, className: cls }));
const STATUS = { coming: 'on its way to you', slot: 'in the basket by the door', bench: 'on your bench', visiting: 'somebody is at the door', left: 'left inside your door', table: 'on the side table', line: 'on the production line', tray: 'finished, in the out tray' };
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
    rows.push(['Payment', dollars(j.price * j.copies), 'good'], ['Takes', `${cap(pace.say(pace.jobSeconds(s, j)))}${!line.suits(s, j) ? ', or the line can do it' : ''}`], ['Work', j.box ? `Open a ${BOXES[j.box]}` : j.copies > 1 ? `${j.copies} copies` : '1 copy']);
    const n = needsText(j); if (n) rows.push(['Terms', n]);
    if (j.box) { rows.push(['Arrives', j.large ? 'Carried up and left inside your door' : 'In person, at the hatch']); if (e.box.preserve) rows.push(['Condition', 'To be opened without damage']); if (e.box.clue) rows.push(['Note', e.box.clue]); }
    rows.push(['Due', jobs.active(s).includes(j) ? dueText(s, j) : j.rush ? 'Tonight' : j.ref ? 'Within three nights' : 'By tomorrow night']);
    if (j.heat) rows.push(['Risk', 'Taking this on raises heat by 1', 'warn']);
  }
  if (m.cash) rows.push([m.cash > 0 ? 'Received' : 'Paid', dollars(Math.abs(m.cash))]);
  if (rows.length) L.append(facts(rows));
  const wide = 'grid-column:1/-1;margin-top:10px';
  if (j?.status === 'offered') {
    const full = jobs.inHand(s).length >= jobs.slots(s), two = j.box && jobs.active(s).some((x) => x.box);
    row.append(btn('Accept', () => { if (os.hooks.accept(j.no)) os.draw(); }, 'go', { disabled: full || two, 'data-f': 'yes' }), btn('Decline', () => { os.hooks.decline(j.no); m.gone = true; os.at.mail = null; os.draw(); }));
    if (full || two) L.append(el('p', { className: 'warn', style: wide, textContent: two ? 'One locked object at a time. There is only one side table.' : `You have ${jobs.slots(s)} job${jobs.slots(s) > 1 ? 's' : ''} in hand, which is all you have room for. Finish one first.` }));
  } else if (j) L.append(el('p', { style: wide, className: 'dimmed', textContent: j.status === 'done' ? 'Job done.' : j.status === 'declined' ? 'Turned down.' : `Accepted: ${STATUS[j.status]}.` }));
  if (e?.ask && !m.answered) e.ask.forEach((a, i) => { const hints = [a.cash && dollars(-a.cash), a.heat && `heat ${a.heat > 0 ? '+' : ''}${a.heat}`].filter(Boolean).join(', '); row.append(btn(`${a.label}${hints ? ` (${hints})` : ''}`, () => { if (os.hooks.answer(m.id, i)) os.draw(); }, '', { disabled: !!a.cash && s.money < -a.cash })); });
  if (m.answered) L.append(el('p', { style: wide, className: 'dimmed', textContent: `You answered: ${m.answered}` }));
  if (!j || ['done', 'declined'].includes(j.status)) if (!e?.ask || m.answered) row.append(btn('Archive', () => { m.gone = true; os.at.mail = null; sfx.key(); os.hooks.read(); os.draw(); }));
  row.append(btn('All messages', () => { os.at.mail = null; os.draw(); }, 'os-back'));
  L.append(row); pane.append(L);
}
function inHand(p, os) {
  const s = os.state, list = jobs.active(s), mine = jobs.inHand(s).length;
  h(p, `In hand: ${mine} of ${jobs.slots(s)}${list.length > mine ? `, and ${list.length - mine} with the machines` : ''}`);
  for (const j of list) item(os, p, { name: `${String(j.no).padStart(3, '0')}  ${j.name}`, text: [`${clientById(j.client).name}, ${STATUS[j.status]}`, dueText(s, j), j.copies > 1 && `${j.made.length} of ${j.copies} cut`, needsText(j)].filter(Boolean).join('. '), state: dollars(j.price * j.copies) });
  if (!list.length) say(p, 'Nothing accepted.', 'dimmed');
}
// The job board: pinned notes, one page each
const stars = { Easy: 1, Moderate: 2, Hard: 3, Expert: 4 };
const repOf = (j) => (j.box ? '+4' : `+2, or +3 if it’s perfect${j.copies > 2 ? ', and 1 for the size' : ''}`);
function board(p, os) {
  const s = os.state, j = os.at.board && jobs.jobOf(s, os.at.board), open = jobs.offers(s), full = jobs.inHand(s).length >= jobs.slots(s), pay = (x) => x.price * x.copies;
  if (j?.status === 'offered') {
    const m = s.mail.find((x) => x.job === j.no), c = clientById(j.client), t = pace.jobSeconds(s, j), why = line.suits(s, j), two = j.box && jobs.active(s).some((x) => x.box), have = s.stock[j.family] || 0, tech = j.tech && productById(j.tech), short = have < j.copies;
    p.append(el('div', { className: 'letter' }, face(j.client), el('div', {}, el('h2', { textContent: j.name }), el('p', { textContent: `From ${c.name}` }), c.role && el('p', { className: 'dimmed', textContent: c.role })), el('p', { className: 'body', textContent: j.note || m?.body || '' })));
    if (full || two) say(p, two ? 'One locked object at a time. There is only one side table.' : `You have ${jobs.slots(s)} job${jobs.slots(s) > 1 ? 's' : ''} in hand, which is all you have room for. Finish one first.`, 'warn');
    p.append(el('div', { className: 'os-row' }, btn('Accept', () => { if (os.hooks.accept(j.no)) { os.at.board = null; os.draw(); } }, 'go', { disabled: full || two, 'data-f': 'yes' }), !why && btn(line.waitingRoom(s) < 1 ? 'The line is full' : 'Accept, straight to the line', () => { if (os.hooks.toLine(j.no)) { os.at.board = null; os.draw(); } }, 'go', { disabled: line.waitingRoom(s) < 1, 'data-f': 'auto' }), btn('Turn it down', () => { os.hooks.decline(j.no); os.at.board = null; os.draw(); }), btn('The board', () => os.goBack())));
    p.append(facts([['Payment', dollars(pay(j)), 'good'], ['Your time', `${cap(pace.say(t))} by hand, as you’re equipped`], ['Worth', `${dollars(pay(j) / t * 60)} a minute`], line.has(s) && ['Automation', why ? `No. ${why}` : `Yes: ${Math.round(pace.lineSeconds(s, j))} seconds of machine time, none of yours`, why ? '' : 'good'],
      ['Work', j.box ? `Open a ${BOXES[j.box]}` : tech ? tech.text : j.copies > 1 ? `${j.copies} copies` : '1 copy'], needsText(j) && ['Terms', needsText(j)], ['Difficulty', pace.difficulty(j)], ['Equipment', tech ? CATALOG.find((x) => x.id === BENCH[tech.bench]).name : j.box ? 'The side table' : 'Whatever you file with'],
      !j.box && (!tech || tech.blade) && ['Blanks', `${j.copies} ${typeById(j.family).name}. ${have} on the rack`, short ? 'warn' : ''], ['Reputation', repOf(j)], ['Heat', j.heat ? 'Goes up by 1' : 'None', j.heat ? 'warn' : ''], ['Due', `${j.rush ? 'Tonight' : j.ref ? 'Within three nights' : 'By tomorrow night'}. Late costs the job and 1 reputation`]].filter(Boolean)));
    return;
  }
  p.append(el('h2', { textContent: `${open.length} on the board` })); say(p, s.phase === 'prep' ? 'Accepting one starts the night.' : 'As one goes, another is pinned up. What is left goes elsewhere in the morning.', 'dimmed');
  const grid = el('div', { className: 'notes' }, open.map((x) => { const why = line.suits(s, x), t = pace.jobSeconds(s, x), d = stars[pace.difficulty(x)] || 3; return el('button', { type: 'button', className: x.ref ? 'special' : '', 'data-f': `b${x.no}`, onclick: () => os.into(x.no) },
    el('span', { className: 'who', textContent: clientById(x.client).name }), el('b', { textContent: x.name }), el('span', { className: 'price', textContent: dollars(pay(x)) }), el('span', { textContent: `${cap(pace.say(t))}${x.copies > 1 ? `, ${x.copies} copies` : ''}` }), el('span', { className: 'dimmed', textContent: [`${'●'.repeat(d)}${'○'.repeat(4 - d)}`, needsText(x), x.heat && 'heat +1', !why && 'line can do it'].filter(Boolean).join('  ') })); }));
  p.append(grid); const tonight = aims.view(s); if (tonight.length) { h(p, 'Tonight, if you like'); for (const a of tonight) item(os, p, { name: a.text, text: `Worth ${a.prize}.`, state: a.done ? 'Done' : a.late ? 'Counted at six' : a.n > 1 ? `${Math.floor(a.of).toLocaleString('en-US')} / ${a.n.toLocaleString('en-US')}` : 'Not yet' }); }
  if (!open.length) say(p, s.done ? 'Another will be up in a moment.' : 'Nothing yet. Answer your mail first.', 'dimmed');
  inHand(p, os);
}
function supplier(p, os) {
  const s = os.state, pack = packOf(s), way = (kind, id) => pending(s, kind, id) && 'On its way';
  p.append(el('h2', { textContent: 'Ferrow Supply' })); say(p, 'Blanks by the box, brought to your door.', 'dimmed');
  h(p, 'On your rack');
  for (const t of KEY_TYPES.filter((k) => s.families.includes(k.id))) item(os, p, { name: `${t.name} ${t.code}`, text: `${s.stock[t.id] || 0} left`, price: pack.price, label: `${pack.size} for ${dollars(pack.price)}`, state: way('blanks', t.id), pic: keyIcon(t, '#8dffa4'), act: () => os.hooks.order('blanks', t.id) });
  h(p, 'New patterns');
  for (const t of KEY_TYPES.filter((k) => !s.families.includes(k.id))) item(os, p, { name: `${t.name} ${t.code}`, text: 'Comes with 24 blanks. New clients use it.', price: t.price, state: way('family', t.id), need: !canStock(s, t) && stockNeed(t), pic: keyIcon(t, '#2b9a48'), act: () => os.hooks.order('family', t.id) });
}
// ---- BlindBid
function lot000(p, os) {
  const s = os.state, v = vault.price(s);
  p.append(el('div', { className: 'lot' }, el('img', { alt: '', src: os.hooks.vault() }), el('div', {}, el('h2', { textContent: 'The Black Vault' }), el('p', { className: 'dimmed', textContent: 'Lot 000. From the workshop of Anselm Vey, locksmith, missing.' }), el('p', { textContent: 'No maker, no number, no visible way in. Somebody has tried a drill, and lost the drill.', style: 'margin-top:8px' }))));
  p.append(facts([['Listed at', dollars(vault.PRICE)], ...vault.MARKS.filter((m) => vault.hasMark(s, m)).map((m) => [`${m.name}: ${m.text.toLowerCase()}`, dollars(-vault.CLAIM)]), ['Price to you', dollars(v), 'good']]));
  if (s.vault) { say(p, s.flags.end ? 'Sold. Opened. It is in your back room with the door ajar.' : 'Sold, to you. It is standing in your back room.', 'good'); return; }
  h(p, 'The estate asks for'); for (const n of vault.needs(s)) item(os, p, { name: n.text, state: n.ok ? 'Yes' : 'Not yet' });
  h(p, 'Vey’s marks'); say(p, 'He put five marks on five things and gave them to five people. Each one proves a claim, and takes $170,000 off the price.', 'dimmed');
  for (const m of vault.MARKS) item(os, p, vault.hasMark(s, m) ? { name: m.name, text: `${m.text}.`, state: 'Found' } : { name: 'Not found yet', text: 'Somebody you work for has it. They will write.' });
  p.append(el('div', { className: 'os-row' }, btn(vault.ready(s) ? `Purchase for ${dollars(v)}` : 'Not for you, yet', () => { if (os.hooks.buyVault()) os.draw(); }, 'go', { disabled: !vault.ready(s) || s.money < v, 'data-f': 'buy' }), btn('All listings', () => os.goBack())));
  if (vault.ready(s) && s.money < v) say(p, `You are ${dollars(v - s.money)} short.`, 'warn');
}
// ---- the collection
function collection(p, os) {
  const s = os.state, all = shelves.SETS.reduce((n, c) => n + c.items.length, 0);
  p.append(el('h2', { textContent: `On show: ${shelves.total(s)} of ${all}` }));
  if (os.say) { say(p, os.say, 'good'); os.say = ''; } else say(p, owns(s, 'display') ? 'Half a shelf earns a little. A full one earns a name.' : 'Anything worth keeping needs somewhere to stand. The display cabinet is under Workshop.', 'dimmed');
  if (owns(s, 'display')) p.append(el('div', { className: 'os-row' }, btn('Look at the cabinet', () => os.hooks.cabinet(), 'go', { 'data-f': 'look' })));
  for (const c of shelves.SETS) {
    const made = c.id === 'made', n = shelves.count(s, c), full = n === c.items.length, half = Math.ceil(c.items.length / 2); h(p, `${c.name}, ${n} of ${c.items.length}`);
    p.append(el('p', { className: 'dimmed', textContent: full ? 'Complete.' : !shelves.shelfOpen(s, c.id) ? `Needs the ${shelves.LARGE.includes(c.id) ? 'second display case' : 'display cabinet'}.` : s.flags[`set:${c.id}:half`] ? `All ${c.items.length}: ${dollars(c.cash * 4)}` : `${half} on show: ${dollars(c.cash)}. All ${c.items.length}: ${dollars(c.cash * 4)}` }));
    p.append(el('div', { className: 'lots small' }, c.items.map((id) => {
      const on = s.shown[id], it = !made && s.salvage.find((x) => x.id === id && shelves.canShow(s, x)), known = on || (made ? false : s.found[id]), name = made ? shelves.madeName(id) : thingById(id).name;
      return el('button', { type: 'button', className: on ? 'on' : known ? '' : 'unknown', disabled: made || !(on || it), 'data-f': `c${id}`, onclick: () => { if (on) { os.hooks.salvage(() => shelves.takeBack(s, id)); os.draw(); return; } const r = os.hooks.salvage(() => shelves.show(s, it.uid), 'clink'); if (r?.cash) os.say = `${c.name}: ${r.full ? 'complete' : 'half a shelf'}. A collector sends ${dollars(r.cash)}.`; os.draw(); } },
        el('img', { alt: '', src: made ? os.hooks.made(id) : os.hooks.thing(id) }), el('span', { className: 'nm', textContent: known || made ? name : 'Not found yet' }), el('span', { className: 'dimmed', textContent: on ? (made ? 'On show' : 'On show. Take back') : it ? 'Put on show' : made ? 'Make a perfect one' : known ? 'Found once' : '' }));
    })));
  }
}
function mysteryDrop(p, os) {
  const s = os.state, why = market.dropBlocked(s), coming = s.crates.filter((x) => x.kind === DROP.id).length, pc = (x) => `${+(x * 100).toFixed(1)}%`;
  p.append(el('div', { className: 'lot' }, el('img', { alt: '', src: os.hooks.crate(DROP.id) }), el('div', {}, el('h2', { textContent: 'Mystery Drop' }), ...DROP.text.split('\n').map((t) => el('p', { className: 'dimmed', textContent: t })))));
  p.append(facts([['Price', dollars(DROP.cost), 'good'], ['Contents', 'One thing'], ['To open it', 'A knife. There is no lock']]));
  p.append(el('div', { className: 'os-row' }, btn(why || `Buy one for ${dollars(DROP.cost)}`, () => { if (os.hooks.drop()) { os.say = 'Paid. It is on its way to your door.'; os.draw(); } }, 'go', { disabled: !!why || s.money < DROP.cost, 'data-f': 'buy' }), btn('All listings', () => os.goBack())));
  if (os.say) { say(p, os.say, 'good'); os.say = ''; } else if (!why && s.money < DROP.cost) say(p, `You are ${dollars(DROP.cost - s.money)} short.`, 'warn'); else if (coming) say(p, `${coming} of these not opened yet.`, 'dimmed');
  const d = el('details', { className: 'odds' }, el('summary', { textContent: 'What are the chances?', 'data-f': 'odds' })); d.append(facts(market.DROPS.map((b) => [`${b.name}, ${dollars(b.lo)} to ${dollars(b.hi)}`, pc(b.p)]))); d.append(el('p', { className: 'dimmed', textContent: 'The same every time. What you lost or own makes no difference. Most of them are worth less than the price.' })); p.append(d);
}
function blindbid(p, os) {
  if (os.at.blindbid === '000') return lot000(p, os); if (os.at.blindbid === 'drop') return mysteryDrop(p, os);
  const s = os.state, lot = s.market.lots.find((l) => l.no === os.at.blindbid);
  if (lot) {
    const t = boxById(lot.kind), c = market.clues(lot), k = market.riskOf(lot), who = market.sellerById(lot.seller), why = market.lotBlocked(s, lot), cats = Object.keys(t.mix).map((x) => CATS[x].toLowerCase()).join(', ');
    p.append(el('div', { className: 'lot' }, el('img', { alt: '', src: os.hooks.crate(lot.kind) }), el('div', {}, el('h2', { textContent: t.name }), el('p', { className: 'dimmed', textContent: `Lot ${lot.no}. Sold by ${who.name}.` }), el('p', { textContent: t.text, style: 'margin-top:8px' }))));
    p.append(facts([['Price', dollars(lot.price), 'good'], ['Condition', c.cond], ['Origin', c.origin], ['Weight', `${lot.kg} kg`], ['Age', `About ${lot.age} years`], ['May contain', cats], ['Lock', `${pace.hardness(t)}. Opening it takes ${pace.say(pace.boxSeconds(s, lot.kind))}`], ['To open it', t.needs ? CATALOG.find((x) => x.id === t.needs).name : 'Nothing special'], ['Seller', who.say], ['Risk', `${k.level}. ${k.text}`, k.level === 'High' ? 'warn' : '']]));
    p.append(el('div', { className: 'os-row' }, btn(why || `Purchase for ${dollars(lot.price)}`, () => { if (os.hooks.bid(lot.no)) os.draw(); }, 'go', { disabled: !!why || s.money < lot.price, 'data-f': 'buy' }), btn('All listings', () => os.goBack())));
    if (!why && s.money < lot.price) say(p, `You are ${dollars(lot.price - s.money)} short.`, 'warn'); return;
  }
  p.append(el('h2', { textContent: 'BlindBid' })); say(p, 'Abandoned, unclaimed, unopened. No returns. New listings every night.', 'dimmed');
  const grid = el('div', { className: 'lots' }, s.market.lots.map((l) => { const t = boxById(l.kind), why = market.lotBlocked(s, l); return el('button', { type: 'button', className: l.sold ? 'sold' : '', 'data-f': `l${l.no}`, onclick: () => os.into(l.no) }, el('img', { alt: '', src: os.hooks.crate(l.kind) }), el('span', { className: 'nm', textContent: t.name }), el('span', { textContent: l.sold ? 'Sold' : dollars(l.price) }), el('span', { className: 'dimmed', textContent: why && !l.sold ? why : `${market.riskOf(l).level} risk` })); }));
  grid.prepend(el('button', { type: 'button', className: `black${s.vault ? ' sold' : ''}`, 'data-f': 'l000', onclick: () => os.into('000') }, el('img', { alt: '', src: os.hooks.vault() }), el('span', { className: 'nm', textContent: 'The Black Vault' }), el('span', { textContent: s.vault ? 'Yours' : dollars(vault.price(s)) }), el('span', { className: 'dimmed', textContent: 'Lot 000' })));
  grid.prepend(el('button', { type: 'button', className: 'drop', 'data-f': 'ldrop', onclick: () => os.into('drop') }, el('img', { alt: '', src: os.hooks.crate(DROP.id) }), el('span', { className: 'nm', textContent: 'Mystery Drop' }), el('span', { textContent: dollars(DROP.cost) }), el('span', { className: 'dimmed', textContent: 'Always one left' })));
  p.append(grid);
  const mine = s.crates.filter((x) => x.price); if (mine.length) { h(p, 'Yours, unopened'); for (const x of mine) item(os, p, { name: boxById(x.kind).name, text: `Opening it takes ${pace.say(pace.boxSeconds(s, x.kind))}. It will keep.`, state: x.at === 'coming' ? 'On its way' : x.at === 'here' ? 'Outside your door' : 'On the side table' }); }
}
// ---- Selling
const SORTS = { value: ['Value', (a, b) => market.estimate(b) - market.estimate(a)], rarity: ['Rarity', (a, b) => thingById(b.id).rar - thingById(a.id).rar], name: ['Name', (a, b) => thingById(a.id).name.localeCompare(thingById(b.id).name)] };
function selling(p, os) {
  const s = os.state, x = s.salvage.find((i) => i.uid === os.at.sell);
  if (x) {
    const d = thingById(x.id), v = market.estimate(x);
    p.append(el('div', { className: 'lot' }, el('img', { alt: '', src: os.hooks.thing(x.id) }), el('div', {}, el('h2', { textContent: `${d.name}${x.hurt ? ', broken' : ''}` }), el('p', { className: 'dimmed', textContent: `${RARITY[d.rar]}, ${CATS[d.cat].toLowerCase()}` }), el('p', { textContent: d.text, style: 'margin-top:8px' }))));
    p.append(facts([[x.known ? 'Value' : 'Estimate', dollars(v), 'good'], ['Condition', x.cond >= 0.95 ? 'Restored' : x.cond > 0.75 ? 'Very good' : x.cond > 0.5 ? 'Worn' : 'Poor'], ['Checked', x.known ? (x.fake ? 'Yes. It is a copy.' : 'Yes. It is right.') : 'Not yet. The real price may differ.'], ['From', x.from || 'Unknown']]));
    const row = el('div', { className: 'os-row' }, btn(x.keep ? 'Kept: not for sale' : `Sell for ${x.known ? dollars(v) : 'what it’s worth'}`, () => { const n = os.hooks.salvage(() => market.sell(s, [x.uid]), 'cash'); if (n) { os.say = `${d.name}: sold for ${dollars(n)}.`; os.goBack(); } }, 'go', { disabled: !!x.keep, 'data-f': 'sell1' }));
    if (!x.known) row.append(btn(`Appraise, ${dollars(market.appraiseFee(x))}`, () => { if (os.hooks.salvage(() => market.appraise(s, x.uid))) os.draw(); }, '', { disabled: s.money < market.appraiseFee(x), 'data-f': 'ap' }));
    if (market.mendable(s, x)) row.append(btn(owns(s, 'polisher') ? `Restore, ${dollars(market.mendFee(x))}` : 'Restore: needs polishing wheel', () => { if (os.hooks.salvage(() => market.mend(s, x.uid), 'brush')) os.draw(); }, '', { disabled: !owns(s, 'polisher') || s.money < market.mendFee(x), 'data-f': 'mend' }));
    if (d.use) row.append(btn(d.use === 'blanks' ? 'Hang on the rack' : `Strip for ${d.n} parts`, () => { if (os.hooks.salvage(() => market.useItem(s, x.uid), 'clink')) os.goBack(); }));
    if (shelves.canShow(s, x)) row.append(btn('Display it', () => { const r = os.hooks.salvage(() => shelves.show(s, x.uid), 'clink'); if (r) { os.say = `${d.name}: behind glass.${r.cash ? ` A collector sends ${dollars(r.cash)}.` : ''}`; os.goBack(); } }, '', { 'data-f': 'show' }));
    row.append(btn(x.keep ? 'Put up for sale' : 'Keep it', () => { os.hooks.salvage(() => market.toggleKeep(s, x.uid)); os.draw(); }, '', { 'data-f': 'keep' }), btn('Everything', () => os.goBack()));
    p.append(row); return;
  }
  os.pick ||= new Set(); for (const u of os.pick) if (!s.salvage.some((i) => i.uid === u && !i.keep)) os.pick.delete(u);
  const by = os.sort || 'value', list = [...s.salvage].sort(SORTS[by][1]), total = s.salvage.reduce((n, i) => n + market.estimate(i), 0), junk = market.junkOf(s), chosen = list.filter((i) => os.pick.has(i.uid));
  p.append(el('h2', { textContent: `Salvage: ${list.length} thing${list.length === 1 ? '' : 's'}, about ${dollars(total)}` }));
  if (os.say) { say(p, os.say, 'good'); os.say = ''; } else say(p, list.length ? 'An estimate isn’t money until somebody pays it.' : 'Nothing to sell. Containers come from BlindBid.', 'dimmed');
  if (!list.length) return;
  p.append(el('div', { className: 'seg' }, Object.entries(SORTS).map(([k, [n]]) => el('button', { type: 'button', textContent: n, 'aria-selected': k === by, 'data-f': `s${k}`, onclick: () => { os.sort = k; sfx.key(); os.draw(); } }))));
  const sellAll = (ids, what) => { const n = os.hooks.salvage(() => market.sell(s, ids), 'cash'); if (n !== undefined) { os.pick.clear(); os.say = `${what} sold for ${dollars(n || 0)}.`; os.draw(); } };
  p.append(el('div', { className: 'os-row' }, btn(chosen.length ? `Sell ${chosen.length} selected, about ${dollars(chosen.reduce((n, i) => n + market.estimate(i), 0))}` : 'Sell selected', () => sellAll(chosen.map((i) => i.uid), 'Selection'), 'go', { disabled: !chosen.length, 'data-f': 'sel' }), btn(`Sell junk, ${dollars(junk.reduce((n, i) => n + i.value, 0))}`, () => sellAll(junk.map((i) => i.uid), 'Junk'), '', { disabled: !junk.length, 'data-f': 'junk' })));
  for (const i of list) { const d = thingById(i.id), on = os.pick.has(i.uid); item(os, p, { name: `${d.name}${i.hurt ? ', broken' : ''}`, text: `${RARITY[d.rar]}. ${i.keep ? 'Kept.' : i.known ? (i.fake ? 'A copy.' : '') : 'Not appraised.'}`, pic: os.hooks.thing(i.id), acts: [{ label: `${i.known ? '' : '~'}${dollars(market.estimate(i))}`, act: () => { os.into(i.uid); return false; } }, { label: on ? '[x]' : '[ ]', disabled: !!i.keep, act: () => { on ? os.pick.delete(i.uid) : os.pick.add(i.uid); sfx.key(); return true; } }] }); }
}
// ---- the production line
function production(p, os) {
  const s = os.state, q = s.line.jobs, n = line.workers(s), act = (w, no) => () => os.hooks.line(w, no), mins = (t) => (t < 60 ? `${Math.ceil(t)} s` : `${Math.round(t / 6) / 10} min`);
  p.append(el('h2', { textContent: `On the line: ${q.length} of ${line.capacity(s)}` })); say(p, `${n > 1 ? 'Two lines' : owns(s, 'auto') ? 'Automatic duplicator' : 'Semi-automatic duplicator'}, ${Math.round(line.speed(s))} seconds a key. Blanks come off your own rack.`, 'dimmed');
  q.forEach((x, i) => { const w = line.waitsFor(s, x), t = typeById(x.family); item(os, p, { name: x.name, pic: keyIcon(t, '#8dffa4'), text: `${x.made} of ${x.count} ${t.name} keys. ${w || (i < n ? `${mins(line.etaOf(s, x))} left.` : 'Waiting its turn.')}`, bar: (x.made + x.k / line.speed(s)) / x.count, ...(x.bulk || x.made || x.cut ? { state: dollars(line.expected(x)) } : { label: 'Take it back', act: act('recall', x.no) }) }); });
  if (!q.length) say(p, 'Nothing queued.', 'dimmed');
  if (s.line.out.length) { h(p, 'Finished'); for (const x of s.line.out) item(os, p, { name: x.name, text: `${x.count} keys, in the out tray.`, state: dollars(line.expected(x)) }); p.append(el('div', { className: 'os-row' }, btn('Seal and post them all', () => { if (os.hooks.line('send')) os.draw(); }, 'go', { 'data-f': 'send' }))); }
  h(p, 'Commissions in hand'); const mine = jobs.inHand(s).filter((j) => !j.box);
  for (const j of mine) { const no = line.unfit(s, j); item(os, p, { name: `${String(j.no).padStart(3, '0')}  ${j.name}`, text: `${clientById(j.client).name}. ${j.copies > 1 ? `${j.copies} copies` : '1 copy'}${needsText(j) ? `, ${needsText(j)}` : ''}. ${dollars(j.price * j.copies)}`, need: no, label: 'Give it to the line', act: act('assign', j.no) }); }
  if (!mine.length) say(p, 'None. The job board can send one straight here.', 'dimmed');
  h(p, 'Wholesale, tonight only');
  for (const b of s.bulk) { const t = typeById(b.family), cost = Math.max(0, b.count - (s.stock[b.family] || 0)); item(os, p, { name: b.name, pic: keyIcon(t, '#8dffa4'), text: `${b.count} ${t.name} keys at ${b.price % 1 ? `$${b.price.toFixed(2)}` : dollars(b.price)}. ${cost ? `You are ${cost} blank${cost > 1 ? 's' : ''} short.` : `${s.stock[b.family]} blanks on the rack.`}`, need: line.waitingRoom(s) < 1 ? 'The queue is full' : null, label: `Take it, ${dollars(line.bulkPay(b))}`, act: act('takeBulk', b.no) }); }
  if (!s.bulk.length) say(p, 'No more wholesale tonight.', 'dimmed');
}
function inventory(p, os) {
  const s = os.state;
  p.append(el('h2', { textContent: 'In the room' }));
  if (s.orders.length) { h(p, 'Deliveries'); for (const o of s.orders) item(os, p, { name: nameOf(o), state: o.here ? 'In a box by the door' : 'On its way' }); }
  if (s.crates.length) { h(p, 'Containers'); for (const x of s.crates) item(os, p, { name: boxById(x.kind).name, pic: os.hooks.crate(x.kind), state: x.at === 'coming' ? 'On its way' : x.at === 'here' ? 'Outside your door' : 'On the side table' }); }
  if (s.parts) item(os, p, { name: 'Loose parts', text: 'Screws, gears and components.', state: String(s.parts) });
  h(p, 'Blanks');
  for (const t of KEY_TYPES.filter((k) => s.families.includes(k.id))) item(os, p, { name: `${t.name} ${t.code}`, pic: keyIcon(t, '#8dffa4'), state: String(s.stock[t.id] || 0) });
  h(p, 'Tools and fittings');
  for (const c of [{ id: 'worn', name: FILE_NAMES.worn, text: 'It came with the room.' }, ...CATALOG.filter((x) => owns(s, x.id))]) item(os, p, { name: c.name, text: c.text, pic: storePic(c.id) || toolPic(c.id) });
}
function contacts(p, os) {
  const s = os.state, met = CLIENTS.filter((c) => s.mail.some((m) => m.from === c.id) || s.rel[c.id] !== undefined || s.finished.some((id) => storyById(id)?.from === c.id));
  p.append(el('h2', { textContent: `People: ${met.length} of ${CLIENTS.length}` }));
  for (const c of met) { const r = s.rel[c.id] || 0; p.append(el('div', { className: 'contact' }, face(c.id), el('div', {}, el('h2', { textContent: c.name }), el('p', { textContent: c.role }), el('p', { className: 'dimmed', textContent: r >= 6 ? 'Trusts you completely.' : r >= 3 ? 'Trusts you.' : r >= 1 ? 'Pleased with your work.' : r <= -3 ? 'Finished with you, or nearly.' : r < 0 ? 'Disappointed.' : 'Hasn’t decided about you.' })))); }
}
function records(p, os) {
  const s = os.state;
  p.append(el('h2', { textContent: 'Financial records' }), facts([['Cash', dollars(s.money), 'good'], ['Earned in all', dollars(s.earned)], ['In the workshop', `${dollars(s.invested)} of equipment, yours for good`], ['Best night', s.best ? `${dollars(s.best)} profit` : 'Still to come'], ['Jobs', `${s.done}, of which ${s.perfect} perfect${s.boxes ? `, ${s.boxes} opened` : ''}`], ['Reputation', String(s.rep)], ['Heat', `${s.heat} of 5`], ['Rent', jobs.rentOf(s) ? `${dollars(jobs.rentOf(s))} a night` : 'Free until night 3']]));
  const now = Object.entries(HEADINGS).filter(([k]) => s.books[k]), sum = jobs.accounts(s.books);
  h(p, `Night ${s.night}, so far`); if (now.length) p.append(facts([...now.map(([k, n]) => [n, dollars(s.books[k])]), ['Profit', dollars(sum.profit), 'good'], ['Change in cash', dollars(sum.net)]], 'money')); else say(p, 'Nothing yet.', 'dimmed');
  h(p, 'Round numbers, out of all you’ve earned'); p.append(facts(aims.MILESTONES.map((m, n) => [`First ${dollars(m)}`, n < s.mile ? 'Done' : n === s.mile ? `${Math.floor(s.earned / m * 100)}%` : 'Not yet', n < s.mile ? 'good' : ''])));
  if (s.history.length) { h(p, 'Nights before, profit'); p.append(facts(s.history.slice(-20).reverse().map((x) => [`Night ${x.night}, ${x.done} job${x.done === 1 ? '' : 's'}`, dollars(x.profit ?? x.net)]), 'money')); }
}
function settings(p, os) { p.append(el('h2', { textContent: 'Settings' })); say(p, 'Picture, sound, and how the tools behave.', 'dimmed'); p.append(el('div', { className: 'os-row' }, btn('Open settings', () => os.hooks.settings(), 'go'))); }

const unread = (s) => s.mail.filter((m) => !m.read && !m.gone).length;
export const APPS = [
  { id: 'mail', name: 'Mail', icon: 'mail', split: true, badge: unread, page: mailPage },
  { id: 'board', name: 'Job board', icon: 'contract', badge: (s) => jobs.offers(s).length, page: board },
  { id: 'supplier', name: 'Tool supplier', short: 'Supplier', icon: 'truck', page: supplier },
  { id: 'workshop', name: 'Workshop', icon: 'tree', page: workshop },
  { id: 'blindbid', name: 'BlindBid', icon: 'bid', when: (s) => market.open(s), page: blindbid },
  { id: 'line', name: 'Production', icon: 'factory', when: (s) => line.has(s), badge: (s) => s.line.out.length, page: production },
  { id: 'inventory', name: 'Inventory', icon: 'crate', page: inventory },
  { id: 'sell', name: 'Sell items', icon: 'coin', when: (s) => market.open(s) || s.salvage.length, page: selling },
  { id: 'collection', name: 'Collections', icon: 'cabinet', when: (s) => market.open(s), page: collection },
  { id: 'contacts', name: 'Contacts', icon: 'people', page: contacts },
  { id: 'records', name: 'Financial records', short: 'Records', icon: 'book', page: records },
  { id: 'settings', name: 'Settings', icon: 'gear', page: settings },
];
