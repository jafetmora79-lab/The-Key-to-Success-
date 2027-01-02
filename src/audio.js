// Every sound is synthesised, so there is nothing to download.
let ctx, out, rasp, master, muted = false, bus;
const buses = {}, vol = { all: 0.8, work: 1, room: 0.7, ui: 0.8 };

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : vol.all;
  master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  for (const k of ['work', 'room', 'ui']) { buses[k] = ctx.createGain(); buses[k].gain.value = vol[k]; buses[k].connect(master); }
  out = bus = buses.work;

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
export function ambience(dt, { near = 0, quiet = false, siren = 0 } = {}) {
  if (!room) return;
  room.t += dt; room.hush += ((quiet ? 0.12 : 1) - room.hush) * Math.min(1, dt * 1.6);
  const t = ctx.currentTime, set = (g, v) => g.gain.setTargetAtTime(v * room.hush, t, 0.2), slow = 0.75 + 0.25 * Math.sin(room.t * 0.11);
  set(room.rain.g, 0.085 * slow); set(room.patter.g, 0.02 * (0.7 + 0.3 * Math.sin(room.t * 0.23)));
  set(room.road.g, 0.1 + 0.22 * Math.max(0, Math.sin(room.t * 0.13) * Math.sin(room.t * 0.041)) ** 2); set(room.fan.g, 0.018 + near * 0.05); set(room.hum.g, 0.01 + near * 0.012);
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
    g.gain.setTargetAtTime(id === 'hand' ? 0.1 : 0.15, t, 0.12);
    motors[id] = { g, oscs };
  } else if (!on && motors[id]) {
    const m = motors[id]; delete motors[id];
    m.g.gain.setTargetAtTime(0, t, 0.25);
    m.oscs.forEach((o) => { o.frequency.cancelScheduledValues(t); o.frequency.setTargetAtTime(20, t, 0.5); o.stop(t + 1.5); });
  }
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
  if (!ctx) return;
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
function noise(dur, freq, vol, at = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = rasp.src.buffer;
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(bus);
  s.start(t, Math.random()); s.stop(t + dur);
}

