// The three blank styles. `bow` is a polar outline (radius at angle), `cuts` are notch positions.
const even = (n, start, step) => Array.from({ length: n }, (_, i) => start + i * step);

export const KEY_TYPES = [
  {
    id: 'round', code: 'R-1', name: 'Round head', metal: 0xd9a441, cut: 0xffe9a0,
    bow: () => 3.1, hole: { x: -1.5, r: 0.75 }, groove: [0.35, 0.95], cuts: even(5, 1.5, 1.65),
  },
  {
    id: 'square', code: 'S-4', name: 'Square head', metal: 0xc3c9cf, cut: 0xffd680,
    bow: (a) => 2.75 / Math.pow(Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5, 1 / 5),
    hole: { x: -1.3, r: 0.6 }, groove: [0.2, 0.55], cuts: even(5, 1.4, 1.75),
  },
  {
    id: 'clover', code: 'C-7', name: 'Clover head', metal: 0xc98352, cut: 0xffd0a0,
    bow: (a) => 2.75 + 0.75 * Math.cos(3 * (a - Math.PI)), hole: { x: -1.5, r: 0.65 }, groove: [0.6, 1.0], cuts: even(4, 1.8, 1.95),
  },
];
