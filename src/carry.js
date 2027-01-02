// How a heavy thing gets from the corridor to the side table without going through anything. Pure geometry, no drawing:
// the same function moves the real package and is swept against every wall and machine in the tests.
// Heights are of the lowest point of the package, whatever its own origin is.
import { TABLE, DOOR_X, SOUTH } from './apartment.js';

export const DECK = 0.2; // platform of the trolley, run down
export const SLOTS = [[DOOR_X, 2.3], [DOOR_X - 0.82, 2.5], [DOOR_X + 0.82, 2.5], [DOOR_X - 1.5, 2.45], [DOOR_X + 1.5, 2.45]]; // the corridor: the first is right outside the door
export const INSIDE = [[-1.24, 1.2], [-1.24, 1.5], [-1.5, 0.9]]; // small boxes that came out of bigger ones
// The leaf turns on this post, into the room. Nothing may be inside its sweep while it shuts, you included
export const HINGE = [DOOR_X + 0.43, SOUTH], SWEEP = 0.95;
export const clearOfDoor = (bundle, p) => { const far = (x, z) => Math.hypot(x - HINGE[0], z - HINGE[1]), reach = Math.max(Math.hypot(bundle.width, bundle.depth) / 2, bundle.heavy ? 0.37 : 0); return p.z < SOUTH && far(p.x, p.z) > SWEEP + reach && far(p.eye[0], p.eye[2]) > SWEEP; };
const CARRY = 0.72, CLEAR = 0.055, EDGE = TABLE.x + 0.36;
const smooth = (t) => t * t * (3 - 2 * t), mix = (a, b, k) => a + (b - a) * k;
// Through points at an even speed, corners rounded
function along(pts, k) {
  const len = pts.slice(1).map((p, i) => Math.hypot(...p.map((v, n) => v - pts[i][n]))), all = len.reduce((a, b) => a + b, 0) || 1; let at = Math.max(0, Math.min(1, k)) * all, i = 0; while (i < len.length - 1 && at > len[i]) at -= len[i++];
  const u = len[i] ? Math.min(1, at / len[i]) : 1, p = (n) => pts[Math.max(0, Math.min(pts.length - 1, n))], a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
  return b.map((_, n) => { const straight = mix(b[n], c[n], u), curve = 0.5 * (2 * b[n] + (c[n] - a[n]) * u + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * u * u + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * u * u * u); return mix(straight, curve, 0.6); });
}
// bundle: { depth, kg, heavy } (depth: how far it reaches from front to back). from: { x, y, z, a }. top: height of the table.
// Returns { phases: [{ id, secs }], at(id, k) } where at() gives { x, y, z, a, deck, eye: [x, y, z], look: [x, y, z] }
export function journey(bundle, from, top, { a: a1 = Math.PI / 2 } = {}) {
  const { heavy } = bundle, slow = 1 + Math.min(0.5, (bundle.kg || 1) / 120), front = Math.max(EDGE + bundle.depth / 2 + 0.1, EDGE + (heavy ? 0.28 : 0)), outside = from.z > 1.8, low = heavy ? DECK : Math.max(CARRY, from.y), high = top + CLEAR;
  const way = outside ? [[from.x, from.z], ...(Math.abs(from.x - DOOR_X) > 0.1 ? [[DOOR_X, 2.3]] : []), [DOOR_X, 1.95], [DOOR_X, 1.12], [Math.max(front, -0.9) + 0.08, 0.62], [front, TABLE.z]] : from.z > 1.55 ? [[from.x, from.z], [DOOR_X, 1.1], [Math.max(front, -0.9) + 0.08, 0.62], [front, TABLE.z]] : [[from.x, from.z], [front + 0.05, 0.8], [front, TABLE.z]];
  const eyes = outside ? [[DOOR_X, 1.5, 1.18], [DOOR_X + 0.02, 1.5, 0.85], [DOOR_X + 0.14, 1.48, 0.12], [-0.16, 1.42, 0.05], [-0.14, 1.36, TABLE.z]] : [[DOOR_X + 0.06, 1.5, 0.42], [-0.3, 1.46, 0.1], [-0.14, 1.36, TABLE.z]];
  const phases = [{ id: 'lift', secs: (heavy ? 0.45 : 0.6) * slow }, { id: 'walk', secs: (outside ? 1.55 : 1) * slow }, { id: 'raise', secs: (heavy ? 0.6 : 0.3) * slow }, { id: 'over', secs: 0.5 * slow }, { id: 'set', secs: 0.32 * slow }];
  const turn = (k) => mix(from.a, a1, smooth(Math.max(0, Math.min(1, (k - 0.42) / 0.5))));
  return { phases, front, at(id, k) {
    const s = smooth(Math.max(0, Math.min(1, k))), P = { lift: () => [way[0][0], heavy ? from.y : mix(from.y, low, s), way[0][1], from.a], walk: () => { const [x, z] = along(way, s); return [x, heavy ? Math.max(DECK, from.y) : low, z, turn(s)]; }, raise: () => [front, mix(low, Math.max(low, high), s), TABLE.z, a1], over: () => [mix(front, TABLE.x, s), Math.max(low, high), TABLE.z, a1], set: () => [TABLE.x, mix(Math.max(low, high), top, s), TABLE.z, a1] }[id]();
    const [x, y, z, a] = P, done = id === 'lift' ? 0 : id === 'walk' ? s : 1, eye = along(eyes, done), cart = ['over', 'set'].includes(id) ? [front, TABLE.z, a1, Math.max(low, high)] : [x, z, a, y];
    return { x, y, z, a, cart, eye: [eye[0], eye[1] - (id === 'lift' ? Math.sin(k * Math.PI) * 0.1 : 0), eye[2]], look: [x, y + 0.24 + (done === 1 ? 0 : 0.1), z] };
  } };
}
