// Workshop rules: catalog, kinds of work, grading, pay, deliveries. Pure logic, no 3D and no DOM.
import { typeById } from './keytypes.js';
import { levelOf } from './levels.js';

// The rule for prices and levels: whatever does another thing's job as well comes at a later level and costs at least twice as
// much (OUTDOES, below). Machines of the same level do different things.
// Every entry does something you can see or feel; `app` is where the computer lists it.
export const CATALOG = [
  { id: 'tri', lvl: 1, tier: 1, price: 20, name: 'Triangular file', text: 'The all-rounder. Cuts half again as fast as your worn one.' },
  { id: 'needle', lvl: 2, tier: 1, price: 35, name: 'Needle file', text: 'For the last few strokes. Slow and hard to overdo, and leaves the notch smooth.' },
  { id: 'flat', lvl: 1, tier: 1, price: 45, name: 'Flat file', text: 'For the first strokes. Removes metal fast and leaves it rough.' },
  { id: 'half', lvl: 2, tier: 1, price: 55, name: 'Half-round file', text: 'Cuts on the way back as well as forward. On round-tipped keys it bites half as hard again.' },
  { id: 'caliper', lvl: 2, tier: 1, price: 90, name: 'Caliper', text: 'Shows how deep a notch is on both keys while you file, and clicks when it is right.' },
  { id: 'jig', lvl: 3, tier: 1, price: 70, name: 'Marking jig', text: 'Two pins: every tap marks two notches, and each mark gets a line showing how deep to file.' },
  { id: 'premium', lvl: 4, tier: 1, price: 240, name: 'Premium file set', text: 'A fine-cut file that bites both ways, and a coarse one for fast removal.' },
  { id: 'maglamp', lvl: 2, tier: 2, price: 70, name: 'Magnifying arm', text: 'Clamps to the bench and lets you lean in much closer.' },
  { id: 'vac', lvl: 3, tier: 2, price: 110, name: 'Shavings extractor', text: 'Pulls filings off the vise as you work. No more brushing.' },
  { id: 'vise2', lvl: 3, tier: 2, price: 95, name: 'Precision vise', text: 'Fast screw, steady jaws. Half the turns, and the file wanders less.' },
  { id: 'cabinet', lvl: 4, tier: 2, price: 160, name: 'Inventory cabinet', text: 'Room for bulk boxes: 48 blanks for the price of 36.' },
  { id: 'organizer', lvl: 4, tier: 2, price: 190, name: 'Automatic organizer', text: 'Lamps under the rack point out the two likeliest families for the key in your hand.' },
  { id: 'polisher', lvl: 5, tier: 3, price: 420, name: 'Polishing wheel', text: 'Warm the metal, keep it moving, and it shines like a mirror, for a tip. Slow going on a rough key: deburr it first.' },
  { id: 'rotary', lvl: 4, tier: 3, price: 290, name: 'Rotary tool', text: 'Hold it on the metal and it grinds by itself. You steer.' },
  { id: 'mpress', lvl: 5, tier: 3, price: 340, name: 'Marking press', text: 'Pull the lever once: every notch marked, with a line for its depth.' },
  { id: 'deburr', lvl: 3, tier: 3, price: 110, name: 'Deburring wheel', text: 'Strips burrs and debris in seconds, smooth enough for any client. It can’t scorch a key. Makes polishing far quicker later on.' },
  { id: 'assist', lvl: 5, tier: 3, price: 580, name: 'Assisted filing head', text: 'A powered head that stops at the depth of the original. The quickest way through an antique.' },
  { id: 'duplicator', lvl: 6, tier: 3, price: 1200, name: 'Key duplicator', text: 'Clamp both keys, switch on, guide the carriage. A copy in under a minute, no marking or filing. Antiques are too thin for its clamps.' },
  { id: 'fitout', lvl: 3, tier: 2, price: 130, name: 'Lights and drawers', text: 'Strip light, tool drawers, a clean wall. Room for a third container by the door.' },
  { id: 'annex', lvl: 5, tier: 6, price: 600, name: 'The room next door', text: 'Number 3D has been empty for years. Odessa will knock the boards out of the doorway.' },
  { id: 'semi', lvl: 6, tier: 8, price: 1400, needs: 'annex', name: 'Semi-automatic duplicator', text: 'Takes an ordinary order and a stack of your blanks, and cuts it while you do something else.' },
  { id: 'packer', lvl: 7, tier: 8, price: 2600, needs: 'semi', name: 'Packaging station', text: 'Seals finished orders and posts them. Paid without you lifting a finger.' },
  { id: 'display', lvl: 4, tier: 6, price: 180, name: 'Display cabinet', text: 'Glass doors over four shelves: watches, coins, antique keys and jewelry. Filling a shelf is noticed.' },
  { id: 'display2', lvl: 7, tier: 6, price: 1600, needs: 'display', name: 'Second display case', text: 'Four more shelves, lit from above, for artifacts, machines, oddities and your own best work.' },
  { id: 'autobench', lvl: 7, tier: 7, price: 2200, needs: 'annex', name: 'Vehicle key workstation', text: 'Rubber mat, parts trays and a test set. Scooter, motorcycle and car keys start coming in.' },
  { id: 'elecbench', lvl: 8, tier: 7, price: 4200, needs: 'annex', name: 'Electronics workstation', text: 'A clean mat, a scope and a wall of little drawers. Remotes, and later gates and passes.' },
  { id: 'assembly', lvl: 9, tier: 7, price: 8500, needs: 'autobench', name: 'Assembly workstation', text: 'A press and a lens over the mat. Parts find their own place, and the test puzzles show more.' },
  { id: 'auto', lvl: 8, tier: 8, price: 6500, needs: 'semi', name: 'Automatic duplicator', text: 'Nearly twice as fast and accurate enough for precision jobs. Three orders can wait.' },
  { id: 'feeder', lvl: 8, tier: 8, price: 4200, needs: 'auto', name: 'Automatic blank feeder', text: 'Keeps the jaws full. Every key is quicker, three more orders can queue, and the line runs on for up to a minute and a half after you turn in.' },
  { id: 'finisher', lvl: 9, tier: 8, price: 5200, needs: 'auto', name: 'Finishing station', text: 'Polishes as it goes, so orders that want a smooth finish can go on the line.' },
  { id: 'restock', lvl: 9, tier: 8, price: 4800, needs: 'auto', name: 'Blank replenisher', text: 'Buys a box of blanks whenever the line would have to stop for one.' },
  { id: 'fitout2', lvl: 9, tier: 2, price: 9000, needs: 'annex', name: 'Professional fit-out', text: 'Steel walls, proper light, a floor you can sweep. The line runs a tenth faster; room for a fourth container.' },
  { id: 'assistant', lvl: 10, tier: 8, price: 16000, needs: 'feeder', name: 'Workshop assistant', text: 'An arm on a ceiling rail. It fetches work for the line by itself: wholesale, and anything on the board a machine can do.' },
  { id: 'line2', lvl: 11, tier: 8, price: 30000, needs: 'feeder', name: 'Second production line', text: 'The same again, one deck up. Two orders at once.' },
  { id: 'express', lvl: 3, tier: 4, price: 60, name: 'Express account', text: 'Ferrow Supply delivers in moments instead of minutes.' },
  { id: 'slots2', lvl: 3, tier: 4, price: 60, name: 'Second job tray', text: 'Take on two commissions at a time.' },
  { id: 'computer2', lvl: 4, tier: 4, price: 140, name: 'Computer upgrade', text: 'More memory and a modem that stays awake. One more commission on the board, and gaps fill twice as fast.' },
  { id: 'slots3', lvl: 5, tier: 4, price: 260, name: 'Third job tray', text: 'Take on three commissions at a time.' },
  { id: 'network', lvl: 6, tier: 4, price: 420, rep: 20, name: 'Client network', text: 'A line to people who order in bulk. Brings four-key contracts.' },
  { id: 'hatch', lvl: 5, tier: 5, price: 130, rep: 15, name: 'Service hatch', text: 'A steel shutter in your front door. Clients can bring you locked things in person.' },
  { id: 'picks', lvl: 5, tier: 5, price: 210, needs: 'hatch', name: 'Listening tools', text: 'Six odd little instruments. Each mechanism shows you one thing it would rather hide.' },
  { id: 'stand', lvl: 6, tier: 5, price: 260, needs: 'hatch', name: 'Inspection stand', text: 'A lit turntable with a lens. Seals hold one more blow before the contents suffer.' },
  { id: 'heavy', lvl: 6, tier: 5, price: 380, needs: 'hatch', name: 'Heavy-duty table', text: 'Steel top, clamps, thicker legs. Now you can accept safes.' },
];
export const itemById = (id) => CATALOG.find((i) => i.id === id);
// What does the same work at least as well as each of these. The catalogue says so once you own one of them.
export const OUTDOES = { tri: ['half', 'premium'], flat: ['premium'], needle: ['premium'], jig: ['mpress'], rotary: ['assist'] };
export const outdone = (state, id) => (owns(state, id) ? null : itemById((OUTDOES[id] || []).find((x) => owns(state, x))) || null);
// Old keys are cut by hand: the duplicator's clamps would bend them
export const clampable = (job) => job.kind !== 'antique';
// The shelves of the catalogue, in the order the supplier prints them
export const TIERS = { 1: 'Hand tools', 2: 'Workstation', 3: 'Machinery', 4: 'Business', 5: 'Specialization', 6: 'Expansion', 7: 'Automotive', 8: 'Automation' };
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
// Ordinary work. lvl: workshop level, rep: how well known you must be. pay: for one key, before the client's generosity.
// needs: what they insist on. rush: seconds for the bonus.
export const ORDERS = [
  { id: 'home', name: 'House key', lvl: 1, pay: 24, weight: 3 },
  { id: 'mail', name: 'Mailbox key', lvl: 2, pay: 28, weight: 2, family: 'mailbox' },
  { id: 'padlock', name: 'Padlock key', lvl: 2, pay: 29, weight: 3 },
  { id: 'flat', name: 'Pair of keys', lvl: 2, pay: 20, weight: 3, copies: 2 },
  { id: 'rush', name: 'Rush job', lvl: 2, pay: 34, weight: 2, rush: 170 },
  { id: 'deco', name: 'Show key', lvl: 3, rep: 6, pay: 56, weight: 2, needs: { finish: 0.6 } },
  { id: 'office', name: 'Matched pair', lvl: 3, rep: 4, pay: 32, weight: 3, copies: 2 },
  { id: 'bulk', name: 'Set of three', lvl: 3, rep: 8, pay: 30, weight: 3, copies: 3 },
  { id: 'fine', name: 'Precision job', lvl: 4, rep: 14, pay: 72, weight: 3, needs: { match: 90 } },
  { id: 'prime', name: 'Premium key', lvl: 5, rep: 20, pay: 96, weight: 3, needs: { finish: 0.6 } },
  { id: 'antique', name: 'Antique replacement', lvl: 6, rep: 28, pay: 165, weight: 3, needs: { match: 90, finish: 0.6 } },
  { id: 'contract', name: 'Contract', lvl: 6, rep: 20, pay: 58, weight: 3, copies: 4, tool: 'network' },
  { id: 'plant', name: 'Plant keys', lvl: 11, rep: 60, pay: 420, weight: 3, copies: 3, needs: { match: 90 } },
];
export const orderById = (id) => ORDERS.find((o) => o.id === id);
export const payFor = (kind, level, type, generous = 1) => Math.round(kind.pay * (1 + 0.1 * (Math.min(level, 8) - 1)) * (1 + 0.04 * type.level) * generous);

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

