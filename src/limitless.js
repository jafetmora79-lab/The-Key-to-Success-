// After the last lock: nights without end. Commissions never run out, there is no rent, and every rank pays more and asks for more.
// Pure logic. s.endless is null until the story is over and the player chooses to stay.
export const STEP = 1500; // experience from one rank to the next
export const on = (s) => !!s.endless;
export const can = (s) => !!s.flags.end;
export function start(s) { if (!can(s) || s.endless) return false; s.endless = { night: s.night, done: s.done, xp: s.xp }; s.more = Math.max(s.more, 12); return true; }
export const rank = (s) => (s.endless ? 1 + Math.floor(Math.max(0, s.xp - s.endless.xp) / STEP) : 0);
export const toNext = (s) => (s.endless ? (Math.max(0, s.xp - s.endless.xp) % STEP) / STEP : 0);
export const payMul = (s) => (s.endless ? 1 + 0.05 * (rank(s) - 1) : 1);
// The match a demanding client asks for. It closes in on perfect and never quite gets there.
export const match = (s) => Math.min(97, 80 + rank(s));
// Makes an ordinary key commission fit the rank it was written for
export function raise(s, job, r = Math.random) {
  if (!s.endless) return job;
  job.price = Math.round(job.price * payMul(s));
  if (!job.tech && (job.needs?.match || r() < 0.5)) { const was = job.needs?.match; job.needs = { ...job.needs, match: Math.max(was || 0, match(s)) }; if (!was) job.price = Math.round(job.price * 1.25); }
  return job;
}
