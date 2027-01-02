// Every sound is synthesised, so there is nothing to download.
import { startMusic } from './music.js';
let ctx, out, rasp, master, muted = false, bus, white;
const buses = {}, vol = { all: 0.8, work: 1, room: 0.7, ui: 0.8, music: 0.5 };

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : vol.all;
  master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  for (const k of ['work', 'room', 'ui', 'music']) { buses[k] = ctx.createGain(); buses[k].gain.value = vol[k]; buses[k].connect(master); }
  out = bus = buses.work;
  // Plain noise, and a small bare room for things to sound in
  const wn = ctx.sampleRate * 3; white = ctx.createBuffer(1, wn, ctx.sampleRate); { const d = white.getChannelData(0); for (let i = 0; i < wn; i++) d[i] = Math.random() * 2 - 1; }
  const rn = Math.floor(ctx.sampleRate * 0.55), ir = ctx.createBuffer(2, rn, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0, lo = 0; i < rn; i++) { lo += (Math.random() * 2 - 1 - lo) * (0.75 - 0.5 * (i / rn)); d[i] = lo * (1 - i / rn) ** 4; } }
  const walls = ctx.createConvolver(), wet = ctx.createGain(); walls.buffer = ir; wet.gain.value = 0.16; walls.connect(wet).connect(master); buses.work.connect(walls); buses.room.connect(walls);

  // File teeth: noise chopped into uneven little ticks. Played faster as the hand moves faster.
  const sr = ctx.sampleRate;
  const buf = ctx.createBuffer(1, sr * 2, sr);
  const d = buf.getChannelData(0);
  for (let i = 0, next = 0, env = 0; i < d.length; i++) {
    if (i >= next) { env = 0.55 + Math.random() * 0.45; next = i + sr * (0.0028 + Math.random() * 0.0014); }
    env *= 0.9925;
    d[i] = (Math.random() * 2 - 1) * (0.18 + env);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  const body = ctx.createBiquadFilter(); body.type = 'bandpass'; body.frequency.value = 2100; body.Q.value = 1.1;
  const ring = ctx.createBiquadFilter(); ring.type = 'peaking'; ring.frequency.value = 4300; ring.Q.value = 5; ring.gain.value = 11;
  const gain = ctx.createGain(); gain.gain.value = 0;
  src.connect(body).connect(ring).connect(gain).connect(out);
  src.start();
  rasp = { src, body, ring, gain };
  startRoom();
  startMusic(ctx, buses.music, white);
}

const setGain = (g, v) => ctx && g.gain.setTargetAtTime(v, ctx.currentTime, 0.03);
export function setMuted(m) { muted = m; if (ctx) setGain(master, m ? 0 : vol.all); }
export function setVolumes(v) { Object.assign(vol, v); if (!ctx) return; setMuted(muted); for (const k in buses) setGain(buses[k], vol[k]); }

