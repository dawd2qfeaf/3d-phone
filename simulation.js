/* ------------------------------------------------------------------ *
 *  PHONE LAB — "Technology in motion" simulation
 *
 *  Every frame is a pure function of the timeline position, so
 *  Play / Pause / Replay / seeking all work without extra state.
 *  Timeline: 4 stages × DUR seconds. `P` = T / DUR  (0 → 4).
 * ------------------------------------------------------------------ */

const W = 640, H = 320, DUR = 3.6, STEPS = 4, TOTAL = DUR * STEPS;

/* ---------- small helpers ---------- */
const C = { cyan: '34,211,238', blue: '100,123,255', green: '108,229,162', pink: '255,134,200', amber: '255,184,107', white: '235,245,255', slate: '120,140,160' };
const col = (k, a = 1) => `rgba(${C[k]},${a})`;
const clamp01 = v => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (v, a, b) => clamp01((v - a) / (b - a));
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

let g, SC = 1;                                   // current 2D context + CSS px per logical unit
const fs = px => Math.max(px, 8.5 / SC);         // keep labels readable on small screens

function rr(x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
function glow(x, y, r, k, a = 1) {
  if (a <= .01) return;
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, col(k, Math.min(1, .6 * a))); gr.addColorStop(1, col(k, 0));
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
function text(s, x, y, { size = 9, k = 'slate', a = 1, align = 'center', weight = 600, mono = false, head = false } = {}) {
  if (a <= .01) return;
  const fam = mono ? 'ui-monospace,Menlo,Consolas,monospace' : head ? '"Space Grotesk",sans-serif' : '"DM Sans",sans-serif';
  g.font = `${weight} ${fs(size)}px ${fam}`; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillStyle = col(k, a); g.fillText(s, x, y);
}
function label(str, x, y, on) { text(str, x, y, { size: 9, k: on ? 'cyan' : 'slate', a: on ? 1 : .55 }); }

/* ---------- paths (PCB-style traces) ---------- */
function mkPath(a) {
  const L = [0];
  for (let i = 1; i < a.length; i++) L.push(L[i - 1] + Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]));
  return { a, L, len: L[L.length - 1] };
}
function at(p, s) {
  const d = clamp01(s) * p.len; let i = 1;
  while (i < p.L.length - 1 && p.L[i] < d) i++;
  const k = (d - p.L[i - 1]) / ((p.L[i] - p.L[i - 1]) || 1);
  return [lerp(p.a[i - 1][0], p.a[i][0], k), lerp(p.a[i - 1][1], p.a[i][1], k)];
}
function trace(p, k, a, w = 2, from = 0, to = 1) {
  if (to - from <= .001) return;
  g.beginPath();
  const n = Math.max(2, Math.ceil(48 * (to - from)));
  for (let i = 0; i <= n; i++) { const [x, y] = at(p, from + (to - from) * i / n); i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.strokeStyle = col(k, a); g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}
/* glowing particles travelling along a path (loops while `amt` > 0) */
function flow(p, T, { n = 8, speed = .45, k = 'cyan', size = 3, amt = 1, from = 0, to = 1, bit = false } = {}) {
  if (amt <= .01) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const ph = (T * speed + i / n) % 1, f = Math.sin(Math.PI * ph) * amt;
    const [x, y] = at(p, from + (to - from) * ph);
    const [tx, ty] = at(p, from + (to - from) * Math.max(0, ph - .09));
    g.strokeStyle = col(k, f * .55); g.lineWidth = size * .9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(tx, ty); g.lineTo(x, y); g.stroke();
    glow(x, y, size * 4.2, k, f);
    g.fillStyle = col('white', f);
    if (bit) g.fillRect(x - size * .6, y - size * .6, size * 1.2, size * 1.2);
    else { g.beginPath(); g.arc(x, y, size * .7, 0, 7); g.fill(); }
  }
  g.restore();
}

