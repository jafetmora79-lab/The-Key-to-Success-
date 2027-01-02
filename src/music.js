// The record player nobody sees: slow, smoky lounge music, written as it plays. Electric piano, upright bass, brushes,
// a vibraphone that only speaks now and then, and a needle on old vinyl. Everything is synthesised; nothing is downloaded.
const SIXTH = [0, 2 / 3]; // swung eighths, in beats
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// Each tune: beats per minute, a minor-key scale for the vibraphone, and chords as [bass, notes of the piano], one a bar
const TUNES = [
  { bpm: 66, scale: [69, 72, 74, 76, 79, 81], bars: [[45, [55, 60, 64, 71]], [45, [55, 60, 64, 69]], [50, [53, 57, 60, 64]], [43, [53, 57, 59, 64]], [48, [52, 55, 59, 62]], [41, [52, 57, 60, 64]], [47, [53, 57, 62, 64]], [40, [50, 56, 60, 67]]] },
  { bpm: 60, scale: [67, 70, 72, 74, 77, 79], bars: [[43, [53, 58, 62, 69]], [51, [55, 58, 62, 65]], [48, [51, 55, 58, 62]], [50, [54, 60, 63, 69]], [43, [53, 58, 62, 69]], [39, [55, 58, 62, 65]], [45, [55, 60, 63, 67]], [50, [54, 60, 64, 70]]] },
  { bpm: 72, scale: [62, 65, 67, 69, 72, 74], bars: [[50, [53, 57, 60, 64]], [50, [53, 57, 60, 62]], [46, [53, 57, 60, 62]], [45, [55, 59, 61, 65]], [43, [53, 58, 62, 65]], [48, [52, 58, 62, 64]], [41, [57, 60, 64, 67]], [45, [55, 58, 61, 64]]] },
];

let ctx, bus, hall, hiss, band, playing = null, tuneNo = -1, gap = 2.5;
export function startMusic(audio, output, noise) {
  ctx = audio; hiss = noise; bus = output;
  band = ctx.createGain(); band.gain.value = 1;
  const warm = ctx.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 4200; band.connect(warm).connect(bus);
  const n = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0, lo = 0; i < n; i++) { lo += (Math.random() * 2 - 1 - lo) * 0.4; d[i] = lo * (1 - i / n) ** 2.6; } }
  hall = ctx.createConvolver(); hall.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.28; hall.connect(wet).connect(band);
  tuneNo = Math.floor(Math.random() * TUNES.length);
}

const env = (t, peak, attack, dur) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); return g; };
function osc(type, f, t, dur, to) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(t); o.stop(t + dur + 0.05); return o; }
function place(node, pan, wet) { const p = ctx.createStereoPanner?.(); if (p) { p.pan.value = pan; node.connect(p); node = p; } node.connect(band); if (wet) node.connect(hall); }

// Electric piano: a sine bent by another that dies away first, which is the "tine"
function piano(m, t, dur, v) {
  const f = hz(m), out = env(t, v, 0.006, dur), bend = ctx.createGain(), car = osc('sine', f, t, dur, out);
  bend.gain.setValueAtTime(f * 1.5 * (0.5 + v * 6), t); bend.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.5); bend.connect(car.frequency); osc('sine', f, t, dur, bend);
  const tine = env(t, v * 0.16, 0.002, 0.22); osc('sine', f * 7.01, t, 0.22, tine); tine.connect(out);
  place(out, (m - 62) / 26, true);
}
function bass(m, t, dur, v) {
  const out = env(t, v, 0.012, dur), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(190, t + 0.25); f.connect(out);
  osc('triangle', hz(m), t, dur, f); osc('sine', hz(m), t, dur, f); place(out, -0.05, false);
}
function vibes(m, t, v) { const out = env(t, v, 0.003, 2.4), f = hz(m); osc('sine', f, t, 2.4, out); const up = env(t, 0.25, 0.002, 0.5); osc('sine', f * 3.98, t, 0.5, up); up.connect(out); place(out, 0.35, true); }
function brush(t, dur, freq, v, attack = 0.004, pan = 0.15) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = env(t, v, attack, dur); s.buffer = hiss; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.7; s.connect(f).connect(g); s.start(t, Math.random() * 2); s.stop(t + dur + 0.05); place(g, pan, false); }
function kick(t, v) { const out = env(t, v, 0.003, 0.2), o = osc('sine', 78, t, 0.2, out); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); place(out, 0, false); }

