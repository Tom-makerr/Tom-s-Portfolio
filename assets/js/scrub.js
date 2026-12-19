/* Moteur de film piloté par le scroll (moteur déjà éprouvé sur d'autres sites au scroll).
   Option idle = le premier plan avance seul, lentement, tant qu'on n'a pas défilé (le logo tourne au chargement).
   D'après la mécanique d'un site produit de référence (vidéo pilotée par le défilement), avec :
   - lissage corrigé de la fréquence d'écran : k = 1 − 0,8^(dt / 16,67 ms) (60 et 120 Hz identiques) ;
   - économie de données / mouvement réduit : affiches seules, aucune vidéo téléchargée ;
   - rappel onFrame(i, temps, progression) pour caler les textes et annotations sur le temps du film.
   Scroll natif (aucun détournement), une seule boucle requestAnimationFrame. */
(function () {
  'use strict';
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smoothstep = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
  const smoothRange = (e0, e1, x) => smoothstep((x - e0) / (e1 - e0));

  function initScrollScrub(root, chapters, opts = {}) {
    const layers = [...root.querySelectorAll('[data-scrub-layer]')];
    const bands = [...root.querySelectorAll('[data-scrub-band]')];
    const navButtons = [...document.querySelectorAll('[data-scrub-nav] button')];
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saveData = !!(navigator.connection && (navigator.connection.saveData || /(^|-)2g$/.test(navigator.connection.effectiveType || '')));
    const postersOnly = reduce || saveData;
    const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
    const narrow = matchMedia('(max-width: 860px)');
    const isMobile = () => touch || narrow.matches;
    const srcOf = (c) => (isMobile() && c.mobileClip ? c.mobileClip : c.clip);

    const segs = chapters.map((c, i) => ({ ...c, layer: layers[i], band: bands[i], start: 0, end: 0, current: 0, target: 0, visible: i === 0, ready: false, loading: false, failed: false }));
    let active = -1, dirty = true, raf = 0, top0 = 0, total = 1, last = performance.now();
    let vh = innerHeight, vw = innerWidth, unlocked = false, dead = false, idleP = 0;
    const idle = !reduce && opts.idle ? opts.idle : null;
    root.dataset.postersOnly = postersOnly ? 'true' : 'false';

    function reset(s) {
      if (s.abort) s.abort.abort();
      if (s.video) s.video.remove();
      if (s.objectUrl) URL.revokeObjectURL(s.objectUrl);
      s.abort = s.video = s.objectUrl = s.loadedSource = null;
      s.loading = s.ready = s.failed = false; s.current = s.target;
      delete s.layer.dataset.videoPainted;
    }
    function measure() {
      const y = scrollY;
      top0 = root.getBoundingClientRect().top + y; vh = innerHeight; vw = innerWidth;
      for (const s of segs) {
        if (s.loadedSource && s.loadedSource !== srcOf(s)) reset(s);
        const r = s.band.getBoundingClientRect();
        s.start = r.top + y - top0; s.end = s.start + r.height;
      }
      total = Math.max(segs[segs.length - 1].end, vh);
      dirty = true;
    }
    async function unlockVideo(v) { if (!v || !isMobile()) return; try { await v.play(); v.pause(); } catch (e) { /* iOS */ } }
    async function load(s) {
      const src = srcOf(s);
      if (postersOnly || dead || s.loading || s.ready || s.failed || !src) return;
      s.loading = true; s.loadedSource = src; s.abort = new AbortController();
      const signal = s.abort.signal;
      try {
        const res = await fetch(src, { signal });
        if (!res.ok) throw new Error('clip ' + res.status);
        const blob = await res.blob();
        if (dead || signal.aborted || s.loadedSource !== src) return;
        const url = URL.createObjectURL(blob);
        const v = document.createElement('video');
        v.className = 'scrub__video'; v.muted = true; v.playsInline = true; v.preload = 'auto';
        v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.src = url;
        v.addEventListener('loadedmetadata', () => { if (s.video === v) { s.ready = true; s.loading = false; dirty = true; } }, { once: true });
        v.addEventListener('loadeddata', () => { if (unlocked && s.video === v) unlockVideo(v); }, { once: true });
        v.addEventListener('seeked', () => { if (s.video === v) s.layer.dataset.videoPainted = 'true'; }, { once: true });
        v.addEventListener('error', () => { if (s.video === v) { v.remove(); URL.revokeObjectURL(url); s.failed = true; s.loading = false; s.layer.dataset.videoFailed = 'true'; } }, { once: true });
        s.layer.append(v); s.objectUrl = url; s.video = v;
      } catch (e) {
        if (signal.aborted || (e && e.name === 'AbortError')) return;
        s.failed = true; s.loading = false;
      }
    }
    function layout() {
      const t = clamp(scrollY - top0, 0, total);
      const fade = 0.1 * vh;
      let idx = 0;
      segs.forEach((s, i) => {
        if (t >= s.start) idx = i;
        // le plan joue sur une part du chapitre (play), puis se pose sur sa dernière image pendant la lecture du texte
        s.target = clamp((t - s.start) / Math.max(s.end - s.start, 1) / ((opts.play && opts.play[i]) || 1));
        if (i === 0 && idle) s.target = Math.max(s.target, idleP);
        const dist = t < s.start ? s.start - t : t > s.end ? t - s.end : 0;
        let o = smoothstep(1 - dist / Math.max(fade, 1));
        if (i === segs.length - 1 && t > s.end) o = 1; // le dernier plan reste à l'écran pendant que la page le recouvre
        if (postersOnly) { o = i === idx ? 1 : 0; s.current = s.target; }
        s.visible = o > 0.001;
        s.layer.style.opacity = String(o);
        s.layer.style.zIndex = i === idx ? '2' : '1';
        if (t > s.start - 1.5 * vh && t < s.end + 1.5 * vh) load(s);
      });
      if (idx !== active) {
        active = idx; root.dataset.activeSection = String(idx);
        navButtons.forEach((b, i) => (i === idx ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
        if (opts.onActive) opts.onActive(idx);
      }
      root.style.setProperty('--ss-progress', String(clamp(t / total)));
    }
    function scrub(dt) {
      const k = 1 - Math.pow(0.8, dt / 16.67);
      for (const s of segs) {
        const v = s.video;
        if (!v || !s.ready || v.seeking) continue;
        if (!s.visible && Math.abs(s.current - s.target) < 0.002) continue;
        s.current += (s.target - s.current) * k;
        // vitesse visuelle constante : la progression du défilement passe par la courbe de mouvement du plan
        const r = s.remap, x = clamp(s.current);
        s.tf = r ? (() => { const f = x * (r.length - 1), i0 = Math.min(r.length - 2, Math.floor(f)); return r[i0] + (r[i0 + 1] - r[i0]) * (f - i0); })() : x;
        const time = clamp(s.tf, 0, 0.999) * (v.duration || 1);
        const tol = isMobile() ? 0.02 : 0.008;
        if (Math.abs(v.currentTime - time) > tol) { try { v.currentTime = time; } catch (e) { /* seek refusé */ } }
      }
    }
    function tick(now) {
      if (dead) return;
      const dt = Math.min(64, now - last); last = now;
      if (idle && idleP < idle.max) { idleP = Math.min(idle.max, idleP + dt / 1000 / idle.seconds); dirty = true; }
      if (dirty) { dirty = false; layout(); }
      if (!postersOnly) scrub(dt);
      if (opts.onFrame && active >= 0) { const s = segs[active]; opts.onFrame(active, s.current, s.target, segs); }
      raf = requestAnimationFrame(tick);
    }
    const onScroll = () => { dirty = true; };
    const onResize = () => { if (!(touch && innerWidth === vw)) measure(); };
    const onFirstGesture = () => { if (!unlocked) { unlocked = true; segs.forEach((s) => unlockVideo(s.video)); } };
    navButtons.forEach((b, i) => b.addEventListener('click', () => {
      const s = segs[i];
      { const y = top0 + s.start + ((opts.navAt && opts.navAt[i]) ?? 0.15) * (s.end - s.start); window.tlScrollTo && !reduce ? tlScrollTo(y) : scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' }); }
    }));
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onResize);
    addEventListener('orientationchange', measure);
    addEventListener('pointerdown', onFirstGesture, { once: true, passive: true });
    addEventListener('touchstart', onFirstGesture, { once: true, passive: true });
    if (document.fonts) document.fonts.ready.then(measure);
    measure(); raf = requestAnimationFrame(tick);
    return { measure, segs, get active() { return active; } };
  }

  /* Textes des chapitres : pin sticky + opacité (entrée 0,02 → 0,24 écran, sortie 0,02 → 0,28). */
  function initCopy(page) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pins = [...page.querySelectorAll('.scrub__pin')].map((pin) => ({ pin, copy: pin.firstElementChild })).filter((p) => p.copy);
    if (reduce) return;
    let raf = 0;
    const update = () => {
      raf = 0; const vh = innerHeight;
      for (const { pin, copy } of pins) {
        const r = pin.getBoundingClientRect();
        if (r.bottom < -vh * 0.25 || r.top > vh * 1.25) continue;
        const i = r.top / vh;
        // sortie : un texte placé en haut doit avoir disparu avant d'atteindre l'en-tête (≈ 76 px)
        const end = clamp((copy.offsetTop - 76) / vh, 0.06, 0.28), start = Math.min(0.02, end * 0.2);
        const o = i >= 0 ? 1 - smoothRange(0.02, 0.24, i) : 1 - smoothRange(start, end, -i);
        copy.style.opacity = o.toFixed(3);
        copy.classList.toggle('is-on', o > 0.6);
      }
    };
    const req = () => { raf = raf || requestAnimationFrame(update); };
    addEventListener('scroll', req, { passive: true }); addEventListener('resize', req); req();
  }

  window.FScrub = { initScrollScrub, initCopy, clamp, smoothstep, smoothRange };
})();
