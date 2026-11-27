import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ------------------------------------------------------------------ *
 *  PHONE LAB — interactive 3D smartphone
 *  - rounded, detailed model (frame, glass, display, battery, PCB, SoC,
 *    triple camera, speaker)
 *  - staggered exploded view + HTML part labels
 *  - responsive camera fitting (any aspect ratio / overlay padding)
 *  - mouse + touch + pinch + keyboard, inertia, idle motion
 *  - renders only while visible
 * ------------------------------------------------------------------ */

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;

/* ---------- geometry helpers ---------- */
function rrPath(path, w, h, r, cx = 0, cy = 0) {
  const x = cx - w / 2, y = cy - h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);         path.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x + w, y + h - r);     path.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  path.lineTo(x + r, y + h);         path.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x, y + r);             path.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
}
function rrShape(w, h, r) { const s = new THREE.Shape(); rrPath(s, w, h, r); return s; }
function slab(shape, depth, bevel = .01) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 3, curveSegments: 14
  });
  g.translate(0, 0, -depth / 2);
  return g;
}
const rrGeo = (w, h, r, depth, bevel) => slab(rrShape(w, h, r), depth, bevel);
function remapUV(geo, w, h) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, (p.getY(i) + h / 2) / h);
}

/* ---------- procedural textures ---------- */
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function canvasTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function glow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function screenTexture() {
  const W = 600, H = 1260, [c, ctx] = makeCanvas(W, H), tex = canvasTex(c);
  const draw = () => {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#071225'); g.addColorStop(.55, '#0b3150'); g.addColorStop(1, '#1d1650');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    glow(ctx, W * .2, H * .8, W * .8, 'rgba(34,211,238,.5)');
    glow(ctx, W * .9, H * .2, W * .7, 'rgba(120,100,255,.5)');
    ctx.strokeStyle = 'rgba(255,255,255,.045)'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    // status bar
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = '600 26px "Space Grotesk",sans-serif'; ctx.fillText('9:41', 52, 76);
    for (let i = 0; i < 4; i++) { rrect(ctx, 436 + i * 10, 66 - i * 4, 6, 8 + i * 4, 2); ctx.fill(); }
    rrect(ctx, 490, 52, 46, 24, 7); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.stroke();
    rrect(ctx, 494, 56, 31, 16, 4); ctx.fillStyle = '#6ce5a2'; ctx.fill();
    // punch-hole camera
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(W / 2, 64, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(100,123,255,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(W / 2, 64, 11, 0, 7); ctx.stroke();
    // date + clock
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = '500 27px "DM Sans",sans-serif';
    const d = new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase();
    ctx.fillText(d, W / 2, 250);
    ctx.fillStyle = '#fff'; ctx.font = '600 190px "Space Grotesk",sans-serif'; ctx.fillText('9:41', W / 2, 430);
    // widgets
    const cw = W / 2 - 66;
    rrect(ctx, 48, 560, cw, 250, 34); ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.lineWidth = 14; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.arc(48 + cw / 2, 665, 58, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(48 + cw / 2, 665, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * .82); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '600 38px "Space Grotesk",sans-serif'; ctx.fillText('82%', 48 + cw / 2, 678);
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '500 20px "DM Sans",sans-serif'; ctx.fillText('BATTERY', 48 + cw / 2, 780);
    const x2 = W / 2 + 18;
    rrect(ctx, x2, 560, cw, 250, 34); ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1.5; ctx.stroke();
    const hs = [.4, .65, .5, .85, .6, .95, .55];
    hs.forEach((v, i) => { const bg = ctx.createLinearGradient(0, 760, 0, 640); bg.addColorStop(0, '#647bff'); bg.addColorStop(1, '#22d3ee'); ctx.fillStyle = bg; rrect(ctx, x2 + 30 + i * 32, 750 - v * 110, 18, v * 110, 8); ctx.fill(); });
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '500 20px "DM Sans",sans-serif'; ctx.fillText('ACTIVITY', x2 + cw / 2, 788);
    rrect(ctx, 48, 850, W - 96, 120, 34); ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '600 30px "Space Grotesk",sans-serif'; ctx.fillText('PHONE LAB', 90, 906);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '500 21px "DM Sans",sans-serif'; ctx.fillText('Inside the technology', 90, 940);
    ctx.fillStyle = 'rgba(255,255,255,.14)'; rrect(ctx, W - 250, 902, 150, 8, 4); ctx.fill();
    ctx.fillStyle = '#22d3ee'; rrect(ctx, W - 250, 902, 92, 8, 4); ctx.fill();
    // dock
    const cols = [['#22d3ee', '#0e7490'], ['#647bff', '#3b46c4'], ['#6ce5a2', '#16875a'], ['#ff86c8', '#b8337f']];
    const size = 108, gap = (W - 96 - size * 4) / 3;
    cols.forEach((cc, i) => {
      const x = 48 + i * (size + gap), gg = ctx.createLinearGradient(x, 1040, x + size, 1040 + size);
      gg.addColorStop(0, cc[0]); gg.addColorStop(1, cc[1]);
      rrect(ctx, x, 1040, size, size, 30); ctx.fillStyle = gg; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(x + size / 2, 1040 + size / 2, 20, 0, 7); ctx.fill();
    });
    rrect(ctx, W / 2 - 90, 1214, 180, 8, 4); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill();
    tex.needsUpdate = true;
  };
  draw();
  try {
    Promise.all([document.fonts.load('600 40px "Space Grotesk"'), document.fonts.load('500 28px "DM Sans"')]).then(draw);
  } catch (e) { /* fonts API unavailable */ }
  return tex;
}

function batteryTexture() {
  const [c, ctx] = makeCanvas(520, 720), W = 520, H = 720;
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2a4254'); g.addColorStop(1, '#14222d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#6ce5a2'; ctx.fillRect(0, 0, W, 26);
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = '700 56px "Space Grotesk",sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('Li-Ion', 44, 130);
  ctx.font = '600 34px "Space Grotesk",sans-serif'; ctx.fillText('4,500 mAh', 44, 186);
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '500 24px "DM Sans",sans-serif';
  ctx.fillText('3.87 V  •  17.4 Wh', 44, 232); ctx.fillText('RATED CAPACITY', 44, 270);
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 2; ctx.strokeRect(44, 310, W - 88, 200);
  ctx.fillStyle = '#6ce5a2'; ctx.font = '700 120px "Space Grotesk",sans-serif'; ctx.textAlign = 'center'; ctx.fillText('+', W * .3, 450);
  ctx.fillStyle = '#ff86c8'; ctx.fillText('−', W * .7, 450);
  const r = rng(7); ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (let x = 44; x < W - 44;) { const w = 2 + Math.floor(r() * 5); ctx.fillRect(x, 560, w, 90); x += w + 2 + Math.floor(r() * 4); }
  return canvasTex(c);
}

function pcbTexture() {
  const W = 1024, H = 576, [c, ctx] = makeCanvas(W, H), r = rng(21);
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0f625b'); g.addColorStop(1, '#093a3a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 0; i < 110; i++) {
    let x = r() * W, y = r() * H; ctx.beginPath(); ctx.moveTo(x, y);
    const n = 2 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) { if (r() > .5) x += (r() - .5) * 260; else y += (r() - .5) * 260; ctx.lineTo(x, y); if (r() > .6) { x += (r() - .5) * 60; y += (r() - .5) * 60; ctx.lineTo(x, y); } }
    ctx.strokeStyle = `rgba(70,210,185,${.25 + r() * .4})`; ctx.lineWidth = 2 + r() * 3; ctx.stroke();
    ctx.fillStyle = '#d8b25a'; ctx.beginPath(); ctx.arc(x, y, 5 + r() * 3, 0, 7); ctx.fill();
  }
  for (let i = 0; i < 60; i++) { ctx.fillStyle = r() > .5 ? '#cfd8dc' : '#d8b25a'; ctx.fillRect(r() * W, r() * H, 7 + r() * 8, 5 + r() * 4); }
  ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 3; ctx.strokeRect(8, 8, W - 16, H - 16);
  return canvasTex(c);
}

function cpuTexture() {
  const [c, ctx] = makeCanvas(256, 256), S = 256;
  const g = ctx.createLinearGradient(0, 0, S, S); g.addColorStop(0, '#2a3d4d'); g.addColorStop(1, '#0b1620');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = 'rgba(34,211,238,.6)'; ctx.lineWidth = 3; ctx.strokeRect(14, 14, S - 28, S - 28);
  ctx.fillStyle = '#22d3ee'; ctx.textAlign = 'center'; ctx.font = '700 74px "Space Grotesk",sans-serif'; ctx.fillText('SoC', S / 2, 130);
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '500 20px "DM Sans",sans-serif'; ctx.fillText('PL-1  •  3 NM', S / 2, 170);
  ctx.fillStyle = 'rgba(34,211,238,.7)';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 3 === 0) { ctx.beginPath(); ctx.arc(28 + i * 7, 28 + j * 7, 2, 0, 7); ctx.fill(); }
  return canvasTex(c);
}

