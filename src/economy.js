// Workshop rules: catalog, kinds of work, grading, pay, deliveries. Pure logic, no 3D and no DOM.
import { KEY_TYPES, typeById } from './keytypes.js';

// Every entry does something you can see or feel; `app` is where the computer lists it.
export const CATALOG = [
  { id: 'tri', tier: 1, price: 20, name: 'Triangular file', text: 'The all-rounder. Cuts about half again as fast as your worn one.' },
  { id: 'needle', tier: 1, price: 35, name: 'Needle file', text: 'For the last few strokes. Slow and hard to overdo, and leaves the notch smooth.' },
  { id: 'flat', tier: 1, price: 45, name: 'Flat file', text: 'For the first strokes. Removes metal fast and leaves it rough.' },
  { id: 'half', tier: 1, price: 55, name: 'Half-round file', text: 'Cuts on the way back as well as forward, so half the rubbing.' },
  { id: 'caliper', tier: 1, price: 90, name: 'Caliper', text: 'Shows how deep a notch is on both keys while you file.' },
  { id: 'jig', tier: 1, price: 130, name: 'Marking jig', text: 'Reads the original. Each mark also gets a line showing how deep to file.' },
  { id: 'premium', tier: 1, price: 220, name: 'Premium file set', text: 'A fine-cut file that bites both ways, and a coarse one for fast removal.' },
  { id: 'maglamp', tier: 2, price: 70, name: 'Magnifying arm', text: 'Clamps to the bench and lets you lean in much closer.' },
  { id: 'vac', tier: 2, price: 110, name: 'Shavings extractor', text: 'Pulls filings off the vise as you work. No more brushing.' },
  { id: 'vise2', tier: 2, price: 140, name: 'Precision vise', text: 'Fast screw, steady jaws. Half the turns, and the file wanders less.' },
  { id: 'cabinet', tier: 2, price: 160, name: 'Inventory cabinet', text: 'Room for bulk boxes: 48 blanks for the price of 36.' },
  { id: 'organizer', tier: 2, price: 190, name: 'Automatic organizer', text: 'Lamps under the rack point out the two likeliest families for the key in your hand.' },
  { id: 'polisher', tier: 3, price: 165, name: 'Polishing wheel', text: 'Buffs a finished key to a shine. Picky clients notice.' },
  { id: 'rotary', tier: 3, price: 290, name: 'Rotary tool', text: 'Hold it on the metal and it grinds by itself. You steer.' },
  { id: 'mpress', tier: 3, price: 420, name: 'Marking press', text: 'Pull the lever once: every notch marked, with a line for its depth.' },
  { id: 'deburr', tier: 3, price: 480, name: 'Deburring wheel', text: 'Strips burrs and debris in seconds.' },
  { id: 'assist', tier: 3, price: 900, name: 'Assisted filing head', text: 'A powered head that stops at the depth of the original.' },
  { id: 'duplicator', tier: 3, price: 1250, name: 'Key duplicator', text: 'Clamp both keys, switch on, guide the carriage. A copy in under a minute.' },
  { id: 'express', tier: 4, price: 60, name: 'Express account', text: 'Ferrow Supply delivers in moments instead of minutes.' },
  { id: 'slots2', tier: 4, price: 80, name: 'Second job tray', text: 'Take on two commissions at a time.' },
  { id: 'computer2', tier: 4, price: 180, name: 'Computer upgrade', text: 'More memory and a modem that stays awake. One more offer in the inbox.' },
  { id: 'slots3', tier: 4, price: 260, name: 'Third job tray', text: 'Take on three commissions at a time.' },
  { id: 'network', tier: 4, price: 450, rep: 20, name: 'Client network', text: 'A line to people who order in bulk. Brings four-key contracts.' },
  { id: 'hatch', tier: 5, price: 360, rep: 20, done: 11, name: 'Service hatch', text: 'A steel shutter in your front door. Clients can bring you locked things in person.' },
  { id: 'picks', tier: 5, price: 210, needs: 'hatch', name: 'Listening tools', text: 'Six odd little instruments. Each mechanism shows you one thing it would rather hide.' },
  { id: 'stand', tier: 5, price: 260, needs: 'hatch', name: 'Inspection stand', text: 'A lit turntable with a lens. Seals hold one more blow before the contents suffer.' },
  { id: 'heavy', tier: 5, price: 380, needs: 'hatch', name: 'Heavy-duty table', text: 'Steel top, clamps, thicker legs. Now you can accept safes.' },
];
export const itemById = (id) => CATALOG.find((i) => i.id === id);
export const TIERS = { 1: 'Hand tools', 2: 'Workspace', 3: 'Machines', 4: 'Business', 5: 'Locked objects' };
// What each purchase puts in your hand during filing
export const FILES_FROM = { worn: ['worn'], tri: ['tri'], needle: ['needle'], flat: ['flat'], half: ['half'], premium: ['premium', 'coarse'], rotary: ['rotary'], assist: ['assist'] };
// How each compares, for the belt: [group, comparison]
export const FILE_ROLES = {
  worn: ['general', 'Slow. It has seen better years.'], tri: ['general', 'Balanced material removal. Suitable for general shaping.'], half: ['general', 'Cuts on the way back too. About twice the metal for the same rubbing.'],
  flat: ['fast', 'Fast removal, rough surface. Use it first.'], coarse: ['fast', 'The fastest hand file. Leaves deep scratches.'],
  needle: ['fine', 'Slow and hard to overdo. Use it last, for a smooth finish.'], premium: ['fine', 'Quick and smooth, cuts both ways. The best file you can hold.'],
  rotary: ['power', 'Hold it on the metal and it grinds by itself.'], assist: ['power', 'Powered, and it stops at the depth of the original.'],
};
// Starting a key again costs the blank and a little money
export const scrapFee = (order) => Math.max(2, Math.min(10, Math.round(order.price * 0.1)));
export const FILE_NAMES = { worn: 'Worn file', tri: 'Triangular file', needle: 'Needle file', flat: 'Flat file', half: 'Half-round file', premium: 'Fine-cut file', coarse: 'Coarse file', rotary: 'Rotary tool', assist: 'Assisted filing head' };

