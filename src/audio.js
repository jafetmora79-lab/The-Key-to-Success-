// Every sound is synthesised, so there is nothing to download.
let ctx, out, rasp, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  out = ctx.createGain();
  out.gain.value = muted ? 0 : 0.8;
  const limit = ctx.createDynamicsCompressor();
  out.connect(limit).connect(ctx.destination);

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
}

export function setMuted(m) {
  muted = m;
  if (ctx) out.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.02);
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
  o.connect(g).connect(out);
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
  s.connect(f).connect(g).connect(out);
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
  bell() { [1568, 3136, 4710].forEach((f, i) => tone(f, 1.1 - i * 0.3, { vol: 0.13 / (i + 1) })); },
  cash() { noise(0.05, 2500, 0.6); [1319, 1760, 2637].forEach((f, i) => tone(f, 0.5, { vol: 0.12, at: 0.07 + i * 0.07 })); },
  blip(pitch = 1) { tone(210 * pitch * (0.9 + Math.random() * 0.3), 0.055, { type: 'triangle', vol: 0.13 }); },
};
