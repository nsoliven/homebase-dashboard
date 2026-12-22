// MSI MAG X870E Tomahawk WiFi with two Corsair Vengeance RGB sticks. Every part sits where it does in a straight-on photo of
// the board: coordinates below are pixels in that photo. In the case the board is turned a quarter clockwise, so the photo's
// left edge (rear I/O) faces up and its top edge faces right.
import * as THREE from 'three';
import { MB, BZ, RAM_Y, RAM_X } from '../layout.js';
import { Batch, V, extrude, instances, poly, screwGeo, trace, tube } from '../geometry.js';
import { lit } from '../light-volume.js';
import * as T from '../textures.js';

const [U0, V0, UW, VH] = T.BOARD_PX, K = UW / (MB.y1 - MB.y0);
export function buildBoard(M, scene) {
  const root = new THREE.Group(), b = new Batch(); root.name = 'board'; scene.add(root);
  const F = trace({ origin: [MB.x1, MB.y1, BZ], o: [U0, V0], k: K, X: [0, -1, 0], Y: [1, 0, 0] }), keep = [];
  const slab = (pts, z0, z1, mat, bevel = 0.012) => { const us = pts.map(p => p[0]), vs = pts.map(p => p[1]); keep.push([Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)]); b.add(extrude(F.shape(pts), z1 - z0, bevel), mat, F.lift(z0)); };
  const rect = (u0, v0, u1, v1) => [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
  const box = (u0, v0, u1, v1, z0, z1, mat, r = 0.008) => slab(rect(u0, v0, u1, v1), z0, z1, mat, r);
  const cylAt = (u, v, r, z0, z1, mat, seg = 24) => b.add(new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(Math.PI / 2), mat, F.place(u, v, (z0 + z1) / 2));
  const face = (tex, u0, v0, u1, v1, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry((u1 - u0) / K, (v1 - v0) / K), lit({ map: tex, transparent: true, depthWrite: false, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, bake: { skip: true } })); m.applyMatrix4(F.place((u0 + u1) / 2, (v0 + v1) / 2, z + 0.0015)); root.add(m); };
  const screw = (u, v, z, s = 1, turn = 0) => { b.add(screwGeo.head, M.screw, F.place(u, v, z, turn).scale(V(s, s, s))); b.add(screwGeo.cross, M.rubber, F.place(u, v, z, turn).scale(V(s, s, s))); };

  b.box(MB.x1 - MB.x0, MB.y1 - MB.y0, 0.015, M.cable, (MB.x0 + MB.x1) / 2, (MB.y0 + MB.y1) / 2, BZ - 0.009, 0);
  b.add(new THREE.PlaneGeometry(UW / K, VH / K), M.pcb, F.place(U0 + UW / 2, V0 + VH / 2, 0));

  // rear I/O cover and the VRM heatsink it extends over
  slab([[405, 575], [500, 575], [565, 522], [565, 118], [462, 38], [405, 38]], 0.03, 0.42, M.satin, 0.022); slab([[402, 577], [410, 577], [410, 36], [402, 36]], 0, 0.45, M.alu, 0.006);
  slab([[552, 524], [630, 520], [630, 150], [552, 112]], 0.05, 0.4165, M.satin, 0.02); slab([[618, 516], [661, 520], [661, 178], [640, 146], [618, 146]], 0.05, 0.28, M.satin, 0.018);
  for (let i = 0; i < 5; i++) box(660, 160, 664 + i * 0.4, 518, 0.07 + i * 0.042, 0.088 + i * 0.042, M.satin, 0.003);
  // half-round ribs, the board's signature: [from, to] in photo pixels, along u or v, sitting on a face at height z
  const rib = (u0, v0, u1, v1, z, h = 0.05) => { const du = (u1 - u0) / K, dv = (v1 - v0) / K, alongU = du > dv, L = Math.max(du, dv), R = Math.min(du, dv) / 2; const c = new THREE.CylinderGeometry(R, R, L - 0.012, 40, 1, false, 0, Math.PI).rotateY(-Math.PI / 2).rotateZ(alongU ? Math.PI / 2 : 0).scale(1, 1, h / R); b.add(c, M.satin, F.place((u0 + u1) / 2, (v0 + v1) / 2, z)); };
  rib(408, 60, 449, 573, 0.405, 0.075); box(450, 52, 458, 573, 0.40, 0.4215, M.rubber, 0.002);
  face(T.boardPrints.io(), 405, 38, 660, 575, 0.42); [[470, 70, 0.42], [638, 232, 0.28], [638, 462, 0.28]].forEach(([u, v, z]) => { cylAt(u, v, 0.022, z - 0.02, z + 0.004, M.rubber); cylAt(u, v, 0.013, z, z + 0.006, M.gunLight, 6); });
  slab([[645, 166], [962, 166], [962, 108], [682, 108], [680, 122], [618, 122], [618, 140]], 0.05, 0.30, M.satin, 0.018); slab([[680, 112], [962, 112], [912, 60], [680, 60]], 0.04, 0.37, M.satin, 0.02); rib(620, 114, 960, 140, 0.29, 0.045); face(T.boardPrints.top(), 680, 60, 960, 112, 0.37);
  for (let i = 0; i < 5; i++) box(645, 165, 962, 169 + i * 0.4, 0.07 + i * 0.045, 0.09 + i * 0.045, M.satin, 0.003); [[730, 122], [895, 122]].forEach(([u, v]) => { cylAt(u, v, 0.022, 0.28, 0.304, M.rubber); });

  // M.2 covers, chipset and the armoured slot
  box(498, 558, 945, 629, 0.02, 0.13, M.satin, 0.01); rib(498, 559, 945, 584, 0.125, 0.055); face(T.boardPrints.m2(), 498, 586, 945, 628, 0.13);
  box(630, 685, 945, 835, 0.02, 0.07, M.satin, 0.008); rib(630, 686, 945, 711, 0.066, 0.03); rib(630, 808, 945, 834, 0.066, 0.03); face(T.boardPrints.m23(), 630, 685, 945, 835, 0.07); [[652, 722], [912, 720], [652, 802], [912, 800]].forEach(([u, v], i) => { b.add(screwGeo.head, M.black, F.place(u, v, 0.066, i).scale(V(0.8, 0.8, 0.8))); b.add(screwGeo.cross, M.rubber, F.place(u, v, 0.066, i).scale(V(0.8, 0.8, 0.8))); });
  box(592, 885, 945, 958, 0.02, 0.09, M.satin, 0.01); rib(592, 931, 945, 956, 0.086, 0.035); face(T.boardPrints.m4(), 592, 885, 945, 930, 0.09); box(945, 638, 1160, 712, 0.02, 0.115, M.satin, 0.02); box(945, 713, 1160, 880, 0.02, 0.125, M.satin, 0.012); box(945, 881, 1160, 955, 0.02, 0.115, M.satin, 0.02); rib(946, 640, 986, 953, 0.12, 0.028); rib(1138, 640, 1159, 953, 0.12, 0.024); face(T.boardPrints.chipset(), 945, 638, 1160, 955, 0.126); 
  const pins = [], dimm = [], slot = (v0, v1, mat) => { const s = F.shape(rect(565, v0, 862, v1)); s.holes.push(F.hole([[573, v0 + 8], [608, v0 + 8], [608, v1 - 8], [573, v1 - 8]]), F.hole([[614, v0 + 8], [856, v0 + 8], [856, v1 - 8], [614, v1 - 8]])); keep.push([565, v0, 862, v1]); b.add(extrude(s, 0.112, 0.006), mat, F.lift(0)); box(570, v0 + 4, 858, v1 - 4, 0, 0.045, M.rubber, 0); const m = (v0 + v1) / 2; for (let i = 0; i < 82; i++) { const u = i < 11 ? 575.5 + i * 3.1 : 617 + (i - 11) * 3.33; pins.push(F.place(u, m - 4.6, 0.074), F.place(u, m + 4.6, 0.074)); } };
  slot(644, 671, M.nickel); slot(841, 869, M.rubber); slot(971, 1001, M.rubber); box(868, 645, 912, 672, 0, 0.10, M.black); box(886, 636, 902, 676, 0.05, 0.13, M.sleeve); [[840, 870], [971, 1002]].forEach(([a, c]) => box(854, a, 874, c, 0, 0.15, M.black));

  // socket: steel load plate, black cooler brackets and the lever (the pump covers most of it)
  box(757, 262, 935, 486, 0, 0.05, M.nickel, 0.012); box(775, 292, 917, 452, 0.04, 0.075, M.black); b.add(tube([F.at(944, 278, 0.09), F.at(941, 300, 0.05), F.at(941, 470, 0.05), F.at(925, 484, 0.05)], 0.011, 30, 8), M.nickel);
  [[228, 1], [507, -1]].forEach(([v, s]) => { const pts = [[748, v - 14], [775, v - 14], [815, v + s * 2 - 8], [875, v + s * 2 - 8], [915, v - 14], [944, v - 14], [944, v + 14], [915, v + 14], [875, v + s * 2 + 10], [815, v + s * 2 + 10], [775, v + 14], [748, v + 14]].reverse(); slab(pts, 0.05, 0.12, M.gloss, 0.018); [762, 930].forEach((u, i) => screw(u, v, 0.115, 1.15, i + s)); const mv = v - s * 17; box(827, mv - 25, 865, mv + 25, 0.12, 0.2, M.alu, 0.014); cylAt(846, mv, 0.045, 0.2, 0.27, M.alu, 32); screw(846, mv, 0.268, 1.2, s); });

  // DIMM slots with their contact rows; Corsair sticks in the second and fourth
  [1027, 1055, 1083, 1111].forEach(u => { box(u - 9, 172, u - 3.4, 578, 0, 0.09, M.rubber, 0.004); box(u + 3.4, 172, u + 9, 578, 0, 0.09, M.rubber, 0.004); box(u - 4, 172, u + 4, 578, 0, 0.03, M.rubber, 0); box(u - 4, 372, u + 4, 377, 0.02, 0.088, M.rubber, 0); for (let i = 0; i < 144; i++) { const v = 178 + i * 2.745; if (v > 370 && v < 379) continue; dimm.push(F.place(u - 2.9, v, 0.058), F.place(u + 2.9, v, 0.058)); } box(u - 11, 146, u + 11, 178, 0, 0.15, M.black); box(u - 11, 574, u + 11, 596, 0, 0.13, M.black); });
  instances(new THREE.BoxGeometry(0.0042, 0.006, 0.066), M.gold, pins, root); instances(new THREE.BoxGeometry(0.005, 0.0042, 0.056), M.gold, dimm, root);
  const rgb = memory(M, root, b);

  const chipTop = lit({ color: 0xffffff, map: T.chipSheet(), roughness: 0.42, bake: { a: 0.03 } });
  // polymer capacitors, chokes, headers, ports along the edges
  const caps = []; for (let i = 0; i < 10; i++) caps.push([737 + [0, 27, 53, 79, 105, 131, 157, 187, 211, 235][i], 183]); [[985, 160], [1136, 162]].forEach(c => caps.push(c)); [222, 257, 290, 322, 353, 450, 473].forEach(v => caps.push([693, v])); [[1147, 366], [1149, 392], [617, 686], [784, 1028], [862, 1028], [1163, 968]].forEach(c => caps.push(c));
  caps.forEach(([u, v]) => { cylAt(u, v, 0.031, 0.008, 0.07, M.alu, 22); b.box(0.068, 0.068, 0.01, M.rubber, ...F.at(u, v, 0.005).toArray(), 0.003); keep.push([u - 11, v - 11, u + 11, v + 11]); });
  const top = new THREE.CircleGeometry(0.029, 24), tm = lit({ map: T.capTop(), roughness: 0.4, metalness: 0.15 }); instances(top, tm, caps.map(([u, v]) => F.place(u, v, 0.0712)), root);
  [[452, 810], [470, 810], [452, 833], [470, 832], [450, 885]].forEach(([u, v], i) => { cylAt(u, v, i % 2 ? 0.034 : 0.026, 0, 0.08, M.gold); cylAt(u, v, i % 2 ? 0.028 : 0.02, 0.079, 0.082, M.alu); keep.push([u - 12, v - 12, u + 12, v + 12]); });
  const chokeTop = lit({ color: 0xffffff, map: T.choke(), roughness: 0.6, bake: { a: 0.2 } });
  [[985, 573], [1018, 624], [1056, 617], [972, 628]].forEach(([u, v]) => { b.box(0.075, 0.07, 0.05, M.taupe, ...F.at(u, v, 0.03).toArray(), 0.008); b.add(new THREE.PlaneGeometry(0.056, 0.056), chokeTop, F.place(u, v, 0.0556)); keep.push([u - 14, v - 14, u + 14, v + 14]); });
  [[478, 675, 15], [500, 747, 10], [543, 716, 10], [487, 872, 13], [520, 950, 10], [1140, 185, 9], [1158, 210, 7], [1155, 245, 7], [985, 118, 8], [1118, 130, 8], [1040, 130, 7], [1080, 130, 7], [700, 520, 9], [772, 545, 7], [905, 505, 6], [1100, 1010, 7], [990, 985, 8]].forEach(([u, v, s], i) => { box(u - s, v - s, u + s, v + s, 0.002, 0.024, M.gloss, 0.004); const top = new THREE.PlaneGeometry(s * 1.86 / K, s * 1.86 / K), q = top.attributes.uv; for (let k = 0; k < 4; k++) q.setXY(k, (i % 4 + q.getX(k)) / 4, 1 - ((i >> 2) % 4 + 1 - q.getY(k)) / 4); b.add(top, chipTop, F.place(u, v, 0.0246)); for (let k = -3; k < 4; k++) { box(u - s - 2, v + k * s * 0.26 - 0.6, u + s + 2, v + k * s * 0.26 + 0.6, 0.002, 0.007, M.alu, 0); } });
  // pin headers: rows × n, with the locking tab fan headers have. JARGB headers leave one pin out.
  const header = (u0, v0, u1, v1, n, { rows = 2, mat = M.rubber, h = 0.03, tab = false, skip = -1 } = {}) => { box(u0, v0, u1, v1, 0, h, mat, 0.003); const along = u1 - u0 > v1 - v0; for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) { if (i === skip && r === 0) continue; const f = (i + 0.5) / n, g = rows === 1 ? 0.5 : 0.3 + r * 0.4; b.box(0.0062, 0.0062, 0.085, M.alu, ...F.at(u0 + (u1 - u0) * (along ? f : g), v0 + (v1 - v0) * (along ? g : f), 0.045).toArray(), 0); } if (tab) along ? box(u0 + (u1 - u0) * 0.2, v1 - 3, u0 + (u1 - u0) * 0.75, v1, h, 0.095, mat, 0.003) : box(u0, v0 + (v1 - v0) * 0.2, u0 + 3, v0 + (v1 - v0) * 0.75, h, 0.095, mat, 0.003); };
  const fan = { rows: 1, tab: true }, argb = { rows: 1, mat: M.sleeve, skip: 2, tab: true };
  header(1027, 104, 1058, 116, 4, fan); header(1070, 104, 1101, 116, 4, { ...fan, mat: M.sleeve }); header(1113, 104, 1145, 116, 4, fan); header(1168, 132, 1186, 152, 2); header(1173, 160, 1185, 191, 4, fan); header(1175, 196, 1187, 230, 4, argb); header(1174, 482, 1190, 526, 5); header(612, 528, 655, 544, 6);
  [[486, 5, {}], [542, 4, { rows: 1 }], [590, 4, argb], [642, 3, {}], [670, 4, {}], [804, 5, {}], [880, 5, {}], [940, 4, fan], [1000, 4, fan], [1048, 4, fan], [1092, 4, argb], [1155, 5, {}]].forEach(([u, n, o]) => header(u, 1020, u + n * 8, 1034, n, o));
  // front-panel leads plugged in along the bottom edge
  [[895, 4], [676, 2]].forEach(([u, n]) => { b.box(0.1, 0.05, 0.1, M.sleeve, ...F.at(u, 1027, 0.1).toArray(), 0.006); for (let i = 0; i < n; i++) { const p = F.at(u - 9 + i * 6, 1027, 0.14); b.add(tube([p, [p.x - 0.03, p.y - 0.01, p.z + 0.08], [p.x - 0.16, p.y - 0.06, p.z + 0.04], [MB.x0 - 0.06, p.y - 0.2, BZ + 0.05], [MB.x0 - 0.02, p.y - 0.42, BZ - 0.12]], 0.0095, 28, 7), M.sleeve); } });
  [[562, 617], [621, 677]].forEach(([a, c]) => { box(a, 88, c, 119, 0, 0.13, M.rubber); eps(b, M, F, a, c); }); box(712, 1016, 772, 1053, 0, 0.13, M.greyPlug, 0.005); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) b.box(0.04, 0.04, 0.006, M.rubber, ...F.at(720 + i * 14.6, 1026 + j * 16, 0.129).toArray(), 0);
  box(1171, 304, 1201, 471, 0, 0.13, M.rubber); atx(b, M, F);
  [[690, 746], [747, 803]].forEach(([a, c]) => { box(1168, a, 1214, c, 0, 0.13, M.black); [0.3, 0.7].forEach(f => box(1206, a + (c - a) * f - 9, 1216, a + (c - a) * f + 9, 0.03, 0.10, M.rubber)); }); [[805, 884], [888, 968]].forEach(([a, c]) => box(1172, a, 1214, c, 0, 0.12, M.black)); box(1172, 644, 1206, 682, 0, 0.07, M.nickel); box(1131, 562, 1170, 642, 0, 0.12, M.black); cylAt(1155, 596, 0.045, 0.11, 0.17, M.black);
  [[547, 113], [1173, 110], [472, 598], [955, 597], [1180, 597], [467, 992], [957, 992], [1187, 992]].forEach(([u, v], i) => { keep.push([u - 12, v - 12, u + 12, v + 12]); cylAt(u, v, 0.034, 0, 0.004, M.alu); screw(u, v, 0.002, 1, i); });
  // bare on the real board: the memory traces, the strip by the 24-pin, the lettering
  keep.push([945, 196, 1014, 560], [1124, 310, 1168, 555], [700, 215, 757, 440], [708, 525, 778, 548], [1130, 265, 1145, 320], [470, 630, 512, 652], [440, 685, 640, 708], [440, 806, 640, 830], [450, 780, 612, 797], [986, 474, 1008, 494]);

  scatter(M, F, root, keep); b.build(root, 'board');
  return { root, rgb, debug: debugLed(root, F) };
}

