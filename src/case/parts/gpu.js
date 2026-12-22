// Gigabyte GeForce RTX 3070 Gaming OC 8G (286 × 115 × 51 mm), hanging from the expansion bay with its fans toward the left glass.
// The shroud, edge and backplate are traced from straight-on product photos; numbers in FACE, EDGE and BACK are photo pixels.
// Card frame: x = 0 is the circuit board and the cooler grows toward −x; +y is the bracket end; z = 0 at the slot, z = 1.15 at the edge facing the front glass.
import * as THREE from 'three';
import { GPU, BZ, FLOOR, FLOOR_CUT } from '../layout.js';
import { Batch, V, arc, circle, extrude, instances, matrix, screwGeo, trace, tube } from '../geometry.js';
import { lit } from '../light-volume.js';
import * as T from '../textures.js';

export function buildGpu(M, scene, { cables = true } = {}) {
  const g = new THREE.Group(), b = new Batch(); g.name = 'gpu'; g.position.set(GPU.x, GPU.y, BZ); scene.add(g);
  const l = GPU.len / 2, Hc = GPU.h, X = [0, -1, 0];
  const FACE = trace({ origin: [-0.385, l, Hc], o: [122, 45], k: 628, X, Y: [0, 0, 1] }), EDGE = trace({ origin: [0.075, l, Hc], o: [98, 690], k: 478, X, Y: [1, 0, 0] }), BACK = trace({ origin: [0.052, l, Hc], o: [97, 650], k: 478, X, Y: [0, 0, -1] });
  const shroud = lit({ color: 0x232529, roughness: 0.46, grain: 150 }), gloss = lit({ color: 0x141518, roughness: 0.22 }), brushed = lit({ color: 0x2a2c31, roughness: 0.36, metalness: 0.45 }), silver = M.silver, plate = lit({ color: 0x73797f, roughness: 0.4, metalness: 0.4, grain: 170 });
  const on = (F, pts, z0, z1, mat, bevel = 0.008, holes = []) => { const s = F.shape(THREE.ShapeUtils.area(F.shape(pts).getPoints()) < 0 ? [...pts].reverse() : pts); s.holes.push(...holes); b.add(extrude(s, z1 - z0, bevel, 48), mat, F.lift(z0)); };
  const bore = (u, r = 272) => { const [x, y] = FACE.p([u, 362]); return circle(x, y, r / 628); }, fans = [445, 1020, 1598];

  // board with its bare glass-fibre edge, gold fingers, tall capacitors and the parts between the fins and the backplate
  b.box(0.016, 2.15, 0.95, M.pcb, 0, l - 1.09, 0.645, 0); b.box(0.0165, 2.13, 0.005, M.fr4, 0, l - 1.09, 1.121, 0); b.box(0.018, 0.79, 0.12, M.pcb, 0, l - 0.9, 0.08, 0); b.box(0.02, 0.78, 0.07, M.gold, 0, l - 0.895, 0.03, 0);
  [232, 348, 512, 775, 797].forEach(u => { const p = EDGE.at(u, 716, -0.1); b.cyl(0.031, 0.07, M.capGrey, -0.043, p.y, p.z, 'x', 24); b.cyl(0.024, 0.002, M.alu, -0.079, p.y, p.z, 'x', 20); }); for (let i = 0; i < 40; i++) { const y = l - 0.12 - i * 0.052, k = (i * 7) % 5; b.box(0.02 + k * 0.007, 0.022 + (k % 3) * 0.014, 0.05, k % 3 ? M.gloss : M.taupe, -0.022, y, Hc - 0.07, 0); }

  // fin stacks, stepped round the parts under them: [from, to, top edge] in photo pixels
  const fins = [], block = (u0, u1, top, bottom = 826) => { for (let u = u0; u < u1; u += 7.2) { const a = EDGE.at(u, top), c = EDGE.at(u, bottom), h = 0.97; fins.push(matrix([(a.x + c.x) / 2, a.y, Hc - 0.045 - h / 2], [0, 0, 0], [Math.abs(a.x - c.x), 1, h])); } };
  block(172, 243, 762); block(243, 309, 729); block(309, 354, 762); block(436, 470, 736); block(470, 524, 764); block(524, 690, 729); block(782, 885, 748); block(905, 1010, 770); block(1010, 1124, 748); block(1124, 1420, 770, 850);
  instances(new THREE.BoxGeometry(1, 0.0045, 1), M.alu, fins, g); on(EDGE, [[240, 724], [312, 724], [312, 730], [240, 730]], -0.3, -0.04, M.alu, 0.003); on(EDGE, [[371, 735], [484, 735], [484, 752], [371, 752]], -0.3, -0.05, M.alu, 0.003);
  for (let i = 0; i < 5; i++) { const z = 0.24 + i * 0.17; b.add(tube([[-0.13, l - 0.2, z], [-0.125, l - 0.5, z], [-0.085, l - 0.72, z], [-0.085, l - 1.2, z], [-0.125, l - 1.38, z + 0.02], [-0.135, l - 2.7, z]], 0.03, 60, 14), M.copper); }
  [0, 1].forEach(k => { const a = EDGE.at(680, 0).y, c = EDGE.at(794, 0).y, z = Hc - 0.11 - k * 0.08; b.add(tube([[-0.09, a, z], [-0.095, a - 0.05, z + 0.02], [-0.145, (a + c) / 2, z + 0.03], [-0.2, c + 0.05, z + 0.01], [-0.2, c, z]], 0.034, 40, 16), M.copper); });
  b.add(tube([EDGE.at(890, 716, -0.12), EDGE.at(893, 760, -0.03), EDGE.at(897, 800, -0.05), EDGE.at(893, 830, -0.2)], 0.024, 24, 10), M.cable);

  // fan side. The dark plate carries everything; silver corners, gloss ridges and brushed bands are layered on it
  const outline = [[122, 60], [135, 45], [1500, 56], [1815, 52], [1918, 200], [1895, 585], [1918, 645], [1868, 674], [318, 673], [122, 535]];
  on(FACE, outline, -0.05, 0.03, shroud, 0.012, fans.map(u => bore(u))); on(FACE, [[122, 525], [330, 673], [122, 673]], -0.03, 0.022, shroud, 0.006);
  on(FACE, [[1700, 49], [1815, 52], [1918, 200], [1895, 585], [1870, 585], [1880, 215]], -0.40, 0.0, shroud, 0.008);   // the solid tail corner behind the silver
  fans.forEach(u => { const s = new THREE.Shape(), [x, y] = FACE.p([u, 362]); s.absarc(x, y, 0.449, 0, Math.PI * 2); s.holes.push(bore(u, 270)); b.add(extrude(s, 0.028, 0.008, 64), gloss, FACE.lift(0.016)); const w = new THREE.CylinderGeometry(0.434, 0.434, 0.1, 72, 1, true).rotateX(Math.PI / 2); w.scale(-1, 1, 1); { const n = w.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); } b.add(w, gloss, FACE.lift(-0.03).multiply(matrix([x, y, 0]))); });
  const R = 288;
  on(FACE, [[122, 366], [160, 380], ...arc(445, 362, R, 172, 46, 30), [668, 556], [1000, 672], [320, 672], [122, 534]], 0.026, 0.044, silver, 0.007);                                     // lower-left silver sweep
  on(FACE, [[760, 31], [1500, 31], [1808, 34], [1916, 200], [1812, 190], ...arc(1598, 362, R, -39, -134, 30), [1372, 160], [1160, 120]], 0.026, 0.044, silver, 0.006);   // upper-right silver sweep, meeting the edge at a crisp fold
  on(FACE, [[455, 47], [560, 48], [830, 200], [772, 232], [735, 215]], 0.026, 0.052, gloss, 0.010); on(FACE, [[650, 48], [752, 48], [880, 92], [838, 130]], 0.026, 0.040, brushed, 0.006); on(FACE, [[1168, 128], [1360, 163], [1296, 236], [1270, 205]], 0.026, 0.042, brushed, 0.007);
  on(FACE, [[690, 512], [775, 520], [838, 590], [710, 556]], 0.026, 0.040, brushed, 0.006); on(FACE, [[1210, 566], [1262, 500], [1385, 556], [1490, 612], [1470, 622]], 0.026, 0.046, gloss, 0.009); on(FACE, [[1540, 646], [1700, 632], [1800, 580], [1890, 640], [1862, 668]], 0.026, 0.042, brushed, 0.007); on(FACE, [[1040, 662], [1450, 640], [1500, 668], [1060, 670]], 0.026, 0.036, brushed, 0.004);
  // moulded sides, and the tail with its gloss badge
  b.box(0.33, 0.03, 0.98, shroud, -0.225, -l + 0.03, 0.66); b.box(0.33, l * 2 - 0.1, 0.03, shroud, -0.225, 0, 0.19); b.box(0.075, 0.012, 0.62, gloss, -0.27, -l + 0.012, 0.5, 0.003);

  // the edge that faces the front glass
  on(EDGE, [[98, 712], [120, 712], [150, 818], [700, 822], [870, 802], [1122, 768], [1126, 700], [1466, 696], [1448, 929], [98, 929]], -0.05, 0.0, shroud, 0.008);
  on(EDGE, [[585, 930], [683, 856], [1060, 820], [1079, 808], [1370, 860], [1438, 930]], -0.004, 0.024, silver, 0.007); on(EDGE, [[700, 918], [1094, 832], [1330, 882], [1318, 912], [1200, 920]], 0.018, 0.030, silver, 0.006);
  { const p = [EDGE.at(1354, 868, 0.026), EDGE.at(1322, 916, 0.031), EDGE.at(1440, 926, 0.012)], f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap(q => q.toArray()), 3)); f.computeVertexNormals(); b.add(f, silver); }   // the tail facet that catches the light
  on(EDGE, [[1108, 804], [1118, 798], [1400, 858], [1374, 858]], -0.004, 0.018, gloss, 0.004); on(EDGE, [[356, 929], [412, 910], [440, 929]], -0.004, 0.010, gloss, 0.003); on(EDGE, [[1424, 706], [1462, 706], [1446, 922], [1380, 856], [1420, 760]], -0.004, 0.022, brushed, 0.008);
  const word = (F, u, v, w, h, z, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w / F.k, h / F.k), mat); m.applyMatrix4(F.place(u, v, z)); g.add(m); return m; };
  const ink = (map, extra = {}) => lit({ color: 0xffffff, map, transparent: true, depthWrite: false, roughness: 0.42, polygonOffset: true, polygonOffsetFactor: -2, bake: { skip: true }, ...extra });
  const GB = c => T.canvasTex(1024, 152, q => { q.fillStyle = c; q.font = '900 150px "Inter Variable", Inter, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.letterSpacing = '4px'; q.fillText('GIGABYTE', 512, 82, 1010); });
  word(EDGE, 295.5, 883, 365, 40, 0.0015, ink(T.squareTex('GEFORCE RTX', 1460, 160, '#a9afba', { lw: 1.15 })));
  const logo = ink(GB('#5f6178'), { emissive: 0x000000 }); logo.emissiveMap = GB('#ffffff'); word(EDGE, 1012, 889, 222, 33, 0.0315, logo);
  const strip = lit({ color: 0xdfe2e8, roughness: 0.35, emissive: 0x000000, bake: { a: 0.5, e: 1.3 } }), bar = new THREE.Mesh(new THREE.BoxGeometry(284 / 478, 0.014, 0.018), strip); bar.applyMatrix4(EDGE.place(1004, 920, 0.022)); g.add(bar);

  // backplate: folded aluminium, one flow-through opening with slanted cells below it, prints, inserts and sunk screws
  const slant = (u, v, w, h, s) => BACK.hole(s > 0 ? [[u, v], [u + w - s, v], [u + w, v + h], [u + s, v + h]] : [[u - s, v], [u + w, v], [u + w + s, v + h], [u, v + h]]), slot = (u, v, w, h) => BACK.hole([[u, v], [u + w - 8, v], [u + w, v + 8], [u + w, v + h], [u, v + h]]);
  const win = [BACK.hole([[1152, 235], [1364, 235], [1364, 368], [1152, 368]])]; for (let c = 0; c < 3; c++) { win.push(slant(1152 + c * 71, 205, 70, 21, 17)); for (let r = 0; r < 4; r++) win.push(slant(1152 + c * 71, 378 + r * 32, 70, 22, r % 2 ? 17 : -17)); }
  win.push(slot(1385, 258, 22, 118), slot(1385, 392, 22, 50), slot(1416, 254, 22, 124), slot(1416, 392, 22, 108), slot(1416, 516, 22, 78)); [[1200, 549], [1325, 549]].forEach(q => win.push(circle(...BACK.p(q), 0.012)));
  on(BACK, [[97, 186], [1430, 186], [1464, 215], [1464, 615], [1435, 649], [1360, 649], [1360, 590], [1300, 590], [1300, 624], [1228, 624], [1228, 590], [1170, 590], [1170, 624], [1115, 649], [772, 649], [735, 626], [174, 625], [97, 550]], 0, 0.022, plate, 0.005, win);
  on(BACK, [[97, 238], [150, 262], [734, 624], [666, 624]], 0.018, 0.030, plate, 0.005); on(BACK, [[1080, 207], [1130, 262], [1130, 512], [1080, 565], [1076, 560], [1122, 508], [1122, 266], [1076, 212]], 0.018, 0.032, gloss, 0.003);
  word(BACK, 478.5, 224, 387, 42, 0.0235, ink(T.squareTex('GEFORCE RTX', 1460, 160, '#45464d', { lw: 1.15 }))); word(BACK, 828, 405, 420, 62, 0.0235, ink(GB('#c4c9d2'))); word(BACK, 290, 312, 372, 248, 0.0235, ink(T.shards())); word(BACK, 1317, 505, 95, 9, 0.0235, ink(T.squareTex('SCREEN COOLING', 760, 72, '#c4c9d2')));
  word(BACK, 905, 628, 150, 30, 0.0238, ink(T.label(600, 120, { head: 'GV-N3070GAMING OC-8GD', lines: ['SN 2039XXXXXXXX   REV 1.0   MADE IN TAIWAN'] })));
  const well = (u, v, r) => { b.add(new THREE.CylinderGeometry(r * 1.45, r * 1.45, 0.004, 32).rotateX(Math.PI / 2), M.black, BACK.place(u, v, 0.023)); b.add(new THREE.CylinderGeometry(r, r, 0.004, 28).rotateX(Math.PI / 2), M.screw, BACK.place(u, v, 0.0245)); b.add(screwGeo.cross, M.rubber, BACK.place(u, v, 0.0055, u).scale(V(r * 28, r * 28, 1))); };
  [[380, 278], [718, 278], [380, 508], [718, 508]].forEach(([u, v]) => well(u, v, 0.033)); [[251, 230], [251, 585], [1394, 220], [1394, 468]].forEach(([u, v]) => well(u, v, 0.023)); [[175, 443], [1024, 257], [940, 522], [1262, 529], [1262, 601]].forEach(([u, v]) => { b.add(new THREE.CylinderGeometry(0.021, 0.021, 0.004, 24).rotateX(Math.PI / 2), M.screw, BACK.place(u, v, 0.0235)); b.add(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 16).rotateX(Math.PI / 2), M.rubber, BACK.place(u, v, 0.0245)); });

  // bracket: dark nickel honeycomb with its four ports (DP, HDMI, DP, HDMI from the front inward), up in the expansion bay
  b.box(0.4, 0.016, 1.2, M.darkNickel, -0.17, l + 0.014, 0.58, 0.004); [0.9, 0.68, 0.46, 0.24].forEach((z, i) => { b.box(0.056, 0.022, i % 2 ? 0.156 : 0.176, M.gold, -0.03, l + 0.016, z, 0.004); b.box(0.046, 0.03, i % 2 ? 0.146 : 0.166, M.rubber, -0.03, l + 0.014, z, 0.004); });
  { const h = new THREE.CylinderGeometry(0.036, 0.036, 0.02, 6); for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) b.add(h, M.rubber, [-0.11 - r * 0.064, l + 0.0155, 0.12 + c * 0.074 + (r % 2) * 0.037]); }

  // power: two flat ribbons loop toward the glass and sweep down across the card's tail to a pair of inline plugs, then on through the floor
  const strand = (pts, n, r, pitch, mat = M.cable) => { for (let i = 0; i < n; i++) { const k = (i - (n - 1) / 2) * pitch; b.add(tube(pts.map(([p, w]) => [p[0] + w[0] * k, p[1] + w[1] * k, p[2] + w[2] * k]), r, 56, 8), mat); } };
  const plug = (x, y, z, rz) => { b.box(0.24, 0.13, 0.1, M.rubber, x, y, z, 0.012, [0, 0, rz]); b.box(0.22, 0.1, 0.085, M.cable, x - Math.sin(rz) * -0.1, y - 0.1, z, 0.012, [0, 0, rz]); b.box(0.06, 0.09, 0.02, M.rubber, x, y, z + 0.056, 0.006, [0, 0, rz]); };
  const floor = FLOOR - GPU.y, hole = [FLOOR_CUT.x[0] - GPU.x, FLOOR_CUT.z - BZ];
  [[1198, 0.15, [-0.343, -1.52, 1.0], -0.25], [1328, 0.2, [-0.043, -1.575, 1.02], -0.12]].forEach(([u, w, [px, py, pz], tilt], c) => {
    const p = EDGE.at(u, 727); b.box(0.12, w + 0.03, 0.08, M.rubber, p.x, p.y, Hc - 0.035); if (!cables) return; b.box(0.092, w - 0.01, 0.13, M.rubber, p.x, p.y, Hc + 0.06);
    strand([[[p.x, p.y, Hc + 0.12], [0, -1, 0]], [[p.x + 0.015, p.y - 0.02, Hc + 0.26], [0, -1, 0]], [[p.x - 0.03, p.y - 0.17, Hc + 0.36 - c * 0.05], [0.35, -0.85, 0.2]], [[(p.x + px) / 2, (p.y + py) / 2 - 0.04, Hc + 0.26 - c * 0.06], [0.75, -0.6, 0]], [[px + 0.03, py + 0.17, pz + 0.24], [0.95, -0.2, 0]], [[px, py + 0.05, pz], [1, tilt, 0]]], 8, 0.0115, 0.0245);
    plug(px, py, pz, tilt);
    strand([[[px, py - 0.13, pz], [1, tilt, 0]], [[px - 0.05, Math.max(py - 0.22, floor + 0.09), pz - 0.1], [0.9, 0, 0.4]], [[(px + hole[0]) / 2, floor + 0.07 + c * 0.03, (pz + hole[1]) / 2 + 0.06], [0.8, 0, 0.6]], [[hole[0] + 0.08 - c * 0.05, floor + 0.04 + c * 0.02, hole[1] + 0.09], [0.95, 0, 0.3]], [[hole[0] - 0.02 - c * 0.08, floor - 0.05, hole[1]], [1, 0, 0]], [[hole[0] - 0.05 - c * 0.08, floor - 0.26, hole[1] - 0.03], [1, 0, 0]]], 12, 0.0135, 0.0275);
  });
  if (cables) { b.add(tube([[0.05, -1.25, Hc + 0.03], [0.1, -1.36, Hc + 0.08], [0.09, -1.5, Hc + 0.02], [0.04, -1.56, Hc - 0.06]], 0.0095, 24, 7), M.cable); b.box(0.045, 0.07, 0.03, M.rubber, 0.035, -1.6, Hc - 0.07, 0.006, [0.3, 0, 0.3]); }
  b.build(g, 'gpu'); return { root: g, logo, strip };
}
