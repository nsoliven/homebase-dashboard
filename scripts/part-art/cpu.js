// A Zen 4 desktop processor with its lid off: AM5 package, two core dies and the I/O die, turned so the core dies are on top.
// Real layout, diagram colours. Everything is placed in the drawing's own coordinates. The dies are 1.4× life size so each thread's load stays readable.
import * as THREE from 'three';
import { Batch, extrude, instances, matrix, rrPath } from '../../src/case/geometry.js';
import { canvasTex, rnd } from '../../src/case/textures.js';

export const CPU_BOX = [340, 340];
const K = 160, X = x => (x - 170) / K, Y = y => (170 - y) / K;
const mat = o => { const m = new THREE.MeshStandardMaterial({ roughness: 0.75, ...o }); m.userData.drawn = true; return m; };

const substrate = () => canvasTex(2048, 2048, (g, W) => {
  const s = W / 320; g.fillStyle = '#eceef2'; g.fillRect(0, 0, W, W); g.lineCap = 'round';
  for (let i = 0; i < 520; i++) {   // buried traces, barely visible through the solder mask
    let x = rnd() * W, y = rnd() * W, a = Math.floor(rnd() * 8) * Math.PI / 4; g.strokeStyle = rnd() > 0.5 ? 'rgba(150,157,172,.13)' : 'rgba(255,255,255,.3)'; g.lineWidth = s * (0.35 + rnd() * 0.5); g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { const l = s * (6 + rnd() * 26); x += Math.cos(a) * l; y += Math.sin(a) * l; a += (Math.floor(rnd() * 3) - 1) * Math.PI / 4; g.lineTo(x, y); } g.stroke();
  }
  for (let i = 0; i < 900; i++) { g.fillStyle = rnd() > 0.4 ? 'rgba(150,157,172,.28)' : 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(rnd() * W, rnd() * W, s * (0.35 + rnd() * 0.35), 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(176,182,195,.6)'; g.lineWidth = s * 0.8; g.strokeRect(s * 5, s * 5, W - s * 10, W - s * 10);
});
/* the core die: four cores down each side with their L2, sixteen slabs of L3 between them, and the link to the I/O die along the bottom */
const ccdShot = () => canvasTex(1290, 830, (g, W, H) => {
  const u = 10, tint = g.createLinearGradient(0, 0, W, H); tint.addColorStop(0, '#30333b'); tint.addColorStop(0.5, '#2b2e36'); tint.addColorStop(1, '#25282f'); g.fillStyle = tint; g.fillRect(0, 0, W, H);
  const block = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, logic = (x, y, w, h, n) => { for (let i = 0; i < n; i++) { const bw = w * (0.04 + rnd() * 0.16), bh = h * (0.04 + rnd() * 0.14); block(x + rnd() * (w - bw), y + rnd() * (h - bh), bw, bh, rnd() > 0.5 ? `rgba(200,208,228,${0.03 + rnd() * 0.07})` : `rgba(8,9,13,${0.05 + rnd() * 0.14})`); } };
  const sram = (x, y, w, h, nx, ny) => { block(x, y, w, h, 'rgba(20,22,27,.6)'); const p = w / nx, q = h / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) block(x + i * p + p * 0.14, y + j * q + q * 0.14, p * 0.72, q * 0.72, `rgba(${92 + rnd() * 16},${97 + rnd() * 16},${110 + rnd() * 16},.5)`); };
  for (let r = 0; r < 4; r++) for (const side of [0, 1]) { const y = 28 + r * 172, x = side ? 920 : 30; logic(x, y, 340, 160, 170); sram(side ? 860 : 378, y + 8, 52, 66, 5, 6); sram(side ? 860 : 378, y + 86, 52, 66, 5, 6); g.strokeStyle = 'rgba(160,167,184,.35)'; g.lineWidth = 3; g.strokeRect(x, y, 340, 160); }
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) sram(446 + c * 101, 30 + r * 172, 88, 156, 10, 17);
  [540, 641, 742].forEach((x, i) => block(x - 4, 28, i === 1 ? 9 : 6, 680, i === 1 ? 'rgba(150,156,172,.6)' : 'rgba(130,136,152,.4)'));
  for (let i = 0; i < 46; i++) { const x = 40 + i * 26.5; if (i % 12 === 11) continue; block(x, 736, 17, 30, 'rgba(160,167,184,.5)'); block(x, 774, 17, 24, 'rgba(16,17,21,.6)'); } logic(20, 724, W - 40, 90, 120);
  g.strokeStyle = 'rgba(120,126,142,.7)'; g.lineWidth = u * 0.7; g.strokeRect(5, 5, W - 10, H - 10);
});
/* the I/O die: memory along one side, PCIe and USB round the others, two graphics units in the middle */
const iodShot = () => canvasTex(1490, 1080, (g, W, H) => {
  const tint = g.createLinearGradient(0, 0, W, H); tint.addColorStop(0, '#32353e'); tint.addColorStop(0.55, '#2d3038'); tint.addColorStop(1, '#282b32'); g.fillStyle = tint; g.fillRect(0, 0, W, H);
  const cell = (x, y, w, h, a) => { g.fillStyle = rnd() > 0.5 ? `rgba(200,208,228,${a * 0.4 * rnd()})` : `rgba(8,9,13,${a * 0.8 * rnd()})`; g.fillRect(x, y, w, h); };
  const zone = (x, y, w, h, n, a) => { g.fillStyle = 'rgba(8,9,13,.12)'; g.fillRect(x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let i = 0; i < n; i++) { const p = 5 + rnd() * 34, q = 5 + rnd() * 20; cell(x + rnd() * w, y + rnd() * h, p, q, a); } g.restore(); g.strokeStyle = 'rgba(160,167,184,.25)'; g.lineWidth = 3; g.strokeRect(x, y, w, h); };
  const banks = (x, y, w, h, nx, ny) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { g.fillStyle = `rgba(${125 + rnd() * 16},${130 + rnd() * 16},${145 + rnd() * 16},.28)`; g.fillRect(x + i * w / nx + 2, y + j * h / ny + 2, w / nx - 4, h / ny - 4); } };
  zone(92, 90, 620, 300, 700, 0.3); zone(730, 90, 330, 300, 420, 0.3); banks(1080, 96, 310, 130, 14, 6); zone(1078, 240, 316, 150, 260, 0.3);
  zone(92, 408, 300, 270, 330, 0.3); for (const x of [410, 740]) { zone(x, 408, 312, 270, 260, 0.26); banks(x + 14, 424, 90, 238, 5, 12); banks(x + 208, 424, 90, 238, 5, 12); } zone(1070, 408, 324, 270, 330, 0.3);
  zone(92, 696, 460, 280, 520, 0.3); banks(576, 704, 250, 264, 12, 12); zone(844, 696, 550, 280, 560, 0.3);
  for (let i = 0; i < 52; i++) { const x = 30 + i * 27.6; g.fillStyle = 'rgba(160,167,184,.4)'; g.fillRect(x, 22, 18, 46); g.fillStyle = 'rgba(16,17,21,.5)'; g.fillRect(x, H - 72, 18, 50); g.fillStyle = 'rgba(140,147,164,.28)'; g.fillRect(x + 3, H - 62, 12, 16); }
  for (let i = 0; i < 34; i++) for (const x of [22, W - 70]) { g.fillStyle = i % 2 ? 'rgba(150,157,174,.36)' : 'rgba(16,17,21,.5)'; g.fillRect(x, 84 + i * 27, 48, 17); }
  g.strokeStyle = 'rgba(120,126,142,.7)'; g.lineWidth = 7; g.strokeRect(5, 5, W - 10, H - 10);
});

