// The made-up mechanisms on bought containers, as rules only: how each one is laid out from its seed, what counts as done,
// and a way through it. Every layout is built backwards from a solved one, so there always is a way. Nothing here draws.
export const rnd = (seed) => { let a = (Math.abs(seed) * 2654435 + 97) | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const int = (r, n) => Math.floor(r() * n), shuffle = (r, a) => { for (let i = a.length - 1; i > 0; i--) { const k = int(r, i + 1); [a[i], a[k]] = [a[k], a[i]]; } return a; }, mod = (a, n) => ((a % n) + n) % n;

// Two springs take turns. side[k]: which one gives next.
export function springs(seed, each = 3) { const r = rnd(seed); for (;;) { const side = shuffle(r, [...Array(each).fill(0), ...Array(each).fill(1)]); if (!side.some((s, i) => i > 1 && s === side[i - 1] && s === side[i - 2])) return { side }; } }
// A zip with cloth caught in it. points: the track. folds: how far along, and which way each one pulls free.
export function zip(seed, n = 3) { const r = rnd(seed), points = [[-0.8, (r() - 0.5) * 0.8]]; for (let i = 1; i < 6; i++) points.push([-0.8 + i * 0.32, (i % 2 ? 1 : -1) * (seed % 2 ? 1 : -1) * (0.2 + r() * 0.36)]); return { points, folds: Array.from({ length: n }, (_, i) => ({ t: (i + 0.55 + r() * 0.45) / (n + 0.5), dir: r() < 0.5 ? 1 : -1 })) }; }
// Petals that turn a quarter at a time
export function petals(seed, n = 6) { const r = rnd(seed), start = Array.from({ length: n }, () => int(r, 4)); for (let i = 0; start.filter(Boolean).length < n - 2; i++) start[i % n] ||= 1 + int(r, 3); return { start, done: (v) => v.every((x) => x === 0) }; }
// Picture wheels, and a luggage tag that says what they should show; it may have to be read from the right
export function symbols(seed, n = 4, k = 8) { const r = rnd(seed), goal = shuffle(r, [...Array(k).keys()]).slice(0, n), back = r() < 0.5, start = goal.map((g) => mod(g + 2 + int(r, k - 3), k)); return { k, goal, back, tag: back ? [...goal].reverse() : goal, start, done: (v) => v.every((x, i) => x === goal[i]) }; }
// Two clasps to be kept in their marks together. One fills while the other leaks.
export function balance(seed, stages = 2) { const r = rnd(seed); return { stages: Array.from({ length: stages }, (_, i) => [0, 1].map(() => { const m = 0.42 + r() * 0.36, w = 0.15 - i * 0.025; return [m - w, m + w]; })) }; }
// Nine places, eight tiles, one gap. Openings: 1 up, 2 right, 4 down, 8 left.
const STEP = { 1: [0, -1], 2: [1, 0], 4: [0, 1], 8: [-1, 0] }, BACK = { 1: 4, 2: 8, 4: 1, 8: 2 };
export function tiles(seed, slides = 9) {
  const r = rnd(seed), masks = Array(9).fill(0), from = int(r, 3); let to;
  for (;;) { const path = [[0, from]], seen = new Set([from * 3]); for (let k = 0; k < 20 && path[path.length - 1][0] < 2; k++) { const [x, y] = path[path.length - 1], opt = [[1, 0], [1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => b >= 0 && b < 3 && a < 3 && !seen.has(b * 3 + a)); if (!opt.length) break; const p = opt[int(r, opt.length)]; seen.add(p[1] * 3 + p[0]); path.push(p); } if (path[path.length - 1][0] < 2 || path.length < 4 || path.length > 7) continue; to = path[path.length - 1][1]; masks.fill(0); path.forEach(([x, y], i) => { let m = 0; for (const q of [path[i - 1] || [-1, from], path[i + 1] || [3, to]]) m |= +Object.keys(STEP).find((d) => STEP[d][0] === q[0] - x && STEP[d][1] === q[1] - y); masks[y * 3 + x] = m; }); break; }
  const free = masks.map((m, i) => (m ? -1 : i)).filter((i) => i >= 0), gap = free[int(r, free.length)]; for (const i of free) if (i !== gap) masks[i] = [3, 6, 12, 9, 5, 10][int(r, 6)];
  const goal = [...Array(9).keys()], start = goal.slice(), moves = (b) => { const g = b.indexOf(gap), x = g % 3, y = Math.floor(g / 3); return Object.values(STEP).map(([a, c]) => [x + a, y + c]).filter(([a, c]) => a >= 0 && a < 3 && c >= 0 && c < 3).map(([a, c]) => c * 3 + a); }, slide = (b, at) => { const g = b.indexOf(gap); if (!moves(b).includes(at)) return false; [b[g], b[at]] = [b[at], b[g]]; return true; };
  // How far the channel runs from the inlet: the places it passes through, and whether it gets out
  const trace = (b) => { let x = 0, y = from, came = 8; const on = []; for (let k = 0; k < 9; k++) { const at = y * 3 + x, t = b[at], m = t === gap ? 0 : masks[t]; if (!(m & came) || on.includes(at)) return { on, out: false }; on.push(at); const go = m & ~came; if (!STEP[go]) return { on, out: false }; x += STEP[go][0]; y += STEP[go][1]; came = BACK[go]; if (x === 3) return { on, out: y === to }; if (x < 0 || y < 0 || y > 2) return { on, out: false }; } return { on, out: false }; };
  const undo = []; let was = -1; while (undo.length < slides || trace(start).out) { const g = start.indexOf(gap), opt = moves(start).filter((m) => m !== was); const at = opt[int(r, opt.length)]; slide(start, at); undo.unshift(g); was = g; if (undo.length > 60) break; }
  return { masks, from, to, gap, start, goal, undo, slide, trace, done: (b) => trace(b).out };
}
// Lights to be repeated. Each stage is a bit more of the same sequence.
export function sequence(seed, lens = [3, 4, 5], k = 6) { const r = rnd(seed), list = []; while (list.length < lens[lens.length - 1]) { const q = int(r, k); if (q !== list[list.length - 1]) list.push(q); } return { lens, list }; }
// Latches that share springs: pulling one flips those it is wired to
export function links(seed, n = 6) {
  const r = rnd(seed); for (;;) {
    const wire = Array.from({ length: n }, (_, i) => { const o = new Set([(i + 1) % n]); if (r() < 0.45) o.add((i + 2 + int(r, n - 3)) % n); return [...o]; }), mask = wire.map((o, i) => o.reduce((m, q) => m | (1 << q), 1 << i)), start = shuffle(r, [...Array(n).keys()]).slice(0, 3).reduce((m, p) => m ^ mask[p], 0);
    const way = (m) => { let best = null; for (let c = 0; c < 1 << n; c++) { let q = m; for (let i = 0; i < n; i++) if (c & (1 << i)) q ^= mask[i]; if (!q) { const l = [...Array(n).keys()].filter((i) => c & (1 << i)); if (!best || l.length < best.length) best = l; } } return best; };
    if ((way(start)?.length || 0) === 3) return { n, wire, mask, start, way };
  }
}
// Two hands at different speeds. Hold one, let the other catch up: both at the top set a pin.
export function sync(seed, pins = 4, quick = 1) { const r = rnd(seed); return { pins: Array.from({ length: pins }, (_, i) => { const a = (1.15 + r() * 0.5 + i * 0.09) * quick, b = a * (1.35 + r() * 0.45) * (r() < 0.5 ? 1 : -1); return r() < 0.5 ? [a, b] : [b, a]; }) }; }
// Pairs of sockets to be joined without crossing. Laid out from lines that do not cross.
export function paths(seed, n = 5, c = 4) {
  const r = rnd(seed); for (;;) {
    const used = new Set(), list = []; for (let k = 0; k < c; k++) { let done = null; for (let t = 0; t < 30 && !done; t++) { const p = [int(r, n * n)]; if (used.has(p[0])) continue; const len = 3 + int(r, n); while (p.length < len) { const q = p[p.length - 1], x = q % n, y = Math.floor(q / n), opt = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n).map(([a, b]) => b * n + a).filter((z) => !used.has(z) && !p.includes(z) && !p.slice(0, -1).some((w) => near(w, z, n))); if (!opt.length) break; p.push(opt[int(r, opt.length)]); } if (p.length >= 3 && !near(p[0], p[p.length - 1], n)) done = p; } if (!done) break; done.forEach((z) => used.add(z)); list.push(done); }
    if (list.length === c && used.size >= n * n * 0.62) return { n, way: list, ends: list.map((p) => [p[0], p[p.length - 1]]), done: (v) => v.every((p, i) => p.length > 1 && p[0] !== p[p.length - 1] && [p[0], p[p.length - 1]].every((z) => [list[i][0], list[i][list[i].length - 1]].includes(z))) };
  }
}
export const near = (a, b, n) => Math.abs((a % n) - (b % n)) + Math.abs(Math.floor(a / n) - Math.floor(b / n)) === 1;
// Lit squares to be remembered; later ones must be put back turned a quarter
export function memory(seed, counts = [4, 5, 5, 6], n = 4) { const r = rnd(seed); return { n, stages: counts.map((k, i) => { const cells = shuffle(r, [...Array(n * n).keys()]).slice(0, k).sort((a, b) => a - b), turn = i >= 2 ? 1 + (int(r, 2) ? 2 : 0) : 0; return { cells, turn, goal: cells.map((z) => { let x = z % n, y = Math.floor(z / n); for (let q = 0; q < turn; q++) [x, y] = [n - 1 - y, x]; return y * n + x; }).sort((a, b) => a - b) }; }) }; }
// Nine pieces of a family emblem, out of place and turned. Each number: piece x 4 + quarter turns.
export function emblem(seed, n = 9) { const r = rnd(seed); let p; do p = shuffle(r, [...Array(n).keys()]); while (p.filter((x, i) => x === i).length > 2); return { design: int(r, 4), start: p.map((x) => x * 4 + int(r, 4)), done: (v) => v.every((x, i) => x === i * 4) }; }
// Ornaments pressed in the order the clue gives, then turned upright; each drags the next one round with it
export function ornaments(seed, n = 5) { const r = rnd(seed), order = shuffle(r, [...Array(n).keys()]), turn = (v, i, d) => { v[i] = mod(v[i] + d, 4); if (i + 1 < n) v[i + 1] = mod(v[i + 1] - d, 4); return v; }, start = Array(n).fill(0); for (let i = 0; i < n; i++) turn(start, i, 1 + int(r, 3)); if (!start.some(Boolean)) turn(start, 0, 1); return { order, start, turn, done: (v) => v.every((x) => !x), way: (v) => { const i = v.findIndex(Boolean); return i < 0 ? null : [i, v[i] > 2 ? 1 : v[i] === 2 ? 1 : -1]; } }; }
// Gear wheels for a train from the drive to the ornament. Sizes in plate units; pegs further than the train needs are only there to mislead.
export const SIZES = [0.15, 0.21, 0.28];
export function gears(seed, n = 4) {
  const r = rnd(seed), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); for (;;) {
    const list = [{ at: [-0.72, 0.1 + (r() - 0.5) * 0.7], s: 1 }]; let bad = false; for (let i = 0; i < n + 1 && !bad; i++) { const p = list[list.length - 1]; let q = null; for (let t = 0; t < 40 && !q; t++) { const s = i === n ? 1 : int(r, 3), a = (r() - 0.5) * 2.5, d = SIZES[p.s] + SIZES[s], at = [p.at[0] + Math.cos(a) * d, p.at[1] + Math.sin(a) * d]; if (Math.abs(at[0]) + SIZES[s] > 0.99 || at[1] + SIZES[s] > 0.95 || at[1] - SIZES[s] < -0.42) continue; if (list.slice(0, -1).some((o) => far(o.at, at) < SIZES[o.s] + SIZES[s] + 0.05)) continue; q = { at, s }; } if (!q) bad = true; else list.push(q); }
    if (bad || list[n + 1].at[0] < 0.45) continue; const drive = list[0], out = list[n + 1], mid = list.slice(1, -1), pegs = mid.map((m) => m.at), extra = []; for (let t = 0; t < 60 && extra.length < 2; t++) { const at = [(r() - 0.5) * 1.5, -0.2 + r() * 0.95]; if ([...pegs, ...extra, drive.at, out.at].every((o) => far(o, at) > 0.3)) extra.push(at); }
    const order = shuffle(r, [...pegs.map((_, i) => i), ...extra.map((_, i) => n + i)]), all = [...pegs, ...extra], wheels = shuffle(r, [...mid.map((m, i) => ({ s: m.s, home: i })), { s: int(r, 3), home: -1 }]);
    const P = { pegs: order.map((i) => all[i]), wheels: wheels.map((w) => w.s), drive, out, goal: wheels.map((w) => (w.home < 0 ? -1 : order.indexOf(w.home))) };
    P.clash = (v, w, peg) => { const a = P.pegs[peg], s = SIZES[P.wheels[w]]; return [[drive.at, drive.s], [out.at, out.s], ...v.map((p, i) => (p >= 0 && i !== w ? [P.pegs[p], P.wheels[i]] : null)).filter(Boolean)].some(([b, t]) => far(a, b) < s + SIZES[t] - 0.02); };
    P.turning = (v) => { const on = [{ at: drive.at, s: drive.s, d: 1 }], rest = [...v.map((p, i) => (p >= 0 ? { i, at: P.pegs[p], s: P.wheels[i] } : null)).filter(Boolean), { i: -1, at: out.at, s: out.s }], dir = {}; for (let k = 0; k < on.length; k++) for (const q of rest) if (dir[q.i] === undefined && Math.abs(far(on[k].at, q.at) - SIZES[on[k].s] - SIZES[q.s]) < 0.02) { dir[q.i] = -on[k].d; on.push({ ...q, d: dir[q.i] }); } return dir; }; P.done = (v) => P.turning(v)[-1] !== undefined; return P;
  }
}
// Valves that feed gauges. Each feeds its own twice, the next once, and some draw on a third. Bring every gauge to its mark.
export function energy(seed, stages = [3, 4]) { const r = rnd(seed); return { stages: stages.map((n, k) => { for (;;) { const w = Array.from({ length: n }, (_, i) => { const o = Array(n).fill(0); o[i] = 2; o[(i + 1) % n] = 1; if (k && i % 2) o[(i + 2) % n] = -1; return o; }), goal = Array.from({ length: n }, () => 1 + int(r, 4)), read = (v) => w[0].map((_, j) => v.reduce((t, x, i) => t + x * w[i][j], 0)); goal[int(r, n)] = 4; if (read(goal).some((x) => x < 1 || x > 12)) continue; return { n, w, way: goal, target: read(goal), read, done: (v) => read(v).every((x, j) => x === read(goal)[j]) }; } }) }; }
