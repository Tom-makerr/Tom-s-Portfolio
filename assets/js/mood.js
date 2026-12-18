/* Ambiances : le texte reste lisible quelle que soit l'image de fond.
   Principe (une règle, aucun réglage à la main par image) :
   1. On reconstitue en petit ce que l'écran affiche vraiment : l'image en object-fit: cover dans son calque,
      et sur mobile la bande centrée fondue en haut et en bas sur la couleur des bords de l'image.
   2. On lit les pixels situés sous chaque élément de texte du chapitre (et sous l'en-tête).
   3. Pour l'encre claire et pour l'encre foncée, on cherche le voile le plus léger qui atteint les contrastes cibles :
      4,5:1 sur les 8 % de pixels les plus défavorables, 7:1 en moyenne (WCAG AA/AAA).
      Le voile n'est jamais noir ni blanc : c'est la couleur de l'image elle-même, très claire ou très profonde,
      appliquée en halo flou qui épouse les lignes de texte (le reste de l'image garde ses couleurs).
   4. On garde l'encre qui demande le voile le plus léger (à égalité : l'encre claire, celle du site).
   L'ambiance de base (le film basalte) n'est pas concernée : elle garde ses réglages d'origine. */
(function () {
  'use strict';
  const lin = (c) => { c /= 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
  const LUT = new Float32Array(256); for (let i = 0; i < 256; i++) LUT[i] = lin(i);
  const lumOf = (r, g, b) => .2126 * LUT[r | 0] + .7152 * LUT[g | 0] + .0722 * LUT[b | 0];
  const ratio = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h / 6, s, l];
  }
  function hslToRgb(h, s, l) {
    if (!s) return [l * 255, l * 255, l * 255];
    const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
  }
  const css = (c, a) => a == null ? `rgb(${c.map(Math.round).join(',')})` : `rgba(${c.map(Math.round).join(',')},${a.toFixed(3)})`;

  // halo : chaque élément de texte est agrandi de PAD puis flouté de BLUR = PAD × 0,66 (px CSS, proportionnels à l'écran) ;
  // le voile réellement obtenu après flou est vérifié élément par élément (fit), pas supposé
  const pad = () => Math.max(44, Math.min(120, innerWidth * .075));
  const SCALE = .5; // résolution de l'analyse (½ : à ¼, les petits reflets étaient lissés et le pire cas sous-estimé)

  // 1. image affichée : couleurs moyennes des bords haut et bas (fond de la bande mobile)
  function edges(img) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 36;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 64, 36);
    const avg = (y0, y1) => { const d = x.getImageData(0, y0, 64, y1 - y0).data; let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } return [r / n, g / n, b / n]; };
    return { top: avg(0, 2), bot: avg(34, 36), all: avg(0, 36) };
  }

  // reconstitution de l'écran (calque en cover ; sur mobile : bande masquée 0-14 % / 86-100 %, comme site.css)
  function compose(img, layer, stageBg) {
    const W = innerWidth, H = innerHeight;
    const c = document.createElement('canvas'); c.width = Math.ceil(W * SCALE); c.height = Math.ceil(H * SCALE);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.scale(SCALE, SCALE);
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, css(stageBg.top)); g.addColorStop(1, css(stageBg.bot));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const r = layer.getBoundingClientRect();
    const iw = img.naturalWidth, ih = img.naturalHeight, s = Math.max(r.width / iw, r.height / ih);
    const dw = iw * s, dh = ih * s;
    const t = document.createElement('canvas'); t.width = Math.ceil(r.width); t.height = Math.ceil(r.height);
    const tx = t.getContext('2d');
    tx.drawImage(img, (r.width - dw) / 2, (r.height - dh) / 2, dw, dh);
    const cs = getComputedStyle(layer), masked = (cs.maskImage || cs.webkitMaskImage || 'none') !== 'none';
    if (masked) {
      const m = tx.createLinearGradient(0, 0, 0, r.height);
      m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(.14, '#000'); m.addColorStop(.86, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)');
      tx.globalCompositeOperation = 'destination-in'; tx.fillStyle = m; tx.fillRect(0, 0, r.width, r.height);
    }
    x.drawImage(t, r.left, r.top);
    return x;
  }

  // 2. pixels sous chaque élément de texte (un groupe par ligne de texte ; « grand » = WCAG grand texte, ≥ 24 px)
  // position FINALE de chaque ligne : on retire le décalage de départ de l'animation d'entrée (ex. y: 14 px des fondus),
  // sinon l'analyse lit le fond 14 px trop bas
  function groupsOf(els) {
    return els.flatMap((e) => {
      const cs = getComputedStyle(e), fs = parseFloat(cs.fontSize) || 16;
      const m = cs.transform && cs.transform !== 'none' ? new DOMMatrixReadOnly(cs.transform) : null;
      const dx = m ? m.m41 : 0, dy = m ? m.m42 : 0;
      return [...e.getClientRects()].map((q) => ({ left: q.left - dx, right: q.right - dx, top: q.top - dy, bottom: q.bottom - dy, width: q.width, height: q.height }))
        .filter((r) => r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight)
        .map((r) => ({ r, large: fs >= 24 }));
    });
  }
  function pixelsUnder(ctx, r) {
    const cw = ctx.canvas.width, ch = ctx.canvas.height, out = [];
    const x0 = Math.max(0, Math.floor(r.left * SCALE)), y0 = Math.max(0, Math.floor(r.top * SCALE));
    const x1 = Math.min(cw, Math.ceil(r.right * SCALE)), y1 = Math.min(ch, Math.ceil(r.bottom * SCALE));
    if (x1 <= x0 || y1 <= y0) return out;
    const d = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]]);
    return out;
  }

  // 3. voile minimal pour un élément et une encre donnés. Cibles : petit texte 4,5:1 sur ses 8 % de pixels les plus
  //    défavorables et 7:1 en moyenne ; grand texte 3,5:1 et 4,5:1 (au-dessus du minimum WCAG de 3:1).
  //    Le calcul porte sur l'encre secondaire (INK2 = encre à 84 % sur le fond), la plus pâle utilisée pour du texte.
  const INK2 = .84;
  function solve(px, ink, veil, large) {
    const n = px.length; if (!n) return 0;
    const k = Math.floor(n * .08), tw = large ? 3.7 : 4.8, tm = large ? 4.5 : 7; // cibles + marge de sécurité (3,5 / 4,5)
    for (let a = 0; a <= .9001; a += .02) {
      const cs = new Float32Array(n); let sum = 0;
      for (let i = 0; i < n; i++) {
        const p = px[i];
        const r = p[0] + (veil[0] - p[0]) * a, g = p[1] + (veil[1] - p[1]) * a, b = p[2] + (veil[2] - p[2]) * a;
        const c = ratio(lumOf(r + (ink[0] - r) * INK2, g + (ink[1] - g) * INK2, b + (ink[2] - b) * INK2), lumOf(r, g, b));
        cs[i] = c; sum += c;
      }
      cs.sort();
      if (cs[k] >= tw && sum / n >= tm) return a;
    }
    return .92;
  }

  // masque du halo à la résolution d'analyse : rectangles agrandis (maximum des voiles), puis flou ; renvoie l'opacité 0-255
  function blurMask(groups, alphas, P) {
    const k = SCALE, cw = Math.ceil(innerWidth * k), ch = Math.ceil(innerHeight * k);
    const id = new ImageData(cw, ch), d = id.data;
    groups.forEach((g, i) => {
      const a = Math.round(alphas[i] * 255); if (!a) return;
      const x0 = Math.max(0, Math.floor((g.r.left - P) * k)), x1 = Math.min(cw, Math.ceil((g.r.right + P) * k));
      const y0 = Math.max(0, Math.floor((g.r.top - P * .8) * k)), y1 = Math.min(ch, Math.ceil((g.r.bottom + P * .8) * k));
      for (let y = y0; y < y1; y++) for (let x = x0, j = (y * cw + x0) * 4 + 3; x < x1; x++, j += 4) if (d[j] < a) d[j] = a;
    });
    const o = document.createElement('canvas'); o.width = cw; o.height = ch; o.getContext('2d').putImageData(id, 0, 0);
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d', { willReadFrequently: true }); x.filter = `blur(${P * .66 * k}px)`; x.drawImage(o, 0, 0);
    return { d: x.getImageData(0, 0, cw, ch).data, cw, ch };
  }
  // voile le plus faible relevé sous un élément (coins et centre)
  function weakest(m, r) {
    const k = SCALE, pts = [[.06, .2], [.94, .2], [.06, .8], [.94, .8], [.5, .5]];
    return Math.min(...pts.map(([u, v]) => {
      const x = Math.min(m.cw - 1, Math.max(0, Math.round((r.left + r.width * u) * k)));
      const y = Math.min(m.ch - 1, Math.max(0, Math.round((r.top + r.height * v) * k)));
      return m.d[(y * m.cw + x) * 4 + 3] / 255;
    }));
  }
  function fit(groups, need, P) {
    let al = need.slice(), m = null;
    for (let it = 0; it < 8; it++) {
      m = blurMask(groups, al, P);
      let done = true;
      al = al.map((a, i) => {
        const got = weakest(m, groups[i].r);
        if (got + .015 >= need[i]) return a;
        done = false; return Math.min(.95, a + (need[i] - got) * 1.3 + .01);
      });
      if (done) break;
    }
    let sum = 0; for (let j = 3; j < m.d.length; j += 4) sum += m.d[j];
    return { alphas: al, cost: sum / 255 / (m.cw * m.ch) }; // coût = part de l'image voilée (moyenne d'opacité sur l'écran)
  }

  // Une zone (texte du chapitre, ou en-tête) = une seule encre. Pour chaque encre, chaque élément reçoit son voile minimal ;
  // on garde l'encre qui altère le moins l'image (part de l'écran voilée, mesurée sur le halo réellement dessiné).
  // Encre = teinte générale de l'image (même famille pour le texte et l'en-tête) ; voile = teinte locale sous le texte.
  function decide(ctx, groups, all, prefer) {
    const px = groups.map((g) => pixelsUnder(ctx, g.r));
    let r = 0, g = 0, b = 0, n = 0; px.forEach((list) => list.forEach((p) => { r += p[0]; g += p[1]; b += p[2]; n++; }));
    n = Math.max(1, n);
    const [h, s] = rgbToHsl(r / n, g / n, b / n), [H, S] = rgbToHsl(...all);
    const modes = {
      light: { ink: 'light', inkRgb: hslToRgb(H, Math.min(S, .18), .965), veil: hslToRgb(h, Math.min(s, .45), .085) },
      dark: { ink: 'dark', inkRgb: hslToRgb(H, Math.min(S, .3), .1), veil: hslToRgb(h, Math.min(s, .55), .955) },
    };
    // Voile de chaque élément ajusté en boucle fermée : on dessine le halo (masque max + flou, comme à l'écran),
    // on relit le voile réellement obtenu sous chaque élément, et on renforce seulement là où il manque.
    const P = pad();
    Object.values(modes).forEach((m) => {
      const need = groups.map((gr, i) => solve(px[i], m.inkRgb, m.veil, gr.large));
      m.ok = need.every((a) => a < .92); // .92 = plafond : l'encre n'atteint pas la cible même voilée
      const fitted = fit(groups, need, P);
      m.alphas = fitted.alphas; m.cost = fitted.cost; m.a = Math.max(0, ...need);
    });
    const L = modes.light, D = modes.dark;
    if (L.ok !== D.ok) prefer = L.ok ? 'light-only' : 'dark-only';
    // à coût proche (écart < 0,01 de l'écran voilé), l'en-tête garde l'encre du texte ; sinon l'encre la moins coûteuse
    const dark = prefer === 'dark-only' ? true : prefer === 'light-only' ? false
      : prefer ? (prefer === 'dark' ? D.cost <= L.cost + .01 : D.cost + .01 < L.cost) : D.cost + .005 < L.cost;
    const m = dark ? D : L;
    return { ink: m.ink, inkRgb: m.inkRgb, veil: m.veil, a: m.a, cost: m.cost, rects: groups.map((gr, i) => ({ r: gr.r, a: m.alphas[i] })) };
  }

  // Analyse d'un chapitre : textEls = éléments de texte du chapitre ; headEls = éléments de l'en-tête
  function analyse({ img, layer, textEls, headEls }) {
    const bg = edges(img);
    const ctx = compose(img, layer, bg);
    const text = decide(ctx, groupsOf(textEls), bg.all);
    const head = decide(ctx, groupsOf(headEls), bg.all, text.ink);
    return { text, head, stageBg: `linear-gradient(180deg, ${css(bg.top)}, ${css(bg.bot)})` };
  }

  // Dessin du voile en halo : masque d'opacité (le maximum où les rectangles agrandis se chevauchent), puis flou
  function paint(canvas, theme) {
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1) * .5;
    const cw = Math.ceil(W * dpr), ch = Math.ceil(H * dpr);
    canvas.width = cw; canvas.height = ch;
    const x = canvas.getContext('2d'); x.clearRect(0, 0, cw, ch);
    if (!theme) return;
    const P = pad();
    [theme.text, theme.head].forEach((z) => {
      if (!z.a) return;
      const mask = new Float32Array(cw * ch);
      z.rects.forEach(({ r, a }) => {
        if (!a) return;
        const x0 = Math.max(0, Math.floor((r.left - P) * dpr)), x1 = Math.min(cw, Math.ceil((r.right + P) * dpr));
        const y0 = Math.max(0, Math.floor((r.top - P * .8) * dpr)), y1 = Math.min(ch, Math.ceil((r.bottom + P * .8) * dpr));
        for (let yy = y0; yy < y1; yy++) for (let xx = x0, o = yy * cw + x0; xx < x1; xx++, o++) if (mask[o] < a) mask[o] = a;
      });
      const id = new ImageData(cw, ch), d = id.data, [vr, vg, vb] = z.veil.map(Math.round);
      for (let i = 0, j = 0; i < mask.length; i++, j += 4) { d[j] = vr; d[j + 1] = vg; d[j + 2] = vb; d[j + 3] = Math.round(mask[i] * 255); }
      const o = document.createElement('canvas'); o.width = cw; o.height = ch; o.getContext('2d').putImageData(id, 0, 0);
      x.save(); x.filter = `blur(${P * .66 * dpr}px)`; x.drawImage(o, 0, 0); x.restore();
    });
  }

  // Variables CSS du thème (encre, encre secondaire, filets, boutons) pour le texte et pour l'en-tête
  function vars(z, prefix) {
    const ink = z.inkRgb, on = z.ink === 'dark' ? [250, 250, 252] : [10, 11, 12];
    return {
      [`--${prefix}-ink`]: css(ink), [`--${prefix}-ink-2`]: css(ink, INK2), [`--${prefix}-line`]: css(ink, .3),
      [`--${prefix}-on`]: css(on), [`--${prefix}-tint`]: css(ink, .07),
    };
  }

  window.FMood = { analyse, paint, vars, ratio, lumOf };
})();