/* ---------- components ---------- */
function block(cx, cy, w, h, act, k, T, pins = 3) {
  const x = cx - w / 2, y = cy - h / 2;
  glow(cx, cy, Math.max(w, h), k, act * (.75 + .25 * Math.sin(T * 8)));
  g.strokeStyle = col('slate', .5); g.lineWidth = 1.2; g.beginPath();
  for (let i = 0; i < pins; i++) { const t = (i + 1) / (pins + 1); g.moveTo(x + w * t, y - 5); g.lineTo(x + w * t, y); g.moveTo(x + w * t, y + h); g.lineTo(x + w * t, y + h + 5); }
  g.stroke();
  rr(x, y, w, h, 6);
  const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, '#16212c'); gr.addColorStop(1, '#0c141c');
  g.fillStyle = gr; g.fill(); g.strokeStyle = col(k, .25 + .65 * act); g.lineWidth = 1.5; g.stroke();
}
function chip(cx, cy, w, h, act, T, k = 'cyan', name = 'SoC') {
  const x = cx - w / 2, y = cy - h / 2;
  glow(cx, cy, w * 1.2, k, act * (.75 + .25 * Math.sin(T * 9)));
  g.strokeStyle = col('slate', .55); g.lineWidth = 1.5; g.beginPath();
  for (let i = 0; i < 5; i++) {
    const t = (i + 1) / 6;
    g.moveTo(x + w * t, y - 7); g.lineTo(x + w * t, y); g.moveTo(x + w * t, y + h); g.lineTo(x + w * t, y + h + 7);
    g.moveTo(x - 7, y + h * t); g.lineTo(x, y + h * t); g.moveTo(x + w, y + h * t); g.lineTo(x + w + 7, y + h * t);
  }
  g.stroke();
  rr(x, y, w, h, 8);
  const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#223243'); gr.addColorStop(1, '#0d1620');
  g.fillStyle = gr; g.fill(); g.strokeStyle = col(k, .3 + .65 * act); g.lineWidth = 1.6; g.stroke();
  rr(x + 12, y + 12, w - 24, h - 24, 5); g.fillStyle = '#08111a'; g.fill(); g.strokeStyle = col(k, .15 + .5 * act); g.lineWidth = 1; g.stroke();
  g.strokeStyle = col(k, .08 + .25 * act); g.beginPath();
  for (let i = 1; i < 4; i++) { const t = i / 4; g.moveTo(x + 12 + (w - 24) * t, y + 12); g.lineTo(x + 12 + (w - 24) * t, y + h - 12); g.moveTo(x + 12, y + 12 + (h - 24) * t); g.lineTo(x + w - 12, y + 12 + (h - 24) * t); }
  g.stroke();
  text(name, cx, cy + 4, { size: 12, k: act > .3 ? k : 'slate', a: .55 + .45 * act, head: true, weight: 700 });
  if (act > .05) {       // spinning "processing" arcs
    g.strokeStyle = col(k, act); g.lineWidth = 2.2; g.lineCap = 'round';
    const r = w * .66, a0 = T * 3.2;
    g.beginPath(); g.arc(cx, cy, r, a0, a0 + 1.3); g.stroke();
    g.beginPath(); g.arc(cx, cy, r, a0 + Math.PI, a0 + Math.PI + 1.3); g.stroke();
  }
}

const PH = { x: 34, y: 28, w: 128, h: 264 };
function phone(glowK, glowA, screenFn) {
  const { x, y, w, h } = PH;
  glow(x + w / 2, y + h / 2, h * .62, glowK, glowA * .75);
  rr(x, y, w, h, 22); g.fillStyle = '#0b1118'; g.fill(); g.strokeStyle = col('white', .2 + .45 * glowA); g.lineWidth = 2; g.stroke();
  g.save(); rr(x + 7, y + 7, w - 14, h - 14, 16); g.clip(); screenFn(x + 7, y + 7, w - 14, h - 14); g.restore();
  g.fillStyle = '#000'; g.beginPath(); g.arc(x + w / 2, y + 17, 3.5, 0, 7); g.fill();
}
const ICONS = ['cyan', 'blue', 'green', 'pink', 'amber', 'cyan', 'pink', 'green', 'blue', 'amber', 'cyan', 'blue'];
function home(x, y, w, h, hl = 0) {
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  gr.addColorStop(0, '#0a1a33'); gr.addColorStop(.6, '#0c3552'); gr.addColorStop(1, '#241a5c');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  glow(x + w * .2, y + h * .85, w, 'cyan', .5); glow(x + w * .9, y + h * .15, w * .8, 'blue', .5);
  text('9:41', x + w / 2, y + 62, { size: 26, k: 'white', a: .95, head: true });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
    const ix = x + 14 + c * 34, iy = y + 90 + r * 40;
    if (r === 2 && c === 1 && hl) glow(ix + 13, iy + 13, 36, 'white', hl * .9);
    rr(ix, iy, 26, 26, 8); g.fillStyle = col(ICONS[r * 3 + c], .85); g.fill();
  }
  rr(x + 10, y + h - 34, w - 20, 24, 12); g.fillStyle = 'rgba(255,255,255,.1)'; g.fill();
}
function photo(x, y, w, h) {
  const sky = g.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#2b3a8c'); sky.addColorStop(.55, '#d46a9a'); sky.addColorStop(1, '#ffb86b');
  g.fillStyle = sky; g.fillRect(x, y, w, h);
  glow(x + w * .68, y + h * .5, w * .55, 'amber', 1.1);
  g.fillStyle = '#fff3d0'; g.beginPath(); g.arc(x + w * .68, y + h * .5, w * .09, 0, 7); g.fill();
  g.fillStyle = '#1a2a4a'; g.beginPath();
  g.moveTo(x, y + h * .8); g.lineTo(x + w * .28, y + h * .52); g.lineTo(x + w * .5, y + h * .72); g.lineTo(x + w * .72, y + h * .6); g.lineTo(x + w, y + h * .82); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill();
  g.fillStyle = '#0b1624'; g.fillRect(x, y + h * .9, w, h * .1);
}
function dotsBackground() {
  g.fillStyle = 'rgba(150,190,220,.07)';
  for (let x = 16; x < W; x += 32) for (let y = 16; y < H; y += 32) g.fillRect(x, y, 1.5, 1.5);
}

