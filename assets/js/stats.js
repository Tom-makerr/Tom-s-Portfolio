// Section chiffres (inspirée de Motive One) : sur ordinateur, la section reste épinglée et chaque scroll fait passer
// au chiffre suivant (01/04 → 04/04) ; sur téléphone, chaque chiffre est un panneau qui s'anime à son arrivée.
(() => {
  const sec = document.querySelector('[data-kst]'); if (!sec) return;
  const sl = [...sec.querySelectorAll('[data-kst-s]')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, desk = matchMedia('(min-width: 881px)');
  let mode = '';
  const setOn = (i) => sl.forEach((s, k) => { s.classList.toggle('is-on', k === i); s.classList.toggle('is-past', k < i); });
  const onScroll = () => {
    if (mode !== 'pin') return;
    const r = sec.getBoundingClientRect(), span = Math.max(1, r.height - innerHeight);
    const p = Math.min(.999, Math.max(0, -r.top / span));
    setOn(Math.floor(p * sl.length));
    sec.style.setProperty('--kp', p.toFixed(4));
  };
  let io;
  const apply = () => {
    const m = reduce ? 'static' : desk.matches ? 'pin' : 'flow';
    if (m === mode) return; mode = m;
    sec.classList.toggle('kst--pin', m === 'pin'); sec.classList.toggle('kst--flow', m !== 'pin');
    io && io.disconnect();
    if (m === 'pin') { onScroll(); }
    else if (m === 'flow') {
      sl.forEach((s) => s.classList.remove('is-on', 'is-past'));
      io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-on'); io.unobserve(e.target); } }), { threshold: .25 });
      sl.forEach((s) => io.observe(s));
    } else sl.forEach((s) => s.classList.add('is-on'));
  };
  addEventListener('scroll', onScroll, { passive: true });

  // Molette / trackpad : un geste = un projet. L'inertie du trackpad est absorbée tant que le geste continue,
  // pour qu'un seul scroll ne fasse jamais passer deux projets.
  let lock = false, acc = 0, lastW = 0, done = 0;
  const stepY = (i) => { const r = sec.getBoundingClientRect(), top = r.top + scrollY, span = r.height - innerHeight; return top + span * ((i + .5) / sl.length); };
  const release = () => { if (performance.now() - lastW > 240 && performance.now() > done) { lock = false; acc = 0; } else setTimeout(release, 60); };
  const gate = (d) => {
    if (mode !== 'pin' || !window.tlLenis) return false;
    const r = sec.getBoundingClientRect();
    if (r.top > 2 || r.bottom < innerHeight - 2) return false;
    const now = performance.now(), dy = d.deltaY || 0;
    if (!dy) return false;
    const p = Math.min(.999, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
    const idx = Math.floor(p * sl.length), dir = dy > 0 ? 1 : -1;
    if (!lock && ((dir > 0 && idx >= sl.length - 1) || (dir < 0 && idx <= 0))) return false;
    d.event.preventDefault(); lastW = now;
    if (lock) return true;
    acc += dy;
    if (Math.abs(acc) < 18) return true;
    lock = true; done = now + 950;
    tlLenis.scrollTo(stepY(Math.max(0, Math.min(sl.length - 1, idx + dir))), { duration: .9, easing: (t) => 1 - Math.pow(1 - t, 3), force: true });
    setTimeout(release, 300);
    return true;
  };
  const prev = window.tlWheelGate;
  window.tlWheelGate = (d) => gate(d) || (prev ? prev(d) : false);
  desk.addEventListener('change', apply); apply();
})();
