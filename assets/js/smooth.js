// Défilement doux (Lenis, local) synchronisé avec GSAP/ScrollTrigger. Molette et trackpad seulement : le tactile reste natif.
(() => {
  if (!window.Lenis || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const lenis = new Lenis({ lerp: .085, smoothWheel: true, wheelMultiplier: .95, anchors: true });
  window.tlLenis = lenis;
  window.tlScrollTo = (y) => lenis.scrollTo(y, { duration: 1.4, easing: (t) => 1 - Math.pow(1 - t, 4) });
  if (window.gsap) {
    if (window.ScrollTrigger) lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  } else { const f = (t) => { lenis.raf(t); requestAnimationFrame(f); }; requestAnimationFrame(f); }
})();