// ---------- the room: rain, hum, far traffic, pipes ----------
let room;
function loop(filter, freq, q, rate = 1) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = room.noise; s.loop = true; s.playbackRate.value = rate; f.type = filter; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
  s.connect(f).connect(g).connect(buses.room); s.start(0, Math.random() * 3); return { g, f };
}
function startRoom() {
  const n = ctx.sampleRate * 4, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0, lo = 0; i < n; i++) { const w = Math.random() * 2 - 1; lo += (w - lo) * 0.35; d[i] = lo * 1.3 + (Math.random() < 0.0009 ? (Math.random() - 0.5) * 2.4 : 0); }
  room = { noise: b, t: 0, next: 6, hush: 1 };
  room.rain = loop('bandpass', 1500, 0.4); room.patter = loop('highpass', 3600, 0.3, 1.3); room.road = loop('lowpass', 170, 0.7, 0.5); room.fan = loop('bandpass', 320, 1.5, 0.8);
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 100; g.gain.value = 0.012; o.connect(g).connect(buses.room); o.start(); room.hum = { g };
  const w = ctx.createOscillator(), wg = ctx.createGain(); w.type = 'sine'; w.frequency.value = 600; wg.gain.value = 0; w.connect(wg).connect(buses.room); w.start(); room.siren = { o: w, g: wg };
}
// near: 0..1 how close you sit to the computer. quiet: somebody is at the door and the room holds its breath.
export function ambience(dt, { near = 0, quiet = false, siren = 0, rain = 0.8, dawn = 0 } = {}) {
  if (!room) return;
  room.t += dt; room.hush += ((quiet ? 0.12 : 1) - room.hush) * Math.min(1, dt * 1.6);
  const t = ctx.currentTime, set = (g, v) => g.gain.setTargetAtTime(v * room.hush, t, 0.2), slow = 0.75 + 0.25 * Math.sin(room.t * 0.11);
  const day = Math.max(0, (dawn - 0.7) / 0.3); // towards morning the rain thins out and the first traffic is heard, a long way off
  set(room.rain.g, 0.1 * slow * rain * (1 - day * 0.4)); set(room.patter.g, 0.025 * rain * (0.7 + 0.3 * Math.sin(room.t * 0.23)));
  set(room.road.g, 0.1 + 0.16 * day + 0.22 * Math.max(0, Math.sin(room.t * 0.13) * Math.sin(room.t * 0.041)) ** 2); set(room.fan.g, 0.018 + near * 0.05); set(room.hum.g, 0.01 + near * 0.012);
  room.siren.o.frequency.setTargetAtTime(560 + 190 * (Math.sin(room.t * 3.2) > 0 ? 1 : 0), t, 0.06); room.siren.g.gain.setTargetAtTime(siren * 0.02, t, 0.8);
  if ((room.next -= dt) < 0 && !quiet) { room.next = 14 + Math.random() * 30; bus = buses.room; const k = Math.random(); // old building noises
    if (k < 0.45) for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) { noise(0.05, 700, 0.12, i * 0.22); tone(240 - i * 9, 0.3, { vol: 0.03, at: i * 0.22 }); }
    else if (k < 0.75) for (let i = 0; i < 5; i++) { noise(0.07, 210, 0.16, i * 0.52); tone(70, 0.08, { vol: 0.05, at: i * 0.52 }); } // steps upstairs
    else tone(92, 1.6, { type: 'sawtooth', vol: 0.008, to: 70 });
    bus = buses.work; }
}

// speed 0..1, push = away from you, depth 0..1 into the notch, pitch by tool, bite = metal coming off right now
export function fileSound(speed, push, depth, pitch = 1, bite = 0.5, rough = 0.4) {
  if (!rasp) return;
  const t = ctx.currentTime;
  rasp.gain.gain.setTargetAtTime(speed < 0.02 ? 0 : (push ? 0.95 : 0.5) * Math.pow(speed, 0.6) * (0.3 + 0.7 * Math.min(1, bite * 2)) * (0.62 + rough * 0.6), t, speed < 0.02 ? 0.03 : 0.012);
  rasp.src.playbackRate.setTargetAtTime((0.5 + speed * 0.95) * pitch, t, 0.03);
  rasp.body.frequency.setTargetAtTime(((push ? 2500 : 1700) * (1 - depth * 0.3) + speed * 900) * pitch, t, 0.03);
  rasp.ring.frequency.setTargetAtTime(5600 - depth * 1500 - rough * 2000, t, 0.05);
  rasp.ring.gain.setTargetAtTime(5 + rough * 12, t, 0.05); // coarse teeth chatter, fine ones whisper
}

