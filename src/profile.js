// The heart of the game: a height profile along the blade that tools can only lower.
// Pure maths, no Three.js, so it can be unit tested. Units are key units (see dims.js).

export const BLADE = { x0: -1, x1: 10, n: 221, height: 3, thickness: 0.9, floor: 1.05 };

// Cutting tools. All of them cut the shape a notch should have, so no file can spoil one by being the wrong file.
// What differs is speed, the surface left behind, and how the hand works it.
//   push/pull  metal removed per unit of rubbing on each stroke    rough  surface left behind, 0 smooth .. 1 torn
//   sink       deepest single bite                                 power  cuts by itself while held down
export const TOOLS = {
  worn:    { flat: 0.46, slope: 1.3, reach: 0.95, push: 0.0068, pull: 0.0036, sink: 0.05, rough: 0.55, pitch: 0.9 },
  tri:     { flat: 0.46, slope: 1.3, reach: 0.95, push: 0.0105, pull: 0.0058, sink: 0.06, rough: 0.42, pitch: 1 },
  needle:  { flat: 0.46, slope: 1.3, reach: 0.95, push: 0.0044, pull: 0.0036, sink: 0.025, rough: 0.06, pitch: 1.45 },
  flat:    { flat: 0.46, slope: 1.3, reach: 0.95, push: 0.0180, pull: 0.0070, sink: 0.07, rough: 0.72, pitch: 0.82 },
  half:    { flat: 0.46, slope: 1.3, reach: 0.95, push: 0.0110, pull: 0.0110, sink: 0.05, rough: 0.32, pitch: 0.92 },
  premium: { flat: 0.46, slope: 1.3, reach: 0.95, push: 0.0125, pull: 0.0110, sink: 0.05, rough: 0.12, pitch: 1.2 },
  coarse:  { flat: 0.46, slope: 1.3, reach: 0.95, push: 0.0240, pull: 0.0100, sink: 0.1,  rough: 0.85, pitch: 0.66 },
  rotary:  { flat: 0.46, slope: 1.3, reach: 0.95, push: 0.0125, pull: 0.0125, sink: 0.05, rough: 0.3,  pitch: 1.7, power: 62 },
  assist:  { flat: 0.46, slope: 1.3, reach: 0.95, push: 0.0140, pull: 0.0140, sink: 0.05, rough: 0.25, pitch: 1.1, power: 78, guided: true },
};
// A half-round file sits best in keys with rounded shoulders and tips: there it bites half as hard again.
export const suits = (kind, shape) => (kind === 'half' && shape?.tip === 'round' ? 1.5 : 1);
export const FILE_TOOL = TOOLS.tri;
export const CUTTER = { flat: 0.46, slope: 1.3, reach: 1.7 }; // duplicator wheel, and the shape of factory cuts
const CHISEL_TOOL = { flat: 0, slope: 1, reach: 0.3 };

export const toolShape = (tool, d) => {
  const a = Math.abs(d);
  if (a > tool.reach) return Infinity;
  if (tool.round) return (a * a) / (2 * tool.round);
  return Math.max(0, a - tool.flat / 2) * tool.slope;
};

// Blade outline before cutting. shape: { x1, top, bottom, tip } - length, shoulder steps, tip style.
const tipAt = (x, x1) => Math.min(1, Math.max(0, (x - (x1 - 1.1)) / 1.1));
export function baseTop(x, { x1 = BLADE.x1, top = 0.4, tip = 'angle' } = {}) {
  if (x < -0.05) return BLADE.height + top;
  const t = tipAt(x, x1);
  const drop = tip === 'round' ? 1.25 * (1 - Math.sqrt(1 - t * t)) : tip === 'point' ? 1.35 * t : 1.2 * t;
  return BLADE.height - drop;
}
export function baseBottom(x, { x1 = BLADE.x1, bottom = 0.4, tip = 'angle' } = {}) {
  if (x < -0.05) return -bottom;
  const t = tipAt(x, x1);
  return tip === 'round' ? 1.0 * (1 - Math.sqrt(1 - t * t)) : tip === 'point' ? 1.2 * t : Math.max(0, t - 0.3) * 1.0;
}

