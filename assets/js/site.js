/* Tout ce qui suit le film, animé au défilement (GSAP + ScrollTrigger, fichiers locaux). */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const film = document.getElementById('film');
  const inFilm = (el) => film && film.contains(el);

  /* — Décodage de texte (étiquettes) et frappe au survol (boutons, liens) — */
  const GLYPHS = '#%&*+=/\\<>{}[]01ABCDEFGHJKLMNPRSTUVXYZ';
  function decode(el, ms = 520) {
    const target = el.dataset.txt || (el.dataset.txt = el.textContent);
    const n = target.length, t0 = performance.now();
    el.classList.add('is-decoding');
    function step(now) {
      const k = Math.min(1, (now - t0) / ms), shown = Math.floor(k * n);
      let out = target.slice(0, shown);
      if (k < 1) {
        for (let i = shown; i < Math.min(n, shown + 4); i++) out += target[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        out += '_';
        el.textContent = out; requestAnimationFrame(step);
      } else { el.textContent = target; el.classList.remove('is-decoding'); }
    }
    requestAnimationFrame(step);
  }
  window.FDecode = decode;
  if (!reduce) {
    $$('[data-type]').forEach((a) => {
      const txtNode = [...a.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
      if (!txtNode) return;
      const span = document.createElement('span'); span.textContent = txtNode.textContent.trim(); a.replaceChild(span, txtNode);
    });
  }

  /* Menu mobile */
  const mb = $('.hdr__menu');
  if (mb) {
    const setMenu = (o) => { document.body.classList.toggle('menu-open', o); mb.setAttribute('aria-expanded', String(o)); mb.textContent = o ? 'Fermer' : 'Menu'; };
    mb.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
    $$('#mnav a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
    addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  }

  /* Témoignages : une citation à la fois, fondu flouté, barre de progression (7 s, pause au survol), boutons et balayage */
  const qts = $$('[data-qt]');
  if (qts.length) {
    const bars = $$('.qbars span'); const num = $('[data-qn]'); const stage = $('[data-qstage]');
    let cur = 0, started = false;
    const show = (k) => {
      qts.forEach((q, i) => { q.classList.toggle('is-on', i === k); q.setAttribute('aria-hidden', String(i !== k)); });
      bars.forEach((b, i) => { b.classList.toggle('is-done', i < k); b.classList.toggle('is-on', false); });
      if (started) { void bars[k].offsetWidth; bars[k].classList.toggle('is-on', true); }
      num.textContent = String(k + 1).padStart(2, '0'); cur = k;
    };
    const go = (d) => show((cur + d + qts.length) % qts.length);
    bars.forEach((b) => b.firstElementChild.addEventListener('animationend', () => go(1)));
    $$('[data-q]').forEach((b) => b.addEventListener('click', () => go(+b.dataset.q)));
    const sec = stage.closest('.quotes');
    stage.addEventListener('mouseenter', () => sec.classList.toggle('is-paused', true));
    stage.addEventListener('mouseleave', () => sec.classList.toggle('is-paused', false));
    let sx = null; stage.addEventListener('pointerdown', (e) => { sx = e.clientX; });
    stage.addEventListener('pointerup', (e) => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); });
    new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { started = true; show(cur); o.disconnect(); } }, { threshold: .35 }).observe(stage);
    show(0);
  }

  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  /* Étiquettes : le fond s'étire depuis la droite puis le texte se décode */
  $$('.tag').forEach((t) => {
    if (inFilm(t)) { setTimeout(() => { t.classList.add('is-in'); const s = t.querySelector('[data-decode]'); s && !reduce && decode(s); }, 1300); return; }
    ScrollTrigger.create({ trigger: t, start: 'top 88%', once: true, onEnter: () => {
      t.classList.add('is-in'); const s = t.querySelector('[data-decode]');
      if (s && !reduce) setTimeout(() => decode(s), 380);
    } });
  });
  if (reduce) { $$('.tag').forEach((t) => t.classList.add('is-in')); return; }

  /* Titres : lignes qui montent dans leur masque, +0,09 s par ligne ; paragraphes du flou au net */
  $$('[data-lines]').forEach((h) => {
    if (inFilm(h)) return;
    gsap.fromTo(h.querySelectorAll('.ln > span'), { yPercent: 108 }, { yPercent: 0, duration: 1.15, stagger: .09, ease: 'expo.out',
      scrollTrigger: { trigger: h, start: 'top 86%', once: true } });
  });
  $$('[data-fade]').forEach((p) => {
    if (inFilm(p)) return;
    gsap.fromTo(p, { opacity: 0, y: 14, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.1, delay: .3, ease: 'expo.out',
      scrollTrigger: { trigger: p, start: 'top 90%', once: true } });
  });

  /* Logos : s'allument dans le désordre */
  const logos = $$('[data-logos] li');
  if (logos.length) {
    const order = logos.map((_, i) => i).sort(() => Math.random() - .5);
    gsap.set(logos, { opacity: 0 });
    ScrollTrigger.create({ trigger: '[data-logos]', start: 'top 85%', once: true, onEnter: () => {
      order.forEach((idx, k) => gsap.to(logos[idx], { opacity: 1, duration: .9, delay: .15 + k * .05, ease: 'power2.out' }));
    } });
  }

  /* Services : cellules qui apparaissent en diagonale, icônes qui se dessinent (et se redessinent au survol) */
  const svci = $$('[data-svci]');
  if (svci.length) {
    const strokes = (c) => [...c.querySelectorAll('svg path, svg rect, svg circle')];
    svci.forEach((c) => strokes(c).forEach((el) => { const L = Math.ceil(el.getTotalLength ? el.getTotalLength() : 80); el.dataset.len = L; el.style.strokeDasharray = L; el.style.strokeDashoffset = L; }));
    gsap.set(svci, { opacity: 0, y: 24 });
    ScrollTrigger.create({ trigger: '.svc-grid', start: 'top 82%', once: true, onEnter: () => {
      const n = getComputedStyle($('.svc-grid')).gridTemplateColumns.split(' ').length;
      svci.forEach((c, i) => {
        const d = ((i % n) + Math.floor(i / n)) * .09;
        gsap.to(c, { opacity: 1, y: 0, duration: 1, delay: d, ease: 'expo.out' });
        gsap.to(strokes(c), { strokeDashoffset: 0, duration: 1.3, delay: d + .25, ease: 'power2.inOut', stagger: .07 });
      });
    } });
    svci.forEach((c) => c.addEventListener('mouseenter', () => gsap.fromTo(strokes(c), { strokeDashoffset: (i, el) => el.dataset.len }, { strokeDashoffset: 0, duration: .8, ease: 'power2.out', stagger: .05, overwrite: true })));
  }

  /* Le constat : écran épinglé, chaque constat sort du centre sur ~0,5 écran de défilement, puis flotte */
  const pills = $$('[data-pill]');
  if (pills.length) {
    const track = $('.cost__track');
    const tl = gsap.timeline({ scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', scrub: .6 } });
    tl.fromTo('.cost__core', { scale: .94, opacity: .4 }, { scale: 1, opacity: 1, duration: .6, ease: 'none' }, 0);
    pills.forEach((p, i) => {
      const r = p.getBoundingClientRect();
      const cx = innerWidth / 2 - (r.left + r.width / 2), cy = innerHeight / 2 - (r.top + r.height / 2);
      const k = 56 / Math.max(1, Math.hypot(cx, cy));
      tl.fromTo(p, { opacity: 0, scale: .5, x: cx * k, y: cy * k }, { opacity: 1, scale: 1, x: 0, y: 0, duration: 1, ease: 'none' }, .3 + i * .9);
      p.style.setProperty('--fl', [8, 14, 24, 11, 18][i] + 'px'); p.style.animationDelay = (-i * 1.3) + 's';
    });
    tl.to({}, { duration: .8 });
  }

  /* Réalisations : la carte du dessous recule (échelle 0,92, −120 px, s'éteint) quand la suivante arrive */
  const cases = $$('[data-case]');
  cases.forEach((c, i) => {
    const next = cases[i + 1]; if (!next) return;
    gsap.to(c, { scale: .92 - i * .01, y: -120, opacity: 0, ease: 'none',
      scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 104px', scrub: true } });
  });

  /* Méthode : escalier 50 / 100 / 150 px ramené à zéro */
  const steps = $$('[data-steps] .step');
  steps.forEach((s, i) => {
    gsap.fromTo(s, { y: 50 * (i + 1), opacity: .25 + .25 * (2 - i) / 2 }, { y: 0, opacity: 1, ease: 'none',
      scrollTrigger: { trigger: '[data-steps]', start: 'top 92%', end: 'top 30%', scrub: .5 } });
  });

  /* Intégrations : deux rubans lents en sens opposés, plus rapides quand on défile */
  $$('[data-ticker]').forEach((row) => {
    row.innerHTML += row.innerHTML;
    const dir = +row.dataset.ticker; let x = dir > 0 ? 0 : -row.scrollWidth / 2, boost = 0;
    ScrollTrigger.create({ trigger: row, start: 'top bottom', end: 'bottom top', onUpdate: (s) => { boost = Math.min(160, Math.abs(s.getVelocity()) / 12); } });
    gsap.ticker.add((t, dt) => {
      const half = row.scrollWidth / 2; boost *= .94;
      x -= dir * (18 + boost) * dt / 1000;
      if (x <= -half) x += half; if (x > 0) x -= half;
      row.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
    });
  });

  /* Expertises : les cartes arrivent de la droite, très amorties */
  $$('[data-srv]').forEach((s) => {
    gsap.fromTo(s, { x: 150, opacity: 0 }, { x: 0, opacity: 1, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: s, start: 'top 88%', once: true } });
  });

  /* Impact : roche en parallaxe, tableau qui se remplit en diagonale */
  const par = $('[data-par]');
  if (par) gsap.fromTo(par, { y: -200 }, { y: 0, ease: 'none', scrollTrigger: { trigger: par.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  const rows = $$('[data-cmp] tr');
  if (rows.length) {
    const cells = [];
    rows.forEach((r, ri) => [...r.children].forEach((c, ci) => cells.push([c, ri + ci])));
    gsap.set(cells.map((c) => c[0]), { opacity: 0 });
    ScrollTrigger.create({ trigger: '[data-cmp]', start: 'top 80%', once: true, onEnter: () =>
      cells.forEach(([c, d]) => gsap.to(c, { opacity: 1, duration: .7, delay: d * .08, ease: 'power2.out' })) });
  }

  /* Chiffres comptés : ralentissent en fin de course, 2,4 s */
  $$('[data-count]').forEach((el) => {
    if (inFilm(el)) return;
    const to = +el.dataset.count; const o = { v: 0 };
    el.textContent = '0';
    ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () =>
      gsap.to(o, { v: to, duration: 2.4, ease: 'power4.out', onUpdate: () => { el.textContent = Math.round(o.v); } }) });
  });

  /* Témoignages : piste qui déborde, glisse d'une carte */
  const track = $('[data-qtrack]');
  if (track) {
    let idx = 0; const cards = [...track.children];
    const btns = $$('[data-q]');
    const go = (d) => {
      const vp = track.parentElement.getBoundingClientRect().width;
      const step = cards[0].getBoundingClientRect().width + 16;
      const max = Math.max(0, Math.ceil((track.scrollWidth - vp) / step));
      idx = Math.max(0, Math.min(max, idx + d));
      track.style.transform = `translate3d(${-idx * step}px,0,0)`;
      btns[0].disabled = idx === 0; btns[1].disabled = idx === max;
    };
    btns.forEach((b) => b.addEventListener('click', () => go(+b.dataset.q)));
    let sx = null; track.addEventListener('pointerdown', (e) => { sx = e.clientX; });
    addEventListener('pointerup', (e) => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); });
    go(0);
  }

  /* Offres : curseur de la bascule + prix qui changent en fondu flouté */
  const toggle = $('.toggle');
  if (toggle) {
    const knob = $('.toggle__k', toggle); const bs = $$('button', toggle);
    const place = (b) => { knob.style.width = b.offsetWidth + 'px'; knob.style.transform = `translateX(${b.offsetLeft - 4}px)`; };
    bs.forEach((b) => b.addEventListener('click', () => {
      bs.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); place(b);
      $$('[data-p]').forEach((p) => p.classList.toggle('is-off', p.dataset.p !== b.dataset.mode));
      // note sous le prix : textes lus dans la page (data-note-projet / data-note-abo) ; sans ces attributs, elle ne change pas
      const note = $('[data-note]'), abo = b.dataset.mode === 'abo';
      const txt = note && (abo ? note.dataset.noteAbo : note.dataset.noteProjet);
      if (txt) note.textContent = txt;
    }));
    requestAnimationFrame(() => place(bs[0])); addEventListener('resize', () => place(bs.find((b) => b.getAttribute('aria-pressed') === 'true')));
  }

  /* FAQ : accordéon (les voisins glissent), « + » qui devient « − » */
  $$('.qa').forEach((q) => {
    const b = $('button', q);
    b.addEventListener('click', () => {
      const open = q.hasAttribute('data-open');
      $$('.qa').forEach((o) => { o.removeAttribute('data-open'); $('button', o).setAttribute('aria-expanded', 'false'); });
      if (!open) { q.setAttribute('data-open', ''); b.setAttribute('aria-expanded', 'true'); }
    });
  });

  /* Contact (variante agence) : montagne en parallaxe, formulaire court. Aucune fausse confirmation :
     data-envoi="https://…" sur le <form> = envoi réel (POST, FormData ; JSON avec data-format="json"), états « Envoi… »,
     succès (.cta.is-sent) ou erreur (message, bouton réactivé) ; sans data-envoi = e-mail prérempli vers data-email. */
  const pimg = $('[data-par-img]');
  if (pimg) gsap.fromTo(pimg, { y: -200 }, { y: 0, ease: 'none', scrollTrigger: { trigger: '.cta', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  const form = $('[data-form]');
  if (form) {
    const btn = $('button[type=submit]', form), btxt = $('[data-btxt]', form), etat = $('[data-etat]'), texteBouton = btxt.textContent;
    const mail = () => form.dataset.email || ($('a[href^="mailto:"]') || { href: 'mailto:' }).href.slice(7).split('?')[0];
    const dire = (html, sorte) => { if (!etat) return; etat.innerHTML = html; etat.dataset.sorte = sorte || ''; etat.hidden = !html; };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (btn.disabled) return;
      const input = $('input', form);
      input.removeAttribute('aria-invalid');
      if (!input.value || !input.checkValidity()) { input.focus(); input.setAttribute('aria-invalid', 'true'); gsap.fromTo(form, { x: -6 }, { x: 0, duration: .5, ease: 'elastic.out(1,.3)' }); return; }
      const adr = mail(), objet = form.dataset.objet || 'Demande depuis le site', val = input.value.trim();
      if (!form.dataset.envoi) {
        const lien = `mailto:${adr}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent('E-mail : ' + val)}`;
        dire(`Votre messagerie s'ouvre avec votre demande… Rien ne s'ouvre ? Écrivez à <a href="${lien}">${adr}</a>.`, 'messagerie');
        const a = document.createElement('a'); a.href = lien; a.hidden = true; document.body.appendChild(a); a.click(); a.remove();
        return;
      }
      dire(''); btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btxt.textContent = 'Envoi…';
      try {
        let body, headers = { Accept: 'application/json' };
        if (form.dataset.format === 'json') { body = JSON.stringify({ email: val, objet }); headers['Content-Type'] = 'application/json'; }
        else { body = new FormData(); body.append('email', val); body.append('objet', objet); }
        const r = await fetch(form.dataset.envoi, { method: 'POST', body, headers });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        $('.cta').classList.add('is-sent');
      } catch (err) {
        btn.disabled = false; btn.setAttribute('aria-busy', 'false'); btxt.textContent = texteBouton;
        dire(`L'envoi n'a pas abouti. Réessayez dans un instant, ou écrivez à <a href="mailto:${adr}">${adr}</a>.`, 'erreur');
      }
    });
  }

  /* Recalcul quand les images et polices sont prêtes */
  addEventListener('load', () => ScrollTrigger.refresh());
})();
