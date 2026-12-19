/* Scroll distortion : juste après l'accueil, les quatre piliers (Supply Chain, Achats, Data, Lean). Quatre images plein écran qui se remplacent au défilement par une déformation (carte de bruit)
   et un décalage RVB, avec un mot géant par image. Réglages repris de l'effet demandé :
   strength 0.8, rgbShift 0.05, scale 0.15, transition 0.8 s en power3.inOut. Tout est en local. */
import * as THREE from 'three';

const sec = document.querySelector('[data-sdist]');
if (sec) { try { start(); } catch (e) { console.warn('[scroll-distortion]', e); sec.classList.add('sdist--off'); } }

function start() {
  const CFG = { strength: .8, rgbShift: .05, scale: .15, transitionDuration: .8, transitionEase: 'power3.inOut' };
  const pin = sec.querySelector('.sdist__pin'), canvas = sec.querySelector('canvas');
  const slides = [...sec.querySelectorAll('[data-sd-slide]')], count = sec.querySelector('[data-sd-n]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const load = (src) => new Promise((res) => new THREE.TextureLoader().load(src, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; res(t); }, undefined, () => res(null)));
  const U = { t1: { value: null }, t2: { value: null }, disp: { value: null }, p: { value: 0 }, vel: { value: 0 }, time: { value: 0 },
    strength: { value: CFG.strength }, rgb: { value: CFG.rgbShift }, scale: { value: CFG.scale }, res: { value: new THREE.Vector2(1, 1) }, lt: { value: 0 }, ir: { value: new THREE.Vector2(1600, 1000) } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp float; varying vec2 vUv;
      uniform sampler2D t1, t2, disp; uniform float p, vel, time, strength, rgb, scale, lt; uniform vec2 res, ir;
      vec2 cover(vec2 uv) { vec2 s = res / ir; float k = max(s.x, s.y); vec2 sz = ir * k; return (uv * res + (sz - res) * .5) / sz; }
      vec3 grab(sampler2D t, vec2 uv, float sh) { uv = cover(clamp(uv, 0., 1.)); return vec3(texture2D(t, uv + vec2(sh, 0.)).r, texture2D(t, uv).g, texture2D(t, uv - vec2(sh, 0.)).b); }
      void main() {
        vec2 uv = vUv;
        float d = texture2D(disp, uv * (1. + scale * 4.) + vec2(time * .01, 0.)).r;
        float wave = sin(uv.y * 9. + time * 1.4) * vel * .02;
        uv.x += wave;
        float k = strength * .55;
        vec2 uv1 = uv + vec2(p * d * k, p * d * k * .35);
        vec2 uv2 = uv - vec2((1. - p) * d * k, (1. - p) * d * k * .35);
        float sh = rgb * sin(3.14159 * p) * (.6 + d) + abs(vel) * rgb * .6;
        vec3 c = mix(grab(t1, uv1, sh), grab(t2, uv2, sh), smoothstep(.0, 1., p));
        float v = smoothstep(1.25, .35, length(vUv - .5) * 1.6);
        gl_FragColor = vec4(mix(mix(c * .55, c, v), mix(vec3(1.), c, v), lt), 1.);
      }` });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const size = () => { const w = pin.clientWidth, h = pin.clientHeight; renderer.setSize(w, h, false); U.res.value.set(w, h); };
  size(); addEventListener('resize', size, { passive: true });

  const light = () => document.documentElement.dataset.theme === 'light';
  let sets = { d: null, l: null }, texs = [], cur = 0, want = 0, busy = false, inView = false, dirty = true, lastY = scrollY, velS = 0;
  const navBtns = [...document.querySelectorAll('[data-sd-nav] button')];
  const label = (i) => { slides.forEach((s, j) => { s.classList.toggle('is-on', j === i); s.classList.toggle('is-past', j < i); }); if (count) count.textContent = String(i + 1).padStart(2, '0'); };
  // menu du haut : « Tom » = l'accueil, puis un bouton par pilier
  const spanOf = () => { const r = sec.getBoundingClientRect(); return { top: r.top + scrollY, span: Math.max(1, r.height - innerHeight) }; };
  navBtns.forEach((b, i) => b.addEventListener('click', () => { const { top, span } = spanOf();
    { const y = i === 0 ? 0 : top + span * ((i - 1 + .35) / slides.length); window.tlScrollTo && !reduce ? tlScrollTo(y) : scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' }); } }));
  const setNav = (i) => navBtns.forEach((b, j) => (j === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
  const bar = sec.querySelector('.sdist__bar i');
  const hero = document.querySelector('.hero--nm');
  function go() {
    if (busy || want === cur || !texs[want]) return;
    busy = true; const to = want; U.t1.value = texs[cur]; U.t2.value = texs[to]; U.p.value = 0; label(to);
    const done = () => { cur = to; U.t1.value = texs[cur]; U.p.value = 0; busy = false; dirty = true; go(); };
    if (reduce || !window.gsap) { U.p.value = 1; done(); return; }
    window.gsap.to(U.p, { value: 1, duration: CFG.transitionDuration, ease: CFG.transitionEase, onUpdate: () => { dirty = true; }, onComplete: done });
  }
  function onScroll() {
    const r = sec.getBoundingClientRect(), vh = innerHeight, span = Math.max(1, r.height - vh);
    inView = r.top < vh && r.bottom > 0;
    const p = Math.min(.999, Math.max(0, -r.top / span));
    want = Math.min(slides.length - 1, Math.floor(p * slides.length)); go();
    if (bar) bar.style.transform = `scaleX(${p.toFixed(4)})`;
    // entrée depuis l'accueil : l'image monte en fondu sous un dégradé, les textes n'arrivent qu'une fois l'écran couvert
    // progression liée au scroll réel : 0 au chargement (accueil net), 1 quand la section couvre l'écran
    const top0 = r.top + scrollY, start = Math.max(0, top0 - vh), end = Math.max(start + 1, top0);
    const enter = Math.min(1, Math.max(0, (scrollY - start) / (end - start)));
    sec.style.setProperty('--enter', enter.toFixed(4));
    // bord supérieur fondu : un long dégradé de transparence qui se resserre jusqu'à disparaître quand la section couvre l'écran
    sec.style.setProperty('--fade', ((1 - enter) * vh * .75).toFixed(1) + 'px');
    sec.classList.toggle('sdist--pre', enter < .92);
    // l'accueil reste en place et passe derrière le rideau : léger recul, flou 5px, assombri (sans disparaître dans le vide)
    if (hero) { const e = enter; hero.style.opacity = e ? (1 - .55 * e).toFixed(3) : ''; hero.style.filter = e ? `blur(${(5 * e).toFixed(2)}px)` : ''; hero.style.transform = e ? `scale(${(1 - .05 * e).toFixed(4)})` : ''; hero.style.transformOrigin = '50% 30%'; }
    setNav(r.top > vh * .3 ? 0 : (r.bottom < vh * .5 ? -1 : want + 1));
  }
  addEventListener('scroll', onScroll, { passive: true });

  const loadSet = (k) => Promise.all(slides.map((s) => load(s.dataset['src' + (k === 'd' ? 'D' : 'L')])));
  const useSet = () => { const k = light() ? 'l' : 'd'; U.lt.value = k === 'l' ? 1 : 0; if (!sets[k]) return; texs = sets[k]; U.t1.value = texs[cur]; U.t2.value = texs[want] || texs[cur]; dirty = true; };
  addEventListener('tl-theme', () => { const k = light() ? 'l' : 'd'; if (sets[k]) useSet(); else loadSet(k).then((a) => { sets[k] = a; useSet(); }); });
  const k0 = light() ? 'l' : 'd';
  Promise.all([loadSet(k0), load(sec.dataset.disp)]).then(([set, disp]) => {
    U.disp.value = disp; sets[k0] = texs = set; U.lt.value = k0 === 'l' ? 1 : 0; if (!texs[0]) throw new Error('images');
    loadSet(k0 === 'd' ? 'l' : 'd').then((a) => { sets[k0 === 'd' ? 'l' : 'd'] = a; });
    U.t1.value = U.t2.value = texs[0]; const im = texs[0].image; if (im) U.ir.value.set(im.width, im.height);
    sec.classList.add('sdist--on'); label(0); onScroll(); dirty = true;
  }).catch((e) => { console.warn('[scroll-distortion]', e); sec.classList.add('sdist--off'); });

  let last = performance.now();
  (function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!inView || document.hidden || !U.t1.value) return;
    const v = (scrollY - lastY) / Math.max(1, innerHeight) / Math.max(dt, 1 / 120); lastY = scrollY;
    velS += (Math.max(-3, Math.min(3, v)) - velS) * .12; U.vel.value = reduce ? 0 : velS; U.time.value += dt;
    if (Math.abs(velS) > .002 || busy || dirty) { renderer.render(scene, cam); dirty = false; }
  })(last);
}