/* the hundreds of tiny ceramic capacitors and resistors, in short rows, wherever nothing bigger sits */
function scatter(M, F, root, keep) {
  const free = (u, v) => u > 444 && u < 1196 && v > 99 && v < 1038 && !keep.some(([a, b, c, d]) => u > a - 3 && u < c + 3 && v > b - 3 && v < d + 3), kinds = [[], []];
  for (let i = 0; i < 9000 && kinds[0].length + kinds[1].length < 1500; i++) { const u = U0 + T.rnd() * UW, v = V0 + T.rnd() * VH, n = 1 + (T.rnd() * 5 | 0), turn = T.rnd() < 0.5, k = T.rnd() < 0.6 ? 0 : 1, s = 0.7 + T.rnd() * 0.7; for (let j = 0; j < n; j++) { const a = u + (turn ? j * 6 : 0), c = v + (turn ? 0 : j * 6); if (free(a, c)) kinds[k].push(F.place(a, c, 0.004 * s, turn ? Math.PI / 2 : 0).scale(V(s, s, s))); } }
  kinds.forEach((at, k) => { const s = new Batch(), g = new THREE.Group(); s.box(0.013, 0.013, k ? 0.006 : 0.011, k ? M.rubber : M.ceramic, 0, 0, 0.002, 0).box(0.006, 0.013, k ? 0.0065 : 0.0115, M.alu, -0.009, 0, 0.002, 0).box(0.006, 0.013, k ? 0.0065 : 0.0115, M.alu, 0.009, 0, 0.002, 0); s.build(g); g.children.forEach(m => instances(m.geometry, m.material, at, root)); });
}