export class HeightProfile {
  constructor(samples = BLADE.n, shape = {}) {
    this.n = samples;
    this.shape = shape;
    this.x1 = shape.x1 ?? BLADE.x1;
    this.dx = (this.x1 - BLADE.x0) / (this.n - 1);
    this.base = Float32Array.from({ length: this.n }, (_, i) => baseTop(this.xAt(i), shape));
    this.h = this.base.slice();
    this.rough = new Float32Array(this.n); // surface left by the last tool, where metal was cut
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
  press(x, y, tool = CUTTER) {
    const [a, b] = this.#range(x, tool);
    const edge = Math.max(BLADE.floor, y);
    let removed = 0;
    for (let i = a; i <= b; i++) {
      const limit = edge + toolShape(tool, this.xAt(i) - x);
      if (this.h[i] > limit) {
        removed += (this.h[i] - limit) * this.dx;
        this.h[i] = limit;
        if (tool.rough !== undefined) this.rough[i] += (tool.rough - this.rough[i]) * 0.5;
      }
    }
    return removed;
  }

  // One bit of rubbing. `work` is an area budget: the wider the contact, the slower the file sinks,
  // so a notch starts quickly and stiffens as it gets deep, as real metal does.
  // `stop` is an optional depth guide (the assisted filer's feeler pin).
  file(x, work, tool = FILE_TOOL, stop = -Infinity) {
    const rest = this.restY(x, tool);
    const [a, b] = this.#range(x, tool);
    let contact = 0;
    for (let i = a; i <= b; i++) {
      if (this.h[i] > rest - 0.03 + toolShape(tool, this.xAt(i) - x)) contact += this.dx;
    }
    const sink = Math.min(tool.sink ?? 0.06, work / Math.max(0.3, contact));
    if (rest <= stop) return 0;
    return this.press(x, Math.max(stop, rest - sink), tool);
  }

  // Rubbing with something too soft to change the shape: wheels and polish only smooth the surface.
  // `floor` is as smooth as that wheel can get it.
  smooth(x, reach, amount, floor = 0) {
    for (let i = this.index(x - reach); i <= this.index(x + reach); i++) if (this.rough[i] > floor) this.rough[i] += (floor - this.rough[i]) * amount;
  }
  // Too long on the wheel: the surface goes blue and grainy. The shape is untouched.
  scorch(x, reach, amount) {
    for (let i = this.index(x - reach); i <= this.index(x + reach); i++) this.rough[i] += Math.max(0, 0.85 - this.rough[i]) * amount;
  }

  nick(x) { this.press(x, this.heightAt(x) - 0.1, CHISEL_TOOL); }

  // 0..1, how smooth the cut metal is. Uncut blades have nothing to judge.
  finish() {
    let area = 0, sum = 0;
    for (let i = 0; i < this.n; i++) if (this.base[i] - this.h[i] > 0.01) { area++; sum += this.rough[i]; }
    return area ? 1 - sum / area : 1;
  }
}

// A key's bitting: one depth per cut position.
export function cutProfile(type, depths) {
  const p = new HeightProfile(BLADE.n, type.blade);
  type.cuts.forEach((x, i) => p.press(x, BLADE.height - depths[i]));
  return p;
}

// spread 0..1: how varied the depths are. Gentle early keys stay shallow.
export function randomDepths(type, rand = Math.random, spread = 1) {
  const levels = [0.45, 0.7, 0.95, 1.2, 1.45].slice(0, Math.max(3, Math.round(3 + spread * 2)));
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
// so stray filing between notches costs points too. `excess` is metal removed that should have stayed.
export function scoreKey(type, target, copy) {
  const notches = type.cuts.map(() => ({ both: 0, either: 0, lowT: 9, lowC: 9 }));
  let excess = 0, wanted = 0;
  const end = Math.min(target.x1, copy.x1);
  for (let i = 0; i < target.n; i++) {
    const x = target.xAt(i);
    if (x < 0 || x > end) continue;
    let near = 0;
    type.cuts.forEach((c, k) => { if (Math.abs(c - x) < Math.abs(type.cuts[near] - x)) near = k; });
    const n = notches[near];
    const j = copy.index(x);
    const rt = target.base[i] - target.h[i];
    const rc = copy.base[j] - copy.h[j];
    n.both += Math.min(rt, rc);
    n.either += Math.max(rt, rc);
    excess += Math.max(0, rc - rt);
    wanted += rt;
    if (Math.abs(type.cuts[near] - x) < 0.6) {
      n.lowT = Math.min(n.lowT, target.h[i]);
      n.lowC = Math.min(n.lowC, copy.h[j]);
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
  return { match, notches: results, excess: wanted ? excess / wanted : 0 };
}