export const PACK = { size: 24, price: 8 };
export const LEVELS = [0, 5, 11, 20, 32, 46, 66, 90];
export const levelOf = (rep) => LEVELS.filter((r) => rep >= r).length - 1;

// Ordinary work. pay: for one key, before the client's generosity. needs: what they insist on. rush: seconds for the bonus.
export const ORDERS = [
  { id: 'home', name: 'House key', level: 0, pay: 17, weight: 4 },
  { id: 'mail', name: 'Mailbox key', level: 0, pay: 18, weight: 2, family: 'mailbox' },
  { id: 'padlock', name: 'Padlock key', level: 0, pay: 19, weight: 3 },
  { id: 'flat', name: 'Pair of keys', level: 1, pay: 16, weight: 3, copies: 2 },
  { id: 'rush', name: 'Rush job', level: 1, pay: 30, weight: 2, rush: 170 },
  { id: 'deco', name: 'Show key', level: 2, pay: 52, weight: 2, needs: { finish: 0.6 } },
  { id: 'office', name: 'Matched pair', level: 2, pay: 30, weight: 3, copies: 2 },
  { id: 'fine', name: 'Precision job', level: 3, pay: 62, weight: 3, needs: { match: 90 } },
  { id: 'prime', name: 'Premium key', level: 4, pay: 70, weight: 2, needs: { finish: 0.6 } },
  { id: 'bulk', name: 'Bulk order', level: 4, pay: 40, weight: 3, copies: 3 },
  { id: 'contract', name: 'Contract', level: 4, pay: 48, weight: 3, copies: 4, tool: 'network' },
];
export const orderById = (id) => ORDERS.find((o) => o.id === id);
export const payFor = (kind, level, type, generous = 1) => Math.round(kind.pay * (1 + 0.15 * level) * (1 + 0.04 * type.level) * generous);

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// One copy -> points out of 100, with the reasons spelled out.
export function gradeCopy({ match, excess = 0, finish = 1, right = true, clean = true }) {
  const parts = [
    { label: 'Shape match', got: Math.round(0.8 * match), of: 80, note: `${match}% like the original` },
    { label: 'Clean cutting', got: Math.round(6 * clamp01(1 - excess / 0.35)), of: 6, note: excess > 0.12 ? 'too much metal removed' : 'no stray cuts' },
    { label: 'Surface finish', got: Math.round(11 * clamp01(finish / 0.85)), of: 11, note: finish > 0.8 ? 'smooth' : finish > 0.55 ? 'a few file marks' : 'rough file marks' },
    { label: 'Brushed clean', got: clean ? 3 : 0, of: 3, note: clean ? 'no debris' : 'debris left on the key' },
  ];
  let points = parts.reduce((s, p) => s + p.got, 0);
  if (!right) { parts.unshift({ label: 'Blank', got: 0, of: 0, note: 'wrong blank: it can’t enter the lock' }); points = Math.min(points, 15); }
  return { points, parts };
}

