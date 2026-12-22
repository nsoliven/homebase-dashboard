// Small printed and patterned textures, drawn once at load.
import * as THREE from 'three';

let seed = 0x2f6e2b1;   // seeded so the board's traces look the same on every load
export const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function canvasTex(w, h, draw, { color = true, rep } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t;
}
export const text = (str, { w = 1024, h = 128, color = '#fff', font = '800 84px "Inter Variable", Inter, system-ui, sans-serif', spacing = '8px', bg } = {}) => canvasTex(w, h, g => {
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.fillStyle = color; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = spacing; g.fillText(str, w / 2, h / 2 + 4);
});

/* Squared "techno" lettering, drawn as strokes on a 4 × 6 grid: the faces on the graphics card and the board are logotypes, not fonts */
const GLYPH = { A: '0,6 0,1 1,0 3,0 4,1 4,6|0,3.7 4,3.7', C: '4,0 1,0 0,1 0,5 1,6 4,6', D: '0,0 3,0 4,1 4,5 3,6 0,6 0,0', E: '4,0 0,0 0,6 4,6|0,3 3.5,3', F: '4,0 0,0 0,6|0,3 3.5,3', G: '4,0 1,0 0,1 0,5 1,6 4,6 4,3.2 2.1,3.2', H: '0,0 0,6|4,0 4,6|0,3 4,3', I: '0,0 0,6', K: '0,0 0,6|4,0 1.4,2.9 4,6|0,2.9 1.4,2.9', L: '0,0 0,6 4,6', M: '0,6 0,0 2,2.8 4,0 4,6', N: '0,6 0,0 4,6 4,0', O: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0', P: '0,6 0,0 3.2,0 4,0.8 4,2.7 3.2,3.5 0,3.5', R: '0,6 0,0 3.2,0 4,0.8 4,2.5 3.2,3.3 0,3.3|2,3.3 4,6', S: '4,0 1,0 0,0.9 0,2.2 0.8,3 3.2,3 4,3.8 4,5.1 3,6 0,6', T: '0,0 4,0|2,0 2,6', U: '0,0 0,5 1,6 3,6 4,5 4,0', V: '0,0 2,6 4,0', W: '0,0 0,5.2 0.8,6 2,4 3.2,6 4,5.2 4,0', X: '0,0 4,6|4,0 0,6', 0: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0', 1: '0,1 1.2,0 1.2,6', 2: '0,0 3,0 4,1 4,2.4 0,5 0,6 4,6', 3: '0,0 3.2,0 4,1 4,2.2 3.2,3 4,3.8 4,5 3.2,6 0,6|1,3 3.2,3', 4: '3,6 3,0 0,4.2 4,4.2', 5: '4,0 0,0 0,2.6 3.2,2.6 4,3.4 4,5 3.2,6 0,6' };
const WIDE = { I: 0, 1: 1.2 };
export function square(g, str, x, y, w, h, color, { lw = 1.05, skew = 0 } = {}) {   // centred on x, y and fitted to w × h
  const adv = [...str].map(c => c === ' ' ? 3 : (WIDE[c] ?? 4) + 1.9), total = adv.reduce((a, b) => a + b, 0) - 1.9 + lw;
  g.save(); g.translate(x, y); g.transform(1, 0, skew, 1, 0, 0); g.scale(w / total, h / (6 + lw)); g.translate(-total / 2 + lw / 2, -3); g.strokeStyle = color; g.lineWidth = lw; g.lineJoin = 'miter'; g.lineCap = 'butt'; let o = 0;
  [...str].forEach((c, i) => { (GLYPH[c] || '').split('|').forEach(l => { if (!l) return; g.beginPath(); l.split(' ').forEach((p, k) => { const [a, b] = p.split(',').map(Number); k ? g.lineTo(o + a, b) : g.moveTo(o + a, b); }); g.stroke(); }); o += adv[i]; }); g.restore();
}
export const squareTex = (str, w, h, color, opt) => canvasTex(w, h, g => square(g, str, w / 2, h / 2, w * 0.985, h * 0.94, color, opt));