export function buildCpu() {
  const root = new THREE.Group(), b = new Batch(), T = 0.075;
  const gold = mat({ color: 0xd2b05c }), tin = mat({ color: 0xc3c7d0 }), body = mat({ color: 0xc9bda3 }), dark = mat({ color: 0x8d8472 });
  // package, with a half-moon notch in each edge and the gold pin-one corner
  const shape = new THREE.Shape(), n = X(188), r = 0.055; shape.moveTo(-1, -1); shape.lineTo(n - r, -1); shape.absarc(n, -1, r, Math.PI, 0, true); shape.lineTo(1, -1); shape.lineTo(1, 1); shape.lineTo(n + r, 1); shape.absarc(n, 1, r, 0, Math.PI, true); shape.lineTo(-1, 1); shape.closePath();
  const slab = extrude(shape, T, 0.008, 32).translate(0, 0, -T), uv = slab.attributes.uv, p = slab.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + 1) / 2, (p.getY(i) + 1) / 2);
  root.add(new THREE.Mesh(slab, mat({ map: substrate() })));
  for (const s of [-1, 1]) b.add(new THREE.RingGeometry(r + 0.004, r + 0.02, 40, 1, s < 0 ? 0 : Math.PI, Math.PI), gold, [n, s, 0.0012]);
  { const t = new THREE.Shape(); t.moveTo(0.975, -0.975); t.lineTo(0.975, -0.87); t.lineTo(0.87, -0.975); t.closePath(); b.add(new THREE.ShapeGeometry(t), gold, [0, 0, 0.0014]); }

  // capacitors: rows of tiny bricks with tinned ends, and the bare gold pads where this model leaves some out
  const bricks = [], ends = [], small = [], pads = [], w = 0.052, h = 0.027;
  const field = (x0, y0, cols, rows, dx, dy, skip = () => false, turn = false) => { for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = X(x0 + i * dx), y = Y(y0 + j * dy), rz = turn ? Math.PI / 2 : 0, along = turn ? [0, 1] : [1, 0], empty = skip(i, j);
    for (const s of [-1, 1]) { pads.push(matrix([x + along[0] * s * w * 0.42, y + along[1] * s * w * 0.42, 0.001], [0, 0, rz], [w * 0.36, h * 1.35, 0.002])); if (!empty) ends.push(matrix([x + along[0] * s * w * 0.4, y + along[1] * s * w * 0.4, 0.019], [0, 0, rz], [w * 0.26, h * 1.06, 0.036])); }
    if (!empty) (rnd() > 0.03 ? bricks : small).push(matrix([x, y, 0.018], [0, 0, rz], [w * 0.62, h, 0.034]));
  } };
  field(62, 25, 8, 3, 10.6, 12, (i, j) => j === 0 && i > 4, true); field(204, 25, 8, 3, 10.6, 12, (i, j) => j === 0 && i < 3, true);
  field(29, 178, 5, 13, 12.4, 8.4, (i, j) => i === 0 && (j < 3 || j > 9)); field(261, 178, 5, 13, 12.4, 8.4, (i, j) => i === 4 && (j < 2 || j > 8));
  field(66, 303, 7, 2, 10.6, 12, (i, j) => j && i > 4, true); field(211, 303, 7, 2, 10.6, 12, (i, j) => j && i < 2, true);
  const cube = new THREE.BoxGeometry(1, 1, 1); [[bricks, body], [small, dark], [ends, tin], [pads, gold]].forEach(([list, m]) => instances(cube, m, list, root));

  // dies, each sitting in a dark bead of underfill
  const under = mat({ color: 0x3a3d45 }), die = (x, y, dw, dh, map) => {
    b.add(extrude(rrPath((dw + 9) / K, (dh + 9) / K, 0.035), 0.022, 0.01, 10), under, [X(x + dw / 2), Y(y + dh / 2), -0.004]);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(dw / K, dh / K), mat({ map })); face.position.set(X(x + dw / 2), Y(y + dh / 2), 0.0525); root.add(face);
    b.box(dw / K, dh / K, 0.05, mat({ color: 0x25282f }), X(x + dw / 2), Y(y + dh / 2), 0.027);
  };
  const cores = ccdShot(); die(34, 62, 129, 83, cores); die(177, 62, 129, 83, cores); die(95.5, 176, 149, 108, iodShot());
  b.build(root); return root;
}