/* Corsair Vengeance RGB DDR5, 137 × 45 × 7 mm: one unbroken light bar that slopes away at both ends over folded black spreaders */
function memory(M, root, b) {
  const rgb = [], cx = RAM_X, Z = BZ, plateSide = lit({ color: 0xffffff, map: T.ramSide(true), roughness: 0.42, metalness: 0.4, bake: { a: 0.04 } }), labelSide = lit({ color: 0xffffff, map: T.ramSide(false), roughness: 0.45, metalness: 0.3, bake: { a: 0.04 } }), sail = lit({ map: T.sails(), transparent: true, depthWrite: false, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, bake: { skip: true } });
  RAM_Y.forEach(y => {
    const side = poly([[-0.64, 0.07], [0.64, 0.07], [0.64, 0.315], [0.685, 0.33], [0.685, 0.42], [0.43, 0.438], [-0.43, 0.438], [-0.685, 0.42], [-0.685, 0.33], [-0.64, 0.315]]);
    [-1, 1].forEach(s => { b.add(extrude(side, 0.013, 0.004), M.satin, [cx, y + s * 0.0285 + 0.0065, Z], [Math.PI / 2, 0, 0]); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.27, 0.34), s < 0 ? plateSide : labelSide); f.position.set(cx, y + s * 0.0356, Z + 0.252); s < 0 ? f.rotation.set(Math.PI / 2, 0, 0) : f.rotation.set(-Math.PI / 2, 0, Math.PI); root.add(f); });
    b.box(1.31, 0.035, 0.36, M.cable, cx, y, Z + 0.24, 0);
    const led = lit({ color: 0xe4e6ea, roughness: 0.42, emissive: 0x000000, emissiveMap: T.leds(), trans: 0.3, bake: { a: 0.6, e: 1.5 } });
    const bar = new THREE.Mesh(extrude(poly([[-0.685, 0.405], [0.685, 0.405], [0.685, 0.424], [0.43, 0.484], [-0.43, 0.484], [-0.685, 0.424]]), 0.068, 0.012).rotateX(Math.PI / 2).translate(0, 0.034, 0), led), p = bar.geometry.attributes.position, u = bar.geometry.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 1.37 + 0.5, 0.5); bar.position.set(cx, y, Z); root.add(bar); rgb.push(led);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.036), sail); logo.position.set(cx, y, Z + 0.4848); root.add(logo);
  });
  return rgb;
}