/* ================================================================== *
 *  SCENE 1 — TOUCHSCREEN
 * ================================================================== */
const TP = [102, 218];
const tA = mkPath([[162, 206], [200, 206], [200, 160], [240, 160]]);
const tB = mkPath([[310, 160], [392, 160]]);
const tC = mkPath([[440, 112], [440, 66], [200, 66], [200, 100], [162, 100]]);
const tM1 = mkPath([[488, 134], [545, 134]]);
const tM2 = mkPath([[488, 186], [545, 186]]);

function appScreen(x, y, w, h) {
  g.fillStyle = '#0c1620'; g.fillRect(x, y, w, h);
  rr(x + 10, y + 32, 60, 10, 5); g.fillStyle = col('white', .8); g.fill();
  rr(x + 10, y + 50, 34, 6, 3); g.fillStyle = col('slate', .6); g.fill();
  const tw = (w - 30) / 2, th = 62;
  for (let i = 0; i < 6; i++) {
    const tx = x + 10 + (i % 2) * (tw + 10), ty = y + 72 + Math.floor(i / 2) * (th + 8);
    rr(tx, ty, tw, th, 8);
    const gr = g.createLinearGradient(tx, ty, tx + tw, ty + th);
    const pair = [['#22d3ee', '#2b3a8c'], ['#ff86c8', '#4a2a8c'], ['#6ce5a2', '#0e4a6a'], ['#ffb86b', '#8c2a5a'], ['#647bff', '#0c8caa'], ['#22d3ee', '#6ce5a2']][i];
    gr.addColorStop(0, pair[0]); gr.addColorStop(1, pair[1]); g.fillStyle = gr; g.fill();
  }
}
function finger(x, y, a, press) {
  if (a <= .01) return;
  g.save(); g.translate(x, y); g.rotate(-.5); const s = 1 - .07 * press; g.scale(s, s); g.globalAlpha = a;
  rr(-12, -2, 24, 96, 12);
  const gr = g.createLinearGradient(-12, 0, 12, 0); gr.addColorStop(0, 'rgba(255,214,190,.55)'); gr.addColorStop(1, 'rgba(210,150,125,.4)');
  g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(255,230,215,.7)'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(0, 8, 7, 9, 0, 0, 7); g.fill();
  g.restore();
}

