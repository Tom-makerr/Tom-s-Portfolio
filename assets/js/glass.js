/* Le symbole en verre fumé (assets/img/marque-symbole_contours.json), en vraie 3D temps réel dans le pied de page.
   Même géométrie exacte que les images clés du film (contours du SVG, profondeur 170).
   Tourne lentement seul ; se fait tourner au glisser, avec inertie. Chargé seulement à l'approche du pied de page. */
const host = document.querySelector('[data-glass]');
if (host) {
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '600px' });
  io.observe(host);
}
async function start() {
  const THREE = await import('./vendor/three.module.min.js');
  const C = await (await fetch('assets/img/marque-symbole_contours.json')).json();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = C.w, H = C.h, D = 170;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 10, 20000);
  camera.position.set(0, 120, 2600); camera.lookAt(0, 0, 0);

  // environnement : ciel couvert clair en haut, sol sombre en bas (comme le décor du film) + trouée claire = reflet principal
  const pmrem = new THREE.PMREMGenerator(renderer);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const gx = cv.getContext('2d');
  const grd = gx.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, '#e6e9ec'); grd.addColorStop(.36, '#9da2a8'); grd.addColorStop(.5, '#5c6066'); grd.addColorStop(.54, '#16171a'); grd.addColorStop(1, '#050506');
  gx.fillStyle = grd; gx.fillRect(0, 0, 1024, 512);
  const rg = gx.createRadialGradient(330, 110, 10, 330, 110, 230); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  gx.fillStyle = rg; gx.fillRect(0, 0, 1024, 512);
  const tex = new THREE.CanvasTexture(cv); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace;
  scene.environment = pmrem.fromEquirectangular(tex).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(-600, 1600, 900); scene.add(key);

  const back = new THREE.MeshPhysicalMaterial({ color: 0x141619, roughness: .05, transparent: true, opacity: .78, side: THREE.BackSide, depthWrite: false, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.6 });
  const front = back.clone(); front.side = THREE.FrontSide; front.opacity = .56; front.envMapIntensity = 2.2;
  const trim = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: .1, envMapIntensity: 2.4 });
  const logo = new THREE.Group(); scene.add(logo);
  const toShape = (pts) => { const s = new THREE.Shape(); pts.forEach((p, i) => { const x = p[0] - W / 2, y = -(p[1] - H / 2); i ? s.lineTo(x, y) : s.moveTo(x, y); }); s.closePath(); return s; };
  const sharp = (pts, i) => { const n = pts.length, a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
    const v1 = [b[0] - a[0], b[1] - a[1]], v2 = [c[0] - b[0], c[1] - b[1]], l1 = Math.hypot(...v1), l2 = Math.hypot(...v2);
    return l1 > 30 && l2 > 30 && (v1[0] * v2[0] + v1[1] * v2[1]) / (l1 * l2) < .9; };
  for (const pts of C.shapes) {
    const g = new THREE.ExtrudeGeometry(toShape(pts), { depth: D, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -D / 2);
    const mb = new THREE.Mesh(g, back); mb.renderOrder = 1; logo.add(mb);
    const mf = new THREE.Mesh(g, front); mf.renderOrder = 2; logo.add(mf);
    for (const z of [D / 2, -D / 2]) {
      const path = new THREE.CurvePath();
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6) continue;
        path.add(new THREE.LineCurve3(new THREE.Vector3(a[0] - W / 2, -(a[1] - H / 2), z), new THREE.Vector3(b[0] - W / 2, -(b[1] - H / 2), z))); }
      const m = new THREE.Mesh(new THREE.TubeGeometry(path, pts.length * 2, 4.2, 8, true), trim); m.renderOrder = 3; logo.add(m);
    }
    pts.forEach((p, i) => { if (!sharp(pts, i)) return; const c = new THREE.CylinderGeometry(4.2, 4.2, D, 8); c.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(c, trim); m.position.set(p[0] - W / 2, -(p[1] - H / 2), 0); m.renderOrder = 3; logo.add(m); });
  }
  const tilt = new THREE.Group(); tilt.rotation.x = -.17; scene.remove(logo); tilt.add(logo); scene.add(tilt);

  const size = () => { const r = host.getBoundingClientRect(); renderer.setSize(r.width, r.width, false); camera.aspect = 1; camera.updateProjectionMatrix(); };
  size(); addEventListener('resize', size);
  let yaw = -.5, vel = reduce ? 0 : .0025, drag = null, visible = true;
  host.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: yaw }; host.setPointerCapture(e.pointerId); });
  host.addEventListener('pointermove', (e) => { if (!drag) return; const ny = drag.y + (e.clientX - drag.x) * .008; vel = (ny - yaw); yaw = ny; });
  const up = () => { drag = null; };
  host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(host);
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    if (!drag) { vel += ((reduce ? 0 : .0025) - vel) * .03; yaw += vel; }
    logo.rotation.y = yaw;
    renderer.render(scene, camera);
  }
  frame();
}
