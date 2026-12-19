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

  // Défilement 100 % libre : aucune interception de la molette. Chaque projet occupe une grande hauteur de scroll
  // (voir .kst--pin dans tom.css), pour qu'un geste de trackpad ne fasse pas passer deux projets.
  desk.addEventListener('change', apply); apply();
})();