function sceneTouch(P, T) {
  const win = (a, b) => seg(P, a, b), st = Math.min(3, Math.floor(P));
  const on = id => NODES.touch[st].includes(id);

  [tA, tB, tC, tM1, tM2].forEach(p => trace(p, 'slate', .3, 2));
  trace(tA, 'cyan', .85, 2.5, 0, easeOut(win(1.15, 1.6)));
  trace(tB, 'cyan', .85, 2.5, 0, easeOut(win(2.0, 2.4)));
  trace(tC, 'green', .85, 2.5, 0, easeOut(win(3.0, 3.5)));
  trace(tM1, 'blue', .85, 2, 0, win(2.45, 2.8)); trace(tM2, 'blue', .85, 2, 0, win(2.45, 2.8));
  flow(tA, T, { k: 'cyan', amt: win(1.25, 1.4) * (1 - win(1.9, 2.0)), n: 6 });
  flow(tB, T, { k: 'cyan', amt: win(2.0, 2.15) * (1 - win(2.8, 2.9)), n: 7, bit: true });
  flow(tM1, T, { k: 'blue', amt: win(2.5, 2.65) * (1 - win(2.9, 3.0)), n: 3, size: 2.4, bit: true });
  flow(tM2, T, { k: 'blue', amt: win(2.5, 2.65) * (1 - win(2.9, 3.0)), n: 3, size: 2.4, bit: true });
  flow(tC, T, { k: 'green', amt: win(3.0, 3.12) * (1 - win(3.85, 3.98)), n: 10, speed: .5 });

  // components
  block(275, 160, 70, 50, win(1.2, 1.5) * (1 - .6 * win(2.3, 2.7)), 'cyan', T);
  text('x:102  y:218', 275, 124, { size: 9, mono: true, k: 'cyan', a: win(1.65, 1.85) * (1 - win(2.5, 2.8)) });
  chip(440, 160, 96, 96, win(2.0, 2.4) * (1 - .55 * win(3.2, 3.9)), T);
  const mem = win(2.5, 2.8) * (1 - .7 * win(2.95, 3.2));
  block(572, 134, 54, 28, mem, 'blue', T, 2); block(572, 186, 54, 28, mem, 'blue', T, 2);
  text('RAM', 572, 138, { size: 8, k: 'blue', a: .5 + .5 * mem }); text('STORAGE', 572, 190, { size: 8, k: 'blue', a: .5 + .5 * mem });
  const dg = win(2.35, 2.5) * (1 - win(2.9, 3.05));            // binary digits orbiting the chip
  for (let i = 0; i < 12; i++) {
    const a = T * 1.4 + i * .52, r = 74 + Math.sin(T * 3 + i) * 6;
    text(((i * 7 + Math.floor(T * 6)) % 3) ? '1' : '0', 440 + Math.cos(a) * r, 164 + Math.sin(a) * r * .8, { size: 9, mono: true, k: 'cyan', a: dg * .7 });
  }

  // phone + screen
  const grid = win(1.0, 1.2) * (1 - win(2.0, 2.3)), reveal = easeOut(win(3.3, 3.95));
  phone('cyan', Math.max(.25 * win(0, .6), on('phone') ? .55 : 0, reveal * .6), (x, y, w, h) => {
    home(x, y, w, h, win(.55, .75) * (1 - win(1.2, 1.6)));
    if (grid > .01) {
      g.strokeStyle = col('cyan', .16 * grid); g.lineWidth = 1; g.beginPath();
      for (let gx = x; gx <= x + w; gx += 14) { g.moveTo(gx, y); g.lineTo(gx, y + h); }
      for (let gy = y; gy <= y + h; gy += 14) { g.moveTo(x, gy); g.lineTo(x + w, gy); }
      g.stroke();
      const hl = win(1.05, 1.5);
      g.strokeStyle = col('cyan', .9 * grid); g.lineWidth = 1.6; g.beginPath();
      g.moveTo(TP[0], y); g.lineTo(TP[0], y + Math.min(h, (TP[1] - y) * 2 * hl)); g.stroke();
      g.beginPath(); g.moveTo(x, TP[1]); g.lineTo(x + Math.min(w, (TP[0] - x) * 2 * hl), TP[1]); g.stroke();
      glow(TP[0], TP[1], 30, 'cyan', grid * hl);
    }
    if (reveal > .001) {
      g.save(); g.beginPath(); g.arc(TP[0], TP[1], reveal * 330, 0, 7); g.clip(); appScreen(x, y, w, h); g.restore();
      g.strokeStyle = col('cyan', .8 * (1 - reveal)); g.lineWidth = 3; g.beginPath(); g.arc(TP[0], TP[1], reveal * 330, 0, 7); g.stroke();
    }
  });

  // finger + ripples
  const fin = easeOut(win(0, .55)), press = win(.55, .7) - win(1.0, 1.3);
  finger(lerp(TP[0] + 80, TP[0] - 2, fin), lerp(TP[1] + 120, TP[1] - 2, fin), 1 - win(1.0, 1.35), press);
  const rp = win(.6, .72) * (1 - win(1.0, 1.35));
  for (let j = 0; j < 3; j++) {
    const ph = (T * .9 + j / 3) % 1;
    g.strokeStyle = col('cyan', (1 - ph) * rp); g.lineWidth = 2; g.beginPath(); g.arc(TP[0], TP[1], 5 + 34 * ph, 0, 7); g.stroke();
  }

  label('DISPLAY', 98, 308, on('phone')); label('TOUCH IC', 275, 204, on('ctl'));
  label('PROCESSOR', 440, 236, on('chip')); label('MEMORY', 572, 222, on('mem'));
}

/* ================================================================== *
 *  SCENE 2 — CAMERA
 * ================================================================== */
const rayYs = [-26, -13, 0, 13, 26];
const cRays = rayYs.map(dy => mkPath([[548, 160 + dy], [484, 160 + dy], [432, 160]]));
const cD = mkPath([[372, 160], [296, 160]]);
const cE = mkPath([[220, 148], [190, 148], [190, 128], [162, 128]]);

function sensorRGB(i, j) {
  const u = i / 5, v = j / 5;
  if (Math.hypot(u - .68, v - .5) < .17) return [255, 240, 200];
  if (v > .8 || (v > .6 && Math.abs(u - .3) < (v - .5) * 1.2)) return [26, 42, 74];
  const t = v / .8; return [lerp(43, 255, t), lerp(58, 150, t), lerp(140, 110, t)].map(Math.round);
}