const SHINE = 0.95; // as bright as only the polishing wheel gets it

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
  if (met && grade.share === 1 && copies.every((c) => c.finish >= SHINE)) { tip += Math.max(2, order.price * order.copies * 0.1); notes.push('Mirror shine'); }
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

// ---------- the ledger ----------
// Every dollar that moves goes through here, once, under one heading. The night's page is the sum of these.
export const HEADINGS = { work: 'Commission payments', salvage: 'Salvage sales', auto: 'Automation income', other: 'Bonuses and finds', materials: 'Materials', tools: 'Equipment purchases', crates: 'Container purchases', fees: 'Repairs and spoiled blanks', rent: 'Rent and expenses' };
export function book(s, heading, amount) {
  amount = Math.round(amount); if (!amount) return 0;
  if (amount < 0) amount = -Math.min(s.money, -amount); // nobody goes below zero
  s.money += amount; if (amount > 0) s.earned += amount;
  if (heading === 'tools') s.invested = (s.invested || 0) - amount; // what has gone into the workshop for good
  s.books[heading] = (s.books[heading] || 0) + amount;
  return amount;
}
export const net = (books) => Object.values(books).reduce((a, b) => a + b, 0);

// ---------- spending ----------
export const owns = (state, id) => state.tools.includes(id);
export const packOf = (state) => (owns(state, 'cabinet') ? { size: 48, price: 12 } : PACK);
// Why something can't be ordered yet, or null
export function blocked(state, item) {
  if (levelOf(state) < item.lvl) return `Level ${item.lvl}`;
  if (item.needs && !owns(state, item.needs)) return `Needs ${itemById(item.needs).name.toLowerCase()}`;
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
  book(state, kind === 'tool' ? 'tools' : 'materials', -price);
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
const FAMILY_LEVEL = [1, 2, 3, 5, 6, 7];
export const stockNeed = (type) => `Level ${FAMILY_LEVEL[type.level]}`;
export const canStock = (state, type) => levelOf(state) >= FAMILY_LEVEL[type.level];
// Nobody gets stuck: if a shelf is empty and you can't pay, the supplier sends a few samples.
export function rescue(state, family) {
  if ((state.stock[family] || 0) > 0) return false;
  state.stock[family] = 6;
  return true;
}