export const sfx = {
  tap() { noise(0.06, 3200, 0.9); tone(2350, 0.16, { vol: 0.13 }); tone(3710, 0.1, { vol: 0.07 }); tone(190, 0.07, { vol: 0.3 }); },
  clink() { [2900, 4150, 5300].forEach((f, i) => tone(f * (0.97 + Math.random() * 0.06), 0.28, { vol: 0.06, at: i * 0.022 })); },
  click() { noise(0.03, 1800, 0.5); tone(150, 0.05, { vol: 0.25 }); },
  clunk() { noise(0.09, 500, 0.9); tone(95, 0.18, { vol: 0.5, to: 60 }); tone(1300, 0.07, { vol: 0.06 }); },
  screw(t) { noise(0.025, 1500 + t * 900, 0.28 + t * 0.2); tone(320 + t * 160, 0.03, { type: 'triangle', vol: 0.05 }); },
  creak() { tone(210, 0.2, { type: 'sawtooth', vol: 0.05, to: 290 }); noise(0.18, 900, 0.3); },
  brush(v, n) { noise(0.07, 3600 + Math.random() * 1400, 0.1 + 0.22 * v); if (n > 3) noise(0.05, 6500, 0.16); },
  slot() { noise(0.07, 1400, 0.9); tone(520, 0.12, { type: 'square', vol: 0.05, to: 380 }); noise(0.1, 2600, 0.5, 0.16); tone(430, 0.1, { type: 'square', vol: 0.05, at: 0.32, to: 300 }); noise(0.06, 1200, 0.7, 0.32); },
  tear() { for (let i = 0; i < 9; i++) noise(0.05, 2400 + i * 260 + Math.random() * 500, 0.28 + Math.random() * 0.2, i * 0.032); },
  paper() { noise(0.12, 2600, 0.3); noise(0.09, 4200, 0.25, 0.07); },
  buy() { tone(880, 0.25, { vol: 0.12 }); tone(1320, 0.4, { vol: 0.12, at: 0.09 }); noise(0.06, 400, 0.6, 0.02); },
  level() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.5, { vol: 0.11, at: i * 0.1 })); },
  wrong() { tone(190, 0.16, { type: 'triangle', vol: 0.25 }); tone(150, 0.25, { type: 'triangle', vol: 0.25, at: 0.13 }); },
  cash() { noise(0.05, 2500, 0.6); [1319, 1760, 2637].forEach((f, i) => tone(f, 0.5, { vol: 0.12, at: 0.07 + i * 0.07 })); },
  // the computer
  key() { noise(0.022, 2600 + Math.random() * 900, 0.35); tone(170, 0.03, { vol: 0.08 }); },
  mail() { tone(880, 0.09, { type: 'square', vol: 0.045 }); tone(1175, 0.16, { type: 'square', vol: 0.045, at: 0.11 }); },
  boot() { tone(60, 0.7, { type: 'sawtooth', vol: 0.05, to: 120 }); tone(1000, 0.12, { type: 'square', vol: 0.04, at: 0.5 }); for (let i = 0; i < 7; i++) noise(0.05, 1100, 0.18, 0.7 + i * 0.13); },
  // the door
  knock(n = 3) { for (let i = 0; i < n; i++) { noise(0.06, 260, 1.5, i * 0.42); tone(112, 0.16, { vol: 0.5, at: i * 0.42, to: 78 }); } },
  steps(n = 4) { for (let i = 0; i < n; i++) { noise(0.06, 300, 0.4 * (1 - i / n * 0.7), i * 0.45); tone(85, 0.07, { vol: 0.12 * (1 - i / n * 0.7), at: i * 0.45 }); } },
  latch() { noise(0.04, 2200, 0.8); tone(620, 0.09, { type: 'square', vol: 0.05 }); noise(0.07, 800, 0.9, 0.12); tone(140, 0.12, { vol: 0.35, at: 0.12 }); },
  shutter() { for (let i = 0; i < 12; i++) noise(0.06, 700 + i * 70, 0.3, i * 0.045); noise(0.1, 420, 1.1, 0.56); tone(90, 0.2, { vol: 0.45, at: 0.56, to: 60 }); },
  ping() { tone(1568, 0.5, { vol: 0.1 }); tone(2349, 0.6, { vol: 0.06, at: 0.08 }); },
  scorch() { noise(0.5, 5200, 0.5); tone(190, 0.25, { type: 'triangle', vol: 0.12, to: 120 }); },
  thump() { noise(0.12, 180, 1.4); tone(66, 0.25, { vol: 0.6, to: 44 }); },
  tape() { for (let i = 0; i < 12; i++) noise(0.045, 1500 + i * 170, 0.4, i * 0.028); },
  // locked things
  hinge() { tone(330, 0.5, { type: 'sawtooth', vol: 0.018, to: 410 }); tone(247, 0.6, { type: 'sawtooth', vol: 0.014, at: 0.06, to: 300 }); noise(0.3, 900, 0.14); },
  tumbler(k = 0) { noise(0.03, 2400, 0.6); tone(420 + k * 90, 0.12, { type: 'triangle', vol: 0.14 }); tone(1260 + k * 200, 0.07, { vol: 0.05 }); },
  ratchet() { noise(0.018, 3200, 0.4); tone(300, 0.025, { type: 'square', vol: 0.03 }); },
  slip() { noise(0.1, 500, 0.7); tone(160, 0.2, { type: 'triangle', vol: 0.16, to: 105 }); },
  unlock() { noise(0.05, 1800, 0.9); tone(180, 0.2, { vol: 0.5, to: 110 }); [523, 659, 988].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.06, at: 0.15 + i * 0.09 })); },
  smash(k = 1) { noise(0.16, 900, 1.3 * k); noise(0.25, 2600, 0.7 * k, 0.02); tone(120, 0.25, { vol: 0.6 * k, to: 55 }); },
  sting() { [98, 103.8, 146.8].forEach((f) => tone(f, 2.6, { type: 'triangle', vol: 0.07 })); },
};
const ROOM = ['slot', 'knock', 'steps', 'latch', 'shutter', 'thump', 'tape', 'sting'], UI = ['key', 'mail', 'boot', 'buy', 'level', 'wrong', 'cash', 'click'];
for (const [list, name] of [[ROOM, 'room'], [UI, 'ui']]) for (const k of list) { const f = sfx[k]; sfx[k] = (...a) => { if (!ctx) return; bus = buses[name]; f.apply(sfx, a); bus = buses.work; }; }