function sceneCamera(P, T) {
  const win = (a, b) => seg(P, a, b), st = Math.min(3, Math.floor(P));
  const on = id => NODES.camera[st].includes(id);

  // subject (a little landscape)
  glow(584, 160, 70, 'amber', win(0, .3) * .8);
  g.save(); rr(550, 126, 68, 68, 12); g.clip(); photo(550, 126, 68, 68); g.restore();
  rr(550, 126, 68, 68, 12); g.strokeStyle = col('amber', .4 + .5 * (on('subj') ? 1 : 0)); g.lineWidth = 1.5; g.stroke();

  // light rays: subject → lens → sensor
  const lensIn = win(.95, 1.3);
  cRays.forEach(p => { trace(p, 'amber', .14 + .1 * win(.2, .6), 1.2); });
  cRays.forEach((p, i) => flow(p, T + i * .13, { k: 'amber', size: 2.6, n: 3, speed: .55, amt: win(.1, .3), from: 0, to: lerp(.46, 1, lensIn) }));

  // lens (biconvex)
  glow(484, 160, 56, 'cyan', lensIn * (1 - win(2.2, 2.6) * .6) * .9);
  g.beginPath(); g.moveTo(484, 130); g.quadraticCurveTo(500, 160, 484, 190); g.quadraticCurveTo(468, 160, 484, 130);
  const lg = g.createLinearGradient(468, 0, 500, 0); lg.addColorStop(0, 'rgba(120,200,255,.35)'); lg.addColorStop(1, 'rgba(120,160,255,.15)');
  g.fillStyle = lg; g.fill(); g.strokeStyle = col('cyan', .45 + .55 * lensIn); g.lineWidth = 2; g.stroke();

  // sensor with pixel grid
  const sOn = win(1.3, 1.8), scan = win(2.0, 2.7);
  block(402, 160, 60, 60, Math.max(sOn * .4, win(2.0, 2.4) * .9) * (1 - .6 * win(3.0, 3.6)), 'amber', T, 4);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
    const lit = clamp01((scan * 6.6 - j) * 1.5), [r, gg, b] = sensorRGB(i, j);
    g.fillStyle = lit > 0 ? `rgba(${r},${gg},${b},${.25 + .75 * lit})` : `rgba(120,140,160,${.12 + .1 * sOn})`;
    g.fillRect(375 + i * 9 + 1, 133 + j * 9 + 1, 7, 7);
  }
  glow(432, 160, 22, 'white', sOn * (1 - win(2.0, 2.3)) * .9);
  if (scan > .01 && scan < .99) { g.fillStyle = col('white', .55); g.fillRect(374, 133 + scan * 54 - 1, 54, 2); }

  // data → chip → phone
  trace(cD, 'slate', .3, 2); trace(cE, 'slate', .3, 2);
  trace(cD, 'amber', .85, 2.5, 0, win(2.3, 2.7)); trace(cE, 'green', .85, 2.5, 0, win(3.0, 3.4));
  flow(cD, T, { k: 'amber', n: 7, bit: true, amt: win(2.3, 2.45) * (1 - win(2.95, 3.05)) });
  flow(cE, T, { k: 'green', n: 6, amt: win(3.0, 3.12) * (1 - win(3.85, 3.98)), speed: .5 });
  const chipAct = win(2.45, 2.8) * (1 - .55 * win(3.4, 3.9));
  chip(258, 160, 76, 76, chipAct, T, 'cyan', 'ISP');
  const dg = win(2.5, 2.7) * (1 - win(3.0, 3.2));
  for (let i = 0; i < 10; i++) {
    const a = T * 1.6 + i * .63, r = 58 + Math.sin(T * 3 + i) * 5;
    text(((i * 5 + Math.floor(T * 6)) % 3) ? '1' : '0', 258 + Math.cos(a) * r, 163 + Math.sin(a) * r * .8, { size: 9, mono: true, k: 'cyan', a: dg * .7 });
  }

  // phone: viewfinder → photo
  const pa = easeOut(win(3.15, 3.6)), fl = win(3.0, 3.08) * (1 - win(3.08, 3.5)), prev = win(1.3, 1.8) * (1 - win(3.0, 3.1));
  phone('amber', Math.max(on('phone') ? .5 : 0, pa * .5), (x, y, w, h) => {
    g.fillStyle = '#05080c'; g.fillRect(x, y, w, h);
    if (prev > .01) { g.save(); g.globalAlpha = prev * .38; photo(x, y, w, h); g.restore(); }
    const bx = x + 22, by = y + h * .33, bw = w - 44, bh = h * .3, lock = win(1.5, 1.9), bk = lock > .5 ? 'amber' : 'white';
    g.strokeStyle = col(bk, .55 + .4 * lock); g.lineWidth = 1.8; g.lineCap = 'round'; g.beginPath();
    [[bx, by, 1, 1], [bx + bw, by, -1, 1], [bx, by + bh, 1, -1], [bx + bw, by + bh, -1, -1]].forEach(([cx, cy, sx, sy]) => { g.moveTo(cx + 12 * sx, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + 12 * sy); });
    g.stroke();
    const press = win(2.95, 3.02) * (1 - win(3.02, 3.3));
    g.strokeStyle = col('white', .85); g.lineWidth = 2; g.beginPath(); g.arc(x + w / 2, y + h - 34, 15, 0, 7); g.stroke();
    g.fillStyle = col('white', .9); g.beginPath(); g.arc(x + w / 2, y + h - 34, 10 - 3 * press, 0, 7); g.fill();
    if (pa > .001) {
      g.save(); g.globalAlpha = pa; const sc = lerp(1.14, 1, pa); g.translate(x + w / 2, y + h / 2); g.scale(sc, sc);
      photo(-w / 2, -h / 2, w, h); g.restore();
      text('PHOTO SAVED ✓', x + w / 2, y + 40, { size: 9, k: 'white', a: pa * .9 });
    }
    if (fl > .01) { g.fillStyle = `rgba(255,255,255,${fl * .92})`; g.fillRect(x, y, w, h); }
  });

  label('DISPLAY', 98, 308, on('phone')); label('ISP / CPU', 258, 222, on('chip'));
  label('IMAGE SENSOR', 402, 212, on('sensor')); label('LENS', 484, 212, on('lens')); label('SUBJECT', 584, 212, on('subj'));
}

