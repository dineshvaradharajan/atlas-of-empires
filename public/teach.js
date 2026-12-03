/* The teachers' pages (/teach/, written by tools/seo.py): the print button on a lesson sheet, and the embed-code maker on /teach/.
   An embed is the site under /embed/ (public/_redirects serves it, public/_headers lets other sites frame it); its address after # is the
   atlas's own: a year for the map, the film's and the stories' pages for the universe, #earth/<million years> for the globe. */
(() => {
  'use strict';
  const SITE = 'https://www.worldatlas.site';
  for (const b of document.querySelectorAll('[data-print]')) b.addEventListener('click', () => window.print());
  for (const t of document.querySelectorAll('textarea.embed')) t.addEventListener('focus', () => t.select());
  const f = document.getElementById('embedform'), out = document.getElementById('embedcode');
  if (!f || !out) return;
  const yr = (y) => (y < 0 ? `${-y} BCE` : String(y));
  function code() {
    const what = f.what.value, h = Math.max(300, Math.min(1200, +f.h.value || 560));
    let y = Math.round(+f.year.value || 1492); y = Math.max(-10000, Math.min(2026, y)) || 1; // the map has no year 0
    f.querySelector('.yr').hidden = what !== 'map';
    const [src, title] = {
      map: [`${SITE}/embed/#${y}`, `The World Atlas: the world in ${yr(y)}`],
      film: [`${SITE}/embed/universe/`, 'The World Atlas: the universe before the Earth'],
      stories: [`${SITE}/embed/universe/stories/`, 'The World Atlas: stories of the universe'],
      earth: [`${SITE}/embed/#earth/250`, 'The World Atlas: the ancient Earth'],
    }[what];
    out.value = `<iframe src="${src}" title="${title}" width="100%" height="${h}" style="border:0;border-radius:12px" loading="lazy" allowfullscreen></iframe>`;
  }
  f.addEventListener('input', code); f.addEventListener('submit', (e) => e.preventDefault()); code();
  const note = document.getElementById('embednote');
  document.getElementById('embedcopy')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(out.value); note.textContent = 'Copied.'; }
    catch (e) { out.focus(); out.select(); note.textContent = 'Press Ctrl+C (or ⌘C) to copy.'; }
  });
})();
