// Défilement des logos : chaque logo est déplacé seul (petites couches GPU) au lieu d'une très longue rangée animée,
// ce qui évite que Safari iOS efface des morceaux de la rangée. Boucle sans couture, pause hors écran et au survol.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.lw-m [data-marq]').forEach((row) => {
    const box = row.parentElement, items = [...row.children];
    if (reduce) return;
    row.classList.add('lw--js');
    let pos = [], T = 0, maxW = 0, off = 0, last = 0, run = false, hover = false;
    const measure = () => {
      const g = parseFloat(getComputedStyle(row).getPropertyValue('--g')) || 64;
      T = 0; maxW = 0; pos = items.map((li) => { const w = li.getBoundingClientRect().width; const p = T; T += w + g; maxW = Math.max(maxW, w); return p; });
    };
    const place = () => {
      items.forEach((li, i) => { let x = (pos[i] - off) % T; if (x < 0) x += T; li.style.transform = `translate3d(${(x - maxW).toFixed(2)}px,0,0)`; });
    };
    const tick = (t) => {
      if (!run) return;
      const dt = last ? Math.min(64, t - last) : 16; last = t;
      if (!hover) off = (off + dt * (innerWidth < 880 ? .045 : .06)) % T;
      place(); requestAnimationFrame(tick);
    };
    const start = () => { if (run) return; run = true; last = 0; requestAnimationFrame(tick); };
    const ready = () => { measure(); place(); row.classList.add('lw--on'); };
    Promise.all(items.flatMap((li) => [...li.querySelectorAll('img')]).map((im) => im.decode ? im.decode().catch(() => {}) : 0)).then(ready);
    ready();
    new ResizeObserver(() => { measure(); place(); }).observe(box);
    new IntersectionObserver(([e]) => { if (e.isIntersecting) start(); else run = false; }, { rootMargin: '100px' }).observe(box);
    if (matchMedia('(hover: hover)').matches) { box.addEventListener('mouseenter', () => hover = true); box.addEventListener('mouseleave', () => hover = false); }
  });
})();
