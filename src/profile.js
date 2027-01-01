// The heart of the game: a height profile along the blade that tools can only lower.
// Pure maths, no Three.js, so it can be unit tested. Units are "key units" (blade = 10 long, 3 high).

export const BLADE = { x0: -1, x1: 10, n: 221, height: 3, thickness: 0.9, floor: 1.05 };

// Cross-section of a cutting tool, seen along the stroke: a flat edge with sloped sides.
export const FILE_TOOL = { flat: 0.46, slope: 1.3, reach: 0.95 };
const CHISEL_TOOL = { flat: 0, slope: 1, reach: 0.3 };

const toolShape = (tool, d) => {
  const a = Math.abs(d);
  return a > tool.reach ? Infinity : Math.max(0, a - tool.flat / 2) * tool.slope;
};

export function baseTop(x) {
  if (x < -0.05) return BLADE.height + 0.4; // shoulder
  if (x > 8.9) return BLADE.height - (x - 8.9) * 1.1; // tip
  return BLADE.height;
}
export function baseBottom(x) {
  if (x < -0.05) return -0.4;
  if (x > 9.2) return (x - 9.2) * 0.9;
  return 0;
}

export class HeightProfile {
  constructor(samples = BLADE.n) {
    this.n = samples;
    this.dx = (BLADE.x1 - BLADE.x0) / (this.n - 1);
    this.base = Float32Array.from({ length: this.n }, (_, i) => baseTop(this.xAt(i)));
    this.h = this.base.slice();
  }

  xAt(i) { return BLADE.x0 + i * this.dx; }
  index(x) { return Math.min(this.n - 1, Math.max(0, Math.round((x - BLADE.x0) / this.dx))); }
  heightAt(x) { return this.h[this.index(x)]; }

  #range(x, tool) { return [this.index(x - tool.reach), this.index(x + tool.reach)]; }

  // Height at which the tool's edge comes to rest when laid on the metal at x.
  restY(x, tool = FILE_TOOL) {
    const [a, b] = this.#range(x, tool);
    let y = BLADE.floor;
    for (let i = a; i <= b; i++) y = Math.max(y, this.h[i] - toolShape(tool, this.xAt(i) - x));
    return y;
  }

  // Lower the metal to the tool's outline with its edge at height y. Returns the area removed.
  press(x, y, tool = FILE_TOOL) {
    const [a, b] = this.#range(x, tool);
    const edge = Math.max(BLADE.floor, y);
    let removed = 0;
    for (let i = a; i <= b; i++) {
      const limit = edge + toolShape(tool, this.xAt(i) - x);
      if (this.h[i] > limit) {
        removed += (this.h[i] - limit) * this.dx;
        this.h[i] = limit;
      }
    }
    return removed;
  }

  // One bit of rubbing. `work` is an area budget: the wider the contact, the slower the file sinks,
  // so a notch starts quickly and stiffens as it gets deep, as real metal does.
  file(x, work, tool = FILE_TOOL) {
    const rest = this.restY(x, tool);
    const [a, b] = this.#range(x, tool);
    let contact = 0;
    for (let i = a; i <= b; i++) {
      if (this.h[i] > rest - 0.03 + toolShape(tool, this.xAt(i) - x)) contact += this.dx;
    }
    const sink = Math.min(0.06, work / Math.max(0.3, contact));
    return this.press(x, rest - sink, tool);
  }

  nick(x) { this.press(x, this.heightAt(x) - 0.1, CHISEL_TOOL); }
}

// A key's bitting: one depth per cut position.
export function cutProfile(type, depths) {
  const p = new HeightProfile();
  type.cuts.forEach((x, i) => p.press(x, BLADE.height - depths[i]));
  return p;
}

export function randomDepths(type, rand = Math.random) {
  const levels = [0.45, 0.7, 0.95, 1.2, 1.45];
  const out = [];
  for (let i = 0; i < type.cuts.length; i++) {
    let d;
    do d = levels[Math.floor(rand() * levels.length)]; while (d === out[i - 1]);
    out.push(d);
  }
  return out;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Compare a copy with the original. Every stretch of blade belongs to its nearest cut,
// so stray filing between notches costs points too.
export function scoreKey(type, target, copy) {
  const notches = type.cuts.map(() => ({ both: 0, either: 0, lowT: 9, lowC: 9 }));
  for (let i = 0; i < target.n; i++) {
    const x = target.xAt(i);
    if (x < 0) continue;
    let near = 0;
    type.cuts.forEach((c, k) => { if (Math.abs(c - x) < Math.abs(type.cuts[near] - x)) near = k; });
    const n = notches[near];
    const rt = target.base[i] - target.h[i];
    const rc = copy.base[i] - copy.h[i];
    n.both += Math.min(rt, rc);
    n.either += Math.max(rt, rc);
    if (Math.abs(type.cuts[near] - x) < 0.6) {
      n.lowT = Math.min(n.lowT, target.h[i]);
      n.lowC = Math.min(n.lowC, copy.h[i]);
    }
  }
  const results = notches.map((n) => {
    const overlap = n.either ? n.both / n.either : 1;
    const depthError = n.lowC - n.lowT; // positive = not deep enough
    const depth = clamp01(1 - (Math.abs(depthError) - 0.05) / 0.45);
    // Shape counts as perfect from 85% overlap: nobody files to the hundredth by eye.
    const score = clamp01(overlap / 0.1) * (0.5 * depth + 0.5 * clamp01(overlap / 0.85));
    return { score, depthError, overlap };
  });
  const match = Math.round((100 * results.reduce((s, r) => s + r.score, 0)) / results.length);
  return { match, notches: results };
}

export function payFor(match, wrongBlanks = 0) {
  const tier =
    match >= 90 ? { title: 'Perfect match', price: 5, tip: 3, mood: 'happy', line: 'Turns like butter. Keep the change!' }
    : match >= 75 ? { title: 'Good copy', price: 5, tip: 1, mood: 'happy', line: 'Works on the first try. Thanks!' }
    : match >= 55 ? { title: 'It sticks a bit', price: 3, tip: 0, mood: 'neutral', line: 'I have to wiggle it… I’ll give you three bucks.' }
    : { title: 'Doesn’t turn', price: 0, tip: 0, mood: 'sad', line: 'This won’t open anything. I’m not paying for that.' };
  const waste = wrongBlanks * 0.5;
  return { ...tier, waste, total: tier.price + tier.tip - waste };
}
