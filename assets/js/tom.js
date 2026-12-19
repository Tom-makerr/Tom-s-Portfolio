/* Portfolio de Tom Labourdette : apparitions, chiffres qui se comptent, cartes en verre qui suivent le pointeur, frise. */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // apparitions en cascade
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-up'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('[data-rise]').forEach((el) => { const sib = [...el.parentElement.children].filter((c) => c.hasAttribute('data-rise')); el.style.setProperty('--d', (sib.indexOf(el) % 8) * 0.08 + 's'); io.observe(el); });
  // chiffres qui se comptent (déclenchés par le défilement, finissent seuls)
  const fmt = (v, dec) => { const t = v.toFixed(dec); return document.documentElement.lang === 'en' ? t : t.replace('.', ','); };
  const cio = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; cio.unobserve(e.target);
    const el = e.target.querySelector('b'), to = parseFloat(e.target.dataset.compte.replace(',', '.')), dec = (e.target.dataset.compte.split(',')[1] || '').length;
    if (reduce) { el.textContent = fmt(to, dec); return; }
    const t0 = performance.now(), D = 1600;
    const step = (t) => { const k = Math.min(1, (t - t0) / D), v = to * (1 - Math.pow(1 - k, 4)); el.textContent = fmt(v, dec); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: .4 });
  $$('[data-compte]').forEach((el) => cio.observe(el));
  addEventListener('tl-lang', () => $$('[data-compte]').forEach((e) => { const b = e.querySelector('b'); if (b && b.textContent !== '0') b.textContent = fmt(parseFloat(e.dataset.compte.replace(',', '.')), (e.dataset.compte.split(',')[1] || '').length); }));
  // cartes en verre : reflet + bascule 3D au survol (pointeur fin uniquement)
  if (!reduce && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('.glass-c').forEach((c) => {
      c.addEventListener('pointermove', (e) => {
        const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%');
        c.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 8}deg) translateZ(0)`;
      });
      c.addEventListener('pointerleave', () => { c.style.transform = ''; });
    });
  }
  // ligne du parcours scolaire, tracée par le défilement
  const el = document.querySelector('.ecs__line i'), ecs = document.querySelector('[data-ecs]');
  if (el && ecs) {
    if (reduce) el.style.transform = 'scaleY(1)';
    else { const upd = () => { const r = ecs.getBoundingClientRect(); const k = Math.min(1, Math.max(0, (innerHeight * .8 - r.top) / r.height)); el.style.transform = `scaleY(${k})`; };
      addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd(); }
  }
  // frise de la formation, tracée par le défilement
  const fr = document.querySelector('.frise i');
  if (fr && window.gsap && window.ScrollTrigger && !reduce) {
    gsap.to(fr, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.steps--txt', start: 'top 85%', end: 'bottom 55%', scrub: .6 } });
  } else if (fr) fr.style.transform = 'scaleX(1)';
})();