function logoTexture() {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = 'rgba(190,215,235,.55)'; ctx.textAlign = 'center'; ctx.font = '600 44px "Space Grotesk",sans-serif';
  try { ctx.letterSpacing = '10px'; } catch (e) { /* optional */ }
  ctx.fillText('PHONE LAB', 256, 80);
  return canvasTex(c);
}

function floorTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.45, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(128, 128, 84, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(128, 128, 110, 0, 7); ctx.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ------------------------------------------------------------------ */
export function createPhoneScene(container, opts = {}) {
  const {
    exploded = false, labels = false, autoRotate = false, parallax = false,
    persistSelection = true, data = {}, rotation = { x: -.14, y: .5 }
  } = opts;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  const el = renderer.domElement;
  el.style.touchAction = 'pan-y';
  el.addEventListener('webglcontextlost', e => e.preventDefault());
  container.appendChild(el);
  container.tabIndex = 0;
  container.setAttribute('role', 'application');
  container.setAttribute('aria-roledescription', '3D model viewer');

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
  const key = new THREE.DirectionalLight(0xdff6ff, 2.2); key.position.set(3, 5, 6); scene.add(key);
  const rim = new THREE.PointLight(0x4f6bff, 40, 16, 2); rim.position.set(-4, 1, -3); scene.add(rim);
  const fill = new THREE.PointLight(0x22d3ee, 26, 14, 2); fill.position.set(3.5, -3, 4); scene.add(fill);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 5),
    new THREE.MeshBasicMaterial({ map: floorTexture(), color: 0x22d3ee, transparent: true, opacity: .42, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  floor.rotation.x = -Math.PI / 2; floor.position.y = -2.85; floor.renderOrder = -1; scene.add(floor);

  const root = new THREE.Group(); scene.add(root);

  /* ---------- materials ---------- */
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, metalness: .3, roughness: .45, ...o });
  const titanium = () => std(0x8793a1, { metalness: 1, roughness: .27, envMapIntensity: 1.2 });
  const dark = () => std(0x06090d, { metalness: .5, roughness: .3 });
  const screenTex = screenTexture();

  const parts = {};      // selectable components
  const shellItems = []; // frame / glass (non-selectable)
  const colorOf = k => new THREE.Color(data[k]?.color ?? 0x22d3ee);

  function finishGroup(group, comp, shell) {
    group.traverse(o => { if (o.isMesh) { if (comp) o.userData.component = comp; if (shell) o.userData.shell = true; } });
  }
  function addPart(keyName, group, mainGeo, o) {
    const mats = [];
    group.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); mats.push({ m: m.material, e: m.material.emissive?.clone(), i: m.material.emissiveIntensity ?? 0 }); } });
    const col = colorOf(keyName);
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(mainGeo, 28), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    outline.renderOrder = 20; outline.raycast = () => { };
    (o.outlineParent || group).add(outline);
    finishGroup(group, keyName, false);
    group.position.z = o.baseZ;
    root.add(group);
    parts[keyName] = { group, mats, outline, col, hl: 0, ...o };
  }

  /* FRAME ----------------------------------------------------------- */
  {
    const g = new THREE.Group(), s = rrShape(2.12, 4.3, .38), hole = new THREE.Path(); rrPath(hole, 1.97, 4.15, .31); s.holes.push(hole);
    g.add(new THREE.Mesh(slab(s, .3, .016), titanium()));
    const btn = (x, y, h) => { const b = new THREE.Mesh(new THREE.BoxGeometry(.05, h, .12), titanium()); b.position.set(x, y, 0); g.add(b); };
    btn(1.078, .75, .5); btn(-1.078, 1.0, .36); btn(-1.078, .5, .36);
    const usb = new THREE.Mesh(new THREE.BoxGeometry(.36, .03, .1), dark()); usb.position.set(0, -2.152, 0); g.add(usb);
    for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) { const h = new THREE.Mesh(new THREE.BoxGeometry(.035, .03, .07), dark()); h.position.set(sx * (.5 + i * .08), -2.152, 0); g.add(h); }
    finishGroup(g, null, true); root.add(g);
    shellItems.push({ g, baseZ: 0, expZ: -.4, delay: .1 });
  }
  /* FRONT GLASS ----------------------------------------------------- */
  let frontMat, backMat;
  {
    frontMat = new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: .04, clearcoat: 1, clearcoatRoughness: .03, transparent: true, opacity: .14, depthWrite: false, envMapIntensity: 1.8 });
    const m = new THREE.Mesh(slab(rrShape(2.06, 4.24, .33), .02, .012), frontMat); m.renderOrder = 10;
    const g = new THREE.Group(); g.add(m); finishGroup(g, 'display', true); root.add(g);
    shellItems.push({ g, baseZ: .145, expZ: 2.4, delay: 0 });
  }
  /* BACK GLASS ------------------------------------------------------ */
  {
    backMat = new THREE.MeshPhysicalMaterial({ color: 0x142231, metalness: .25, roughness: .16, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.2, transparent: true });
    const s = rrShape(2.06, 4.24, .33), hole = new THREE.Path(); rrPath(hole, 1.0, 1.06, .2, -.4, 1.45); s.holes.push(hole);
    const g = new THREE.Group(), m = new THREE.Mesh(slab(s, .02, .012), backMat); g.add(m);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(1, .25), new THREE.MeshBasicMaterial({ map: logoTexture(), transparent: true, depthWrite: false }));
    logo.rotation.y = Math.PI; logo.position.set(0, -.35, -.0235); g.add(logo);
    finishGroup(g, null, true); root.add(g);
    shellItems.push({ g, baseZ: -.145, expZ: -1.5, delay: .2 });
  }

  /* DISPLAY --------------------------------------------------------- */
  {
    const g = new THREE.Group(), geo = rrGeo(1.96, 4.14, .27, .02, .008);
    g.add(new THREE.Mesh(geo, std(0x05080c, { metalness: .2, roughness: .4 })));
    const fg = new THREE.ShapeGeometry(rrShape(1.9, 4.04, .24), 16); remapUV(fg, 1.9, 4.04);
    const face = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 1, roughness: .18, metalness: 0, envMapIntensity: .9 }));
    face.position.z = .0185; g.add(face);
    g.position.set(0, 0, 0);
    addPart('display', g, geo, { baseZ: .115, expZ: 1.75, delay: .06, anchor: new THREE.Vector3(-.95, 1.9, .02), side: 'left' });
  }
  /* BATTERY --------------------------------------------------------- */
  {
    const g = new THREE.Group(), geo = rrGeo(1.5, 2.0, .12, .1, .01);
    g.add(new THREE.Mesh(geo, std(0x2b4152, { metalness: .55, roughness: .38 })));
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 1.82), std(0xffffff, { map: batteryTexture(), metalness: .1, roughness: .55 }));
    lab.position.z = .062; g.add(lab);
    const tab = new THREE.Mesh(new THREE.BoxGeometry(.5, .09, .03), std(0xd8b25a, { metalness: 1, roughness: .3 })); tab.position.set(0, 1.04, 0); g.add(tab);
    g.position.set(0, -.3, 0);
    addPart('battery', g, geo, { baseZ: -.04, expZ: 1.05, delay: .1, anchor: new THREE.Vector3(.75, .5, .07), side: 'right' });
  }
  /* MOTHERBOARD ----------------------------------------------------- */
  {
    const g = new THREE.Group(), geo = rrGeo(1.7, .95, .08, .035, .006);
    g.add(new THREE.Mesh(geo, std(0x0e5a55, { metalness: .3, roughness: .5 })));
    const pcb = new THREE.Mesh(new THREE.PlaneGeometry(1.66, .91), std(0xffffff, { map: pcbTexture(), roughness: .5, metalness: .2 })); pcb.position.z = .0245; g.add(pcb);
    const chip = (w, h, x, y) => { const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, .03), std(0x10171d, { metalness: .6, roughness: .35 })); c.position.set(x, y, .0415); g.add(c); };
    chip(.34, .3, -.55, .04); chip(.3, .3, -.1, -.22); chip(.2, .16, -.62, -.28); chip(.16, .22, .72, -.18);
    g.position.set(0, 1.36, 0);
    addPart('motherboard', g, geo, { baseZ: 0, expZ: .4, delay: .14, anchor: new THREE.Vector3(-.8, -.3, .03), side: 'left' });
  }
  /* PROCESSOR ------------------------------------------------------- */
  {
    const g = new THREE.Group(), geo = rrGeo(.5, .5, .06, .05, .008);
    g.add(new THREE.Mesh(geo, std(0x9aa6b3, { metalness: 1, roughness: .3 })));
    const top = new THREE.Mesh(new THREE.PlaneGeometry(.38, .38), std(0xffffff, { map: cpuTexture(), metalness: .5, roughness: .3, emissive: 0x0b4254, emissiveIntensity: .35 }));
    top.position.z = .034; g.add(top);
    g.position.set(.3, 1.38, 0);
    addPart('processor', g, geo, { baseZ: .052, expZ: .9, delay: .2, anchor: new THREE.Vector3(.27, .05, .04), side: 'right' });
  }
  /* CAMERA ---------------------------------------------------------- */
  {
    const g = new THREE.Group(), geo = rrGeo(.96, 1.02, .2, .06, .01);
    g.add(new THREE.Mesh(geo, std(0x1a2430, { metalness: .85, roughness: .25, envMapIntensity: 1.2 })));
    const lens = (x, y) => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .05, 40), titanium()); barrel.rotation.x = Math.PI / 2; barrel.position.set(x, y, -.045);
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(.135, .135, .02, 40), new THREE.MeshPhysicalMaterial({ color: 0x0b1626, metalness: .3, roughness: .04, clearcoat: 1, envMapIntensity: 1.8 })); glass.rotation.x = Math.PI / 2; glass.position.set(x, y, -.072);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .02, 24), std(0x5a3fd0, { metalness: .6, roughness: .15, emissive: 0x2a1a80, emissiveIntensity: .6 })); core.rotation.x = Math.PI / 2; core.position.set(x, y, -.084);
      g.add(barrel, glass, core);
    };
    lens(-.2, .25); lens(-.2, -.25); lens(.2, 0);
    const flash = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, .02, 20), std(0xfff1c8, { emissive: 0xffe9a8, emissiveIntensity: .5, roughness: .3 })); flash.rotation.x = Math.PI / 2; flash.position.set(.22, .39, -.035); g.add(flash);
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .02, 12), dark()); mic.rotation.x = Math.PI / 2; mic.position.set(.22, -.38, -.035); g.add(mic);
    g.position.set(-.4, 1.45, 0);
    addPart('camera', g, geo, { baseZ: -.19, expZ: -2.15, delay: .24, anchor: new THREE.Vector3(-.45, .35, -.06), side: 'left' });
  }
  /* SPEAKER --------------------------------------------------------- */
  {
    const g = new THREE.Group(), geo = rrGeo(.95, .2, .08, .08, .01);
    g.add(new THREE.Mesh(geo, std(0x3a4654, { metalness: .8, roughness: .4 })));
    for (let i = 0; i < 11; i++) { const h = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .02, 10), dark()); h.rotation.x = Math.PI / 2; h.position.set(-.4 + i * .08, 0, .05); g.add(h); }
    g.position.set(0, -1.9, 0);
    addPart('speaker', g, geo, { baseZ: -.02, expZ: .35, delay: .15, anchor: new THREE.Vector3(.45, 0, .05), side: 'right' });
  }

  /* ---------- picking meshes ---------- */
  const pickables = [];
  root.traverse(o => { if (o.isMesh) pickables.push(o); });

  /* ---------- labels ---------- */
  const labelEls = {};
  if (labels) {
    for (const k in parts) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = `part-label ${parts[k].side}`;
      b.innerHTML = `<i></i><u></u><span>${data[k]?.name ?? k}</span>`;
      b.addEventListener('click', e => { e.stopPropagation(); select(k, true); });
      b.addEventListener('pointerenter', () => { hoverKey = k; });
      b.addEventListener('pointerleave', () => { if (hoverKey === k) hoverKey = null; });
      container.appendChild(b); labelEls[k] = b;
    }
  }

  /* ---------- state ---------- */
  let W = 0, H = 0, distA = 12, distE = 14, baseDist = 12;
  let targetX = rotation.x, targetY = rotation.y, curX = targetX, curY = targetY, velY = 0;
  let zoom = 1, zoomTarget = 1, parX = 0, parY = 0, parTX = 0, parTY = 0;
  let p = 0, explodeTarget = exploded ? 1 : 0;
  let selected = null, hoverKey = null, hoverPt = null;
  let dragging = false, moved = 0, interacted = false, lastInteract = -10, lastMoveT = 0;
  let visible = true, raf = 0, last = performance.now(), time = 0;
  const pts = new Map(); let pinchStart = 0, zoomStart = 1;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3();

  /* ---------- responsive fitting ---------- */
  function fit() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    W = w; H = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const stage = container.parentElement;
    const controls = stage?.querySelector('.stage-controls');
    const padB = controls ? controls.offsetHeight + 34 : 14;
    const padT = stage?.querySelector('.stage-topline') ? 46 : 14;
    const usable = Math.max(h * .5, h - padT - padB);
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = (fh, fw) => (Math.max(fh * h / usable, fw / camera.aspect) / 2) / tan;
    distA = dist(4.95, 3.0);   // assembled
    distE = dist(5.6, 4.9);    // exploded
    camera.setViewOffset(w, h, 0, -(padT - padB) / 2, w, h);
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(() => { fit(); renderOnce(); });
  ro.observe(container);
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: '120px' });
  io.observe(container);

  /* ---------- selection / hover ---------- */
  function select(k, emit = false) {
    if (persistSelection) selected = k;
    if (emit) container.dispatchEvent(new CustomEvent('phone-component', { detail: k }));
  }
  function pick(cx, cy) {
    const r = el.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const open = p > .4;
    const targets = pickables.filter(m => !(open && m.userData.shell));
    const hit = ray.intersectObjects(targets, false)[0];
    return hit?.object.userData.component ?? null;
  }
  function markInteract() {
    lastInteract = time;
    if (!interacted) { interacted = true; container.dispatchEvent(new CustomEvent('phone-interact')); }
  }

  /* ---------- input ---------- */
  el.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { el.setPointerCapture(e.pointerId); } catch (_) { }
    if (pts.size === 1) { dragging = true; moved = 0; velY = 0; lastMoveT = e.timeStamp; container.classList.add('dragging'); }
    else if (pts.size === 2) {
      const [a, b] = [...pts.values()]; pinchStart = Math.hypot(a.x - b.x, a.y - b.y); zoomStart = zoomTarget; dragging = false;
    }
    markInteract();
  });
  el.addEventListener('pointermove', e => {
    const pt = pts.get(e.pointerId);
    if (!pt) { if (e.pointerType === 'mouse') { hoverPt = { x: e.clientX, y: e.clientY }; if (parallax) { const r = el.getBoundingClientRect(); parTY = ((e.clientX - r.left) / r.width - .5) * .35; parTX = ((e.clientY - r.top) / r.height - .5) * .18; } } return; }
    const dx = e.clientX - pt.x, dy = e.clientY - pt.y; pt.x = e.clientX; pt.y = e.clientY;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      zoomTarget = clamp(zoomStart * Math.hypot(a.x - b.x, a.y - b.y) / pinchStart, .7, 1.8);
      return;
    }
    if (!dragging) return;
    moved += Math.abs(dx) + Math.abs(dy);
    const dtm = Math.max(.008, (e.timeStamp - lastMoveT) / 1000); lastMoveT = e.timeStamp;
    targetY += dx * .0095;
    targetX = clamp(targetX + dy * .006, -1, 1);
    velY = lerp(velY, clamp(dx * .0095 / dtm, -9, 9), .4);
    markInteract();
  });
  const release = e => {
    const wasSingle = pts.size === 1 && pts.has(e.pointerId);
    pts.delete(e.pointerId);
    try { el.releasePointerCapture(e.pointerId); } catch (_) { }
    if (pts.size === 0) { dragging = false; container.classList.remove('dragging'); }
    if (e.type === 'pointerup' && wasSingle && moved < 8) {
      const k = pick(e.clientX, e.clientY);
      if (k) { velY = 0; select(k, true); }
    }
    if (e.type === 'pointerup' && e.pointerType !== 'mouse') velY *= .6;
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('pointerleave', e => { hoverPt = null; if (e.pointerType === 'mouse') { hoverKey = null; container.classList.remove('hovering'); } if (parallax) { parTX = 0; parTY = 0; } });
  el.addEventListener('dblclick', () => api.reset());
  el.addEventListener('wheel', e => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault(); zoomTarget = clamp(zoomTarget * Math.exp(-e.deltaY * .003), .7, 1.8); markInteract();
  }, { passive: false });
  container.addEventListener('keydown', e => {
    const k = e.key; let used = true;
    if (k === 'ArrowLeft') targetY -= .2; else if (k === 'ArrowRight') targetY += .2;
    else if (k === 'ArrowUp') targetX = clamp(targetX - .15, -1, 1); else if (k === 'ArrowDown') targetX = clamp(targetX + .15, -1, 1);
    else if (k === '+' || k === '=') zoomTarget = clamp(zoomTarget * 1.12, .7, 1.8); else if (k === '-') zoomTarget = clamp(zoomTarget / 1.12, .7, 1.8);
    else if (k === 'Home') api.reset(); else used = false;
    if (used) { e.preventDefault(); markInteract(); }
  });

  /* ---------- per-frame ---------- */
  function updateLabels() {
    const open = clamp((p - .7) / .3, 0, 1), narrow = W < 560;
    for (const k in labelEls) {
      const L = labelEls[k], P = parts[k];
      const show = open > 0 && (!narrow || k === selected || k === hoverKey);
      L.style.opacity = show ? open : 0; L.style.pointerEvents = show && open > .9 ? 'auto' : 'none';
      L.classList.toggle('selected', k === selected);
      if (!show) continue;
      tmp.copy(P.anchor); P.group.localToWorld(tmp); tmp.project(camera);
      let x = (tmp.x * .5 + .5) * W, y = (-tmp.y * .5 + .5) * H;
      x = clamp(x, 8, W - 8); y = clamp(y, 8, H - 8);
      L.style.transform = P.side === 'left' ? `translate(${x}px,${y}px) translate(calc(-100% + 4px),-50%)` : `translate(${x}px,${y}px) translate(-4px,-50%)`;
    }
  }

  function update(dt) {
    time += dt;
    // explode progress (linear time, eased per part)
    if (p !== explodeTarget) p = explodeTarget > p ? Math.min(explodeTarget, p + dt / 1.2) : Math.max(explodeTarget, p - dt / 1.2);
    const pe = ease(p);
    for (const k in parts) {
      const P = parts[k], local = ease(clamp((p - P.delay) / (1 - P.delay), 0, 1));
      P.group.position.z = lerp(P.baseZ, P.expZ, local);
    }
    for (const s of shellItems) { const local = ease(clamp((p - s.delay) / (1 - s.delay), 0, 1)); s.g.position.z = lerp(s.baseZ, s.expZ, local); }
    frontMat.opacity = lerp(.14, .07, pe); backMat.opacity = lerp(1, .5, pe);
    backMat.depthWrite = backMat.opacity > .98;

    // rotation: inertia → idle → smoothing
    const idle = time - lastInteract > 2.2 && !dragging && pts.size === 0;
    if (!dragging) { targetY += velY * dt; velY *= Math.exp(-dt * 3.2); if (Math.abs(velY) < .02) velY = 0; }
    if (autoRotate && idle && !reduceMotion && !hoverKey) targetY += dt * .3;
    parX = lerp(parX, parTX, 1 - Math.exp(-dt * 5)); parY = lerp(parY, parTY, 1 - Math.exp(-dt * 5));
    const k = 1 - Math.exp(-dt * 9);
    curX = lerp(curX, targetX + parX, k); curY = lerp(curY, targetY + parY, k);
    const sway = reduceMotion ? 0 : 1;
    root.rotation.set(curX + Math.sin(time * .55) * .02 * sway, curY + Math.sin(time * .4) * .035 * sway * (idle ? 1 : .3), 0);
    root.position.y = Math.sin(time * 1.1) * .045 * sway;
    floor.material.opacity = .42 - root.position.y * 1.2;

    // zoom + camera
    zoom = lerp(zoom, zoomTarget, 1 - Math.exp(-dt * 8));
    baseDist = lerp(distA, distE, pe);
    const d = baseDist / zoom;
    camera.position.set(0, d * .05, d); camera.lookAt(0, 0, 0);

    // hover pick (mouse)
    if (hoverPt && !dragging) { hoverKey = pick(hoverPt.x, hoverPt.y); hoverPt = null; container.classList.toggle('hovering', !!hoverKey); }
    else if (!hoverPt && !labels && !hoverKey) container.classList.remove('hovering');

    // highlight
    for (const kk in parts) {
      const P = parts[kk], target = kk === selected ? 1 : (kk === hoverKey ? .55 : 0);
      P.hl = lerp(P.hl, target, 1 - Math.exp(-dt * 10));
      const pulse = kk === selected ? 1 + Math.sin(time * 3) * .12 : 1, h = P.hl * pulse;
      P.outline.material.opacity = clamp(h * .95, 0, 1);
      for (const m of P.mats) if (m.e) { m.m.emissive.copy(m.e).lerp(P.col, clamp(P.hl * .5, 0, 1)); m.m.emissiveIntensity = m.i + h * .55; }
    }
    if (labels) updateLabels();
  }
  function render() { renderer.render(scene, camera); }
  function renderOnce() { if (W) { update(0); render(); } }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!visible || document.hidden || !W) return;
    update(dt); render();
  }

  const api = {
    setExploded(v) { explodeTarget = v ? 1 : 0; fit(); },
    isExploded() { return explodeTarget === 1; },
    select(k) { select(k, true); },
    selectKey(k) { select(k, false); },
    reset() { targetX = rotation.x; targetY = Math.round((curY - rotation.y) / (Math.PI * 2)) * Math.PI * 2 + rotation.y; velY = 0; zoomTarget = 1; },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); renderer.dispose(); }
  };

  fit();
  // Skip the intro for reduced motion
  if (reduceMotion && exploded) p = 1;
  raf = requestAnimationFrame(frame);
  return api;
}