/* 24-pin: the ribbon folds off the board's lower edge, narrows as it sweeps right, and drops through the tray */
function atx(b, M, F) {
  b.add(extrude(F.shape([[1173, 469], [1199, 469], [1199, 306], [1173, 306]]), 0.15, 0.008), M.cable, F.lift(0.11)); const right = F.at(1186, 312, 0).x;
  for (let i = 0; i < 12; i++) for (let r = 0; r < 2; r++) { const v = 314 + i * 13.4, o = r * 0.03, p = F.at(1180 + r * 13, v, 0), y = MB.y0, x = right - 0.01 - i * 0.0245; b.add(tube([[p.x, p.y, BZ + 0.24], [p.x, p.y - 0.01, BZ + 0.33 - o], [p.x + (x - p.x) * 0.2, y - 0.07, BZ + 0.35 - o], [p.x + (x - p.x) * 0.65, y - 0.2, BZ + 0.24 - o], [x, y - 0.36, BZ + 0.05 - o], [x + 0.01, y - 0.42, BZ - 0.18]], 0.0128, 30, 8), M.cable); }
  const h = F.at(1181, 213, 0.1); b.box(0.05, 0.09, 0.09, M.sleeve, h.x, h.y, BZ + 0.09, 0.008); for (let i = 0; i < 3; i++) b.add(tube([[h.x - 0.02 + i * 0.02, h.y, BZ + 0.13], [h.x + 0.06 + i * 0.012, h.y - 0.17, BZ + 0.22], [h.x + 0.13 + i * 0.012, h.y - 0.3, BZ + 0.16], [h.x + 0.08 + i * 0.01, h.y - 0.44, BZ - 0.02], [h.x - 0.04, 1.86, BZ - 0.16]], 0.0085, 34, 7), M.sleeve);
}
function eps(b, M, F, a, c) { for (let i = 0; i < 8; i++) { const p = F.at(a + 8 + (i % 4) * 13, 96 + (i >> 2) * 14, 0), o = (i >> 2) * 0.045; b.add(tube([[p.x, p.y, BZ + 0.1], [p.x + 0.01, p.y, BZ + 0.24 + o], [p.x + 0.14, p.y, BZ + 0.27 + o], [1.68 + o * 0.5, p.y - 0.1, BZ + 0.14], [1.72, p.y - 0.2, BZ - 0.05], [1.72, p.y - 0.26, BZ - 0.2]], 0.018, 24, 7), M.cable); } }