// Motors: a hum with a little whine that winds up and down. grind(): metal meeting a wheel.
const motors = {};
export function motor(id, on, pitch = 1) {
  if (!ctx) return;
  const t = ctx.currentTime;
  if (on && !motors[id]) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter();
    g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 900;
    const oscs = [[58, 'sawtooth', 0.5], [116.5, 'triangle', 0.6], [700, 'sine', 0.05]].map(([hz, type, v]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = type; og.gain.value = v; o.frequency.setValueAtTime(hz * 0.25 * pitch, t); o.frequency.exponentialRampToValueAtTime(hz * pitch, t + 0.7);
      o.connect(og).connect(f); o.start(t); return o;
    });
    f.connect(g).connect(out);
    g.gain.setTargetAtTime(id === 'hand' ? 0.1 : id === 'vac' ? 0.045 : 0.15, t, 0.12);
    motors[id] = { g, oscs };
  } else if (!on && motors[id]) {
    const m = motors[id]; delete motors[id];
    m.g.gain.setTargetAtTime(0, t, 0.25);
    m.oscs.forEach((o) => { o.frequency.cancelScheduledValues(t); o.frequency.setTargetAtTime(20, t, 0.5); o.stop(t + 1.5); });
  }
}
// Air rushing through the extractor: motor underneath, hiss on top. k: how fast it is turning
let air;
export function suction(k) {
  motor('vac', k > 0.25, 1.7); if (!ctx) return;
  if (!air) { if (k <= 0) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = white; s.loop = true; f.type = 'bandpass'; f.Q.value = 0.7; g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(); air = { f, g }; }
  const t = ctx.currentTime; air.g.gain.setTargetAtTime(k * 0.05, t, 0.08); air.f.frequency.setTargetAtTime(380 + k * 1500, t, 0.08);
}
let wheel;
export function grind(level, pitch = 1) {
  if (!ctx) return;
  if (!wheel) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = rasp.src.buffer; s.loop = true; s.playbackRate.value = 2.2; f.type = 'bandpass'; f.Q.value = 2.2; g.gain.value = 0;
    s.connect(f).connect(g).connect(out); s.start(); wheel = { f, g };
  }
  wheel.f.frequency.setTargetAtTime(2400 * pitch, ctx.currentTime, 0.05);
  wheel.g.gain.setTargetAtTime(level * 0.42, ctx.currentTime, 0.04);
}

function tone(freq, dur, { type = 'sine', vol = 0.2, at = 0, to } = {}) {
  if (!ctx || freq > 15000) return; // above hearing
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus);
  o.start(t); o.stop(t + dur + 0.02);
}
// to: where the filter slides. attack: 0 for a knock, longer for a swish. q: narrow rings, wide hisses
function noise(dur, freq, vol, at = 0, { to, attack = 0.001, q = 0.8, type = 'bandpass' } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = white; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * 0.62, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * 2); s.stop(t + attack + dur + 0.02);
}
// Something solid being struck: a handful of overtones that don't line up, the high ones gone first
const STEEL = [1, 2.76, 5.4, 8.93], BRASS = [1, 1.52, 2.44, 3.38, 5.1], WOOD = [1, 1.57, 2.31], IRON = [1, 1.34, 2.09, 2.87, 4.2];
const vary = (x, by = 0.05) => x * (1 - by + Math.random() * by * 2);
function strike(freq, dur, vol, { body = STEEL, at = 0 } = {}) { freq = vary(freq, 0.035); body.forEach((k, i) => tone(vary(freq * k, 0.006), dur / (1 + i * 0.75), { vol: vol / (1 + i * 0.7), at })); }