// The printed label on a fan hub: the radiator fans have a black rim round spun metal
export const hubSpun = () => canvasTex(512, 512, g => {   // black rim, spun-metal disc; the two-lobed highlight belongs to the light, so this cap does not turn with the blades
  g.fillStyle = '#121316'; g.fillRect(0, 0, 512, 512); const R = 170; g.save(); g.beginPath(); g.arc(256, 256, R, 0, 7); g.clip(); const c = g.createConicGradient(0.7, 256, 256); [[0, '#5e626b'], [0.09, '#f2f4f8'], [0.2, '#777b84'], [0.36, '#42454c'], [0.5, '#5e626b'], [0.59, '#e6e9ef'], [0.7, '#777b84'], [0.86, '#42454c'], [1, '#5e626b']].forEach(([o, k]) => c.addColorStop(o, k)); g.fillStyle = c; g.fillRect(0, 0, 512, 512);
  for (let r = 4; r < R; r += 1.6) { g.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '10,12,16'},${rnd() * 0.2})`; g.lineWidth = 1.2; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); } g.restore();
  g.strokeStyle = '#cfd3da'; g.lineWidth = 15; g.beginPath(); g.arc(256, 256, R - 4, 0, 7); g.stroke(); g.fillStyle = '#1a1b1f'; g.beginPath(); g.arc(256, 256, 9, 0, 7); g.fill();
});
export const hubGigabyte = () => canvasTex(512, 512, g => {   // brushed disc, double ring broken by a step at two corners
  g.fillStyle = '#9a9ea6'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 512; y++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '40,42,48'},${rnd() * 0.16})`; g.fillRect(0, y, 512, 1); } const d = g.createLinearGradient(60, 0, 452, 512); d.addColorStop(0, 'rgba(255,255,255,.28)'); d.addColorStop(0.45, 'rgba(30,32,38,.22)'); d.addColorStop(1, 'rgba(255,255,255,.2)'); g.fillStyle = d; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#1c1d20'; for (const [r, w] of [[236, 9], [216, 5]]) { g.lineWidth = w; for (const o of [0, Math.PI]) { g.beginPath(); g.arc(256, 256, r, o - 2.05, o + 0.72); g.stroke(); g.beginPath(); g.arc(256, 256, r - 9, o + 0.74, o + 1.07); g.stroke(); } }
  g.fillStyle = '#141518'; g.font = '900 72px "Inter Variable", Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GIGABYTE', 256, 260, 392);
});
// the raised flow lines across a WINDFORCE blade: x runs hub to tip, y across the blade
export const ridges = () => canvasTex(1024, 256, g => { g.fillStyle = '#606060'; g.fillRect(0, 0, 1024, 256); g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const x = 390 + i * 66; for (const [w, c] of [[17, '#7a7a7a'], [12, '#a8a8a8'], [7, '#d8d8d8'], [3, '#fff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - 40, 60); g.quadraticCurveTo(x + 6, 130, x + 18, 225); g.stroke(); } } }, { color: false });
export const hubPlain = () => canvasTex(128, 128, g => { g.fillStyle = '#d9dce3'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#9aa0ac'; g.lineWidth = 2; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.stroke(); });

export const thermaltake = () => canvasTex(720, 560, g => {   // two hooks and a square on a grid of five columns, 61 px = 6.1 mm
  g.fillStyle = '#16181d'; const u = 61, x0 = 207.5, y0 = 90, hook = x => { g.beginPath(); [[x, y0], [x + u - 1, y0], [x + 2 * u - 2, y0 + 37], [x + 2 * u - 2, y0 + 152], [x + u, y0 + 152], [x + u, y0 + 45], [x, y0 + 45]].forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.fill(); };
  hook(x0); hook(x0 + 2 * u); g.fillRect(x0 + 4 * u, y0 - 6, u, 45);
  g.font = '300 62px "Inter Variable", Inter, sans-serif'; g.letterSpacing = '-2px'; g.textAlign = 'center'; g.fillText('thermaltake', 360, y0 + 252, 250);
});
export const coreSticker = () => canvasTex(256, 256, g => {   // it is really on the case, on a Ryzen build
  const d = g.createLinearGradient(0, 0, 256, 256); d.addColorStop(0, '#0b2a6b'); d.addColorStop(1, '#0a1738'); g.fillStyle = d; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#dfe9ff'; g.font = '500 40px "Inter Variable", Inter, sans-serif'; g.fillText('intel', 26, 60); g.font = '400 74px "Inter Variable", Inter, sans-serif'; g.letterSpacing = '-1px'; g.fillText('COR', 22, 154); g.fillText('e', 188, 154); g.font = '500 32px "Inter Variable", Inter, sans-serif'; g.fillText('i9', 204, 228);
});
export const LEGEND = [1.72, 0.36];
export const ioLegend = () => canvasTex(1720, 360, g => {   // 1000 px = 1 dm, centred on the power button; every label sits under its own port
  g.fillStyle = g.strokeStyle = '#80858f'; g.lineWidth = 5; g.lineCap = 'round'; g.textAlign = 'center'; const X = x => 860 + x * 1000, y = 320, t = (s, x) => { g.font = '600 25px "Inter Variable", Inter, sans-serif'; g.fillText(s, X(x), y + 8); };
  t('USB3.0', -0.75); t('USB3.0', -0.60); t('TYPE-C', -0.45); t('USB3.0', 0.60); t('USB3.0', 0.75);
  g.beginPath(); g.arc(X(-0.3), y, 15, -1.0, 3.9); g.stroke(); g.beginPath(); g.moveTo(X(-0.3) + 3, y - 24); g.lineTo(X(-0.3) + 10, y - 13); g.lineTo(X(-0.3) - 3, y - 8); g.stroke();
  g.beginPath(); g.arc(X(0), y - 6, 12, 2.5, 6.9); g.stroke(); g.strokeRect(X(0) - 5, y + 7, 10, 8);
  g.beginPath(); g.moveTo(X(0.3) - 11, y + 13); g.lineTo(X(0.3) + 2, y - 2); g.stroke(); g.beginPath(); g.arc(X(0.3) + 8, y - 9, 9, 0, 7); g.stroke();
  g.beginPath(); g.arc(X(0.45), y, 14, Math.PI, 0); g.stroke(); g.fillRect(X(0.45) - 18, y, 8, 14); g.fillRect(X(0.45) + 10, y, 8, 14);
  g.strokeRect(X(0) - 12, 14, 24, 28); g.beginPath(); g.arc(X(0), 25, 6, 0, 7); g.stroke();
});
// MSI MAG X870E Tomahawk circuit board, drawn in the pixel grid of a straight-on photo (765 × 952) so its print lines up with the parts
export const BOARD_PX = [438, 93, 765, 952];
export const pcb = () => canvasTex(765 * 4, 952 * 4, (g, W, H) => {
  g.fillStyle = '#313136'; g.fillRect(0, 0, W, H); g.scale(4, 4); g.translate(-438, -93); g.lineCap = 'round'; g.lineJoin = 'round';
  const bus = (n, step, pts, c = 'rgba(12,14,18,.75)', w = 0.75) => { g.strokeStyle = c; g.lineWidth = w; for (let t = 0; t < n; t++) { g.beginPath(); pts.forEach(([x, y, dx = 1, dy = 1], i) => { const X = x + t * step * dx, Y = y + t * step * dy; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); } };
  bus(34, 2.1, [[925, 300, 0, 1], [965, 300, 0, 1], [1005, 260, 0, 1.6], [1120, 260, 0, 1.6]]);                       // memory
  bus(22, 2.2, [[800, 480, 1, 0], [800, 520, 1, 0], [760, 560, 1, 0], [760, 640, 1, 0]]); bus(26, 2, [[862, 660, 0, 1], [900, 690, 0, 1], [960, 690, 0, 1]]);
  bus(14, 2.4, [[700, 250, 1, 1], [735, 250, 0, 1], [760, 275, 0, 1]]); bus(10, 2.6, [[1020, 600, 1, 0], [1020, 640, 1, 0]]); bus(12, 2.3, [[460, 700, 0, 1], [540, 700, 0, 1], [620, 780, 0, 1]]);
  for (let i = 0; i < 70; i++) { const n = 2 + rnd() * 6 | 0; let x = 440 + rnd() * 740, y = 100 + rnd() * 930, a = Math.floor(rnd() * 4) * Math.PI / 2; const p = [[x, y]]; for (let k = 0; k < 3; k++) { const l = 14 + rnd() * 60; x += Math.cos(a) * l; y += Math.sin(a) * l; p.push([x, y]); a += (rnd() < 0.5 ? 1 : -1) * Math.PI / 4; } bus(n, 2.2, p, 'rgba(14,16,20,.6)', 0.7); }
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '10,12,15' : '120,128,142'},${0.3 + rnd() * 0.4})`; g.beginPath(); g.arc(438 + rnd() * 765, 93 + rnd() * 952, 0.45 + rnd() * 0.5, 0, 7); g.fill(); }
  // darker painted bands and the gold line that fences off the audio circuit
  for (const [u0, u1, v0, v1] of [[440, 640, 685, 708], [440, 640, 806, 830]]) { g.fillStyle = '#141416'; g.fillRect(u0, v0, u1 - u0, v1 - v0); g.fillStyle = '#3c3d42'; for (let u = u0 + 4; u < u1 - 14; u += 12) { g.beginPath(); g.moveTo(u, v0 + 3); g.lineTo(u + 6, v0 + 3); g.lineTo(u + 6 + (v1 - v0 - 6) * 0.5, v1 - 3); g.lineTo(u + (v1 - v0 - 6) * 0.5, v1 - 3); g.fill(); } }
  g.strokeStyle = '#b99655'; g.lineWidth = 2.2; g.beginPath(); [[452, 580], [452, 790], [490, 830], [490, 930], [478, 960], [530, 1012], [536, 1045]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
  g.strokeStyle = 'rgba(178,146,88,.55)'; g.lineWidth = 0.9; g.beginPath(); [[985, 186], [940, 205], [905, 205]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.beginPath(); [[905, 515], [985, 545], [1006, 575]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
  // silkscreen
  const say = (t, x, y, size, rot = 0, c = '#c9ced8', w = 600) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = c; g.font = `${w} ${size}px "Inter Variable", Inter, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); g.restore(); }, up = -Math.PI / 2;
  say('MAG X870E TOMAHAWK WIFI', 716, 325, 12.5, up, '#0c0e11', 800); say('CORE BOOST', 993, 258, 9, up, '#0c0e11', 800); say('MEMORY BOOST', 1004, 262, 9, up, '#0c0e11', 800); say('EZ Debug LED', 1137, 292, 7.5, up); say('ATX_PWR1', 1153, 350, 5.5, up);
  say('HDMI', 742, 536, 15, 0, '#dfe3ea', 900); say('MSI', 490, 641, 15, 0, '#0c0e11', 900); say('84 79 77 65 72 85 87 75', 530, 788, 10, 0, '#0c0e11', 800); say('27W ⚡', 1195, 632, 7, up);
  [['CPU_FAN1', 1042, 96], ['PUMP_SYS1', 1085, 96], ['SYS_FAN1', 1129, 96], ['JAUD1', 488, 1041], ['JRGB1', 556, 1041], ['JARGB_V2_1', 607, 1041], ['JDP1', 652, 1041], ['PCIE_PWR1', 742, 1041], ['JUSB1', 836, 1041], ['JUSB2', 912, 1041], ['SYS_FAN3', 960, 1041], ['SYS_FAN4', 1020, 1041], ['JFP1', 1181, 1041], ['PCI_E1', 548, 656], ['PCI_E2', 556, 840], ['PCI_E3', 556, 967], ['JTPM1', 655, 552], ['M2_1', 902, 552], ['MADE IN CHINA', 1040, 962]].forEach(([t, x, y]) => say(t, x, y, 5));
  ['DIMMA1', 'DIMMA2', 'DIMMB1', 'DIMMB2'].forEach((t, i) => say(t, 988 + i * 5, 540, 4, up));
  g.strokeStyle = 'rgba(200,206,216,.6)'; g.lineWidth = 0.6; for (let i = 0; i < 150; i++) g.strokeRect(445 + rnd() * 735, 100 + rnd() * 930, 4 + rnd() * 10, 3 + rnd() * 5);
  g.fillStyle = '#d5dae3'; g.fillRect(990, 476, 15, 15); g.fillStyle = '#313136'; for (let i = 0; i < 60; i++) g.fillRect(991 + (rnd() * 13 | 0), 477 + (rnd() * 13 | 0), 1, 1);
  [[547, 113], [1173, 110], [472, 598], [955, 597], [1180, 597], [467, 992], [957, 992], [1187, 992]].forEach(([x, y]) => { g.fillStyle = '#9da3ae'; for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; g.beginPath(); g.arc(x + 9 * Math.cos(a), y + 9 * Math.sin(a), 1.5, 0, 7); g.fill(); } });
});
const LIME = '#e6de35';
const path = (g, pts, close) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (close) g.closePath(); };
const stripes = (g, n, filled, u, v, du, dv, w, h, shear) => { for (let i = 0; i < n; i++) { const x = u + i * du, y = v + i * dv, p = [[x, y], [x + w, y + (dv ? w * shear : 0)], [x + w + (dv ? 0 : h * shear), y + h + (dv ? w * shear : 0)], [x + (dv ? 0 : h * shear), y + h]]; path(g, p, true); if (filled(i)) { g.fillStyle = '#0d0e10'; g.fill(); } else { g.strokeStyle = '#4a4c52'; g.lineWidth = 0.9; g.stroke(); } } };
const hexes = (g, rows, u, v, r = 4.6) => rows.forEach((n, j) => { for (let i = 0; i < n; i++) { const x = u + (i - (n - 1) / 2) * r * 2.25, y = v + j * r * 1.95; path(g, [...Array(6)].map((_, k) => [x + r * Math.sin(k * Math.PI / 3), y + r * Math.cos(k * Math.PI / 3)]), true); g.fillStyle = '#0c0d0f'; g.fill(); } });
const msi = (g, x, y, s, c) => { g.save(); g.translate(x, y); g.transform(s, 0, -s * 0.28, s, 0, 0); g.strokeStyle = c; g.lineWidth = 1.3; g.lineJoin = 'round'; path(g, [[-8, 3.4], [-8, -3], [-1.6, -3], [-1.6, 3.4]]); g.moveTo(-4.8, -3); g.lineTo(-4.8, 3.4); g.moveTo(5, -3); g.lineTo(0.8, -3); g.lineTo(0.8, 0); g.lineTo(4.8, 0); g.lineTo(4.8, 3.1); g.lineTo(0.4, 3.1); g.moveTo(7.6, -1.6); g.lineTo(7.6, 3.4); g.moveTo(7.6, -4.4); g.lineTo(7.6, -3); g.stroke(); g.restore(); };
/* Printed face for a heatsink, drawn in photo pixels over the given rectangle. The two MAG emblems are different drawings on the real board. */
export const print = (u0, v0, u1, v1, draw, k = 4) => canvasTex((u1 - u0) * k, (v1 - v0) * k, g => { g.scale(k, k); g.translate(-u0, -v0); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'miter'; draw(g); });
const up = (g, x, y, f) => { g.save(); g.translate(x, y); g.rotate(-Math.PI / 2); f(); g.restore(); };
export const boardPrints = {
  io: () => print(405, 38, 660, 575, g => {
    g.strokeStyle = LIME; g.lineWidth = 2.2; for (const [p, c] of [[[[465.6, 141], [503, 130], [544, 171], [537, 197], [476, 214], [467, 205], [528, 190], [533, 174], [500, 142], [465.6, 151]]], [[[465, 168], [498, 159], [507, 167], [465, 178]]], [[[465, 187], [513, 174], [522, 182], [465, 197]]], [[[483, 221], [534, 207], [528, 227], [498, 236]], true]]) { path(g, p, c); g.stroke(); }
    up(g, 498, 333, () => msi(g, 0, 0, 2.7, '#55585f')); g.fillStyle = '#0d0e10'; g.fillRect(525, 375, 15, 170); up(g, 532.5, 460, () => square(g, 'MSI ARSENAL GAMING', 0, 0, 150, 8, '#5a5d64', { lw: 0.8 }));
    stripes(g, 22, i => i > 4, 567, 160, 0, 16.5, 22, 8, 1.0); hexes(g, [1, 2, 1, 2, 1, 2], 491, 452, 5);
    g.strokeStyle = '#0c0d0f'; g.lineWidth = 1.6; path(g, [[545, 330], [545, 372], [548, 380], [548, 540]]); g.stroke();
  }),
  top: () => print(680, 60, 960, 112, g => { square(g, 'MAG', 813, 80, 58, 16, LIME, { lw: 1.7, skew: -0.22 }); g.strokeStyle = '#3a3d44'; g.lineWidth = 1; path(g, [[868, 72], [906, 72], [934, 100]]); g.stroke(); }),
  m2: () => print(498, 586, 945, 628, g => { square(g, 'TOMAHAWK', 787.5, 614, 122, 13.5, LIME, { lw: 1.6 }); path(g, [[502, 606], [510, 614], [502, 622]], true); g.fillStyle = LIME; g.fill(); square(g, '01', 533, 614, 15, 10, '#595c64', { lw: 1.1 }); hexes(g, [2, 3], 898, 610); g.fillStyle = '#141518'; path(g, [[590, 600], [690, 600], [712, 622], [612, 622]], true); g.fill(); }),
  m23: () => print(630, 685, 945, 835, g => { square(g, '02', 668, 750, 16, 10, '#595c64', { lw: 1.1 }); square(g, '03', 668, 778, 16, 10, '#595c64', { lw: 1.1 }); square(g, 'AUG 1985 2FSP3X', 830, 785, 118, 8, '#44474e', { lw: 0.8 }); hexes(g, [2, 3], 716, 762); g.strokeStyle = '#141518'; g.lineWidth = 1.2; path(g, [[760, 742], [860, 742], [874, 756], [940, 756]]); g.stroke(); }),
  m4: () => print(592, 885, 945, 930, g => { path(g, [[598, 896], [607, 904], [598, 912]], true); g.fillStyle = LIME; g.fill(); square(g, '04', 634, 904, 16, 10, '#595c64', { lw: 1.1 }); hexes(g, [2, 3], 690, 900); }),
  chipset: () => print(945, 638, 1160, 955, g => {
    g.fillStyle = LIME; for (const p of [[[1035, 754], [1075, 754], [1084.5, 770], [1064, 807], [1056, 807], [1076, 770], [1071, 761], [1039.5, 761], [1024, 788.5], [1016, 788.5]], [[1047, 770], [1055, 770], [1035, 805.5], [1040, 816], [1079, 816], [1075, 823], [1036, 823], [1026, 806]], [[1061.5, 770], [1069.5, 770], [1049, 807], [1041, 807]], [[1088, 777.5], [1095, 789], [1085.5, 807], [1071, 807]]]) { path(g, p, true); g.fill(); }
    square(g, 'MSI ARSENAL GAMING', 1055, 841, 113, 9, LIME, { lw: 0.85 }); stripes(g, 8, i => i < 4, 990, 667, 16.5, 0, 8, 20, 0.6); hexes(g, [4, 5], 1057, 912, 5);
  }),
};
// top of a polymer capacitor: black, three lines of print, and a silver crescent down one side
export const capTop = () => canvasTex(96, 96, g => { g.fillStyle = '#17171a'; g.fillRect(0, 0, 96, 96); g.fillStyle = '#c4c8d0'; g.beginPath(); g.arc(48, 48, 48, Math.PI * 0.68, Math.PI * 1.32); g.fill(); g.fillStyle = '#eceef2'; g.font = '700 19px "Inter Variable", Inter, sans-serif'; g.textAlign = 'center'; ['4XZn', '561', '6.3FP'].forEach((l, i) => g.fillText(l, 57, 33 + i * 21)); });
// the outside of a Corsair Vengeance RGB spreader: brushed name plate one side, printed label the other, triangle emboss across both
export const ramSide = plate => canvasTex(2048, 640, g => {
  g.fillStyle = '#26272b'; g.fillRect(0, 0, 2048, 640); for (let y = 0; y < 14; y++) for (let x = 0; x < 54; x++) { const s = 5 + 13 * Math.max(0, 1 - Math.abs(x - 27) / 27), X = 20 + x * 38 + (y % 2) * 19, Y = 70 + y * 42; g.fillStyle = (x + y) % 2 ? '#303237' : '#1e1f22'; path(g, [[X - s, Y + s * 0.8], [X + s, Y + s * 0.8], [X, Y - s]], true); g.fill(); }
  if (plate) { path(g, [[540, 60], [1508, 60], [1374, 372], [674, 372]], true); g.fillStyle = '#4a505c'; g.fill(); g.save(); g.clip(); for (let y = 60; y < 372; y++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.07})`; g.fillRect(530, y, 990, 1); } g.restore(); square(g, 'VENGEANCE', 1024, 205, 552, 62, '#eef0f3', { lw: 1.25 }); g.fillStyle = '#f2d21f'; [842, 1094, 1282].forEach(x => g.fillRect(x - 18, 199, 38, 10)); square(g, 'DDR5', 1024, 470, 190, 46, '#6d727c'); g.font = 'italic 700 58px "Inter Variable", Inter, sans-serif'; g.fillStyle = '#6d727c'; g.fillText('//RGB', 1760, 490); }
  else { g.fillStyle = '#0c0c0e'; g.fillRect(560, 110, 930, 330); g.fillStyle = '#e8eaee'; g.font = '700 46px "Inter Variable", Inter, sans-serif'; g.fillText('CORSAIR  VENGEANCE RGB', 590, 170); g.font = '500 34px "Inter Variable", Inter, sans-serif'; ['96GB (2x48GB) DDR5', 'CMH96GX5M2B   1.35V', 'ASSEMBLED IN TAIWAN'].forEach((l, i) => g.fillText(l, 590, 226 + i * 46)); let x = 590; while (x < 1180) { const b = 2 + rnd() * 7; g.fillRect(x, 362, b, 56); x += b + 2 + rnd() * 6; } }
});
export const sails = () => canvasTex(128, 96, g => { g.fillStyle = '#3a3c42'; for (const [x, h] of [[30, 58], [58, 74], [86, 88]]) { g.beginPath(); g.moveTo(x, 92 - h); g.quadraticCurveTo(x + 30, 92 - h * 0.4, x + 22, 92); g.lineTo(x - 14, 92); g.quadraticCurveTo(x + 6, 92 - h * 0.4, x, 92 - h); g.fill(); } });
export const choke = () => canvasTex(64, 64, g => { g.fillStyle = '#9c948b'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#4a4540'; g.font = '700 19px "Inter Variable", Inter, sans-serif'; g.textAlign = 'center'; g.fillText('1R0', 32, 28); g.fillText('2441', 32, 50); });
// laser-etched chip tops, sixteen to a sheet
const CHIPS = ['AMD|218-0891|X870E', 'REALTEK|ALC4080|N7G21', 'REALTEK|RTL8126|5G LAN', 'NUVOTON|NCT6687D|M', 'MPS|MP2857|2434', 'ASMEDIA|ASM4242|2437', 'WINBOND|25Q256|JWEQ', 'GENESYS|GL850G|MSI 30', 'MPS|2433|87670', 'ITE|IT8295FN|BXB', 'APW|8828|34K', 'PI3EQX|16904|GLZH', 'NXP|75DP159|TI 34', 'DIODES|PI5C|3306', 'RICHTEK|RT8125|2431', 'NIKOS|PK616|BA'];
export const chipSheet = () => canvasTex(1024, 1024, g => { g.fillStyle = '#1d1e21'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = '#8b9099'; CHIPS.forEach((c, i) => { const x = i % 4 * 256, y = (i >> 2) * 256; g.beginPath(); g.arc(x + 34, y + 222, 9, 0, 7); g.fill(); g.textAlign = 'center'; c.split('|').forEach((line, k) => { g.font = `${k ? 600 : 800} ${k ? 34 : 38}px "Inter Variable", Inter, sans-serif`; g.fillText(line, x + 128, y + 88 + k * 48); }); }); });
// a printed product label: heading, small print, a barcode and a data matrix
export const label = (w, h, { bg = '#f1f2f0', ink = '#141517', head, lines = [], accent }) => canvasTex(w, h, g => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); if (accent) { g.fillStyle = accent; g.fillRect(0, 0, w, h * 0.2); } const u = h / 100; g.fillStyle = accent ? '#fff' : ink; g.font = `800 ${15 * u}px "Inter Variable", Inter, sans-serif`; g.fillText(head, 5 * u, 16 * u); g.fillStyle = ink;
  lines.forEach((l, i) => { g.font = `500 ${7.4 * u}px "Inter Variable", Inter, sans-serif`; g.fillText(l, 5 * u, (32 + i * 10) * u); });
  let x = 5 * u; const end = w - 34 * u; while (x < end) { const b = (0.5 + rnd() * 1.5) * u; g.fillRect(x, 74 * u, b, 19 * u); x += b + (0.5 + rnd() * 1.4) * u; } const s = 24 * u, n = 18, q = s / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i === 0 || j === n - 1 || rnd() < 0.48) g.fillRect(w - s - 5 * u + i * q, h - s - 6 * u + j * q, q + 0.3, q + 0.3);
});
export const shards = () => canvasTex(768, 512, g => {   // the backplate's splintered print: seven filled pieces, each with a double outline
  const c = '#45464d'; g.lineJoin = 'miter'; const piece = pts => { const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length, path = k => { g.beginPath(); pts.forEach(([x, y], i) => { const X = cx + (x - cx) * k, Y = cy + (y - cy) * k; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); }; g.fillStyle = c; path(0.86); g.fill(); g.strokeStyle = c; g.lineWidth = 4; path(1.0); g.stroke(); };
  piece([[150, 74], [286, 4], [310, 6], [262, 110]]); piece([[262, 122], [318, 14], [330, 176], [212, 200]]); piece([[136, 90], [246, 120], [196, 206], [150, 190]]); piece([[200, 218], [330, 190], [336, 262]]); piece([[356, 206], [500, 232], [420, 330]]); piece([[430, 338], [512, 240], [560, 420], [548, 432]]); piece([[528, 268], [628, 360], [560, 352]]);
  g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); [[14, 130], [120, 80], [140, 176]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.beginPath(); [[534, 250], [630, 356], [728, 500]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
});
// radiator core between its flat tubes: fine louvred fins stacked 20 to the inch
export const radCore = (rx, ry) => canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#17191d'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { const d = g.createLinearGradient(0, y, 0, y + 9); d.addColorStop(0, '#d8dbe1'); d.addColorStop(1, '#6d727c'); g.fillStyle = d; g.fillRect(0, y + 2, w, 7); g.fillStyle = 'rgba(20,22,26,.5)'; for (let x = 6; x < w; x += 13) g.fillRect(x, y + 2, 2, 7); } }, { rep: [rx, ry] });
export const braid = rep => canvasTex(64, 64, (g, w, h) => {   // height map: over-under weave
  g.fillStyle = '#555'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) { const up = (x + y) / 16 % 2; const d = g.createRadialGradient(x + 8, y + 8, 1, x + 8, y + 8, 10); d.addColorStop(0, up ? '#fff' : '#bbb'); d.addColorStop(1, '#333'); g.fillStyle = d; g.save(); g.translate(x + 8, y + 8); g.rotate(up ? 0.7 : -0.7); g.fillRect(-9, -4.5, 18, 9); g.restore(); }
}, { color: false, rep });

// Dark, matte wood planks: colour plus a matching height map
export function wood() {
  const strokes = []; for (let i = 0; i < 2600; i++) strokes.push([rnd() * 1024, rnd(), rnd(), rnd(), rnd()]);
  const draw = height => (g, w, h) => {
    const plank = h / 4;
    for (let p = 0; p < 4; p++) {
      const v = height ? 128 : 30 + [4, 0, 7, 2][p]; g.save(); g.beginPath(); g.rect(0, p * plank, w, plank); g.clip();
      g.fillStyle = height ? '#808080' : `rgb(${v + 3},${v + 1},${v})`; g.fillRect(0, p * plank, w, plank);
      const cy = p * plank + plank * [0.3, 0.7, 0.45, 0.6][p], cx = w * [0.2, 0.75, 0.5, 0.35][p];
      strokes.filter((_, i) => i % 4 === p).forEach(([, a, b, c, d]) => {   // grain lines that bend round a knot
        const y0 = p * plank + a * plank; g.strokeStyle = b < 0.5 ? `rgba(255,248,238,${0.01 + c * 0.022})` : `rgba(0,0,0,${0.05 + c * 0.14})`; g.lineWidth = 0.5 + d * 2; g.beginPath();
        for (let x = 0; x <= w; x += 24) { const dx = (x - cx) / 150, k = Math.exp(-dx * dx) * 26 * Math.sign(y0 - cy) * Math.exp(-Math.abs(y0 - cy) / 60); const y = y0 + k + Math.sin(x / 160 + p * 3 + a * 2) * 5; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      });
      g.restore(); g.fillStyle = height ? '#000' : 'rgba(0,0,0,.8)'; g.fillRect(0, p * plank - 1.5, w, 3);
    }
  };
  return { map: canvasTex(2048, 2048, draw(false), { rep: [1, 1] }), bump: canvasTex(2048, 2048, draw(true), { color: false, rep: [1, 1] }) };
}
export const glow = () => canvasTex(128, 128, g => { const d = g.createRadialGradient(64, 64, 0, 64, 64, 64); d.addColorStop(0, '#fff'); d.addColorStop(0.35, 'rgba(255,255,255,.5)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); });
export const leds = () => canvasTex(512, 32, (g, w, h) => { g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 10; i++) { const x = (i + 0.5) * w / 10, d = g.createRadialGradient(x, h / 2, 0, x, h / 2, 44); d.addColorStop(0, `rgba(255,255,255,${i % 9 ? 0.42 : 0.8})`); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(x - 44, 0, 88, h); } });
