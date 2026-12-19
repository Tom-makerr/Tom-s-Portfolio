/* Film au scroll du gabarit marque : configuration des plans, légendes, télémétrie de rotation, en-tête.
   Le film = 5 chapitres (héros, puis un chapitre par service : services 1 à 4), un clip Kling 4.0 par chapitre.
   Tant que les clips n'existent pas, chaque chapitre montre son image clé (maquette).
   Réglage « film entier en ambiance couleur » : <html data-ambiance-film> (voir plus bas, AMBIANCE_FILM). */
(function () {
  'use strict';
  const root = document.getElementById('film');
  if (!root || !window.FScrub) return;
  const { clamp, smoothRange } = window.FScrub;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const V = window.FILM_MARQUE || {};
  // rotation du logo (en degrés) au début et à la fin de chaque chapitre — mêmes valeurs que les images clés 3D
  // le film ne garde que l'accueil : les chapitres sont passés dans le scroll distortion (scroll-distortion.js)
  const YAW = [[-30, -15], [-15, 0], [0, 7.5], [7.5, 15], [15, 30]].slice(0, Math.max(1, root.querySelectorAll('[data-scrub-band]').length));
  const chapters = YAW.map((_, i) => ({ clip: V.clips ? V.clips[i] : null, mobileClip: V.mobile ? V.mobile[i] : null, remap: V.remap ? V.remap[i] : null }));
  // hauteur de chaque chapitre proportionnelle au mouvement de son plan (même vitesse visuelle partout), bornée pour la lecture
  if (V.motion) {
    const bands = [...root.querySelectorAll('[data-scrub-band]')];
    const mv = V.motion.slice(1), mean = mv.reduce((a, b) => a + b, 0) / mv.length;
    mv.forEach((m, k) => { const h = Math.round(Math.min(250, Math.max(170, 200 * m / mean))); if (bands[k + 1]) bands[k + 1].style.height = h + 'vh'; });
  }

  // Ambiances : ?fond=N remplace le plan 1 par une image fixe (aucune vidéo) ; ?fond=0 ou rien = film de base.
  // Gamme retenue : 2 ambiances par couleur (bleu, vert, rouge, jaune), toutes FIDÈLES AU FOND DE BASE : même
  // sommet de roche sous le logo, ciel un peu plus clair que la roche pour que le verre fumé ressorte (mesure tools/ciel_roche.py).
  // Archivées : les claires (1 à 11) et une première série sombre sans le sommet (12 à 19), dans assets/img/fonds/archive/.
  // La lisibilité du texte est calculée par mood.js, jamais réglée à la main.
  // Numéros des fichiers fonds/fond-N.jpg proposés dans le sélecteur, et nom affiché de chaque ambiance (à adapter).
  const AMBIANCES = [[20, 'Ambiance bleue'], [22, 'Ambiance verte'], [25, 'Ambiance rouge'], [27, 'Ambiance jaune']];
  const params = new URLSearchParams(location.search);
  const fond = params.get('fond');
  const moodChapters = [];
  // Verre noir PAR DÉFAUT (validé) : verre du logo plus noir et presque neutre (retouche locale
  // tools/verre_noir.py ; panneaux × 0,6 en bleu et vert, × 0,72 en rouge et jaune), pour que l'ambiance ne ressemble pas
  // à un filtre de couleur posé sur l'image grise. ?verre=actuel montre le verre d'origine pour comparer.
  const noir = params.get('verre') !== 'actuel';
  if (fond && AMBIANCES.some(([n]) => String(n) === fond)) {
    const im = root.querySelector('.film__layer img');
    im.src = im.dataset.end = `assets/img/fonds/fond-${fond}${noir ? '-noir' : ''}.jpg`;
    chapters[0].clip = chapters[0].mobileClip = null;
    moodChapters.push(0);
  }
  // AMBIANCE_FILM : le film ENTIER est tourné dans une ambiance couleur (décor clair, teinté…). La lisibilité automatique
  // (mood.js) s'applique alors aux 5 chapitres, et plus seulement à l'aperçu ?fond=N. Pour l'activer : écrire
  // <html lang="fr" data-ambiance-film> dans la page. Par défaut (sans l'attribut) : film de base, textes non retouchés.
  const AMBIANCE_FILM = document.documentElement.hasAttribute('data-ambiance-film');
  if (AMBIANCE_FILM) chapters.forEach((_, k) => { if (!moodChapters.includes(k)) moodChapters.push(k); });
  if (params.has('ambiances')) {
    const nav = document.createElement('nav');
    nav.className = 'moods'; nav.setAttribute('aria-label', 'Ambiance du héros');
    const on = moodChapters.length ? fond : '0';
    const v = noir ? '' : '&amp;verre=actuel';
    nav.innerHTML = '<span class="lab">Ambiance</span>' + [[0, 'Base'], ...AMBIANCES].map(([n, nom]) =>
      `<a href="?ambiances&amp;fond=${n}${v}"${String(n) === on ? ' aria-current="true"' : ''} title="${nom}"><img src="assets/img/fonds/mini/fond-${n}.jpg" alt="${nom}" width="56" height="32"></a>`).join('')
      + `<span class="moods__verre"><a href="?ambiances&amp;fond=${on}"${noir ? ' aria-current="true"' : ''}>Verre noir</a><a href="?ambiances&amp;fond=${on}&amp;verre=actuel"${noir ? '' : ' aria-current="true"'}>Verre d'origine</a></span>`;
    document.body.append(nav);
  }
  // mouvement réduit : chaque chapitre montre son image d'arrivée (le gros plan), aucune vidéo téléchargée
  if (reduce) root.querySelectorAll('.film__layer img[data-end]').forEach((im) => { im.src = im.dataset.end; });
  const rots = [...root.querySelectorAll('[data-rot]')];
  const copies = [...root.querySelectorAll('[data-copy]')];
  const fmt = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1).replace('.', ',') + '°';

  // Légendes fixes : un seul texte à l'écran, il reste en place pendant que le film défile dessous.
  // Au passage d'un chapitre au suivant, l'ancien texte sort (fondu flou vers le haut, 0,38 s) puis le nouveau entre
  // (lignes qui montent dans leur masque, le reste du flou au net). Aucun moment sans texte pendant le film.
  const pins = copies.map((c) => c.parentElement);
  const teles = pins.map((p) => [...p.querySelectorAll(':scope > .tele')]);
  const tl = copies.map((c, i) => {
    if (reduce || !window.gsap) return null;
    const lines = c.querySelectorAll('[data-lines] .ln > span');
    const fades = [...c.querySelectorAll('[data-fade], .cap__data, .hero__list li > span, .slot, .cap__k, .tag:not([data-fixe])'), ...teles[i]]; // data-fixe : sur-titre sans animation (studio)
    const t = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } });
    t.fromTo(lines, { yPercent: 108 }, { yPercent: 0, duration: 1.1, stagger: .09 }, 0)
     .fromTo(fades, { opacity: 0, y: 14, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: .9, stagger: .06 }, .18);
    return t;
  });
  // Thèmes de lisibilité des chapitres en ambiance (mood.js) : calculés une fois les polices et l'image prêtes,
  // puis à chaque redimensionnement ; appliqués à l'entrée du texte du chapitre (en même temps que l'en-tête)
  const head = document.getElementById('hdr');
  const layerEls = [...root.querySelectorAll('.film__layer')];
  const stageEl = root.querySelector('.film__stage');
  const halo = document.createElement('canvas');
  halo.className = 'film__halo'; halo.setAttribute('aria-hidden', 'true');
  root.querySelector('.film__veil').after(halo);
  const themes = [];
  let themesReady = Promise.resolve();
  const textEls = (k) => [...copies[k].querySelectorAll('.lab, .ln, p, .lnk, .cap__data'), ...teles[k]];
  const headEls = () => [...head.querySelectorAll('.brand, .chap button, .hdr__r .lnk, .hdr__menu')];
  function computeThemes() {
    if (!moodChapters.length || !window.FMood) return themesReady;
    themesReady = (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => Promise.all(moodChapters.map((k) => {
      const img = layerEls[k].querySelector('img');
      return (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => {
        // image absente ou illisible : pas de thème pour ce chapitre (null), le texte garde son style de base
        if (!img.naturalWidth) { themes[k] = null; return; }
        try { themes[k] = FMood.analyse({ img, layer: layerEls[k], textEls: textEls(k), headEls: headEls() }); }
        catch (e) { themes[k] = null; return; }
        if (/[?&]debug/.test(location.search)) console.log('ambiance', k, JSON.stringify({ texte: [themes[k].text.ink, +themes[k].text.a.toFixed(2), +themes[k].text.cost.toFixed(2)], entete: [themes[k].head.ink, +themes[k].head.a.toFixed(2), +themes[k].head.cost.toFixed(2)] }));
      });
    })));
    return themesReady;
  }
  let themed = null;
  function applyTheme(k) {
    const t = k >= 0 ? themes[k] || null : null;
    const b = document.body;
    b.classList.toggle('mood', !!t);
    b.classList.toggle('ink-dark', !!t && t.text.ink === 'dark');
    b.classList.toggle('head-dark', !!t && t.head.ink === 'dark');
    if (t) {
      const st = document.documentElement.style;
      Object.entries({ ...FMood.vars(t.text, 'm'), ...FMood.vars(t.head, 'h') }).forEach(([p, v]) => st.setProperty(p, v));
      FMood.paint(halo, t);
    }
    // mobile : la bande du film se fond dans la couleur des bords de l'image (pas dans le noir)
    stageEl.style.backgroundImage = t && matchMedia('(max-width: 860px)').matches ? t.stageBg : '';
    themed = t ? k : null;
  }
  computeThemes();
  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => computeThemes().then(() => { if (themed != null) applyTheme(themed); }), 200); });

  let cur = -1, pending = null, first = true;
  const hidePin = (k) => { pins[k].style.visibility = 'hidden'; };
  function showChapter(k) {
    if (k === cur) return;
    const prev = cur; cur = k;
    if (pending) { pending.kill(); pending = null; }
    if (prev >= 0) {
      if (tl[prev]) {
        tl[prev].pause();
        gsap.to([copies[prev], ...teles[prev]], { opacity: 0, y: -12, filter: 'blur(6px)', duration: .38, ease: 'power2.in', overwrite: true,
          onComplete: () => { if (cur !== prev) hidePin(prev); } });
      } else hidePin(prev);
    }
    if (k < 0) { applyTheme(-1); return; }
    const enter = () => {
      if (moodChapters.includes(k) && themes[k] === undefined) { themesReady.then(() => { if (themes[k] === undefined) themes[k] = null; if (cur === k) enter(); }); return; }
      applyTheme(k);
      pins[k].style.visibility = 'visible';
      if (!tl[k]) return;
      gsap.killTweensOf([copies[k], ...teles[k]]);
      gsap.set([copies[k], ...teles[k]], { opacity: 1, y: 0, filter: 'none' });
      tl[k].restart();
    };
    // le texte suivant attend la sortie du précédent ; au chargement, il attend l'ouverture du cadre
    const wait = first ? (reduce ? 0 : .9) : prev >= 0 ? .3 : 0;
    first = false;
    if (wait && window.gsap) pending = gsap.delayedCall(wait, enter); else enter();
  }
  // chapitre affiché = bande en cours de défilement ; après la dernière bande (la page recouvre le film) : aucun
  const activeBand = (segs) => {
    for (let k = 0; k < segs.length; k++) { const r = segs[k].band.getBoundingClientRect(); if (r.bottom > 0) return r.top <= 1 || k === 0 ? k : k - 1; }
    return -1;
  };

  const engine = window.FScrub.initScrollScrub(root, chapters, {
    idle: { seconds: 14, max: .62 },
    play: [1, 1, 1, 1, 1],
    navAt: [0, .5, .5, .5, .5],
    onActive(i) { document.body.dataset.chapter = String(i); },
    onFrame(i, cur, target, segs) {
      const tf = segs[i].tf ?? cur;
      const y = YAW[i][0] + (YAW[i][1] - YAW[i][0]) * tf;
      const txt = fmt(y);
      rots.forEach((r) => { if (r.textContent !== txt) r.textContent = txt; });
      showChapter(activeBand(segs));
    },
  });
  window.MOTEUR_FILM = engine;

  // Barre de progression du film, en-tête, indication de défilement
  const prog = document.querySelector('.prog');
  const hdr = document.getElementById('hdr');
  const cue = root.querySelector('.cue');
  const stage = root.querySelector('.film__stage');
  let lastY = scrollY, filmEnd = 0, moved = false;
  const measure = () => { filmEnd = root.offsetTop + root.offsetHeight - innerHeight; };
  measure(); addEventListener('resize', measure); if (document.fonts) document.fonts.ready.then(measure);
  const onScroll = () => {
    const y = scrollY;
    prog.style.setProperty('--p', clamp((y - root.offsetTop) / Math.max(1, filmEnd - root.offsetTop)).toFixed(4));
    const past = y > filmEnd - 40;
    document.body.classList.toggle('past-film', past);
    hdr.classList.toggle('is-solid', past || y > filmEnd - innerHeight * .5);
    // après le film : l'en-tête se cache au premier cran vers le bas, revient au premier cran vers le haut
    if (past && y > lastY + 2) hdr.classList.add('is-hidden');
    else if (y < lastY - 2 || !past) hdr.classList.remove('is-hidden');
    lastY = y;
    if (!moved && y > 4) { moved = true; cue && cue.classList.add('is-moved'); }
    // fin du film : la page recouvre la dernière image, qui remonte à 0,2× (profondeur)
    const k = clamp((y - (filmEnd - innerHeight)) / innerHeight);
    stage.style.transform = k > 0 ? `translate3d(0,${(-k * .2 * innerHeight).toFixed(1)}px,0)` : '';
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Entrée : contre-zoom du cadre (bords 7 % → 0, image 1,16 → 1), puis texte du héros.
  // L'en-tête apparaît ensuite, une fois l'image en plein écran, par un simple fondu (une animation verticale
  // le fait partir trop haut puis tomber d'un coup : elle se bat avec la transition CSS de .hdr ; ici, opacité seule).
  if (!reduce && window.gsap) {
    gsap.fromTo(stage, { clipPath: 'inset(7% 7% 7% 7% round 6px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1.6, delay: .25, ease: 'expo.inOut', clearProps: 'clipPath' });
    gsap.fromTo(stage, { '--z': 1.16 }, { '--z': 1, duration: 2.2, delay: .25, ease: 'expo.out' });
    // départ à 1,3 s : le cadre est alors ouvert à 97 % (expo.inOut) ; en-tête entièrement visible à 2,1 s (retour : « arrive un peu trop tard »)
    gsap.fromTo([hdr, prog], { autoAlpha: 0 }, { autoAlpha: 1, duration: .8, delay: 1.3, ease: 'power2.out', clearProps: 'opacity,visibility' });
  }
})();