// One bar. Nothing is ever played quite the same way twice, and nobody hurries.
function bar(tune, n, t) {
  const beat = 60 / tune.bpm, late = () => Math.random() * 0.016, [root, chord] = tune.bars[n % 8], after = tune.bars[(n + 1) % 8][0], round = Math.floor(n / 8), full = round > 0 && round < 5;
  const at = (b, half = 0) => t + (b + SIXTH[half]) * beat + late();
  chord.forEach((m, i) => piano(m, at(0) + i * 0.014, beat * 3.4, 0.05 + Math.random() * 0.012));
  if (Math.random() < 0.7) { const b = Math.random() < 0.5 ? [2, 1] : [1, 1]; chord.slice(1).forEach((m) => piano(m, at(...b), beat * 1.2, 0.028 + Math.random() * 0.01)); }
  if (round > 0) {
    bass(root, at(0), beat * 1.9, 0.2); bass(Math.random() < 0.6 ? root + 7 : root + 12, at(2), beat * 1.4, 0.15);
    if (Math.random() < 0.55) bass(after + (Math.random() < 0.5 ? 1 : -1), at(3, 1), beat * 0.5, 0.11); // a step into the next chord
  }
  if (full) {
    kick(at(0), 0.13); if (Math.random() < 0.3) kick(at(2, 1), 0.07);
    for (let b = 0; b < 4; b++) { brush(at(b), 0.34 * beat, 5200, 0.016, 0.12 * beat, -0.2); if (b % 2) { brush(at(b), 0.13, 2600, 0.05); brush(at(b, 1), 0.06, 7200, 0.02); } }
  }
  if (round > 0 && n % 8 % 2 === (round % 2) && Math.random() < 0.75) { // the vibraphone answers every other bar
    let k = Math.floor(Math.random() * tune.scale.length);
    for (const [b, h] of [[1, 0], [1, 1], [2, 1], [3, 0]].filter(() => Math.random() < 0.62)) { vibes(tune.scale[k], at(b, h), 0.045 + Math.random() * 0.02); k = Math.max(0, Math.min(tune.scale.length - 1, k + Math.floor(Math.random() * 5) - 2)); }
  }
  for (let i = 0; i < 5; i++) if (Math.random() < 0.6) brush(t + Math.random() * beat * 4, 0.012, 3000 + Math.random() * 3000, 0.02, 0.001, Math.random() - 0.5); // dust
}

// Called every frame. hush: somebody is at the door, or the heat is on, and the music stops to listen. busy: you are at work.
export function music(dt, { hush = false, busy = false } = {}) {
  if (!ctx) return;
  const now = ctx.currentTime;
  band.gain.setTargetAtTime(hush ? 0.0001 : busy ? 0.72 : 1, now, hush ? 0.5 : 1.2);
  if (!playing) { if (!hush && (gap -= dt) < 0) { tuneNo = (tuneNo + 1) % TUNES.length; playing = { tune: TUNES[tuneNo], n: 0, at: now + 0.15 }; } return; }
  if (playing.at < now - 0.2) playing.at = now + 0.1; // the page was asleep
  if (playing.at - now < 0.6) { bar(playing.tune, playing.n++, playing.at); playing.at += 240 / playing.tune.bpm; if (playing.n >= 48) { playing = null; gap = 22 + Math.random() * 20; } } // then only the rain for a while
}
