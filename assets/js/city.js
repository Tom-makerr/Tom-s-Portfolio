/* Fond 3D de tout le site : survol de Toronto au niveau des rues, piloté par le défilement (même maquette,
   mêmes lumières et même boucle que l'ancien portfolio), avec des objets 3D qui illustrent chaque chapitre :
   une route lumineuse (fil conducteur), des flux qui convergent, une palette de colis qui s'assemble,
   un histogramme qui pousse, le cycle PDCA. Fonctionne aussi sur téléphone (rendu allégé). */
import * as THREE from 'three';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from './vendor/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from './vendor/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from './vendor/addons/geometries/RoundedBoxGeometry.js';

const wrap = document.querySelector('[data-city]');
const canvas = wrap && wrap.querySelector('canvas');
if (canvas) start().catch((e) => { console.warn('[toronto]', e); wrap.classList.add('is-off'); });

async function start() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = () => innerWidth < 880;
  const mobile0 = isMobile();
  const loaderTxt = wrap.querySelector('[data-city-txt]');

  // ---- réglages de l'ancien site ----
  const CITY_SIZE = 1200, CAM_HEIGHT = 0.006, MARGIN = 0.55, LOOK_AHEAD = 0.035, SMOOTH = 0.06;
  const LOOP_POINTS = [[0.0, CAM_HEIGHT, -0.9], [0.75, CAM_HEIGHT * 1.2, -0.6], [0.9, CAM_HEIGHT, 0.15], [0.5, CAM_HEIGHT * 1.3, 0.85],
    [-0.3, CAM_HEIGHT, 0.8], [-0.9, CAM_HEIGHT * 1.15, 0.25], [-0.7, CAM_HEIGHT, -0.55]];

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile0 && devicePixelRatio <= 1.5, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile0 ? 1 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const setSize = () => { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
    // téléphone : on remonte l'horizon pour que les objets passent au-dessus du texte, sans changer leur animation
    if (w < 880) camera.setViewOffset(w, h, 0, h * .24, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); measure(); };

  const scene = new THREE.Scene();
  const bg = new THREE.Color(0x0B0B10);
  scene.background = bg;
  scene.fog = new THREE.Fog(bg, CITY_SIZE * 0.06, CITY_SIZE * 0.7);
  scene.add(new THREE.HemisphereLight(0xBFD4E6, 0x1A1A22, 1.6));
  const sun = new THREE.DirectionalLight(0xFFF2D8, 1.4);
  sun.position.set(0.4 * CITY_SIZE, 0.6 * CITY_SIZE, 0.2 * CITY_SIZE);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.5, CITY_SIZE * 3);

  // ---- la maquette ----
  const draco = new DRACOLoader();
  draco.setDecoderPath(new URL('./vendor/draco/', import.meta.url).href);
  draco.setDecoderConfig({ type: 'js' });
  const loader = new GLTFLoader(); loader.setDRACOLoader(draco);
  let gltf;
  try {
    gltf = await new Promise((res, rej) => loader.load(wrap.dataset.city, res,
      (e) => { if (loaderTxt) loaderTxt.textContent = 'Toronto 3D · ' + (e.total ? Math.round(e.loaded / e.total * 100) + ' %' : Math.round(e.loaded / 1048576) + ' Mo'); }, rej));
  } catch (err) {
    // repli pour les hébergeurs qui ne servent pas les .glb : la même maquette encodée en base64 dans un .txt
    if (!wrap.dataset.cityTxt) throw err;
    const b64 = (await (await fetch(wrap.dataset.cityTxt)).text()).trim();
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    gltf = await new Promise((res, rej) => loader.parse(bin.buffer, '', res, rej));
  }
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const scale = CITY_SIZE / Math.max(size.x, size.z);
  model.scale.setScalar(scale); model.position.sub(center.multiplyScalar(scale));
  scene.add(model);
  const halfX = (size.x * scale) / 2 * MARGIN, halfZ = (size.z * scale) / 2 * MARGIN;
  const curve = new THREE.CatmullRomCurve3(LOOP_POINTS.map((p) => new THREE.Vector3(p[0] * halfX, p[1] * CITY_SIZE, p[2] * halfZ)), true, 'catmullrom', 0.55);

  // ---- objets des chapitres, réalistes : matières physiques éclairées par un studio (RoomEnvironment) ----
  const pmrem = new THREE.PMREMGenerator(renderer); const env = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  const glows = [], glasses = [];
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff });
  const eo = (t) => { t = Math.min(1, Math.max(0, t)); return 1 - Math.pow(1 - t, 3); };
  const eio = (t) => { t = Math.min(1, Math.max(0, t)); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  let rnd = 11; const rand = () => { rnd = (rnd * 16807) % 2147483647; return (rnd - 1) / 2147483646; };
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ envMap: env, envMapIntensity: 1.5 }, o));
  const phys = (o) => new THREE.MeshPhysicalMaterial(Object.assign({ envMap: env, envMapIntensity: 1.5 }, o));
  const tex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; };
  const noise = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rand() < .5 ? '0,0,0' : '255,255,255'},${a * rand()})`; g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2); } };
  const shadowTex = tex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 10, 128, 128, 128); r.addColorStop(0, 'rgba(0,0,0,.75)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
  const contact = (w, d) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .02; return m; };
  const rbox = (w, h, d, r, mat) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
  const chapters = [];

  // Supply Chain : un semi-remorque qui arrive au quai, roues qui tournent, phares allumés
  function makeTruck() {
    const g = new THREE.Group(), rig = new THREE.Group(); g.add(rig);
    const paint = phys({ color: 0xeeeeef, roughness: .32, metalness: .05, clearcoat: 1, clearcoatRoughness: .15 });
    const sideT = tex(1024, 256, (c, w, h) => { c.fillStyle = '#efeff1'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 2;
      for (let x = 0; x < w; x += 46) { c.beginPath(); c.moveTo(x, 6); c.lineTo(x, h - 6); c.stroke(); } c.fillStyle = '#1d1d1f'; c.fillRect(0, h - 26, w, 8);
      c.font = '600 62px -apple-system, Helvetica, Arial'; c.fillStyle = '#2a2a2d'; c.fillText('SUPPLY CHAIN', 60, 120); c.font = '400 26px -apple-system, Helvetica, Arial'; c.fillStyle = '#6e6e73'; c.fillText('Tom Labourdette · Logistique', 62, 162); });
    const trailerMat = [paint, paint, paint, paint, phys({ map: sideT, roughness: .35, clearcoat: .8 }), phys({ map: sideT, roughness: .35, clearcoat: .8 })];
    const trailer = new THREE.Mesh(new THREE.BoxGeometry(13.6, 3.9, 2.55), trailerMat); trailer.position.set(-2.6, 3.25, 0); rig.add(trailer);
    const cabPaint = phys({ color: 0x2b2c30, roughness: .25, metalness: .6, clearcoat: 1, clearcoatRoughness: .08 });
    const cab = rbox(2.4, 2.9, 2.5, .22, cabPaint); cab.position.set(6.3, 2.75, 0); rig.add(cab);
    const roof = rbox(2.0, .7, 2.3, .25, cabPaint); roof.position.set(6.1, 4.5, 0); rig.add(roof);
    const glassM = phys({ color: 0x0a0c10, roughness: .02, metalness: .2, clearcoat: 1, envMapIntensity: 2 });
    const wind = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.15), glassM); wind.position.set(7.51, 3.5, 0); wind.rotation.y = Math.PI / 2; rig.add(wind);
    [-1, 1].forEach((s) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .9), glassM); w.position.set(6.7, 3.45, 1.26 * s); if (s < 0) w.rotation.y = Math.PI; rig.add(w); });
    const grille = rbox(.1, 1.1, 1.7, .04, std({ color: 0x111114, roughness: .4, metalness: .8 })); grille.position.set(7.52, 2.0, 0); rig.add(grille);
    const lamp = new THREE.MeshBasicMaterial({ color: 0xfff6e0 }); const tail = new THREE.MeshBasicMaterial({ color: 0xff2a1f });
    [-1, 1].forEach((s) => { const l = rbox(.08, .26, .5, .04, lamp); l.position.set(7.55, 1.55, .9 * s); rig.add(l); const t = new THREE.Mesh(new THREE.BoxGeometry(.06, .18, .4), tail); t.position.set(-9.43, 1.6, 1.0 * s); rig.add(t); });
    const bump = rbox(.35, .45, 2.5, .1, std({ color: 0x9ea3aa, roughness: .25, metalness: 1 })); bump.position.set(7.45, 1.15, 0); rig.add(bump);
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(17, .45, 1.6), std({ color: 0x151518, roughness: .7, metalness: .4 })); chassis.position.set(-1, 1.05, 0); rig.add(chassis);
    const tire = std({ color: 0x0d0d0e, roughness: .92 }), rim = std({ color: 0xc7cbd1, roughness: .22, metalness: 1 });
    const tg = new THREE.CylinderGeometry(.53, .53, .38, 28); tg.rotateX(Math.PI / 2); const rg = new THREE.CylinderGeometry(.3, .3, .4, 20); rg.rotateX(Math.PI / 2);
    const wheels = []; [6.9, 4.4, 3.2, -6.0, -7.3, -8.6].forEach((x) => [-1.05, 1.05].forEach((z) => { const w = new THREE.Group(); w.add(new THREE.Mesh(tg, tire)); w.add(new THREE.Mesh(rg, rim)); w.position.set(x, .53, z); rig.add(w); wheels.push(w); }));
    g.add(contact(22, 6));
    return { g, dist: 125, side: 52, size: 22, update(k, t) {
      const x = -90 * (1 - eio(k / .75)); rig.position.x = x; g.children[1].position.x = x;
      const ang = x / .53; wheels.forEach((w) => { w.rotation.z = ang; });
      rig.position.y = Math.sin(t * 9) * .012 * (k < .75 ? 1 : .2); rig.rotation.z = (k < .75 ? .004 : 0) * Math.sin(t * 3);
      g.rotation.y = -.55 + .35 * eo(k);
    } };
  }

  // Achats : vrais cartons kraft qui tombent un à un sur une palette Europe, puis le film étirable
  function makeBoxes() {
    const g = new THREE.Group();
    const woodT = tex(512, 128, (c, w, h) => { c.fillStyle = '#c9a77a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.strokeStyle = `rgba(${110 + rand() * 40},${70 + rand() * 30},${40},${.15 + rand() * .25})`; c.lineWidth = 1 + rand() * 2;
      c.beginPath(); const y = rand() * h; c.moveTo(0, y); c.bezierCurveTo(w * .3, y + (rand() - .5) * 20, w * .6, y + (rand() - .5) * 20, w, y + (rand() - .5) * 10); c.stroke(); } noise(c, w, h, 2500, .12); });
    const wood = std({ map: woodT, roughness: .85 });
    const P = new THREE.Group(); g.add(P);
    for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, .022, i % 2 ? .1 : .145), wood); b.position.set(0, .133, -.3275 + i * .1637); P.add(b); }
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, .022, .145), wood); b.position.set(0, .111 - .022, -.3275 + i * .3275); P.add(b);
      for (let j = 0; j < 3; j++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(.145, .078, .1), wood); bl.position.set(-.5275 + j * .5275, .05, -.3275 + i * .3275); P.add(bl); }
      const bb = new THREE.Mesh(new THREE.BoxGeometry(1.2, .022, .1), wood); bb.position.set(0, .011, -.35 + i * .35); P.add(bb); }
    const kraft = tex(512, 512, (c, w, h) => { c.fillStyle = '#b98d58'; c.fillRect(0, 0, w, h); noise(c, w, h, 9000, .1); c.fillStyle = 'rgba(160,120,70,.35)'; c.fillRect(0, h * .46, w, h * .08);
      c.fillStyle = 'rgba(230,205,160,.55)'; c.fillRect(w * .44, 0, w * .12, h); c.fillStyle = '#f4f2ec'; c.fillRect(w * .1, h * .62, w * .3, h * .22); c.fillStyle = '#1d1d1f';
      for (let i = 0; i < 18; i++) c.fillRect(w * .12 + i * 7, h * .66, rand() < .5 ? 2 : 4, h * .08); c.font = '600 22px Helvetica, Arial'; c.fillText('FRAGILE', w * .62, h * .78); });
    const kraftM = std({ map: kraft, roughness: .9 });
    const items = []; const BW = .39, BH = .3, BD = .39;
    for (let y = 0; y < 3; y++) for (let z = 0; z < 2; z++) for (let x = 0; x < 3; x++) {
      const b = rbox(BW, BH, BD, .012, kraftM); const tgt = new THREE.Vector3(-.4 + x * .4, .144 + BH / 2 + y * (BH + .004), -.2 + z * .4);
      b.rotation.y = (rand() - .5) * .04; g.add(b); items.push({ b, tgt, d: (y * 6 + z * 3 + x) / 18 * .6, r0: (rand() - .5) * .6 });
    }
    const film = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1, .84), phys({ color: 0xffffff, roughness: .08, transmission: 0, transparent: true, opacity: .18, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
    film.geometry.translate(0, .5, 0); film.position.y = .144; g.add(film);
    g.add(contact(2.2, 1.7));
    return { g, dist: 125, side: 52, size: 2.3, update(k) {
      items.forEach((it) => { const p = clamp((k - .05 - it.d) / .16); const e = p < 1 ? 1 - Math.pow(1 - p, 2) : 1; const bounce = p > .7 && p < 1 ? Math.sin((p - .7) / .3 * Math.PI) * .025 : 0;
        it.b.visible = p > 0; it.b.position.set(it.tgt.x, it.tgt.y + (1 - e) * 2.6 + bounce, it.tgt.z); it.b.rotation.x = it.r0 * (1 - e) * .3; });
      const f = eo((k - .78) / .2); film.visible = f > 0; film.scale.y = Math.max(.001, f * (.144 + 3 * (BH + .004)) - .0) ; film.position.y = .14;
      g.rotation.y = -.7 + k * .9;
    } };
  }

  // Data : un écran dont le tableau de bord se remplit au défilement
  function makeScreen() {
    const g = new THREE.Group(); const alu = std({ color: 0xc9ccd1, roughness: .28, metalness: 1 }), black = std({ color: 0x0b0b0d, roughness: .3, metalness: .3 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.34, .36, .03, 48), alu); base.position.y = .015; g.add(base);
    const neck = rbox(.12, .62, .06, .02, alu); neck.position.set(0, .34, -.08); neck.rotation.x = -.12; g.add(neck);
    const body = rbox(1.6, .95, .05, .025, alu); body.position.set(0, .86, -.04); g.add(body);
    const bezel = rbox(1.57, .92, .01, .02, black); bezel.position.set(0, .86, -.012); g.add(bezel);
    const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720; const cx = cv.getContext('2d'); const st = new THREE.CanvasTexture(cv); st.colorSpace = THREE.SRGBColorSpace; st.anisotropy = 8;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .845), new THREE.MeshBasicMaterial({ map: st, toneMapped: false })); scr.position.set(0, .87, -.005); g.add(scr);
    const glare = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .845), phys({ color: 0x000000, roughness: .05, transparent: true, opacity: .12, clearcoat: 1, envMapIntensity: 1.5 })); glare.position.set(0, .87, -.004); g.add(glare);
    g.add(contact(2.2, 1.2));
    const V = [42, 55, 48, 66, 72, 81, 94]; let lastK = -1;
    function draw(k) {
      const en = document.documentElement.lang === 'en', c = cx, W = 1280, H = 720; c.fillStyle = '#0d0e11'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#f5f5f7'; c.font = '600 34px -apple-system, Helvetica, Arial'; c.fillText(en ? 'Logistics dashboard' : 'Tableau de bord logistique', 56, 74);
      c.fillStyle = '#8e8e93'; c.font = '400 22px -apple-system, Helvetica, Arial'; c.fillText(en ? 'Parcels scanned · last 7 weeks' : 'Colis flashés · 7 dernières semaines', 56, 110);
      const kp = [[en ? 'Scan rate' : 'Taux de flashage', (90 + 8.4 * eo(k)).toFixed(1).replace('.', en ? '.' : ',') + ' %'], [en ? 'Trucks / day' : 'Camions / jour', String(Math.round(46 * eo(k)))], [en ? 'Delays' : 'Retards', String(Math.round(12 - 9 * eo(k)))]];
      kp.forEach(([l, v], i) => { const x = 56 + i * 260; c.fillStyle = '#17181c'; c.beginPath(); c.roundRect(x, 140, 236, 110, 16); c.fill(); c.fillStyle = '#8e8e93'; c.font = '400 20px -apple-system, Helvetica, Arial'; c.fillText(l, x + 20, 176); c.fillStyle = '#ffffff'; c.font = '600 40px -apple-system, Helvetica, Arial'; c.fillText(v, x + 20, 228); });
      const X0 = 70, Y0 = 660, BW = 120, GAP = 40; c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 1; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(56, Y0 - i * 80); c.lineTo(W - 56, Y0 - i * 80); c.stroke(); }
      const pts = []; V.forEach((v, i) => { const p = eo((k - .1 - i * .05) / .35), h = v * 3.6 * p, x = X0 + i * (BW + GAP); const gr = c.createLinearGradient(0, Y0 - h, 0, Y0); gr.addColorStop(0, '#f5f5f7'); gr.addColorStop(1, '#5c5f66');
        c.fillStyle = gr; c.beginPath(); c.roundRect(x, Y0 - h, BW, h, [10, 10, 0, 0]); c.fill(); pts.push([x + BW / 2, Y0 - v * 3.6 - 26]); });
      const lp = eo((k - .55) / .3); if (lp > 0) { c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.beginPath(); const n = Math.max(1, Math.floor(lp * (pts.length - 1) * 20));
        for (let s = 0; s <= n; s++) { const f = s / 20, i = Math.min(pts.length - 2, Math.floor(f)), t = f - i; const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t; s ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
      st.needsUpdate = true;
    }
    draw(0); addEventListener('tl-lang', () => draw(Math.max(0, lastK)));
    return { g, dist: 125, side: 52, size: 2.2, update(k) { if (Math.abs(k - lastK) > .004) { lastK = k; draw(k); } g.rotation.y = .45 - k * .6; } };
  }

  // Lean : un train d'engrenages en acier usiné qui s'assemble puis tourne avec le défilement
  function gearGeo(R, n, th) {
    const s = new THREE.Shape(), r0 = R - .12, r1 = R + .1; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, d = Math.PI * 2 / n;
      const pts = [[r0, a], [r1, a + d * .18], [r1, a + d * .45], [r0, a + d * .63]]; pts.forEach(([r, b], j) => { const x = Math.cos(b) * r, y = Math.sin(b) * r; i || j ? s.lineTo(x, y) : s.moveTo(x, y); }); }
    const hole = new THREE.Path(); hole.absarc(0, 0, R * .22, 0, Math.PI * 2, true); s.holes.push(hole);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, h = new THREE.Path(); h.absarc(Math.cos(a) * R * .58, Math.sin(a) * R * .58, R * .16, 0, Math.PI * 2, true); s.holes.push(h); }
    const geo = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2, curveSegments: 10 }); geo.center(); return geo;
  }
  function makeGears() {
    const g = new THREE.Group(); const steel = std({ color: 0xd4d7dc, roughness: .26, metalness: 1, envMapIntensity: 1.3 }), dark = std({ color: 0x3a3c41, roughness: .35, metalness: 1 }), brass = std({ color: 0xc9a86a, roughness: .3, metalness: 1 });
    const defs = [{ R: 1.2, n: 24, m: steel, x: 0, y: 1.6, s: 1 }, { R: .7, n: 14, m: dark, x: 1.82, y: 2.05, s: -1 }, { R: .85, n: 17, m: brass, x: -1.9, y: 1.15, s: -1 }, { R: .5, n: 10, m: steel, x: -.2, y: .0 + 3.25, s: -1 }];
    const gears = defs.map((d, i) => { const m = new THREE.Mesh(gearGeo(d.R, d.n, .22), d.m); const axle = new THREE.Mesh(new THREE.CylinderGeometry(d.R * .2, d.R * .2, .5, 24), dark); axle.rotation.x = Math.PI / 2;
      const o = new THREE.Group(); o.add(m, axle); o.position.set(d.x, d.y, 0); g.add(o); return { o, m, d, from: new THREE.Vector3(d.x * 3 + (i % 2 ? 4 : -4), d.y + 4, -3) }; });
    const plate = rbox(5.4, 4.2, .12, .08, std({ color: 0x1b1c20, roughness: .5, metalness: .7 })); plate.position.set(0, 1.9, -.3); g.add(plate);
    g.add(contact(6, 2));
    return { g, dist: 125, side: 52, size: 5.6, update(k, t) {
      gears.forEach((G, i) => { const p = eo((k - i * .08) / .35); G.o.position.lerpVectors(G.from, new THREE.Vector3(G.d.x, G.d.y, 0), p); G.o.visible = p > 0;
        const a = (k * 7 + t * .15) * (1.2 / G.d.R) * G.d.s; G.m.rotation.z = a + (i === 1 ? .11 : i === 3 ? .2 : 0); });
      plate.scale.setScalar(Math.max(.001, eo(k / .25))); g.rotation.y = .4 - k * .6;
    } };
  }

  // thème clair : fond ivoire, ville teintée de vert (comme l'ancien site), objets lumineux en vert
  model.traverse((o) => { if (o.isMesh && o.material && o.material.color) { if (!o.material.userData.c0) o.material.userData.c0 = o.material.color.clone(); } });
  const IVORY = new THREE.Color(0xF5F5F7), GREEN = new THREE.Color(0xd2d4d9);
  function applyTheme() {
    const light = document.documentElement.dataset.theme === 'light';
    scene.background = light ? IVORY : bg; scene.fog.color.copy(light ? IVORY : bg);
    model.traverse((o) => { const m = o.isMesh && o.material; if (m && m.userData.c0) { m.color.copy(m.userData.c0); if (light) m.color.lerp(GREEN, .45); } });
    glows.forEach((m) => m.color.set(light ? (m.userData.c0 === 0xffffff ? 0x1d1d1f : 0x6e6e73) : m.userData.c0));
    edgeMat.color.set(light ? 0x1d1d1f : 0xffffff);
    glasses.forEach((m) => m.color.set(light ? 0xf5f5f7 : 0x1a1d24));
  }
  const builders = { flux: makeTruck, colis: makeBoxes, data: makeScreen, lean: makeGears };
  const anchors = [...document.querySelectorAll('[data-obj]')];
  anchors.forEach((el) => { const b = builders[el.dataset.obj]; if (!b) return; const o = b(); o.el = el; o.outer = new THREE.Group(); o.outer.add(o.g); scene.add(o.outer); chapters.push(o); });

  // ---- défilement ----
  const SC = 1.25;
  let docH = 1;
  const ray = new THREE.Raycaster(), DOWN = new THREE.Vector3(0, -1, 0);
  function measure() {
    docH = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    chapters.forEach((o) => {
      const r = o.el.getBoundingClientRect(), top = r.top + scrollY;
      o.p0 = clamp((top - innerHeight * .9) / docH); o.p1 = clamp((top + r.height - innerHeight * .5) / docH);
      const pm = (o.p0 * .35 + o.p1 * .65);
      // posé devant la caméra au moment de sa lecture, légèrement à droite (au centre sur téléphone)
      const at = curve.getPointAt(((pm + LOOK_AHEAD) % 1 + 1) % 1), tan = curve.getTangentAt(((pm) % 1 + 1) % 1);
      const fwd = new THREE.Vector3(tan.x, 0, tan.z).normalize(), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      // même objet, même taille et même animation partout ; sur téléphone il est simplement centré et reculé pour tenir dans le cadre
      const m = isMobile(), W = 62, dist = m ? Math.max(o.dist, W / (2 * Math.tan(Math.atan(Math.tan(31 * Math.PI / 180) * camera.aspect)) * .72)) : o.dist;
      const pos = at.clone().addScaledVector(fwd, dist).addScaledVector(right, m ? 0 : o.side); o.k = W / o.size;
      ray.set(new THREE.Vector3(pos.x, at.y + 60, pos.z), DOWN); const hit = ray.intersectObject(model, true)[0]; pos.y = hit ? hit.point.y : at.y - 7;
      o.outer.position.copy(pos); o.outer.lookAt(pos.clone().sub(fwd)); o.outer.scale.setScalar(o.k);
    });
  }
  let lastW = 0, lastH = 0; const onResize = () => { if (innerWidth === lastW && Math.abs(innerHeight - lastH) < 160) { measure(); return; } lastW = innerWidth; lastH = innerHeight; setSize(); };
  onResize(); addEventListener('resize', onResize, { passive: true });
  new ResizeObserver(() => measure()).observe(document.body);

  applyTheme(); addEventListener('tl-theme', applyTheme);
  wrap.classList.add("is-on"); if (loaderTxt) loaderTxt.parentElement.hidden = true;
  let camP = reduce ? 0 : scrollY / docH, last = performance.now(), T = 0;
  const pos = new THREE.Vector3(), look = new THREE.Vector3();
  function tick(now) {
    requestAnimationFrame(tick);
    if (document.hidden) return;
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = Math.max(last, now); T += dt;
    const target = clamp(scrollY / docH);
    camP += (target - camP) * (1 - Math.pow(1 - SMOOTH, dt * 60));
    const tp = ((camP % 1) + 1) % 1;
    curve.getPointAt(tp, pos); curve.getPointAt((tp + LOOK_AHEAD) % 1, look);
    camera.position.copy(pos); look.y = pos.y * 1.15; camera.lookAt(look);
    chapters.forEach((o) => { const k = reduce ? 1 : clamp((camP - o.p0) / Math.max(1e-4, o.p1 - o.p0)); const vis = camP > o.p0 - .02 && camP < o.p1;
      o.outer.visible = vis; if (vis) { o.update(k, T); } });
    if (!window.__cityHold) renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);
}
