/* Fond 3D de tout le site : survol de Toronto au niveau des rues, piloté par le défilement (même maquette,
   mêmes lumières et même boucle que l'ancien portfolio), avec des objets 3D qui illustrent chaque chapitre :
   une route lumineuse (fil conducteur), des flux qui convergent, une palette de colis qui s'assemble,
   un histogramme qui pousse, le cycle PDCA. Fonctionne aussi sur téléphone (rendu allégé). */
import * as THREE from 'three';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from './vendor/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from './vendor/addons/environments/RoomEnvironment.js';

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
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const setSize = () => { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
    // téléphone : on remonte l'horizon pour que les objets passent au-dessus du texte, avec la même animation que sur ordinateur
    if (w < 880) camera.setViewOffset(w, h, 0, h * .2, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); measure(); };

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

  // ---- matières des objets : mêmes formes qu'avant, matières physiques (verre, acier brossé, filaments) éclairées par un studio ----
  const pmrem = new THREE.PMREMGenerator(renderer); const env = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  const glows = [], glasses = [], metals = [];
  // filament lumineux : un cœur blanc + un halo additif autour, comme un tube néon
  const glow = (c = 0xffffff, o = 1) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, fog: false, depthWrite: false, toneMapped: false }); m.userData.c0 = c; glows.push(m); return m; };
  const halo = (c = 0xffffff, o = .16) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); m.userData.c0 = c; m.userData.halo = 1; glows.push(m); return m; };
  // verre : transmission réelle (réfraction de la ville) sur ordinateur, verre poli très réfléchissant sur téléphone
  const glass = (o = .55) => { const m = new THREE.MeshPhysicalMaterial(mobile0
      ? { color: 0x2a2f38, roughness: .04, metalness: .1, transparent: true, opacity: Math.min(.85, o + .1), envMap: env, envMapIntensity: 2.4, clearcoat: 1, clearcoatRoughness: .03, specularIntensity: 1, ior: 1.5 }
      : { color: 0xffffff, roughness: .03, metalness: 0, transmission: 1, thickness: 1.4, ior: 1.5, attenuationColor: new THREE.Color(0x9aa6b6), attenuationDistance: 6, envMap: env, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: .02, specularIntensity: 1, transparent: true, opacity: 1 });
    glasses.push(m); return m; };
  const metal = () => { const m = new THREE.MeshPhysicalMaterial({ color: 0x8a8f98, roughness: .28, metalness: 1, envMap: env, envMapIntensity: 1.6, clearcoat: .6, clearcoatRoughness: .2 }); metals.push(m); return m; };
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, fog: false, toneMapped: false });
  const eo = (t) => { t = Math.min(1, Math.max(0, t)); return 1 - Math.pow(1 - t, 3); };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  let rnd = 11; const rand = () => { rnd = (rnd * 16807) % 2147483647; return (rnd - 1) / 2147483646; };

  // fil conducteur : une route lumineuse posée sur la chaussée tout le long du survol, des colis lumineux y circulent
  const roadPts = curve.getSpacedPoints(600).slice(0, -1).map((p) => new THREE.Vector3(p.x, p.y - 4.5, p.z));
  const road = new THREE.CatmullRomCurve3(roadPts, true);
  const roadMesh = new THREE.Mesh(new THREE.TubeGeometry(road, 1200, 0.07, 6, true), glow(0xffffff, .75)); scene.add(roadMesh);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(road, 1200, 0.3, 6, true), halo(0xffffff, .1)));
  const PULSES = mobile0 ? 26 : 48;
  const pulses = Array.from({ length: PULSES }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glow(i % 5 ? 0xffffff : 0xe9edf2, 1)); scene.add(m); return { m, o: i / PULSES, v: .012 + rand() * .01 }; });

  // objets des chapitres : construits autour d'un repère local (origine au sol, +x à droite de la caméra, -z devant)
  const chapters = [];
  function makeFlux() {
    const g = new THREE.Group(); const HUB = new THREE.Vector3(0, 14, 0); const arcs = [];
    for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2, r = 22 + rand() * 38;
      const p0 = new THREE.Vector3(Math.cos(a) * r, 2 + rand() * 30, Math.sin(a) * r);
      const mid = p0.clone().lerp(HUB, .5); mid.y = Math.max(p0.y, HUB.y) + 8 + rand() * 10;
      const c = new THREE.QuadraticBezierCurve3(p0, mid, HUB.clone());
      const geo = new THREE.TubeGeometry(c, 60, .06, 5, false); const m = new THREE.Mesh(geo, glow(0xffffff, .9)); g.add(m);
      const hm = new THREE.Mesh(geo.clone(), halo()); hm.scale.setScalar(1); g.add(hm); m.userData.h = hm;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(.35, 16, 12), glow(0xe9edf2, 1)); dot.position.copy(p0); g.add(dot);
      const ps = [0, 1].map(() => { const q = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), glow()); g.add(q); return q; });
      arcs.push({ c, geo, m, dot, ps, d: rand() * .35, s: .25 + rand() * .2 });
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, .08, 8, 48), glow()); ring.position.copy(HUB); ring.rotation.x = Math.PI / 2; g.add(ring);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), glass(.8)); core.position.copy(HUB); g.add(core);
    const coreE = new THREE.LineSegments(new THREE.EdgesGeometry(core.geometry), edgeMat); coreE.position.copy(HUB); g.add(coreE);
    return { g, dist: 46, side: 8, sc: 1.25, cy: 12, update(k, t) {
      arcs.forEach((a) => { const p = eo((k - a.d) / .45); const n = a.geo.index.count; a.geo.setDrawRange(0, Math.floor(n * p / 3) * 3);
        a.m.userData.h.geometry.setDrawRange(0, Math.floor(n * p / 3) * 3); a.m.visible = a.m.userData.h.visible = a.dot.visible = p > 0; a.ps.forEach((q, j) => { const u = (t * a.s + j / 2) % 1; q.visible = p > .98; q.position.copy(a.c.getPointAt(u)); }); });
      const s = eo((k - .3) / .4); ring.scale.setScalar(Math.max(.001, s)); ring.rotation.z = t * .8; core.scale.setScalar(Math.max(.001, s)); coreE.scale.copy(core.scale);
      core.rotation.y = coreE.rotation.y = t * .5; core.rotation.x = coreE.rotation.x = t * .3;
    } };
  }
  function makeBoxes() {
    const g = new THREE.Group(); const BS = 2.4, G = .22, items = []; const bm = glass(.7);
    const pal = new THREE.Mesh(new THREE.BoxGeometry(3 * BS + 2 * G + 1, .4, 3 * BS + 2 * G + 1), metal());
    pal.position.y = 7; g.add(pal); const palE = new THREE.LineSegments(new THREE.EdgesGeometry(pal.geometry), edgeMat); palE.position.copy(pal.position); g.add(palE);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) {
      const geo = new THREE.BoxGeometry(BS, BS * .8, BS); const it = new THREE.Group(); it.add(new THREE.Mesh(geo, bm)); it.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
      const tgt = new THREE.Vector3((x - 1) * (BS + G), 7.2 + BS * .4 + y * (BS * .8 + G), (z - 1) * (BS + G));
      const dir = new THREE.Vector3(rand() - .5, rand() * .7 + .2, rand() - .5).normalize();
      items.push({ it, tgt, from: tgt.clone().addScaledVector(dir, 26 + rand() * 20), rot: new THREE.Euler(rand() * 3, rand() * 3, rand() * 3), d: (y * 9 + x * 3 + z) / 27 * .55 }); g.add(it);
    }
    return { g, dist: 40, side: 9, sc: 2.3, cy: 10, update(k, t) {
      const ps = eo(k / .2); pal.scale.setScalar(Math.max(.001, ps)); palE.scale.copy(pal.scale);
      items.forEach((b) => { const p = eo((k - .08 - b.d) / .3); b.it.visible = p > 0; b.it.position.lerpVectors(b.from, b.tgt, p); b.it.rotation.set(b.rot.x * (1 - p), b.rot.y * (1 - p), b.rot.z * (1 - p)); });
      g.rotation.y = -.5 + k * .9;
    } };
  }
  function makeChart() {
    const g = new THREE.Group(); const HTS = [3, 4.6, 4.1, 6.3, 7.4, 8.6, 10.8], W = 2.1, bars = []; const bm = glass(.6);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(HTS.length * W + 1.4, .25, 3.2), metal());
    plate.position.y = 5; g.add(plate); const plateE = new THREE.LineSegments(new THREE.EdgesGeometry(plate.geometry), edgeMat); plateE.position.copy(plate.position); g.add(plateE);
    HTS.forEach((h, i) => { const geo = new THREE.BoxGeometry(1.45, 1, 1.45); geo.translate(0, .5, 0); const b = new THREE.Group(); b.add(new THREE.Mesh(geo, bm)); b.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
      b.position.set((i - (HTS.length - 1) / 2) * W, 5.12, 0); g.add(b); bars.push({ b, h, d: i * .06 }); });
    const pts = HTS.map((h, i) => new THREE.Vector3((i - (HTS.length - 1) / 2) * W, 5.12 + h + 1.6, 0));
    const tc = new THREE.CatmullRomCurve3(pts); const tg = new THREE.TubeGeometry(tc, 120, .09, 6, false); const tm = new THREE.Mesh(tg, glow()); g.add(tm); const thg = new THREE.TubeGeometry(tc, 120, .38, 6, false); const thm = new THREE.Mesh(thg, halo()); g.add(thm);
    const dots = pts.map((p) => { const d = new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 8), glow()); d.position.copy(p); g.add(d); return d; });
    return { g, dist: 40, side: 9, sc: 2.1, cy: 10, update(k) {
      const ps = eo(k / .15); plate.scale.set(Math.max(.001, ps), 1, 1); plateE.scale.copy(plate.scale);
      bars.forEach((b) => { const p = eo((k - .1 - b.d) / .3); b.b.visible = p > 0; b.b.scale.set(1, Math.max(.01, b.h * p), 1); });
      const tp = eo((k - .5) / .3); tg.setDrawRange(0, Math.floor(tg.index.count * tp / 3) * 3); tm.visible = thm.visible = tp > 0; thg.setDrawRange(0, Math.floor(thg.index.count * tp / 3) * 3);
      dots.forEach((d, i) => { const p = eo((k - .5 - i * .04) / .1); d.visible = p > 0; d.scale.setScalar(Math.max(.001, p)); });
      g.rotation.y = .35 - k * .5;
    } };
  }
  function makeCycle() {
    const g = new THREE.Group(); const R = 8, segs = []; const holder = new THREE.Group(); holder.position.y = 14; g.add(holder);
    for (let i = 0; i < 4; i++) {
      const geo = new THREE.TorusGeometry(R, .1, 10, 96, Math.PI / 2 - .2); const m = new THREE.Mesh(geo, glow()); m.rotation.z = i * Math.PI / 2 + .1; holder.add(m);
      const hgeo = new THREE.TorusGeometry(R, .45, 8, 96, Math.PI / 2 - .2); const hm = new THREE.Mesh(hgeo, halo()); hm.rotation.z = m.rotation.z; holder.add(hm);
      const a = i * Math.PI / 2 + Math.PI / 2 - .1; const head = new THREE.Mesh(new THREE.ConeGeometry(.45, 1.2, 16), glow()); head.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); head.rotation.z = a; holder.add(head);
      const b = i * Math.PI / 2 + .1; const node = new THREE.Mesh(new THREE.SphereGeometry(.55, 14, 10), glow(0xe9edf2)); node.position.set(Math.cos(b) * R, Math.sin(b) * R, 0); holder.add(node);
      segs.push({ geo, m, head, node, hgeo, hm });
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(3.2, 0), glass(.75)); gem.position.y = 14; g.add(gem);
    const gemE = new THREE.LineSegments(new THREE.EdgesGeometry(gem.geometry), edgeMat); gemE.position.copy(gem.position); g.add(gemE);
    return { g, dist: 60, side: 9, sc: 1.5, cy: 14, update(k, t) {
      segs.forEach((s, i) => { const p = eo((k - i * .12) / .3); s.geo.setDrawRange(0, Math.floor(s.geo.index.count * p / 3) * 3); s.m.visible = s.hm.visible = p > 0; s.hgeo.setDrawRange(0, Math.floor(s.hgeo.index.count * p / 3) * 3); s.head.visible = p > .97; s.node.visible = p > 0; s.node.scale.setScalar(Math.max(.001, p)); });
      holder.rotation.z = -t * .25 - k * 1.2; const s = eo((k - .2) / .4); gem.scale.setScalar(Math.max(.001, s)); gemE.scale.copy(gem.scale);
      gem.rotation.y = gemE.rotation.y = t * .6;
    } };
  }
  // thème clair : fond gris très clair, ville argentée, filaments graphite
  model.traverse((o) => { if (o.isMesh && o.material && o.material.color) { if (!o.material.userData.c0) o.material.userData.c0 = o.material.color.clone(); } });
  const IVORY = new THREE.Color(0xF5F5F7), SILVER = new THREE.Color(0xd2d4d9);
  function applyTheme() {
    const light = document.documentElement.dataset.theme === 'light';
    scene.background = light ? IVORY : bg; scene.fog.color.copy(light ? IVORY : bg);
    model.traverse((o) => { const m = o.isMesh && o.material; if (m && m.userData.c0) { m.color.copy(m.userData.c0); if (light) m.color.lerp(SILVER, .45); } });
    glows.forEach((m) => { if (m.userData.halo) { m.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending; m.color.set(light ? 0x1d1d1f : m.userData.c0); m.opacity = light ? .06 : .16; m.needsUpdate = true; }
      else m.color.set(light ? (m.userData.c0 === 0xffffff ? 0x1d1d1f : 0x6e6e73) : m.userData.c0); });
    edgeMat.color.set(light ? 0x1d1d1f : 0xffffff); edgeMat.opacity = light ? .45 : .55;
    glasses.forEach((m) => { if (!mobile0) m.attenuationColor.set(light ? 0xc9ced6 : 0x9aa6b6); else m.color.set(light ? 0xeef0f3 : 0x2a2f38); });
    metals.forEach((m) => m.color.set(light ? 0xb9bdc4 : 0x8a8f98));
  }
  const builders = { flux: makeFlux, colis: makeBoxes, data: makeChart, lean: makeCycle };
  const anchors = [...document.querySelectorAll('[data-obj]')];
  anchors.forEach((el) => { const b = builders[el.dataset.obj]; if (!b) return; const o = b(); o.el = el; o.outer = new THREE.Group(); o.outer.add(o.g); scene.add(o.outer); chapters.push(o); });

  // ---- défilement ----
  const SC = 1.25;
  let docH = 1;
  function measure() {
    docH = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    chapters.forEach((o) => {
      const r = o.el.getBoundingClientRect(), top = r.top + scrollY;
      o.p0 = clamp((top - innerHeight * .9) / docH); o.p1 = clamp((top + r.height - innerHeight * .5) / docH);
      const pm = (o.p0 * .35 + o.p1 * .65);
      // posé devant la caméra au moment de sa lecture, légèrement à droite (au centre sur téléphone)
      const at = curve.getPointAt(((pm + LOOK_AHEAD) % 1 + 1) % 1), tan = curve.getTangentAt(((pm) % 1 + 1) % 1);
      const fwd = new THREE.Vector3(tan.x, 0, tan.z).normalize(), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      const m = isMobile(); const pos = at.clone().addScaledVector(fwd, o.dist * (m ? 1.05 : .9)).addScaledVector(right, m ? 0 : o.side * o.sc); o.k = o.sc * (m ? .62 : 1); pos.y = at.y - o.cy * o.k + 1;
      o.outer.position.copy(pos); o.outer.lookAt(pos.clone().sub(fwd)); o.outer.scale.setScalar(o.k);
    });
  }
  let lastW = 0, lastH = 0; const onResize = () => { if (innerWidth === lastW && Math.abs(innerHeight - lastH) < 160) { measure(); return; } lastW = innerWidth; lastH = innerHeight; setSize(); };
  onResize(); addEventListener('resize', onResize, { passive: true });
  new ResizeObserver(() => measure()).observe(document.body);

  applyTheme(); addEventListener('tl-theme', applyTheme);
  wrap.classList.add('is-on'); if (loaderTxt) loaderTxt.parentElement.hidden = true;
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
    pulses.forEach((q) => { const u = ((q.o + T * q.v) % 1) * roadPts.length, i = Math.floor(u) % roadPts.length; q.m.position.lerpVectors(roadPts[i], roadPts[(i + 1) % roadPts.length], u - Math.floor(u)); });
    chapters.forEach((o) => { const k = reduce ? 1 : clamp((camP - o.p0) / Math.max(1e-4, o.p1 - o.p0)); const vis = camP > o.p0 - .02 && camP < o.p1 + .08;
      o.outer.visible = vis; if (vis) { o.update(k, T); } });
    if (!window.__cityHold) renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);
}
