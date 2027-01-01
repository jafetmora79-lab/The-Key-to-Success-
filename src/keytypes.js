// Twelve fictional key families. Everything is in key units (3 mm).
// Head outlines run from the neck (x = 0) to the far end (negative x), centred on y = 0.
// Each corner is [x, y, r]: r > 0 rounds it, r < 0 chamfers it. Only the upper half is listed; it is mirrored.
const even = (n, start, step) => Array.from({ length: n }, (_, i) => start + i * step);

export const FINISHES = {
  satinBrass:    { color: 0xbfa878, rough: 0.46, metal: 0.72, cut: 0xffe6a6 },
  polishedBrass: { color: 0xd2ba80, rough: 0.27, metal: 0.8,  cut: 0xfff0bd },
  nickel:        { color: 0xc3c9cc, rough: 0.34, metal: 0.75, cut: 0xffdf98 },
  steel:         { color: 0x98a1a9, rough: 0.5,  metal: 0.72, cut: 0xeef3f6 },
  agedBrass:     { color: 0x8f7d5c, rough: 0.55, metal: 0.65, cut: 0xffdf98 },
  darkWorn:      { color: 0x6b655c, rough: 0.58, metal: 0.62, cut: 0xf3e2b4 },
};

// Pin spacing and depth are invented for the game and match no real lock.
export const KEY_TYPES = [
  {
    id: 'penny', code: 'PN-1', name: 'Penny', finish: 'satinBrass', level: 0, price: 0,
    head: { circle: { x: -4.55, r: 3.9 }, neck: 1.75 }, hole: { kind: 'circle', x: -7.1, r: 0.72 }, rim: 0.42, stamp: 'rings',
    blade: { top: 0.45, bottom: 0.1, tip: 'angle' }, grooves: [[0.35, 0.95]], cuts: even(5, 1.5, 1.65),
  },
  {
    id: 'larch', code: 'LR-2', name: 'Larch', finish: 'nickel', level: 0, price: 0,
    head: [[0, 1.75], [-0.9, 1.75, 0.3], [-1.3, 3.75, 1.0], [-7.7, 3.75, 1.35]], hole: { kind: 'slot', x: -6.35, w: 1.05, h: 3.1 }, rim: 0.45, stamp: 'bars',
    blade: { top: 0.35, bottom: 0.45, tip: 'round' }, grooves: [[0.25, 0.6], [0.95, 1.3]], cuts: even(5, 1.4, 1.75),
  },
  {
    id: 'bell', code: 'BL-3', name: 'Bell', finish: 'agedBrass', level: 0, price: 0,
    head: [[0, 1.7], [-0.7, 1.7, 0.2], [-1.15, 4.3, 0.7], [-7.6, 2.6, 0.75]], hole: { kind: 'trapezoid', x: -5.7, w: 1.7, h1: 2.5, h2: 3.5 }, rim: 0.5, stamp: 'dot',
    blade: { top: 0.3, bottom: 0.3, tip: 'angle' }, grooves: [[0.5, 1.15]], cuts: even(4, 1.8, 1.95),
  },
  {
    id: 'octave', code: 'OC-4', name: 'Octave', finish: 'polishedBrass', level: 1, price: 18,
    head: [[0, 1.75], [-0.75, 1.75], [-0.95, 2.2], [-2.7, 3.95], [-6.3, 3.95], [-8.1, 2.1]], hole: { kind: 'circle', x: -6.6, r: 0.8 }, rim: 0.4, stamp: 'star',
    blade: { top: 0.45, bottom: 0.45, tip: 'angle' }, grooves: [[0.3, 0.7]], cuts: even(5, 1.45, 1.7),
  },
  {
    id: 'mailbox', code: 'MB-10', name: 'Postling', finish: 'steel', level: 1, price: 14,
    head: [[0, 1.5], [-0.5, 1.5, 0.2], [-0.85, 2.7, 0.7], [-5.6, 2.7, 2.1]], hole: { kind: 'circle', x: -3.9, r: 1.15 }, rim: 0, stamp: 'none',
    blade: { x1: 8.4, top: 0.15, bottom: 0.15, tip: 'round' }, grooves: [[0.4, 0.9]], cuts: even(4, 1.4, 1.6),
  },
  {
    id: 'shield', code: 'SH-5', name: 'Warden', finish: 'satinBrass', level: 2, price: 24,
    head: [[0, 1.75], [-0.9, 1.75, 0.2], [-1.5, 3.1, 0.3], [-2.6, 3.3, 0.3], [-3.2, 4.55, 0.45], [-4.8, 4.55, 0.45], [-5.3, 3.5, 0.3], [-7.9, 1.9, 0.7]],
    hole: { kind: 'trapezoid', x: -6.1, w: 1.35, h1: 1.5, h2: 3.3 }, rim: 0.4, stamp: 'chevrons',
    blade: { top: 0.4, bottom: 0.1, tip: 'angle' }, grooves: [[0.2, 0.55], [0.85, 1.25]], cuts: even(5, 1.4, 1.6),
  },
  {
    id: 'clover', code: 'CV-6', name: 'Twinleaf', finish: 'agedBrass', level: 2, price: 24,
    head: { lobes: [[-4.1, 2.05, 2.35], [-4.1, -2.05, 2.35], [-6.1, 0, 1.75]], neck: 1.7 }, hole: { kind: 'circle', x: -6.35, r: 0.75 }, rim: 0, stamp: 'twins',
    blade: { top: 0.5, bottom: 0.1, tip: 'point' }, grooves: [[0.6, 1.2]], cuts: even(4, 1.7, 1.9),
  },
  {
    id: 'arch', code: 'AR-7', name: 'Cloister', finish: 'nickel', level: 3, price: 30,
    head: { arch: { half: 3.45, flat: -4.9, far: -8.3 }, neck: 1.75 }, hole: { kind: 'slot', x: -6.1, w: 2.2, h: 1.3 }, rim: 0.4, stamp: 'bars',
    blade: { top: 0.3, bottom: 0.5, tip: 'angle' }, grooves: [[0.35, 0.75]], cuts: even(6, 1.3, 1.4),
  },
  {
    id: 'kite', code: 'KT-8', name: 'Kite', finish: 'polishedBrass', level: 3, price: 30,
    head: [[0, 1.45], [-0.6, 1.45, 0.2], [-3.9, 3.35, 0.4], [-8.5, 0.95, 0.5]], hole: { kind: 'diamond', x: -6.1, w: 2.2, h: 1.9 }, rim: 0.35, stamp: 'dot',
    blade: { top: 0.15, bottom: 0.15, tip: 'point' }, grooves: [[0.25, 0.5], [0.8, 1.05]], cuts: even(5, 1.5, 1.6),
  },
  {
    id: 'hive', code: 'HX-9', name: 'Hive', finish: 'satinBrass', level: 4, price: 38,
    head: [[0, 1.75], [-0.75, 1.75], [-1.2, 2.9], [-3.7, 4.65], [-6.2, 2.9]], hole: { kind: 'slot', x: -5.15, w: 0.95, h: 2.9 }, rim: 0.45, stamp: 'hex',
    blade: { top: 0.5, bottom: 0.5, tip: 'angle' }, grooves: [[0.45, 1.25]], cuts: even(5, 1.5, 1.65),
  },
  {
    id: 'bastion', code: 'BS-11', name: 'Bastion', finish: 'steel', level: 5, price: 48,
    head: [[0, 2.1], [-1.0, 2.1], [-1.0, 4.2, -1.0], [-8.2, 4.2, -1.3]], hole: { kind: 'slot', x: -6.3, w: 1.5, h: 2.4 }, rim: 0.85, stamp: 'ribs',
    blade: { top: 0.5, bottom: 0.5, tip: 'round' }, grooves: [[0.2, 0.5], [0.7, 1.0]], cuts: even(6, 1.35, 1.4),
  },
  {
    id: 'mitten', code: 'PL-12', name: 'Mitten', finish: 'nickel', plastic: 0x2f6f8f, level: 4, price: 38,
    head: [[-0.9, 2.7, 0.8], [-8.0, 3.7, 1.5]], hole: { kind: 'slot', x: -6.3, w: 1.3, h: 3.2 }, rim: 0, stamp: 'grip',
    blade: { top: 0.35, bottom: 0.1, tip: 'angle' }, grooves: [[0.3, 0.85]], cuts: even(5, 1.4, 1.7),
  },
];
export const typeById = (id) => KEY_TYPES.find((t) => t.id === id);