/* The board's two-digit debug display, which shows the CPU temperature once the machine is up */
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function debugLed(root, F) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 96; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(45 / K, 35 / K), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.applyMatrix4(F.place(1169, 290, 0.052)); m.userData.bakeSkip = true; root.add(m);
  const body = new THREE.Mesh(new THREE.BoxGeometry(46 / K, 36 / K, 0.05), lit({ color: 0x0b0c0e, roughness: 0.4 })); body.applyMatrix4(F.place(1169, 290, 0.025)); root.add(body);
  let last = null;
  return t => {
    const s = String(Math.max(0, Math.min(99, Math.round(t)))).padStart(2, '0'); if (s === last) return; last = s;
    g.fillStyle = '#08090b'; g.fillRect(0, 0, 128, 96); g.lineCap = 'round'; g.lineWidth = 9;
    [...s].forEach((d, i) => { const x = 24 + i * 52, y = 14, w = 28, h = 34, P = { a: [0, 0, w, 0], b: [w, 0, w, h], c: [w, h, w, h * 2], d: [0, h * 2, w, h * 2], e: [0, h, 0, h * 2], f: [0, 0, 0, h], g: [0, h, w, h] }; for (const k of 'abcdefg') { g.strokeStyle = SEG[d].includes(k) ? '#fff' : '#15171a'; g.beginPath(); g.moveTo(x + P[k][0], y + P[k][1]); g.lineTo(x + P[k][2], y + P[k][3]); g.stroke(); } });
    tex.needsUpdate = true;
  };
}