/* ================================================================== *
 *  SCENE 3 — BATTERY
 * ================================================================== */
const bP = mkPath([[560, 160], [162, 160]]);
const SEG = x => (560 - x) / 398;      // x position on the power line → 0..1

function sceneBattery(P, T) {
  const win = (a, b) => seg(P, a, b), st = Math.min(3, Math.floor(P));
  const on = id => NODES.battery[st].includes(id);
  const level = win(2.0, 2.95) * .82;

  trace(bP, 'slate', .3, 2.4);
  trace(bP, 'green', .8, 2.6, 0, Math.max(SEG(520) * easeOut(win(.15, .7)), SEG(312) * easeOut(win(1.2, 1.9)), win(3.0, 3.7)));
  flow(bP, T, { k: 'amber', size: 2.6, n: 6, amt: win(.15, .35), from: 0, to: SEG(520), speed: .5 });
  flow(bP, T, { k: 'green', size: 2.6, n: 6, amt: win(1.3, 1.5) * (1 - win(1.95, 2.1)), from: SEG(460), to: SEG(420), speed: .5 });
  flow(bP, T, { k: 'green', size: 2.8, n: 8, amt: win(3.0, 3.15), from: SEG(320), to: SEG(214), speed: .5 });
  flow(bP, T, { k: 'green', size: 2.8, n: 4, amt: win(3.2, 3.35), from: SEG(214), to: 1, speed: .55 });

  // charger
  const chOn = win(.0, .3);
  block(590, 160, 60, 52, chOn * .7, 'amber', T, 3);
  g.fillStyle = col('amber', .4 + .6 * chOn); g.beginPath();
  g.moveTo(594, 142); g.lineTo(582, 162); g.lineTo(589, 162); g.lineTo(585, 178); g.lineTo(599, 156); g.lineTo(592, 156); g.closePath(); g.fill();

  // charging IC with live voltage readout
  block(490, 160, 60, 48, win(1.0, 1.35) * (1 - .6 * win(2.1, 2.5)), 'cyan', T, 3);
  text('5.0 V', 490, 125, { size: 10, mono: true, k: 'amber', a: win(1.05, 1.25) * (1 - win(1.6, 1.8)) });
  text('4.2 V', 490, 125, { size: 10, mono: true, k: 'green', a: win(1.7, 1.9) * (1 - win(2.4, 2.6)) });
  text('TEMP OK ●', 490, 196, { size: 8, k: 'green', a: win(1.5, 1.7) * (1 - win(2.4, 2.6)) });

  // battery cell
  const bAct = win(1.95, 2.2) * (1 - .4 * win(3.3, 3.9));
  glow(368, 160, 90, 'green', bAct * .8);
  rr(318, 124, 100, 72, 10); g.fillStyle = '#0c141c'; g.fill(); g.strokeStyle = col('green', .3 + .6 * bAct); g.lineWidth = 2; g.stroke();
  rr(310, 150, 8, 20, 3); g.fillStyle = col('green', .4 + .5 * bAct); g.fill();
  if (level > .001) {
    rr(325, 131, 86 * level, 58, 6);
    const lg = g.createLinearGradient(325, 0, 411, 0); lg.addColorStop(0, col('green', .85)); lg.addColorStop(1, col('cyan', .7));
    g.fillStyle = lg; g.fill();
  }
  const ion = win(2.0, 2.2) * (1 - win(2.9, 3.0));
  for (let i = 0; i < 9; i++) {
    const ph = (T * .5 + i / 9) % 1, x = lerp(408, 332, ph), y = 142 + ((i * 37) % 46);
    g.fillStyle = col('white', Math.sin(Math.PI * ph) * ion * .85); g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill();
  }
  text(Math.round(level / .82 * 82) + '%', 368, 165, { size: 15, k: 'white', head: true, a: level > .02 ? .95 : 0 });

  // device chip + phone waking up
  chip(250, 160, 72, 72, win(3.15, 3.5) * (1 - .4 * win(3.8, 4)), T, 'cyan', 'SoC');
  const wake = easeOut(win(3.3, 3.85)), plug = win(.5, .9);
  phone('green', Math.max(on('phone') ? .5 : 0, wake * .6), (x, y, w, h) => {
    g.fillStyle = '#05080c'; g.fillRect(x, y, w, h);
    if (plug > .01) {            // charging screen
      const cx = x + w / 2, cy = y + h / 2 - 8;
      g.globalAlpha = plug * (1 - wake);
      rr(cx - 18, cy - 38, 36, 70, 8); g.strokeStyle = col('white', .8); g.lineWidth = 2; g.stroke();
      rr(cx - 7, cy - 44, 14, 6, 2); g.fillStyle = col('white', .8); g.fill();
      const lv = level;
      rr(cx - 14, cy + 28 - 62 * lv, 28, 62 * lv, 5); g.fillStyle = col('green', .9); g.fill();
      text(Math.round(level / .82 * 82) + '%', cx, cy + 62, { size: 14, k: 'white', head: true });
      text('CHARGING', cx, cy + 80, { size: 8, k: 'green' });
      g.globalAlpha = 1;
    }
    if (wake > .001) { g.save(); g.globalAlpha = wake; home(x, y, w, h); g.restore(); }
  });

  label('CHARGER', 590, 206, on('charger')); label('CHARGING IC', 490, 214, on('ic'));
  label('BATTERY', 368, 214, on('batt')); label('PROCESSOR', 250, 222, on('chip')); label('DISPLAY', 98, 308, on('phone'));
}