export const sfx = {
  tap() { noise(0.018, 4200, 1.1); strike(1150, 0.16, 0.16); tone(vary(185), 0.06, { vol: 0.34, to: 110 }); noise(0.05, 900, 0.5, 0.004); },
  slurp() { noise(0.05, vary(2600, 0.3), 0.1, 0, { to: 900 }); }, // a filing going up the hose
  clink() { const f = vary(2350, 0.12); strike(f, 0.3, 0.07, { body: BRASS }); noise(0.008, 6500, 0.35); if (Math.random() < 0.75) strike(f * 1.13, 0.2, 0.035, { body: BRASS, at: 0.045 + Math.random() * 0.04 }); if (Math.random() < 0.4) strike(f * 0.94, 0.14, 0.02, { body: BRASS, at: 0.13 }); },
  ink() { noise(0.022, 900, 0.55); tone(vary(120), 0.045, { vol: 0.28, to: 62 }); noise(0.03, 4200, 0.12, 0.03); }, // a rubber stamp, and the paper letting go of it
  stamp() { noise(0.05, 620, 0.9); tone(92, 0.11, { vol: 0.55, to: 44 }); noise(0.05, 3600, 0.16, 0.07); },
  click() { noise(0.01, 2600, 0.6); tone(vary(210), 0.03, { vol: 0.2, to: 130 }); noise(0.008, 3400, 0.3, 0.045); },
  clunk() { noise(0.03, 1100, 0.9); strike(210, 0.2, 0.2, { body: IRON }); tone(92, 0.16, { vol: 0.5, to: 55 }); noise(0.09, 320, 0.8, 0.004); },
  screw(t) { noise(0.014, 2100 + t * 900, 0.34 + t * 0.2, 0, { q: 2 }); strike(430 + t * 170, 0.04, 0.035, { body: IRON }); },
  creak() { for (let i = 0; i < 9; i++) { const k = i / 9; noise(0.014, 700 + k * 500, 0.3 * (1 - k * 0.5), k * 0.26 + Math.random() * 0.012, { q: 7 }); tone(vary(190 + k * 80), 0.02, { type: 'triangle', vol: 0.05, at: k * 0.26 }); } },
  brush(v, n) { noise(0.1, vary(3400, 0.15), 0.12 + 0.2 * v, 0, { attack: 0.03, to: 5200, q: 0.5 }); if (n > 3) for (let i = 0; i < 2; i++) strike(vary(2600, 0.2), 0.05, 0.012, { at: Math.random() * 0.08 }); },
  slot() { strike(620, 0.22, 0.09, { body: IRON }); noise(0.03, 1800, 0.8); noise(0.2, 2200, 0.34, 0.1, { attack: 0.07, to: 4200, q: 0.5 }); strike(540, 0.25, 0.1, { body: IRON, at: 0.34 }); noise(0.04, 1200, 0.8, 0.34); strike(560, 0.12, 0.04, { body: IRON, at: 0.43 }); },
  tear() { noise(0.34, 1500, 0.42, 0, { attack: 0.05, to: 5200, q: 0.6 }); for (let i = 0; i < 22; i++) noise(0.012, 1800 + i * 150 + Math.random() * 900, 0.3 + Math.random() * 0.3, i * 0.015 + Math.random() * 0.01); },
  paper() { noise(0.16, 1900, 0.26, 0, { attack: 0.05, to: 4600, q: 0.5 }); noise(0.12, 5200, 0.16, 0.1, { attack: 0.04, to: 2600, q: 0.5 }); for (let i = 0; i < 4; i++) noise(0.01, 3000 + Math.random() * 3000, 0.16, Math.random() * 0.22); },
  strap() { noise(0.16, 900, 0.3, 0, { attack: 0.1, to: 2600, q: 2 }); noise(0.02, 1500, 0.5, 0.2); tone(150, 0.09, { vol: 0.18, at: 0.2, to: 85 }); this.clink(); },
  buy() { noise(0.02, 1500, 0.7); tone(140, 0.08, { vol: 0.35, to: 90 }); strike(1047, 0.5, 0.1, { body: BRASS, at: 0.06 }); strike(1568, 0.7, 0.08, { body: BRASS, at: 0.15 }); },
  level() { [523, 659, 784, 988, 1175].forEach((f, i) => { tone(f, 0.9, { type: 'triangle', vol: 0.07, at: i * 0.085 }); tone(f * 2, 0.5, { vol: 0.03, at: i * 0.085 }); }); [262, 392].forEach((f) => tone(f, 1.6, { type: 'triangle', vol: 0.05, at: 0.42 })); },
  wrong() { for (const [f, at] of [[196, 0], [155.6, 0.16]]) { tone(f, 0.3, { type: 'triangle', vol: 0.2, at }); tone(f / 2, 0.3, { vol: 0.16, at }); } noise(0.04, 300, 0.5); },
  cash() { noise(0.03, 1700, 0.9); strike(330, 0.12, 0.12, { body: IRON }); noise(0.1, 900, 0.5, 0.05, { to: 400 }); strike(2093, 0.9, 0.1, { body: BRASS, at: 0.1 }); strike(2637, 1.1, 0.07, { body: BRASS, at: 0.17 }); for (let i = 0; i < 4; i++) strike(vary(3600, 0.2), 0.1, 0.018, { body: BRASS, at: 0.26 + i * 0.05 + Math.random() * 0.02 }); },
  // the computer
  key() { const d = Math.random() * 0.006; noise(0.008, vary(3600, 0.2), 0.4, d); tone(vary(240, 0.12), 0.022, { vol: 0.1, at: d, to: 150 }); noise(0.008, vary(2300, 0.2), 0.16, 0.05 + d); },
  mail() { tone(880, 0.09, { type: 'square', vol: 0.045 }); tone(1175, 0.16, { type: 'square', vol: 0.045, at: 0.11 }); },
  boot() { tone(60, 0.7, { type: 'sawtooth', vol: 0.05, to: 120 }); tone(1000, 0.12, { type: 'square', vol: 0.04, at: 0.5 }); for (let i = 0; i < 7; i++) noise(0.05, 1100, 0.18, 0.7 + i * 0.13); },
  // the door
  knock(n = 3) { for (let i = 0; i < n; i++) { const at = i * 0.42 + Math.random() * 0.03; strike(138, 0.16, 0.42, { body: WOOD, at }); noise(0.025, 700, 1, at); noise(0.12, 190, 0.9, at); } },
  steps(n = 4) { for (let i = 0; i < n; i++) { const k = 1 - (i / n) * 0.7, at = i * 0.45 + Math.random() * 0.03; tone(vary(82), 0.09, { vol: 0.17 * k, at, to: 50 }); noise(0.05, vary(360, 0.2), 0.4 * k, at); noise(0.05, 1500, 0.09 * k, at + 0.09); } },
  latch() { strike(900, 0.1, 0.07, { body: IRON }); noise(0.015, 2600, 0.8); noise(0.05, 900, 0.9, 0.13); strike(260, 0.16, 0.18, { body: IRON, at: 0.13 }); tone(120, 0.12, { vol: 0.35, at: 0.13, to: 70 }); },
  shutter() { for (let i = 0; i < 12; i++) noise(0.06, 700 + i * 70, 0.3, i * 0.045); noise(0.1, 420, 1.1, 0.56); tone(90, 0.2, { vol: 0.45, at: 0.56, to: 60 }); },
  // a banknote counted on to the pile, each a little higher than the last; and a blank finding its hook
  note(i = 0) { noise(0.05, vary(2600 + i * 120), 0.42, 0, { attack: 0.008, to: 4800, q: 0.7 }); tone(330 * 1.0595 ** (i * 2), 0.12, { type: 'triangle', vol: 0.06, at: 0.02 }); },
  hook(i = 0) { noise(0.008, 5200, 0.3); strike(1500 * 1.0595 ** (i % 12), 0.16, 0.055, { body: BRASS }); },
  // the wall clock: a soft ding or two for the hour, and a slow three for six in the morning
  chime(n = 1) { for (let i = 0; i < n; i++) strike(1175, 1.4, 0.045, { body: BRASS, at: i * 0.5 }); },
  bell() { for (let i = 0; i < 3; i++) { strike(523, 2, 0.11, { body: BRASS, at: i * 0.75 }); strike(262, 2.2, 0.08, { body: BRASS, at: i * 0.75 }); } },
  ping() { strike(1568, 0.9, 0.08, { body: BRASS }); strike(2349, 1.1, 0.06, { body: BRASS, at: 0.09 }); },
  scorch() { noise(0.7, 6500, 0.5, 0, { attack: 0.03, to: 2800, q: 0.5 }); for (let i = 0; i < 9; i++) noise(0.012, 3000 + Math.random() * 4000, 0.4, Math.random() * 0.5); },
  walkup(n = 5) { for (let i = 0; i < n; i++) { const k = 0.25 + (i / n) * 0.75, at = i * 0.45 + Math.random() * 0.03; tone(vary(82), 0.09, { vol: 0.15 * k, at, to: 50 }); noise(0.05, vary(340, 0.2), 0.36 * k, at); } },
  setdown(heavy) { tone(heavy ? 58 : 92, 0.2, { vol: heavy ? 0.5 : 0.3, to: 40 }); noise(0.1, heavy ? 150 : 300, heavy ? 1.1 : 0.6); noise(0.06, 1400, 0.12, 0.06, { attack: 0.02 }); },
  softknock() { for (let i = 0; i < 2; i++) { const at = i * 0.24; strike(150, 0.1, 0.26, { body: WOOD, at }); noise(0.02, 800, 0.5, at); } },
  handle() { strike(560, 0.06, 0.12, { body: BRASS }); noise(0.03, 1500, 0.3); noise(0.025, 2100, 0.3, 0.16); },
  doorOpen() { noise(0.05, 300, 0.5); for (let i = 0; i < 12; i++) { const k = i / 12; noise(0.014, 480 + Math.sin(k * 4) * 160, 0.16, 0.08 + k * 0.6 + Math.random() * 0.01, { q: 9 }); } noise(0.7, 320, 0.1, 0.05, { attack: 0.2 }); },
  doorShut() { tone(96, 0.16, { vol: 0.4, to: 55 }); noise(0.09, 240, 1); noise(0.02, 1700, 0.5, 0.03); },
  wheels(s = 1.4) { for (let t = 0; t < s; t += 0.11) { noise(0.06, 260 + Math.random() * 160, 0.16, t, { attack: 0.02 }); if (Math.random() < 0.3) noise(0.01, 2600, 0.12, t, { q: 6 }); } },
  pump() { for (let i = 0; i < 3; i++) { noise(0.12, 420, 0.3, i * 0.18, { attack: 0.03, to: 900 }); noise(0.02, 1900, 0.2, i * 0.18 + 0.12); } },
  pickup() { noise(0.14, 900, 0.3, 0, { attack: 0.03, to: 420 }); noise(0.05, 1900, 0.16, 0.08); tone(110, 0.08, { vol: 0.1, at: 0.03 }); },
  rip() { noise(0.07, 1700, 0.4, 0, { attack: 0.006, to: 3600, q: 1.1 }); for (let i = 0; i < 5; i++) noise(0.008, 2000 + Math.random() * 1600, 0.3, Math.random() * 0.06); }, // as far as the blade has just moved
  flap() { noise(0.09, 620, 0.5, 0, { attack: 0.012, to: 300 }); noise(0.05, 1800, 0.18, 0.05, { attack: 0.01 }); tone(150, 0.06, { vol: 0.12, to: 90, at: 0.04 }); },
  flatten() { for (let i = 0; i < 3; i++) noise(0.12, 480 + i * 120, 0.4, i * 0.08, { attack: 0.02, to: 260 }); tone(80, 0.1, { vol: 0.2, at: 0.2, to: 50 }); },
  pry() { noise(0.12, 700, 0.34, 0, { attack: 0.03, to: 1300, q: 5 }); tone(vary(210), 0.1, { type: 'sawtooth', vol: 0.05, to: 330 }); strike(vary(340), 0.07, 0.16, { body: WOOD, at: 0.09 }); },
  unstrap() { noise(0.05, 2600, 0.24, 0, { attack: 0.01, to: 1500 }); strike(vary(900), 0.08, 0.12, { at: 0.04 }); },
  rustle() { for (let i = 0; i < 9; i++) noise(0.014 + Math.random() * 0.03, 2200 + Math.random() * 4200, 0.12 + Math.random() * 0.16, Math.random() * 0.34, { attack: 0.004 }); noise(0.3, 2600, 0.14, 0, { attack: 0.08, to: 4800, q: 0.5 }); },
  fabric() { noise(0.28, 700, 0.3, 0, { attack: 0.09, to: 1200, q: 0.4 }); noise(0.16, 420, 0.24, 0.14, { attack: 0.05, to: 260 }); },
  foam() { noise(0.16, 1100, 0.16, 0, { attack: 0.05, to: 700, q: 3 }); noise(0.12, 260, 0.3, 0.1, { attack: 0.03 }); },
  slide() { noise(0.45, 380, 0.34, 0, { attack: 0.08, to: 260 }); },
  heavy() { tone(52, 0.34, { vol: 0.8, to: 34 }); noise(0.16, 130, 1.6); noise(0.05, 620, 0.6); noise(0.14, 2000, 0.12, 0.06, { attack: 0.03 }); },
  thump() { tone(74, 0.26, { vol: 0.65, to: 40 }); noise(0.13, 170, 1.4); noise(0.03, 800, 0.5); noise(0.1, 2400, 0.1, 0.05, { attack: 0.03 }); },
  tape() { noise(0.4, 1500, 0.34, 0, { attack: 0.02, to: 4200, q: 1.2 }); for (let i = 0; i < 26; i++) noise(0.01, 1700 + i * 90, 0.4 + Math.random() * 0.25, i * 0.014 + Math.random() * 0.005); },
  // locked things
  hinge() { for (let i = 0; i < 16; i++) { const k = i / 16; noise(0.016, 620 + Math.sin(k * 5) * 220, 0.24, k * 0.5 + Math.random() * 0.014, { q: 9 }); } noise(0.5, 400, 0.14, 0, { attack: 0.15 }); },
  clasp(i = 0) { noise(0.008, 4200, 0.7); strike(1250 - i * 90, 0.12, 0.14, { body: IRON }); tone(vary(190), 0.05, { vol: 0.22, to: 110 }); noise(0.04, 1500, 0.3, 0.05); }, // sprung, and glad to be
  clamp(i = 0) { noise(0.06, 900, 0.5, 0, { attack: 0.02, to: 1700, q: 3 }); strike(310 - i * 30, 0.22, 0.26, { body: IRON, at: 0.07 }); tone(88, 0.14, { vol: 0.4, at: 0.07, to: 50 }); },
  zipper() { for (let i = 0; i < 30; i++) noise(0.009, 2300 + i * 75, 0.2 + Math.random() * 0.12, i * 0.016); },
  bolts() { noise(0.2, 420, 0.4, 0, { attack: 0.06, to: 300, q: 3 }); strike(170, 0.3, 0.34, { body: IRON, at: 0.2 }); tone(64, 0.24, { vol: 0.55, at: 0.2, to: 40 }); },
  groan() { for (let i = 0; i < 26; i++) { const k = i / 26; noise(0.03, 190 + Math.sin(k * 7) * 70, 0.34, k * 1.5 + Math.random() * 0.02, { q: 8 }); } tone(58, 1.5, { vol: 0.16, to: 47 }); noise(1.4, 110, 0.5, 0, { attack: 0.3, to: 80 }); },
  board() { for (let i = 0; i < 9; i++) { const k = i / 9; noise(0.02, 380 + k * 420, 0.3, k * 0.5 + Math.random() * 0.02, { q: 7 }); } strike(150, 0.12, 0.2, { body: WOOD, at: 0.05 }); },
  rest(heavy) { tone(heavy ? 62 : 120, 0.12, { vol: heavy ? 0.4 : 0.2, to: 50 }); noise(0.04, heavy ? 300 : 800, 0.5); },
  glass() { strike(vary(2900, 0.06), 0.5, 0.06, { body: BRASS }); strike(vary(4300, 0.06), 0.35, 0.03, { body: BRASS, at: 0.012 }); noise(0.006, 7000, 0.3); },
  coins() { for (let i = 0; i < 5; i++) strike(vary(3100, 0.18), 0.16, 0.045, { body: BRASS, at: i * 0.045 + Math.random() * 0.03 }); noise(0.05, 5200, 0.16); },
  jewel() { for (let i = 0; i < 7; i++) strike(vary(4600, 0.2), 0.09, 0.018, { body: BRASS, at: i * 0.028 }); strike(vary(2600), 0.5, 0.03, { body: BRASS, at: 0.16 }); },
  electric() { noise(0.02, 2400, 0.4); tone(vary(310), 0.03, { type: 'square', vol: 0.03, at: 0.04 }); tone(vary(620), 0.04, { type: 'square', vol: 0.02, at: 0.09 }); noise(0.03, 900, 0.3, 0.02); },
  tumbler(k = 0) { noise(0.012, 2900, 0.7); strike(620 + k * 90, 0.14, 0.12, { body: IRON }); tone(150, 0.05, { vol: 0.25, to: 100 }); },
  ratchet() { noise(0.008, vary(3400, 0.1), 0.5); strike(1300, 0.03, 0.035, { body: IRON }); },
  slip() { noise(0.1, 500, 0.7); tone(160, 0.2, { type: 'triangle', vol: 0.16, to: 105 }); },
  unlock() { noise(0.02, 2200, 0.9); strike(330, 0.24, 0.2, { body: IRON }); tone(130, 0.18, { vol: 0.5, to: 70 }); noise(0.05, 800, 0.7, 0.1); [392, 523, 659, 784].forEach((f, i) => tone(f, 0.9, { type: 'triangle', vol: 0.05, at: 0.2 + i * 0.08 })); },
  smash(k = 1) { noise(0.03, 1500, 1.5 * k); noise(0.3, 700, 1.1 * k, 0.004, { to: 250 }); tone(110, 0.28, { vol: 0.6 * k, to: 45 }); strike(300, 0.3, 0.14 * k, { body: IRON }); for (let i = 0; i < 7; i++) noise(0.03, 900 + Math.random() * 2600, 0.5 * k, 0.05 + Math.random() * 0.22); },
  sting() { [98, 103.8, 146.8].forEach((f) => tone(f, 2.6, { type: 'triangle', vol: 0.07 })); },
};
const ROOM = ['walkup', 'setdown', 'softknock', 'handle', 'doorOpen', 'doorShut', 'wheels', 'pump', 'pickup', 'slide', 'rip', 'flap', 'flatten', 'pry', 'unstrap', 'clasp', 'clamp', 'zipper', 'bolts', 'groan', 'board', 'rest', 'glass', 'coins', 'jewel', 'electric', 'rustle', 'fabric', 'foam', 'heavy', 'slot', 'knock', 'steps', 'latch', 'shutter', 'thump', 'tape', 'sting', 'chime', 'bell'], UI = ['key', 'mail', 'boot', 'buy', 'level', 'wrong', 'cash', 'click', 'ink', 'stamp'];
for (const [list, name] of [[ROOM, 'room'], [UI, 'ui']]) for (const k of list) { const f = sfx[k]; sfx[k] = (...a) => { if (!ctx) return; bus = buses[name]; f.apply(sfx, a); bus = buses.work; }; }
