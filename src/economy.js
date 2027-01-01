// Shop rules: catalog, customers' orders, grading, pay, reputation. Pure logic, no 3D and no DOM.
import { KEY_TYPES, typeById } from './keytypes.js';

export const CATALOG = [
  { id: 'tri', tier: 1, price: 20, name: 'New triangular file', text: 'Sharp teeth. Cuts about half again as fast as your worn one.' },
  { id: 'needle', tier: 1, price: 35, name: 'Fine needle file', text: 'Slim and gentle. Tidies corners and leaves a smooth surface.' },
  { id: 'flat', tier: 1, price: 45, name: 'Flat file', text: 'A broad edge that levels a notch floor quickly.' },
  { id: 'half', tier: 1, price: 55, name: 'Half-round file', text: 'A curved belly that blends slopes without leaving corners.' },
  { id: 'maglamp', tier: 1, price: 75, name: 'Magnifying lamp', text: 'Brightens the vise and lets you look much closer.' },
  { id: 'caliper', tier: 1, price: 100, name: 'Precision caliper', text: 'Measures how deep a notch is on both keys while you file.' },
  { id: 'vise2', tier: 2, price: 150, name: 'Precision bench vise', text: 'Fast screw, steady jaws. Tightens in half the turns and the file wanders less.' },
  { id: 'jig', tier: 2, price: 200, name: 'Marking jig', text: 'A sliding feeler that settles the chisel under the nearest notch.' },
  { id: 'premium', tier: 2, price: 250, name: 'Premium file set', text: 'A fine-cut file that bites both ways, and a coarse one for fast removal.' },
  { id: 'polisher', tier: 2, price: 350, name: 'Electric polishing wheel', text: 'Buff finished keys to a shine. Customers notice.' },
  { id: 'rotary', tier: 2, price: 500, name: 'Rotary tool', text: 'Hold it on the metal and it grinds by itself. You steer.' },
  { id: 'mpress', tier: 2, price: 650, name: 'Mechanical marking press', text: 'Pull the lever once to mark every notch.' },
  { id: 'deburr', tier: 2, price: 800, name: 'Electric deburring wheel', text: 'Strips burrs and debris in seconds.' },
  { id: 'assist', tier: 2, price: 1000, name: 'Assisted filing machine', text: 'Strokes by itself and stops at the right depth. You place every cut.' },
  { id: 'duplicator', tier: 3, price: 1500, name: 'Manual key duplicator', text: 'Clamp both keys, switch on, and guide the carriage past the wheel.' },
];
export const itemById = (id) => CATALOG.find((i) => i.id === id);
export const TIERS = { 1: 'Hand tools', 2: 'Workstation', 3: 'Professional equipment' };
// What each purchase puts in your hand during filing
export const FILES_FROM = { worn: ['worn'], tri: ['tri'], needle: ['needle'], flat: ['flat'], half: ['half'], premium: ['premium', 'coarse'], rotary: ['rotary'], assist: ['assist'] };
export const FILE_NAMES = { worn: 'Worn file', tri: 'Triangular', needle: 'Needle', flat: 'Flat', half: 'Half-round', premium: 'Fine-cut', coarse: 'Coarse', rotary: 'Rotary tool', assist: 'Assisted' };

export const PACK = { size: 24, price: 8 };
export const LEVELS = [0, 5, 11, 20, 32, 46, 66, 90];
export const levelOf = (rep) => LEVELS.filter((r) => rep >= r).length - 1;

// intro: what a house key pays while nobody knows your shop yet. needs: what this customer insists on. rush: seconds for the bonus.
export const ORDERS = [
  { id: 'home', name: 'House key', level: 0, pay: 26, intro: 6, weight: 4, lines: ['Hi! Could you copy my house key?', 'Morning. A spare for the front door, please.', 'My sister’s moving in. One more of these, please?'] },
  { id: 'mail', name: 'Mailbox key', level: 1, pay: 33, weight: 2, family: 'mailbox', lines: ['It’s for my mailbox. Tiny thing, isn’t it?', 'I keep losing these little ones. One more?'] },
  { id: 'padlock', name: 'Padlock key', level: 1, pay: 36, weight: 2, lines: ['This opens the padlock on my shed.', 'Gym locker key. Could I get a spare?'] },
  { id: 'flat', name: 'Apartment keys', level: 2, pay: 30, weight: 3, copies: 2, lines: ['New roommate! Two copies, please.', 'Could I get two of these for the apartment?'] },
  { id: 'rush', name: 'Rush job', level: 2, pay: 50, weight: 2, rush: 150, lines: ['My bus leaves soon. Can you hurry?', 'Parked on a meter! Quick as you can, please.'] },
  { id: 'deco', name: 'Gift key', level: 3, pay: 66, weight: 2, needs: { finish: 0.62 }, lines: ['It’s a gift, so make it look nice, would you?', 'For a housewarming. Smooth and shiny, please!'] },
  { id: 'office', name: 'Office keys', level: 3, pay: 39, weight: 3, copies: 2, lines: ['Two for the office. We always run out.', 'Front desk needs a pair of these.'] },
  { id: 'fine', name: 'Precision job', level: 4, pay: 84, weight: 2, needs: { match: 90 }, lines: ['This lock is fussy. It has to be exact.', 'Three shops got it wrong. Can you do better?'] },
  { id: 'prime', name: 'Premium key', level: 4, pay: 90, weight: 2, families: ['hive', 'bastion', 'kite', 'mitten'], needs: { finish: 0.6 }, lines: ['It’s a good key. Please treat it like one.', 'Only the best for this door.'] },
  { id: 'bulk', name: 'Bulk order', level: 5, pay: 44, weight: 2, copies: 3, lines: ['I manage a building. Three copies, please.', 'Three for the cleaning crew, thanks.'] },
];
export const orderById = (id) => ORDERS.find((o) => o.id === id);