/* ---------- process definitions ---------- */
const NODES = {
  touch: [['phone'], ['ctl'], ['chip', 'mem'], ['phone']],
  camera: [['subj'], ['lens'], ['sensor', 'chip'], ['chip', 'phone']],
  battery: [['charger'], ['ic'], ['batt'], ['chip', 'phone', 'batt']]
};
const PROCESSES = {
  touch: {
    eyebrow: 'INPUT → RESPONSE', title: 'A touch becomes<br>an action.', seq: '01', scene: sceneTouch,
    description: 'Your finger changes the electrical field on the screen. Sensors detect the location, the processor interprets it, and the display responds.',
    steps: [
      { label: 'TOUCH', icon: '◉', title: 'Your finger touches the glass', text: 'The screen hides a grid of tiny electrodes. Your finger conducts electricity, so it disturbs the electric field at that exact spot.' },
      { label: 'SENSOR', icon: '⌁', title: 'The controller finds the spot', text: 'The touch controller measures the change in capacitance along rows and columns, and works out the coordinates of your finger.' },
      { label: 'PROCESSOR', icon: '▦', title: 'The chip decides what to do', text: 'The processor receives the coordinates, checks which icon is there, and runs the app’s instructions using memory and storage.' },
      { label: 'RESPONSE', icon: '✧', title: 'The screen answers', text: 'The result is sent back to the display, which redraws its pixels. The app opens, all in a fraction of a second.' }
    ]
  },
  camera: {
    eyebrow: 'LIGHT → IMAGE', title: 'Light becomes<br>a photograph.', seq: '02', scene: sceneCamera,
    description: 'Light passes through the lens and reaches the image sensor. The processor turns sensor data into a finished image.',
    steps: [
      { label: 'LIGHT', icon: '☼', title: 'Light reaches the phone', text: 'Light bounces off the subject in every direction. Some of it travels toward the camera as a stream of photons.' },
      { label: 'LENS', icon: '◉', title: 'The lens focuses it', text: 'Curved glass bends the rays so they all meet at one point, forming a sharp image on the sensor.' },
      { label: 'SENSOR', icon: '▦', title: 'The sensor counts light', text: 'Millions of pixels turn light into electric charge, and brighter spots collect more. The values are read out and sent to the processor.' },
      { label: 'IMAGE', icon: '▧', title: 'The processor builds the photo', text: 'The image processor fixes colour, reduces noise and sharpens detail, then the finished photo appears on the screen.' }
    ]
  },
  battery: {
    eyebrow: 'POWER → ENERGY', title: 'Stored energy<br>keeps you moving.', seq: '03', scene: sceneBattery,
    description: 'Charging circuitry manages incoming power. The battery stores energy and supplies it to the components when needed.',
    steps: [
      { label: 'POWER', icon: 'ϟ', title: 'Power comes in', text: 'The charger converts wall electricity into low-voltage DC and pushes it through the cable toward the phone.' },
      { label: 'CIRCUIT', icon: '⌁', title: 'Circuits regulate it', text: 'The charging circuit controls voltage and current, and watches the temperature, so the battery charges safely.' },
      { label: 'BATTERY', icon: '▰', title: 'Energy is stored', text: 'Lithium ions move through the cell and settle in the anode, storing the energy chemically until it is needed.' },
      { label: 'DEVICE', icon: '✦', title: 'Energy powers the phone', text: 'When you use the phone, the stored energy flows back out as current to the processor and display, and the screen lights up.' }
    ]
  }
};

/* exposed so the frame functions can be smoke-tested without a DOM */
export const _internals = { PROCESSES, TOTAL, DUR, W, H, setContext(ctx) { g = ctx; } };

/* ================================================================== *
 *  Player / UI
 * ================================================================== */
