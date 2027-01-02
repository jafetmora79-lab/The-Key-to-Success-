// The menu on the paper. One line is always the chosen one; mouse, touch and arrow keys all move the same stamp.
export function inkMenu(list, sfx) {
  const rows = () => [...list.children].filter((b) => !b.hidden && !b.disabled);
  let on = null;
  const pick = (b, quiet) => {
    if (!b || b === on && b.classList.contains('on')) return;
    for (const x of list.children) x.classList.toggle('on', x === b);
    on = b; b.style.setProperty('--strip', `calc(${b.firstElementChild.offsetWidth}px + 11.6cqw)`); const note = b.children[1]; if (note?.firstChild) b.style.setProperty('--strip', `min(${note.offsetLeft - 3}px, calc(${b.firstElementChild.offsetWidth}px + 11.6cqw))`); if (!quiet) sfx.ink();
  };
  list.addEventListener('pointerover', (e) => pick(e.target.closest('button:not(:disabled)')));
  list.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) pick(e.target); });
  list.addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); if (b) { pick(b, true); sfx.stamp(); } });
  addEventListener('keydown', (e) => {
    if (!list.offsetParent || document.querySelector('.overlay:not([hidden]):not(#title)')) return;
    const all = rows(), i = all.indexOf(on), step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Home: -99, End: 99 }[e.key];
    if (step) { e.preventDefault(); all[Math.abs(step) > 1 ? (step < 0 ? 0 : all.length - 1) : (i + step + all.length) % all.length]?.focus({ focusVisible: true }); pick(document.activeElement); }
    else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { if (!list.contains(document.activeElement)) { e.preventDefault(); on?.click(); } on?.classList.add('hit'); sfx.stamp(); setTimeout(() => on?.classList.remove('hit'), 140); }
  });
  const first = () => { const b = !on || on.hidden ? rows()[0] : on; on = null; pick(b, true); };
  document.fonts.load('20px Pixel').then(first, first); new MutationObserver(first).observe(list, { attributes: true, attributeFilter: ['hidden', 'disabled'], subtree: true });
  first();
}