export function makeOrder(state, rand = Math.random) {
  const level = levelOf(state.rep);
  const inStock = state.families.filter((f) => (state.stock[f] || 0) > 0);
  const pool = inStock.length ? inStock : state.families;
  const open = ORDERS.filter((o) => o.level <= level && (!o.family || pool.includes(o.family)) && (!o.families || o.families.some((f) => pool.includes(f))) && o.id !== state.lastOrder);
  // Customers drift towards the better-paid work as the shop's name grows
  const weigh = (o) => o.weight * (1 + 0.35 * o.level);
  let roll = rand() * open.reduce((s, o) => s + weigh(o), 0);
  const kind = (level === 0 ? null : open.find((o) => (roll -= weigh(o)) < 0)) || ORDERS[0];
  const fams = kind.family ? [kind.family] : (kind.families || pool).filter((f) => pool.includes(f));
  const fresh = fams.filter((f) => f !== state.lastFamily);
  const from = fresh.length ? fresh : fams;
  const family = from[Math.floor(rand() * from.length)];
  const type = typeById(family);
  return {
    kind: kind.id, name: kind.name, family, copies: kind.copies || 1, needs: kind.needs || null, rush: kind.rush || 0,
    price: level === 0 && kind.intro ? kind.intro : Math.round(kind.pay * (1 + 0.17 * level) * (1 + 0.05 * type.level)),
    line: kind.lines[Math.floor(rand() * kind.lines.length)],
    spread: Math.min(1, 0.35 + 0.2 * level),
    worn: rand() < 0.35,
  };
}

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
  { min: 90, id: 'perfect', title: 'Perfect match', share: 1, tip: 0.45, rep: 3, mood: 'happy', lines: ['Turns like butter!', 'You can’t tell them apart. Wow.'] },
  { min: 77, id: 'good', title: 'Good copy', share: 1, tip: 0.18, rep: 2, mood: 'happy', lines: ['Works on the first try. Thanks!', 'Nice work. See you again!'] },
  { min: 62, id: 'fair', title: 'It works', share: 1, tip: 0, rep: 1, mood: 'neutral', lines: ['A bit stiff, but it opens.', 'That’ll do. Thanks.'] },
  { min: 45, id: 'poor', title: 'It sticks', share: 0.5, tip: 0, rep: 0, mood: 'sad', lines: ['I have to wiggle it… half price?', 'It only turns sometimes.'] },
  { min: -1, id: 'fail', title: 'It doesn’t turn', share: 0, tip: 0, rep: -1, mood: 'sad', lines: ['This won’t open anything.', 'Hm. I’ll try somewhere else.'] },
];

// copies: results of gradeCopy inputs. seconds: how long the whole order took.
export function settle(order, copies, seconds, rand = Math.random) {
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
    points, grade: grade.id, title: grade.title, mood: met ? grade.mood : 'neutral', rep, notes, price, tip, rush, total: price + tip + rush,
    line: met ? grade.lines[Math.floor(rand() * grade.lines.length)] : 'It’s not quite what I asked for…',
    worst: graded.reduce((w, g, i) => (g.points < graded[w].points ? i : w), 0), graded,
  };
}

// ---------- spending ----------
export const owns = (state, id) => state.tools.includes(id);
export function buy(state, id) {
  const item = itemById(id);
  if (!item || owns(state, id) || state.money < item.price) return false;
  state.money -= item.price;
  state.tools.push(id);
  if (FILES_FROM[id]) state.equipped = FILES_FROM[id][0];
  return true;
}
export const filesOwned = (state) => state.tools.flatMap((t) => FILES_FROM[t] || []);
export const canStock = (state, type) => levelOf(state.rep) >= type.level;
export function buyFamily(state, id) {
  const t = typeById(id);
  if (!t || state.families.includes(id) || !canStock(state, t) || state.money < t.price) return false;
  state.money -= t.price;
  state.families.push(id);
  state.stock[id] = PACK.size;
  return true;
}
export function restock(state, id) {
  if (!state.families.includes(id) || state.money < PACK.price) return false;
  state.money -= PACK.price;
  state.stock[id] = (state.stock[id] || 0) + PACK.size;
  return true;
}
// Nobody gets stuck: if a shelf is empty and you can't pay, the supplier sends a few samples.
export function rescue(state, family) {
  if ((state.stock[family] || 0) > 0) return false;
  state.stock[family] = 6;
  return true;
}