export function initSimulation() {
  const $ = id => document.getElementById(id);
  const canvas = $('sim-canvas'), stageEl = $('sim-stage');
  if (!canvas || !stageEl) return;
  const ctx = canvas.getContext('2d');
  const nodes = [...document.querySelectorAll('.flow-node')], lines = [...document.querySelectorAll('.flow-line')];
  const overlay = $('sim-overlay'), bar = $('sim-progress'), fill = $('sim-progress-fill'), card = $('step-card');
  const playBtn = $('play-sim'), playText = $('play-text'), playIcon = $('play-icon'), replayBtn = $('reset-sim');

  let key = 'touch', T = 0, playing = false, started = false, finished = false;
  let visible = true, last = 0, raf = 0, shownStage = -2, shownKey = '';

  /* ---- drawing ---- */
  function resize() {
    const w = stageEl.clientWidth; if (!w) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * dpr * H / W);
    render();
  }
  function render() {
    if (!canvas.width) return;
    g = ctx; SC = canvas.clientWidth / W;
    const s = canvas.width / W;
    g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, W, H);
    dotsBackground();
    PROCESSES[key].scene(T / DUR, T);
  }

  /* ---- UI sync ---- */
  function setStepCard(stage) {
    const d = PROCESSES[key];
    const kick = $('step-kicker'), title = $('step-title'), txt = $('step-text');
    if (!started) {
      kick.textContent = 'READY'; title.textContent = 'Press play to begin';
      txt.textContent = 'Follow the signal through the phone, one stage at a time. You can also tap a stage above to jump to it.';
    } else {
      const s = d.steps[stage];
      kick.textContent = `STEP ${stage + 1} / ${STEPS} · ${s.label}`; title.textContent = s.title; txt.textContent = s.text;
    }
    card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
  }
  function syncUI(force) {
    const st = Math.min(STEPS - 1, Math.floor(T / DUR));
    if (force || st !== shownStage || shownKey !== key + started) { shownStage = st; shownKey = key + started; setStepCard(st); }
    nodes.forEach((n, i) => { n.classList.toggle('active', started && i <= st); n.classList.toggle('current', started && i === st && !finished); });
    lines.forEach((l, i) => { l.classList.toggle('done', started && i < st); l.classList.toggle('running', playing && i === st - 1); });
    fill.style.width = (T / TOTAL * 100) + '%';
    $('flow-status').textContent = finished ? 'SEQUENCE COMPLETE' : playing ? 'SIMULATION RUNNING' : started ? 'PAUSED' : 'READY TO RUN';
    playText.textContent = finished ? 'REPLAY' : playing ? 'PAUSE' : started ? 'RESUME' : 'PLAY SIMULATION';
    playIcon.textContent = finished ? '↺' : playing ? '❚❚' : '▶';
    playBtn.setAttribute('aria-label', playText.textContent);
    overlay.classList.toggle('hidden', started);
    replayBtn.hidden = !started;
  }

  /* ---- transport ---- */
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (!visible || document.hidden) { last = now; return; }
    T = Math.min(TOTAL, T + Math.min(.05, (now - last) / 1000)); last = now;
    if (T >= TOTAL) { playing = false; finished = true; cancelAnimationFrame(raf); }
    render(); syncUI();
  }
  function play() {
    if (finished || T >= TOTAL) { T = 0; finished = false; }
    started = true; playing = true; last = performance.now();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); render(); syncUI(true);
  }
  function pause() { playing = false; cancelAnimationFrame(raf); render(); syncUI(); }
  function replay() { T = 0; finished = false; play(); }
  function seek(t, { autoplay = false } = {}) {
    T = Math.min(TOTAL, Math.max(0, t)); finished = false; started = true;
    render(); syncUI(true);
    if (autoplay && !playing) play();
  }
  function setProcess(k) {
    key = k; const d = PROCESSES[k];
    playing = false; started = false; finished = false; T = 0; cancelAnimationFrame(raf);
    document.querySelectorAll('.process-tab').forEach(t => t.classList.toggle('active', t.dataset.process === k));
    $('sim-eyebrow').textContent = d.eyebrow; $('sim-title').innerHTML = d.title; $('sim-description').textContent = d.description;
    nodes.forEach((n, i) => { n.querySelector('span').textContent = d.steps[i].label; n.querySelector('.node-icon').textContent = d.steps[i].icon; });
    document.querySelector('.flow-caption span:last-child').textContent = 'SEQUENCE ' + d.seq;
    render(); syncUI(true);
  }

  /* ---- events ---- */
  playBtn.addEventListener('click', () => (finished ? replay() : playing ? pause() : play()));
  replayBtn.addEventListener('click', replay);
  overlay.addEventListener('click', e => { e.stopPropagation(); play(); });
  stageEl.addEventListener('click', () => { if (started) (finished ? replay() : playing ? pause() : play()); });
  document.querySelectorAll('.process-tab').forEach(t => t.addEventListener('click', () => setProcess(t.dataset.process)));
  nodes.forEach((n, i) => {
    n.setAttribute('role', 'button'); n.tabIndex = 0;
    const go = () => seek(i * DUR + .02, { autoplay: true });
    n.addEventListener('click', go);
    n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
  let scrubbing = false;
  const scrub = e => { const r = bar.getBoundingClientRect(); seek(clamp01((e.clientX - r.left) / r.width) * TOTAL); };
  bar.addEventListener('pointerdown', e => { scrubbing = true; bar.setPointerCapture(e.pointerId); scrub(e); });
  bar.addEventListener('pointermove', e => { if (scrubbing) scrub(e); });
  const endScrub = () => { scrubbing = false; };
  bar.addEventListener('pointerup', endScrub); bar.addEventListener('pointercancel', endScrub);

  new ResizeObserver(resize).observe(stageEl);
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) render(); }, { rootMargin: '80px' }).observe(stageEl);
  document.fonts?.ready.then(render);

  setProcess('touch');
  resize();
}
