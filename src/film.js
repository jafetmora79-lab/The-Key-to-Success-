// The opening and the ending: slow shots of the real rooms, with a line of text under each.
// A shot: { from, to (stations), secs, text, act (a sound, a door), card ({ title, lines }) }. Click for the next one; Skip leaves.
import { wait } from './rig.js';

const $ = (id) => document.getElementById(id);
export async function film(shots, { goTo }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)'), root = $('film'), text = $('film-text'), card = $('film-card'), shade = $('film-shade');
  let over = false, next = null;
  const on = () => next?.(), key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); over = true; on(); } else if ([' ', 'Enter'].includes(e.key) && e.target !== $('film-skip')) { e.preventDefault(); on(); } };
  const pause = (secs) => new Promise((done) => { const t = setTimeout(done, secs * 1000); next = () => { clearTimeout(t); done(); }; });
  root.hidden = false; shade.classList.add('on'); text.textContent = ''; card.hidden = true; document.body.classList.add('at-film');
  root.onclick = on; $('film-skip').onclick = (e) => { e.stopPropagation(); over = true; on(); }; addEventListener('keydown', key, true); $('film-skip').focus({ preventScroll: true });
  await wait(0.45);
  for (const s of shots) {
    if (over) break;
    text.classList.remove('on'); card.hidden = true;
    if (s.from) { goTo(s.from, 0); if (s.to && !still.matches) setTimeout(() => { if (!over) goTo(s.to, s.secs + 1.5); }, 30); }
    shade.classList.toggle('dim', !!s.card); shade.classList.remove('on');
    await pause(0.5); if (over) break;
    if (s.card) { card.replaceChildren(...(s.card.logo ? [Object.assign(new Image(), { src: 'assets/menu/logo-light.png', alt: 'The Key to Success' })] : []), ...[...(s.card.title ? [['h2', s.card.title]] : []), ...(s.card.lines || []).map((l) => ['p', l])].map(([t, v]) => Object.assign(document.createElement(t), { textContent: v }))); card.hidden = false; }
    text.textContent = s.text || ''; if (s.text) text.classList.add('on');
    s.act?.();
    await pause(s.secs);
    if (s !== shots.at(-1)) { shade.classList.add('on'); text.classList.remove('on'); await wait(0.4); }
  }
  next = null; removeEventListener('keydown', key, true); root.onclick = null;
  shade.classList.add('on'); text.classList.remove('on'); card.hidden = true; await wait(0.45); shade.classList.remove('dim');
  // The caller moves the camera to where play goes on, then opens the curtain
  return async () => { shade.classList.remove('on'); document.body.classList.remove('at-film'); await wait(0.45); root.hidden = true; };
}
// What the last film says depends on what you did
export function epilogue(s) {
  const f = s.flags, out = ['The whole building heard it open. Nobody complained.'];
  out.push(f.honest ? 'Odessa tore up the rent book. You told her the truth once, when it would have been easier not to.' : f['lied-odessa'] ? 'Odessa tore up the rent book. She never asked about 4B again. She didn’t need to.' : 'Odessa tore up the rent book. She said she was tired of carrying it up the stairs.');
  out.push(f['ok:nina-box'] ? 'Nina still leaves her light on, on Sundays.' : f['ok:chen-box'] ? 'Chen finished his own puzzle. It is terrible. He is very proud of it.' : 'Chen came by with the kettle. He stayed for the whole of Thursday.');
  out.push(f['told-grey'] ? 'Inspector Grey closed the file. Nobody left the city, and nobody saw them go.' : f['lied-grey'] ? 'Inspector Grey still parks across the street some nights, and has started to wave.' : 'A car idled outside until three. Then it drove away, and did not come back.');
  out.push('On your bench lies a worn file. Next to it, now, lies his.');
  return out;
}