const GRADES = [
  { min: 90, id: 'perfect', title: 'Perfect match', share: 1, tip: 0.45, rep: 3 },
  { min: 77, id: 'good', title: 'Good copy', share: 1, tip: 0.18, rep: 2 },
  { min: 62, id: 'fair', title: 'It works', share: 1, tip: 0, rep: 1 },
  { min: 45, id: 'poor', title: 'It sticks', share: 0.5, tip: 0, rep: 0 },
  { min: -1, id: 'fail', title: 'It doesn’t turn', share: 0, tip: 0, rep: -1 },
];

// copies: results of gradeCopy inputs. seconds: how long the whole order took.
export function settle(order, copies, seconds) {
  const graded = copies.map(gradeCopy);
  const points = Math.round(graded.reduce((s, g) => s + g.points, 0) / graded.length);
  const grade = GRADES.find((g) => points >= g.min);
  const notes = [];
  let price = order.price * order.copies * grade.share, met = true;
  if (order.needs?.match && copies.some((c) => c.match < order.needs.match)) { met = false; notes.push(`Needed a ${order.needs.match}% match`); }
  if (order.needs?.finish && copies.some((c) => c.finish < order.needs.finish)) { met = false; notes.push('Needed a smoother finish'); }
  if (!met) price *= 0.6;
  let tip = met ? order.price * order.copies * grade.tip : 0;
  let rush = 0;
  if (order.rush && grade.share === 1) {
    if (seconds <= order.rush) rush = order.price * 0.5; else notes.push('Too late for the rush bonus');
  }
  price = Math.round(price); tip = Math.round(tip); rush = Math.round(rush);
  const rep = met ? grade.rep + (order.copies > 2 && grade.rep > 0 ? 1 : 0) : Math.min(1, grade.rep);
  return {
    points, grade: grade.id, title: grade.title, rep, notes, price, tip, rush, total: price + tip + rush,
    voice: !met ? 'meh' : grade.rep >= 2 ? 'ok' : grade.rep >= 1 ? 'meh' : 'bad',
    worst: graded.reduce((w, g, i) => (g.points < graded[w].points ? i : w), 0), graded,
  };
}

// ---------- spending ----------
export const owns = (state, id) => state.tools.includes(id);
export const packOf = (state) => (owns(state, 'cabinet') ? { size: 48, price: 12 } : PACK);
// Why something can't be ordered yet, or null
export function blocked(state, item) {
  if (item.needs && !owns(state, item.needs)) return `Needs ${itemById(item.needs).name.toLowerCase()}`;
  if (item.done && state.done < item.done) return `After ${item.done} jobs`;
  if (item.rep && state.rep < item.rep) return `Reputation ${item.rep}`;
  return null;
}
export const pending = (state, kind, id) => state.orders.some((o) => o.kind === kind && o.id === id);
// Money leaves now; the goods arrive in a carton and count once they are unpacked.
export function order(state, kind, id) {
  let price;
  if (kind === 'tool') { const item = itemById(id); if (!item || owns(state, id) || pending(state, kind, id) || blocked(state, item)) return false; price = item.price; }
  else if (kind === 'family') { const t = typeById(id); if (!t || state.families.includes(id) || pending(state, kind, id) || !canStock(state, t)) return false; price = t.price; }
  else if (kind === 'blanks') { if (!state.families.includes(id)) return false; price = packOf(state).price; } else return false;
  if (state.money < price) return false;
  state.money -= price;
  const o = { no: (state.parcel = (state.parcel || 0) + 1), kind, id, size: kind === 'blanks' ? packOf(state).size : PACK.size, here: false };
  state.orders.push(o);
  return o;
}
export function unpack(state, no) {
  const i = state.orders.findIndex((o) => o.no === no && o.here);
  if (i < 0) return null;
  const [o] = state.orders.splice(i, 1);
  if (o.kind === 'tool') { if (!owns(state, o.id)) state.tools.push(o.id); if (FILES_FROM[o.id]) state.equipped = FILES_FROM[o.id][0]; }
  else { if (!state.families.includes(o.id)) state.families.push(o.id); state.stock[o.id] = (state.stock[o.id] || 0) + o.size; }
  return o;
}
export const filesOwned = (state) => state.tools.flatMap((t) => FILES_FROM[t] || []);
export const stockNeed = (type) => `Standing ${type.level + 1}`;
export const canStock = (state, type) => levelOf(state.rep) >= type.level;
// Nobody gets stuck: if a shelf is empty and you can't pay, the supplier sends a few samples.
export function rescue(state, family) {
  if ((state.stock[family] || 0) > 0) return false;
  state.stock[family] = 6;
  return true;
}
