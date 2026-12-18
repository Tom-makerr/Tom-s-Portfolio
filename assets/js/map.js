/* Mon parcours scolaire : carte 3D du Sud-Ouest. Le défilement trace le trajet du Master (INSEEC, Bordeaux)
   au BUT (IUT Bordeaux Bastide, de l'autre côté du pont de pierre), puis descend jusqu'à Orthez (Bac STMG).
   Contours : Natural Earth 1:10m (domaine public). Tout le reste est construit ici, sans fichier externe. */
import * as THREE from 'three';
import GEO from './map-geo.js';

const sec = document.querySelector('[data-emap]');
if (sec) {
  try { start(); } catch (e) { console.warn('[carte]', e); sec.classList.add('emap--off'); }
}

function start() {
  const pin = sec.querySelector('.emap__pin'), canvas = sec.querySelector('.emap__cv'), lblBox = sec.querySelector('.emap__lbls');
  const cards = [...sec.querySelectorAll('[data-step]')], dots = [...sec.querySelectorAll('[data-dot]')];
  const mobile = matchMedia('(max-width: 879px)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  if (!gl) throw new Error('webgl');
  sec.classList.add('emap--on');

  // ---- projection : km autour de 44,2° N / 0,6° O (x vers l'est, z vers le sud) ----
  const LAT0 = 44.2, LON0 = -0.6, KX = 111.32 * Math.cos(LAT0 * Math.PI / 180), KZ = 110.57;
  const P = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
  const TOPF = 1.2, TOPS = 0.8, Y = TOPF;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !mobile; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0B0B10, 60, 400);
  const camera = new THREE.PerspectiveCamera(mobile ? 52 : 42, 1, 0.05, 3000);
  const hemi = new THREE.HemisphereLight(0xdfe8f5, 0x1c2028, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.1); scene.add(sun); scene.add(sun.target);
  if (!mobile) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; }

  let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---- matières (couleurs réglées par thème plus bas) ----
  const M = {
    sea: new THREE.MeshStandardMaterial({ roughness: .55, metalness: .25 }),
    fr: new THREE.MeshStandardMaterial({ roughness: .92 }), frSide: new THREE.MeshStandardMaterial({ roughness: .8 }),
    es: new THREE.MeshStandardMaterial({ roughness: .95 }), esSide: new THREE.MeshStandardMaterial({ roughness: .85 }),
    water: new THREE.MeshStandardMaterial({ roughness: .25, metalness: .35, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    coast: new THREE.LineBasicMaterial({ transparent: true }),
    pine: new THREE.MeshStandardMaterial({ roughness: .9, flatShading: true }),
    hill: new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true }),
    rock: new THREE.MeshStandardMaterial({ roughness: .9, flatShading: true }),
    snow: new THREE.MeshStandardMaterial({ roughness: .7, flatShading: true }),
    bld: new THREE.MeshStandardMaterial({ roughness: .75 }),
    stone: new THREE.MeshStandardMaterial({ roughness: .8 }),
    glassB: new THREE.MeshStandardMaterial({ roughness: .15, metalness: .6 }),
    mirror: new THREE.MeshStandardMaterial({ roughness: .04, metalness: 1 }),
    acc: new THREE.MeshBasicMaterial({ transparent: true }),
    accSoft: new THREE.MeshBasicMaterial({ transparent: true, opacity: .35, depthWrite: false }),
    ghost: new THREE.MeshBasicMaterial({ transparent: true, opacity: .28, depthWrite: false }),
  };

  // texture douce de parcelles pour le dessus des terres (coordonnées en km)
  const fieldTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) { const x = rand() * 512, y = rand() * 512, w = 20 + rand() * 70, h = 14 + rand() * 50, v = 226 + rand() * 29 | 0; g.save(); g.translate(x, y); g.rotate((rand() - .5) * .5);
      g.fillStyle = `rgb(${v},${v},${v})`; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) g.fillRect(dx - w / 2, dy - h / 2, w, h); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 14, 1 / 14); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
  M.fr.map = fieldTex;
  // ---- mer, France, Espagne ----
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), M.sea); sea.rotation.x = -Math.PI / 2; sea.receiveShadow = true; scene.add(sea);
  function land(rings, depth, top, side) {
    rings.forEach((r) => {
      const sh = new THREE.Shape(r.map(([x, z]) => new THREE.Vector2(x, -z)));
      const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 1 }); g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, [top, side]); m.receiveShadow = true; scene.add(m);
      const pts = r.map(([x, z]) => new THREE.Vector3(x, depth + .02, z)); pts.push(pts[0].clone());
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), M.coast));
    });
  }
  land(GEO.es.concat(GEO.ad), TOPS, M.es, M.esSide);
  land(GEO.fr, TOPF, M.fr, M.frSide);
  const pip = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const inFR = (x, z) => GEO.fr.some((r) => pip(x, z, r)), inES = (x, z) => GEO.es.concat(GEO.ad).some((r) => pip(x, z, r));
  const groundY = (x, z) => inFR(x, z) ? TOPF : (inES(x, z) ? TOPS : -1);

  // ---- fleuves (rubans posés sur la terre) ----
  const ll = (a) => a.map(([la, lo]) => { const [x, z] = P(la, lo); return new THREE.Vector3(x, 0, z); });
  function ribbon(pts, w0, w1, y = Y + .012) {
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); const n = Math.max(40, pts.length * 24);
    const pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = c.getPointAt(t), d = c.getTangentAt(t); const nx = -d.z, nz = d.x, L = Math.hypot(nx, nz) || 1, w = lerp(w0, w1, t) / 2;
      pos.push(p.x + nx / L * w, y, p.z + nz / L * w, p.x - nx / L * w, y, p.z - nz / L * w);
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, M.water); m.receiveShadow = true; scene.add(m); return c;
  }
  const GARONNE_BX = [[44.70, -0.47], [44.78, -0.515], [44.80, -0.53], [44.82, -0.545], [44.832, -0.558], [44.840, -0.5655], [44.850, -0.5665], [44.860, -0.5615], [44.872, -0.549], [44.89, -0.540], [44.93, -0.540], [45.00, -0.553], [45.03, -0.560]];
  const garonneBx = ll(GARONNE_BX);
  ribbon(garonneBx, .42, .55);
  ribbon(ll([[45.03, -0.56], [45.12, -0.66], [45.20, -0.74], [45.33, -0.84], [45.45, -0.95], [45.57, -1.06], [45.62, -1.12]]), 1.2, 7.5, Y + .014);
  ribbon(ll([[43.60, 1.44], [43.90, 1.20], [44.10, 0.85], [44.20, 0.62], [44.35, 0.35], [44.50, 0.17], [44.55, -0.10], [44.553, -0.25], [44.62, -0.36], [44.70, -0.47]]), .35, .42);
  ribbon(ll([[45.03, -0.56], [44.97, -0.42], [44.92, -0.24], [44.90, 0.05], [44.85, 0.48], [44.88, 1.0]]), .5, .35);
  ribbon(ll([[43.52, -1.50], [43.55, -1.10], [43.71, -1.05], [43.83, -0.80], [43.75, -0.35], [43.70, -0.26], [43.40, -0.05], [43.23, 0.08]]), .3, .2);
  const gaveC = ll([[43.55, -1.10], [43.50, -0.95], [43.493, -0.84], [43.4868, -0.7745], [43.478, -0.72], [43.45, -0.66], [43.41, -0.62], [43.33, -0.45], [43.29, -0.37], [43.20, -0.18], [43.10, -0.05]]);
  ribbon(gaveC, .26, .2);
  const gSamp = new THREE.CatmullRomCurve3(garonneBx, false, 'centripetal').getSpacedPoints(300);
  const gvSamp = new THREE.CatmullRomCurve3(gaveC, false, 'centripetal').getSpacedPoints(300);
  const near = (x, z, samp, r) => samp.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r);

  // ---- le trajet ----
  const STOP = { msc: [44.857, -0.5725], but: [44.8425, -0.5525], bac: [43.4915, -0.7675] };
  const ROUTE = [STOP.msc, [44.8505, -0.5728], [44.8425, -0.5718], [44.8386, -0.5700], [44.8381, -0.5645], [44.8384, -0.5585], [44.8402, -0.5548], STOP.but,
    [44.8355, -0.5470], [44.812, -0.536], [44.765, -0.497], [44.665, -0.385], [44.553, -0.249], [44.43, -0.21], [44.29, -0.26], [44.03, -0.32], [43.893, -0.50],
    [43.66, -0.59], [43.555, -0.695], [43.505, -0.752], STOP.bac];
  const rPts = ll(ROUTE).map((v) => { v.y = Y + .2; return v; });
  const route = new THREE.CatmullRomCurve3(rPts, false, 'centripetal', .5);
  const RS = mobile ? 900 : 1600, rSamp = route.getSpacedPoints(RS);
  const uOf = (lat, lon) => { const [x, z] = P(lat, lon); let b = 0, bd = 1e9; rSamp.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = i; } }); return b / RS; };
  const U_BUT = uOf(...STOP.but);
  // tube de rayon 1 dont l'épaisseur réelle suit la distance de la caméra (trait constant à l'écran)
  const uR = { value: .05 };
  const widen = (m) => { m.onBeforeCompile = (s) => { s.uniforms.uR = uR; s.vertexShader = 'uniform float uR;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * (uR - 1.0);'); }; return m; };
  const TS = mobile ? 700 : 1400, RAD = 8;
  const rGeo = new THREE.TubeGeometry(route, TS, 1, RAD, false);
  M.line = M.acc.clone(); M.ghostT = M.ghost.clone();
  const ghost = new THREE.Mesh(rGeo, widen(M.ghostT)); scene.add(ghost);
  const rGeo2 = new THREE.TubeGeometry(route, TS, 1, RAD, false);
  const line = new THREE.Mesh(rGeo2, widen(M.line)); line.renderOrder = 2; scene.add(line);
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), M.acc); scene.add(head);
  const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(halo);

  // ---- bâti : Bordeaux et Orthez ----
  // le décor se construit au fil du défilement : la hauteur de chaque instance suit un uniforme (ombres comprises)
  const U = { uU: { value: 0 }, uGrowB: { value: 0 }, uGrowO: { value: 0 } };
  function grow(mat, glsl, key) {
    const patch = (sh) => { Object.assign(sh.uniforms, U);
      sh.vertexShader = 'uniform float uU, uGrowB, uGrowO;\nattribute float aU;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>\n  vec3 ip = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;\n  float g = ${glsl};\n  transformed.y *= max(0.001, g);\n  transformed.xz *= mix(0.6, 1.0, clamp(g * 1.5, 0.0, 1.0));`); };
    mat.onBeforeCompile = patch; mat.customProgramCacheKey = () => key;
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = patch; dm.customProgramCacheKey = () => key + 'd'; return dm;
  }
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, .5, 0);
  const rSampNear = rSamp.filter((p, i) => i % 2 === 0);
  function town(lat, lon, R, step, hMax, river, n0, mat, depth) {
    const [cx, cz] = P(lat, lon); const out = [];
    for (let gx = -R; gx <= R; gx += step) for (let gz = -R; gz <= R; gz += step) {
      const x = cx + gx + (rand() - .5) * step * .35, z = cz + gz + (rand() - .5) * step * .35, r = Math.hypot(x - cx, z - cz) / R;
      if (r > 1 || rand() < r * r * .8) continue;
      if (near(x, z, river, .34)) continue;
      if (near(x, z, rSampNear, .1)) continue;
      const w = step * (.72 + rand() * .2), d = step * (.72 + rand() * .2), h = .04 + Math.pow(rand(), 2.4) * hMax * (1 - r * .7);
      out.push([x, z, w, d, h, (rand() - .5) * .06]);
    }
    const geo = box.clone(); geo.setAttribute('aU', new THREE.InstancedBufferAttribute(new Float32Array(out.length), 1)); const im = new THREE.InstancedMesh(geo, mat, out.length); im.customDepthMaterial = depth; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    out.forEach(([x, z, w, d, h, a], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a + n0); m4.compose(new THREE.Vector3(x, Y, z), q, new THREE.Vector3(w, h, d)); im.setMatrixAt(i, m4); const k = .82 + rand() * .2; im.setColorAt(i, c.setRGB(k, k, k)); });
    im.castShadow = im.receiveShadow = true; scene.add(im); return out;
  }
  const [bx, bz] = P(...[44.857, -0.5725]), [ox, oz] = P(43.489, -0.770);
  M.bldB = M.bld.clone(); M.bldO = M.bld.clone();
  town(44.842, -0.576, 3.9, .21, .5, gSamp, .12, M.bldB, grow(M.bldB, `smoothstep(uGrowB, uGrowB - 1.4, distance(ip.xz, vec2(${bx.toFixed(2)}, ${bz.toFixed(2)})))`, 'b'));
  town(43.489, -0.770, 1.1, .17, .28, gvSamp, .3, M.bldO, grow(M.bldO, `smoothstep(uGrowO, uGrowO - .7, distance(ip.xz, vec2(${ox.toFixed(2)}, ${oz.toFixed(2)})))`, 'o'));
  const put = (geo, mat, lat, lon, sx, sy, sz, y = Y, ry = 0) => { const [x, z] = P(lat, lon); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  // Bordeaux : quartier Mériadeck, tour Pey-Berland, miroir d'eau, pont de pierre, pont Chaban-Delmas
  [[44.8385, -0.5885, .9], [44.8378, -0.5905, .7], [44.8395, -0.5868, .62], [44.8368, -0.5872, .55]].forEach(([a, b, h]) => put(box, M.bld, a, b, .16, h, .16));
  put(box, M.stone, 44.8378, -0.5772, .07, .62, .07); { const c = new THREE.ConeGeometry(.06, .22, 4); c.translate(0, .11, 0); put(c, M.stone, 44.8378, -0.5772, 1, 1, 1, Y + .62, Math.PI / 4); }
  put(new THREE.BoxGeometry(1, .01, 1), M.mirror, 44.8414, -0.5692, .34, 1, .12, Y + .015);
  put(box, M.stone, 44.8418, -0.5705, .3, .14, .08);
  const bridge = (a, b, y, w, piers, mat) => { const A = new THREE.Vector3(...((p) => [p[0], y, p[1]])(P(...a))), B = new THREE.Vector3(...((p) => [p[0], y, p[1]])(P(...b)));
    const L = A.distanceTo(B), mid = A.clone().lerp(B, .5), ang = Math.atan2(B.x - A.x, B.z - A.z);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, .035, L), mat); deck.position.copy(mid); deck.rotation.y = ang; deck.castShadow = deck.receiveShadow = true; scene.add(deck);
    for (let i = 1; i < piers; i++) { const p = A.clone().lerp(B, i / piers); const m = new THREE.Mesh(new THREE.BoxGeometry(w * 1.25, y - Y + .02, .03), mat); m.position.set(p.x, (y + Y) / 2, p.z); m.rotation.y = ang; m.castShadow = true; scene.add(m); }
    return { A, B, ang, mid }; };
  bridge([44.8381, -0.5703], [44.8384, -0.5588], Y + .1, .07, 17, M.stone);
  const ch = bridge([44.8628, -0.5655], [44.8590, -0.5548], Y + .14, .06, 4, M.stone);
  [.08, .92].forEach((t) => { const p = ch.A.clone().lerp(ch.B, t); [-1, 1].forEach((s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.03, .5, .03), M.glassB); m.position.set(p.x + Math.cos(ch.ang) * .04 * s, Y + .25, p.z - Math.sin(ch.ang) * .04 * s); m.castShadow = true; scene.add(m);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.018, 8, 6), M.acc); tip.position.set(m.position.x, Y + .51, m.position.z); scene.add(tip); }); });
  // Orthez : pont-Vieux et sa tour, tour Moncade sur sa butte
  const pv = bridge([43.4884, -0.7746], [43.4851, -0.7743], Y + .08, .06, 4, M.stone);
  { const m = new THREE.Mesh(box, M.stone); m.position.copy(pv.mid); m.position.y = Y; m.scale.set(.07, .2, .07); m.castShadow = true; scene.add(m);
    const roof = new THREE.ConeGeometry(.06, .07, 4); roof.translate(0, .035, 0); const r = new THREE.Mesh(roof, M.stone); r.position.set(pv.mid.x, Y + .2, pv.mid.z); r.rotation.y = Math.PI / 4; scene.add(r); }
  { const hg = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); put(hg, M.hill, 43.4935, -0.7655, .32, .1, .32); put(box, M.stone, 43.4935, -0.7655, .08, .34, .08, Y + .08); }
  // les trois écoles : bâtiments et balises
  const school = (lat, lon, w, h, d, ry) => put(box, M.glassB, lat, lon, w, h, d, Y, ry);
  school(44.8578, -0.5742, .22, .2, .12, .3); school(44.8432, -0.5508, .2, .14, .16, -.2); school(43.4925, -0.7690, .24, .1, .12, .1);
  const beacons = [STOP.msc, STOP.but, STOP.bac].map(([la, lo]) => {
    const [x, z] = P(la, lo); const g = new THREE.Group(); g.position.set(x, Y, z);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1.4, 8), M.accSoft); beam.position.y = .7; g.add(beam);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.1, .13, 40), M.acc); ring.rotation.x = -Math.PI / 2; ring.position.y = .03; g.add(ring);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(.035, 12, 8), M.acc); dot.position.y = 1.4; g.add(dot);
    scene.add(g); return { g, ring, beam, dot };
  });

  // ---- paysage : forêt des Landes, coteaux du Béarn, Pyrénées ----
  const pineG = new THREE.ConeGeometry(.16, .5, 5); pineG.translate(0, .25, 0);
  const NP = mobile ? 2600 : 7000, pines = []; let guard = 0;
  while (pines.length < NP && guard++ < NP * 6) {
    const la = 43.72 + rand() * .95, lo = -1.28 + rand() * 1.0; const [x, z] = P(la, lo);
    if (!inFR(x, z) || near(x, z, rSampNear, .5)) continue; pines.push([x, z]);
  }
  { const aU = new Float32Array(pines.length); pines.forEach(([x, z], i) => { let b = 0, bd = 1e9; for (let j = 0; j < rSamp.length; j += 4) { const q = rSamp[j], d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; b = j; } } aU[i] = b / RS; });
    pineG.setAttribute('aU', new THREE.InstancedBufferAttribute(aU, 1));
    const im = new THREE.InstancedMesh(pineG, M.pine, pines.length); im.customDepthMaterial = grow(M.pine, 'smoothstep(aU - 0.05, aU - 0.012, uU)', 'p'); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    pines.forEach(([x, z], i) => { const s = .7 + rand() * .7; m4.compose(new THREE.Vector3(x, Y, z), q, new THREE.Vector3(s, s * (1 + rand() * .6), s)); im.setMatrixAt(i, m4); const k = .8 + rand() * .3; im.setColorAt(i, c.setRGB(k, k, k)); });
    im.castShadow = !mobile; im.receiveShadow = true; scene.add(im); }
  const hillG = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), hills = [];
  for (let i = 0; i < 0 && hills.length < 90; i++) { const la = 43.15 + rand() * .55, lo = -1.35 + rand() * 1.5; const [x, z] = P(la, lo); const [ox, oz] = P(43.489, -0.770);
    if (!inFR(x, z) || Math.hypot(x - ox, z - oz) < 7 || near(x, z, rSampNear, 1.6) || near(x, z, gvSamp, 1)) continue; hills.push([x, z]); }
  { const im = new THREE.InstancedMesh(hillG, M.hill, hills.length); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    hills.forEach(([x, z], i) => { const r = 1.4 + rand() * 2.4; q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6); m4.compose(new THREE.Vector3(x, Y - .05, z), q, new THREE.Vector3(r, .18 + rand() * .4, r * (.7 + rand() * .5))); im.setMatrixAt(i, m4); });
    im.receiveShadow = true; im.castShadow = !mobile; scene.add(im); }
  const BORDER = ll([[43.37, -1.78], [43.25, -1.42], [43.08, -1.0], [42.95, -0.72], [42.82, -0.3], [42.74, 0.25], [42.69, 0.72], [42.6, 1.4], [42.5, 2.0], [42.44, 2.6], [42.43, 3.1]]);
  const bCurve = new THREE.CatmullRomCurve3(BORDER);
  const rockG = new THREE.ConeGeometry(1, 1, 6); rockG.translate(0, .5, 0);
  const snowG = new THREE.ConeGeometry(.36, .36, 6); snowG.translate(0, .82, 0); snowG.scale(1.02, 1, 1.02);
  const peaks = []; const NK = mobile ? 170 : 320;
  for (let i = 0; i < NK * 3 && peaks.length < NK; i++) {
    const t = rand(), p = bCurve.getPointAt(t), d = bCurve.getTangentAt(t); const off = (rand() * 2 - 1) * 28 * (rand() < .5 ? 1 : .6);
    const x = p.x - d.z * off, z = p.z + d.x * off; const gy = groundY(x, z); if (gy < 0) continue;
    const core = Math.sin(Math.PI * clamp(t * 1.15)) * (1 - Math.abs(off) / 34);
    peaks.push([x, z, gy, 2.2 + rand() * 5 + core * 5, 3 + rand() * 4, rand() * 6]);
  }
  { const aU = new Float32Array(peaks.length).map(() => .7 + rand() * .24); rockG.setAttribute('aU', new THREE.InstancedBufferAttribute(aU, 1)); snowG.setAttribute('aU', new THREE.InstancedBufferAttribute(aU, 1));
    const r = new THREE.InstancedMesh(rockG, M.rock, peaks.length), s = new THREE.InstancedMesh(snowG, M.snow, peaks.length);
    r.customDepthMaterial = grow(M.rock, 'smoothstep(aU - 0.07, aU, uU)', 'r'); s.customDepthMaterial = grow(M.snow, 'smoothstep(aU - 0.07, aU, uU)', 'r'); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    peaks.forEach(([x, z, y, h, w, a], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a); m4.compose(new THREE.Vector3(x, y - .05, z), q, new THREE.Vector3(w, h, w * (.8 + (a % 1) * .4))); r.setMatrixAt(i, m4); s.setMatrixAt(i, m4); });
    r.castShadow = s.castShadow = !mobile; r.receiveShadow = true; scene.add(r, s); }

  // ---- étiquettes ----
  const LBL = [
    { t: 'INSEEC MSc', at: STOP.msc, y: 1.55, d: [0, 16], k: 'pin' },
    { t: 'IUT Bordeaux Bastide', at: STOP.but, y: 1.55, d: [0, 16], k: 'pin' },
    { t: { fr: 'Lycée Gaston Fébus', en: 'Gaston Fébus High School' }, at: STOP.bac, y: 1.55, d: [0, 16], k: 'pin' },
    { t: 'Garonne', at: [44.8485, -0.5662], y: .1, d: [0, 12], k: 'river' },
    { t: { fr: 'Pont de pierre', en: 'Pont de pierre bridge' }, at: [44.8370, -0.5645], y: .1, d: [0, 9], k: 'sm' },
    { t: 'Gave de Pau', at: [43.4825, -0.758], y: .1, d: [0, 12], k: 'river' },
    { t: 'Pont-Vieux', at: [43.4862, -0.7790], y: .3, d: [0, 9], k: 'sm' },
    { t: 'Bordeaux', at: [44.86, -0.60], y: .6, d: [14, 1e4], k: 'city' },
    { t: 'Orthez', at: [43.50, -0.80], y: .6, d: [14, 1e4], k: 'city' },
    { t: 'Mont-de-Marsan', at: [43.893, -0.50], y: .4, d: [18, 1e4], k: 'town' },
    { t: 'Pau', at: [43.295, -0.37], y: .4, d: [18, 1e4], k: 'town' },
    { t: 'Bayonne', at: [43.49, -1.475], y: .4, d: [22, 1e4], k: 'town' },
    { t: 'Arcachon', at: [44.66, -1.17], y: .4, d: [22, 1e4], k: 'town' },
    { t: { fr: 'Océan Atlantique', en: 'Atlantic Ocean' }, at: [44.45, -1.85], y: 0, d: [20, 1e4], k: 'area' },
    { t: { fr: 'Forêt des Landes', en: 'Landes forest' }, at: [44.18, -0.95], y: 1, d: [20, 1e4], k: 'area' },
    { t: { fr: 'Pyrénées', en: 'Pyrenees' }, at: [42.92, -0.35], y: 6, d: [20, 1e4], k: 'area' },
  ].map((o) => { const el = document.createElement('span'); el.className = 'emap__lbl emap__lbl--' + o.k; lblBox.appendChild(el); const [x, z] = P(...o.at); o.v = new THREE.Vector3(x, Y + o.y, z); o.el = el; return o; });
  const setLang = () => { const L = document.documentElement.lang === 'en' ? 'en' : 'fr'; LBL.forEach((o) => { o.el.textContent = typeof o.t === 'string' ? o.t : o.t[L]; }); };
  setLang(); addEventListener('tl-lang', () => { setLang(); dirty = true; });

  // ---- thèmes ----
  const THEMES = {
    dark: { bg: 0x0B0B10, sea: 0x0d1520, fr: 0x23262d, frSide: 0x30343d, es: 0x16181d, esSide: 0x1f2228, water: 0x3c5566, coast: [0x8b93a1, .45], pine: 0x34383d, hill: 0x2a2d31,
      rock: 0x3b3f49, snow: 0xe4e8ee, bld: 0x3f434c, stone: 0x6a6c71, glassB: 0x9aa6b8, acc: 0xf5f5f7, hemi: [0xdfe8f5, 0x1c2028, 1.1], sun: 2.1 },
    light: { bg: 0xF5F5F7, sea: 0xd3d9df, fr: 0xffffff, frSide: 0xdcdce1, es: 0xebebef, esSide: 0xd2d2d7, water: 0xa3b4c2, coast: [0x8e8e93, .6], pine: 0xa9adb3, hill: 0xe4e4e8,
      rock: 0xc3c4c9, snow: 0xffffff, bld: 0xf0f0f3, stone: 0xcfd0d4, glassB: 0x8a9099, acc: 0x1d1d1f, hemi: [0xffffff, 0xbcbec4, 1.5], sun: 2.4, sunC: 0xffffff },
  };
  function applyTheme() {
    const T = THEMES[document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'];
    scene.background = new THREE.Color(T.bg); scene.fog.color.set(T.bg);
    ['sea', 'fr', 'frSide', 'es', 'esSide', 'water', 'pine', 'hill', 'rock', 'snow', 'bld', 'stone', 'glassB'].forEach((k) => M[k].color.set(T[k])); M.bldB.color.set(T.bld); M.bldO.color.set(T.bld); sun.color.set(T.sunC || 0xfff1dc);
    M.coast.color.set(T.coast[0]); M.coast.opacity = T.coast[1];
    [M.acc, M.accSoft, M.ghost, M.line, M.ghostT].forEach((m) => m.color.set(T.acc)); halo.material.color.set(T.acc);
    hemi.color.set(T.hemi[0]); hemi.groundColor.set(T.hemi[1]); hemi.intensity = T.hemi[2]; sun.intensity = T.sun; dirty = true;
  }
  let dirty = true; applyTheme(); addEventListener('tl-theme', applyTheme);

  // ---- défilement -> trajet, caméra, cartes ----
  let p = 0, pS = 0, k = 0, kS = 0, inView = false, step = -1, last = performance.now(), T = 0;
  const route01 = (q) => {
    if (q < .14) return 0;
    if (q < .30) return U_BUT * ss((q - .14) / .16);
    if (q < .42) return U_BUT;
    if (q < .86) return lerp(U_BUT, 1, ss((q - .42) / .44));
    return 1;
  };
  const read = () => { const r = sec.getBoundingClientRect(), vh = innerHeight; const span = Math.max(1, r.height - 2 * vh);
    k = clamp(-r.top / vh); p = clamp((-r.top - vh) / span); inView = r.top < vh && r.bottom > 0;
    window.__cityHold = k >= 1 && r.bottom >= vh - 1; };
  const size = () => { const w = pin.clientWidth, h = pin.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; if (w > 880) camera.setViewOffset(w, h, w * .1, 0, w, h); else camera.setViewOffset(w, h, 0, h * .12, w, h); camera.updateProjectionMatrix(); dirty = true; };
  size(); addEventListener('resize', size, { passive: true }); addEventListener('scroll', read, { passive: true }); read(); pS = p; kS = k;
  const tgt = new THREE.Vector3(), ahead = new THREE.Vector3(), camPos = new THREE.Vector3();
  const fwd = new THREE.Vector3(0, 0, 1), fwdT = new THREE.Vector3(), back = new THREE.Vector3(), look = new THREE.Vector3(), behind = new THREE.Vector3(), sky = new THREE.Vector3();
  const SOUTH = new THREE.Vector3(.15, 0, 1).normalize();
  const setStep = (i) => { if (i === step) return; step = i; cards.forEach((c, j) => c.classList.toggle('is-on', j === i)); dots.forEach((d, j) => { d.classList.toggle('is-on', j === i); d.classList.toggle('is-past', j < i); });
    beacons.forEach((b, j) => { b.g.userData.on = j === i; }); };

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = Math.max(last, now); T += dt;
    if (!inView || document.hidden) return;
    pS += (p - pS) * (reduce ? 1 : 1 - Math.pow(.86, dt * 60));
    const u = route01(pS);
    setStep(pS < .22 ? 0 : (pS < .8 ? 1 : 2));
    kS += (k - kS) * (reduce ? 1 : 1 - Math.pow(.84, dt * 60));
    const intro = ss(kS); pin.style.opacity = clamp(kS * 1.5 - .1).toFixed(3); sec.classList.toggle('emap--in', kS > .72);
    // caméra basse (plus basse qu'au début, sans aller au ras de la route), en contre-plongée, qui suit le trajet de dos et tourne doucement au fil du défilement
    const tv = clamp((pS - .42) / .44), tEnd = ss((pS - .82) / .18), D0 = mobile ? 6.6 : 4.8;
    const D = pS < .42 ? D0 : (pS < .86 ? lerp(D0, mobile ? 8 : 6.5, ss(tv)) + (mobile ? 30 : 26) * Math.sin(Math.PI * ss(tv)) : (mobile ? 8 : 6.5));
    route.getPointAt(u, tgt); route.getPointAt(Math.min(1, u + .014), ahead); route.getPointAt(Math.max(0, u - .006), behind);
    fwdT.subVectors(ahead, behind).setY(0); if (fwdT.lengthSq() < 1e-6) fwdT.copy(fwd); fwdT.normalize().lerp(SOUTH, tEnd).normalize();
    fwd.lerp(fwdT, 1 - Math.pow(.93, dt * 60)).normalize();
    const az = .55 * Math.sin(pS * Math.PI * 3.2) - .35 * tEnd, el = lerp(.2, .12, tEnd) + .07 * Math.sin(Math.PI * ss(tv));
    back.copy(fwd).negate().applyAxisAngle(THREE.Object3D.DEFAULT_UP, az);
    camPos.copy(tgt).addScaledVector(back, D * Math.cos(el)); camPos.y = tgt.y + D * Math.sin(el);
    look.copy(tgt).addScaledVector(fwd, D * (.35 + .5 * tEnd)); look.y = tgt.y + D * (.05 + .1 * tEnd);
    // intro : on descend du ciel au-dessus de la Gironde jusqu'au quai de l'INSEEC
    if (intro < 1) { sky.set(tgt.x - 18, tgt.y + 140, tgt.z - 70); camPos.lerpVectors(sky, camPos, intro); look.lerp(tgt, 1 - intro); }
    camera.position.copy(camPos); camera.lookAt(look);
    const Dc = camera.position.distanceTo(tgt);
    U.uU.value = u; U.uGrowB.value = lerp(-.5, 7, ss((kS - .25) / .75)); U.uGrowO.value = 2.4 * ss(clamp((u - .9) / .08));
    camera.near = Math.max(.02, Dc * .006); camera.far = Dc * 60 + 400; camera.updateProjectionMatrix();
    scene.fog.near = Dc * 2.2; scene.fog.far = Dc * 16 + 70;
    uR.value = Dc * .0021;
    // tracé : on dessine jusqu'à la position courante
    const segs = Math.floor(u * TS); rGeo2.setDrawRange(0, segs * RAD * 6);
    head.position.copy(tgt); head.scale.setScalar(uR.value * 2.6); halo.position.copy(tgt); halo.scale.setScalar(uR.value * 22 * (1 + .12 * Math.sin(T * 4)));
    beacons.forEach((b) => { const on = b.g.userData.on; const s = 1 + ((T * .9) % 1) * (on ? .9 : .3); b.ring.scale.setScalar(s); b.ring.material = on ? M.acc : M.accSoft;
      b.beam.scale.y = on ? 1 : .6; b.beam.position.y = .7 * b.beam.scale.y; b.dot.position.y = 1.4 * b.beam.scale.y; });
    sun.position.copy(tgt).add(new THREE.Vector3(-D * 1.2, D * 1.5, D * .9)); sun.target.position.copy(tgt).addScaledVector(fwd, D * .6);
    if (sun.castShadow) { const c = sun.shadow.camera, S = D * 2.2; c.left = -S; c.right = S; c.top = S; c.bottom = -S; c.near = .1; c.far = D * 8; c.updateProjectionMatrix(); }
    renderer.render(scene, camera);
    // étiquettes projetées
    const w = pin.clientWidth, h = pin.clientHeight, v = new THREE.Vector3();
    const shown = [];
    LBL.forEach((o) => { v.copy(o.v).project(camera); const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; const far = o.k === 'pin' ? 14 : (o.k === 'river' || o.k === 'sm' ? 9 : 1e9), dd = camera.position.distanceTo(o.v); const a = vis ? clamp((Dc - o.d[0] + 2) / 4) * clamp((o.d[1] - Dc) / 6) * clamp((far - dd) / 3) : 0;
      o.a = a; if (a > 0) { o.sx = (v.x + 1) / 2 * w; o.sy = (1 - v.y) / 2 * h; o.ow = o.el.offsetWidth || 80; o.oh = o.el.offsetHeight || 20; shown.push(o); } else o.el.style.opacity = '0'; });
    // étiquettes qui se chevauchent (ex. IUT et INSEEC, très proches sur téléphone) : on les met côte à côte
    shown.sort((p, q) => (p.k === 'pin' ? 0 : 1) - (q.k === 'pin' ? 0 : 1) || p.sy - q.sy);
    for (let i = 0; i < shown.length; i++) { const o = shown[i];
      for (let j = 0; j < i; j++) { const q = shown[j]; if (Math.abs(o.sx - q.sx) < (o.ow + q.ow) / 2 + 6 && Math.abs(o.sy - q.sy) < (o.oh + q.oh) / 2 + 4) {
        if (o.k === 'pin' && q.k === 'pin') { const dir = o.sx >= q.sx ? 1 : -1; o.sx = q.sx + dir * ((o.ow + q.ow) / 2 + 8); o.sx = Math.min(w - o.ow / 2 - 8, Math.max(o.ow / 2 + 8, o.sx)); if (Math.abs(o.sx - q.sx) < (o.ow + q.ow) / 2 + 6) o.sy = q.sy - (o.oh + q.oh) / 2 - 6; } else { o.a = 0; break; } } } }
    shown.forEach((o) => { o.el.style.opacity = o.a.toFixed(2); if (o.a > 0) o.el.style.transform = `translate(${o.sx.toFixed(1)}px, ${o.sy.toFixed(1)}px) translate(-50%, -100%)`; });
  }
  requestAnimationFrame(frame);
}
