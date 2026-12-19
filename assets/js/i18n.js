/* Langue (FR / EN) et thème (sombre / clair) : boutons de l'en-tête, choix mémorisé. */
(function () {
  'use strict';
  const D = window.TL_I18N || { t: {}, a: {} }, root = document.documentElement;
  const tBtn = document.querySelector('[data-theme-tg]'), lBtns = [...document.querySelectorAll('[data-lang]')];
  function setLang(L, save) {
    const i = L === 'en' ? 1 : 0;
    document.querySelectorAll('[data-t]').forEach((el) => { const v = D.t[el.dataset.t]; if (v) { if (el.tagName === 'TITLE' || el.tagName === 'OPTION') el.textContent = new DOMParser().parseFromString(v[i], 'text/html').body.textContent; else el.innerHTML = v[i]; } });
    document.querySelectorAll('[data-ta]').forEach((el) => { const v = D.a[el.dataset.ta]; if (v) Object.keys(v).forEach((n) => el.setAttribute(n, v[n][i])); });
    root.lang = L === 'en' ? 'en' : 'fr';
    lBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === root.lang)));
    if (save) try { localStorage.setItem('tl-lang', root.lang); } catch (e) {}
    dispatchEvent(new Event('tl-lang'));
  }
  function setTheme(t, save) {
    root.dataset.theme = t === 'light' ? 'light' : 'dark';
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === 'light' ? '#f5f5f7' : '#0a0b0c';
    if (save) try { localStorage.setItem('tl-theme', root.dataset.theme); } catch (e) {}
    dispatchEvent(new Event('tl-theme'));
  }
  lBtns.forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang, true)));
  if (tBtn) tBtn.addEventListener('click', () => setTheme(root.dataset.theme === 'light' ? 'dark' : 'light', true));
  if (root.dataset.lang0 === 'en') setLang('en');
  window.TLsetLang = setLang; window.TLsetTheme = setTheme;
})();
