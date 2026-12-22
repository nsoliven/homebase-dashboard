// Everything the case itself provides inside: motherboard tray, expansion slots, raised floor, power supply and the desk outside.
import * as THREE from 'three';
import { W, D, HB, FLOOR, FLOOR_CUT, VENT, BASE, MB, BZ, TRAY_Z, PSU, DESK_Y } from '../layout.js';
import { Batch, extrude, framed, grille, instances, matrix, rrPath, circle, screwGeo, tube } from '../geometry.js';
import { lit } from '../light-volume.js';
import * as T from '../textures.js';

const TH = THREE.Path;
export function buildInterior(M, scene) {
  const root = new THREE.Group(), b = new Batch(), screws = [], dark = []; root.name = 'interior'; scene.add(root);
  const screw = (x, y, z, rot = [0, 0, 0], s = 1, list = screws) => list.push([[x, y, z], rot, s]);

  // tray: painted steel with rubber-lined cable openings and tie-down cutouts, positions mapped from the empty case
  const x0 = -W / 2 + 0.1, x1 = W / 2 - 0.1, y0 = FLOOR - 0.02, y1 = HB - 0.02, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, tray = rrPath(x1 - x0, y1 - y0, 0.03, cx, cy);
  const grommets = [[-0.825, 1.855, 1.51, 0.34], [0.715, 1.86, 1.49, 0.34], [-1.675, 3.41, 0.3, 1.52]];
  grommets.forEach(([x, y, w, h]) => tray.holes.push(rrPath(w, h, 0.12, x, y, TH)));
  [[-1.495, 1.5], [-0.50, 1.5], [0.395, 1.5], [1.37, 1.5], [-1.79, 1.835], [-1.785, 2.5], [-1.80, 4.29], [1.66, 1.86]].forEach(([x, y]) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([p, q]) => tray.holes.push(rrPath(0.055, 0.055, 0.02, Math.max(x, x0 + 0.085) + p * 0.042, y + q * 0.042, TH))));
  [-0.98, 0.87].forEach(x => tray.holes.push(rrPath(0.54, 0.035, 0.017, x, 1.45, TH)));
  b.add(extrude(tray, 0.04, 0.006), M.steelWhite, [0, 0, TRAY_Z - 0.04]);
  grommets.forEach(([x, y, w, h]) => {   // rubber lip and the split membrane
    const lip = rrPath(w + 0.05, h + 0.05, 0.14, x, y); lip.holes.push(rrPath(w - 0.05, h - 0.05, 0.1, x, y, TH)); b.add(extrude(lip, 0.055, 0.012), M.rubber, [0, 0, TRAY_Z - 0.045]); b.box(w, h, 0.01, M.rubber, x, y, TRAY_Z - 0.03, 0);
    const n = Math.round(Math.max(w, h) / 0.09); for (let i = 1; i < n; i++) w > h ? b.box(0.006, h - 0.08, 0.004, M.black, x - w / 2 + i * w / n, y, TRAY_Z - 0.0235, 0) : b.box(w - 0.08, 0.006, 0.004, M.black, x, y - h / 2 + i * h / n, TRAY_Z - 0.0235, 0);
  });

  // expansion bay over the board: nine slot covers with thumbscrews under the white cover box
  const slots = 9, pitch = 0.2032, sx = -1.635, sy = 4.718, by = MB.y1 - 0.002, bx1 = 0.045, front = 0.19;
  b.box(bx1 - x0, HB - 4.80, 0.035, M.steelWhite, (x0 + bx1) / 2, (HB + 4.78) / 2, front, 0.01); b.box(0.035, HB - 4.80, front - TRAY_Z, M.steelWhite, bx1 - 0.017, (HB + 4.78) / 2, (front + TRAY_Z) / 2, 0.01); b.box(bx1 - x0, 0.03, front - TRAY_Z, M.steelWhite, (x0 + bx1) / 2, 4.795, (front + TRAY_Z) / 2, 0.008);
  for (let i = 0; i < slots; i++) {
    const x = sx + i * pitch, card = i === 6 || i === 7;
    if (!card) b.add(framed(0.17, 1.06, [[0, 0.1, 0.05, 0.5, 0.024]], 0.018, 0.004), M.black, [x, by, BZ + 0.56], [Math.PI / 2, 0, 0]);
    b.box(0.185, 0.02, 0.13, card ? M.darkNickel : M.black, x, by + 0.02, front + 0.03, 0.006); b.cyl(0.05, 0.065, M.gun, x, sy, front + 0.075, 'z', 28); for (let k = 0; k < 14; k++) { const q = k * Math.PI / 7; b.box(0.008, 0.008, 0.05, M.gun, x + Math.cos(q) * 0.05, sy + Math.sin(q) * 0.05, front + 0.075, 0, [0, 0, q]); } screw(x, sy, front + 0.104, [0, 0, i * 0.7], 1.35);
  }
  // the raised panel right of the bay, with its rows of small square holes and the shelf under it
  const pz = -0.43, pw = x1 - bx1, ph = HB - 4.71, panel = rrPath(pw, ph, 0.01, bx1 + pw / 2, 4.69 + ph / 2); for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) panel.holes.push(rrPath(0.04, 0.04, 0.004, bx1 + 0.22 + i * 0.09, 5.16 + r * 0.09, TH)); [5.28, 5.02].forEach(y => panel.holes.push(circle(0.13, y, 0.028)));
  b.add(extrude(panel, 0.03, 0.005), M.steelWhite, [0, 0, pz - 0.03]); b.box(pw, 0.03, pz - TRAY_Z, M.steelWhite, bx1 + pw / 2, 4.79, (pz + TRAY_Z) / 2, 0.006);

  // raised floor: two plates with vents over the bottom fans and a cable opening behind each, then a strip and the steep lip that carries the mark
  const z0 = -0.80, z1 = 1.59, fd = z1 - z0, zc = (z0 + z1) / 2, half = (x1 - x0) / 2 - 0.006;
  b.box(x1 - x0, 0.03, z0 - TRAY_Z, M.steelWhite, cx, FLOOR, (z0 + TRAY_Z) / 2, 0.004);
  [0, 1].forEach(i => {
    const px = (i ? 1 : -1) * (half / 2 + 0.005), vx = VENT.x[i], cut = FLOOR_CUT;
    b.add(framed(half, fd, [[vx - px, -(VENT.z - zc), VENT.w, VENT.h], [cut.x[i] - px, -(cut.z - zc), cut.w, cut.d, 0.03]], 0.03, 0.002, 0.008), M.steelWhite, [px, FLOOR, zc], [-Math.PI / 2, 0, 0]);
    const g = grille({ w: VENT.w, h: VENT.h, px: 0.159, py: 0.05, slot: [0.125, 0.026], t: 0.01, mat: M.steelWhite }); g.position.set(vx, FLOOR + 0.0095, VENT.z); g.rotation.x = -Math.PI / 2; root.add(g);
    const mx = i ? [0.40, 1.353] : [-1.44, -0.487]; for (const x of mx) for (const z of [-0.13, 0.31, 0.63]) { b.cyl(0.037, 0.012, M.rubber, x, FLOOR + 0.018, z, 'y', 24); b.cyl(0.016, 0.004, M.black, x, FLOOR + 0.0255, z, 'y', 16); }   // drive mounts, 95 mm apart
    [[vx - 0.64, -0.47], [vx + 0.64, -0.47], [vx - 0.64, 0.86], [vx + 0.64, 0.86]].forEach(([x, z]) => screw(x, FLOOR + 0.015, z, [-Math.PI / 2, 0, x], 0.75, dark));
  });
  b.box(x1 - x0, 0.03, 0.17, M.steelWhite, cx, FLOOR, 1.678, 0.006); [[-1.57, 1.555], [-0.32, 1.53], [0.276, 1.53], [1.52, 1.56]].forEach(([x, z]) => { b.cyl(0.042, 0.008, M.rubber, x, FLOOR + 0.017, z, 'y', 24); screw(x, FLOOR + 0.019, z, [-Math.PI / 2, 0, x], 0.9, dark); }); b.add(new THREE.TorusGeometry(0.036, 0.011, 10, 28), M.rubber, [-1.425, FLOOR + 0.018, 1.42], [Math.PI / 2, 0, 0]);
  const lipY = 1.02, lipZ = 1.955, run = lipZ - 1.76, drop = FLOOR - lipY, lean = Math.atan2(drop, run), lip = new THREE.Group(); lip.position.set(0, (FLOOR + lipY) / 2, (1.76 + lipZ) / 2); lip.rotation.x = lean; root.add(lip);
  const lipMat = lit({ color: M.steelWhite.color, roughness: 0.5, grain: 210, bias: 0.26, bake: { a: 0.72 } }), lb = new Batch();   // read its light from in front, clear of the dark basement behind it
  lb.box(x1 - x0, 0.03, Math.hypot(run, drop) + 0.012, lipMat, 0, 0, 0, 0.008); lb.build(lip);
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.56), new THREE.MeshBasicMaterial({ map: T.thermaltake(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); mark.rotation.x = -Math.PI / 2; mark.position.set(-0.02, 0.0165, 0.045); mark.userData.bakeSkip = true; lip.add(mark);

  power(M, b, screw); b.build(root, 'interior');
  instances(screwGeo.head, M.screw, screws.map(s => matrix(...s)), root); instances(screwGeo.cross, M.rubber, screws.map(s => matrix(...s)), root);
  instances(screwGeo.head, M.black, dark.map(s => matrix(...s)), root); instances(screwGeo.cross, M.rubber, dark.map(s => matrix(...s)), root);
  return root;
}

/* Thermaltake Toughpower GF3 850W in the basement, its fan facing up, with the cable bundles leaving toward the tray */
function power(M, b, screw) {
  const { x, y, z, w, h, d } = PSU, back = z - d / 2;
  b.box(w, h - 0.06, d, M.black, x, y, z, 0.02);
  const top = rrPath(w - 0.12, w - 0.12, 0.04); top.holes.push(circle(0, 0, 0.62)); b.add(extrude(top, 0.02, 0.004, 40), M.gun, [x, y + h / 2 - 0.035, z], [-Math.PI / 2, 0, 0]);
  for (let i = 1; i < 6; i++) b.add(new THREE.TorusGeometry(i * 0.11, 0.008, 6, 56), M.gun, [x, y + h / 2 - 0.02, z], [Math.PI / 2, 0, 0]);
  b.box(1.24, 0.012, 0.03, M.gun, x, y + h / 2 - 0.02, z, 0); b.box(0.03, 0.012, 1.24, M.gun, x, y + h / 2 - 0.02, z, 0);
  // rear face seen from behind the case: honeycomb, socket, switch
  const g = new THREE.CylinderGeometry(0.026, 0.026, 0.01, 6).rotateX(Math.PI / 2);
  for (let r = 0; r < 10; r++) for (let c = 0; c < 15; c++) b.add(g, M.rubber, [x - 0.62 + c * 0.066 + (r % 2) * 0.033, y - 0.3 + r * 0.062, back - 0.001]);
  b.box(0.27, 0.2, 0.03, M.rubber, x + 0.52, y + 0.12, back - 0.005); [-0.05, 0, 0.05].forEach((dx, i) => b.box(0.018, 0.05, 0.02, M.alu, x + 0.52 + dx, y + 0.12 + (i === 1 ? 0.03 : -0.01), back - 0.018, 0));
  b.box(0.15, 0.1, 0.03, M.gloss, x + 0.52, y - 0.14, back - 0.008); [[-0.69, -0.36], [0.69, -0.36], [-0.69, 0.33], [0.1, 0.33]].forEach(([dx, dy]) => screw(x + dx, y + dy, back - 0.004, [0, Math.PI, dx]));
  const front = z + d / 2; for (let i = 0; i < 6; i++) b.box(0.2, 0.11, 0.05, M.rubber, x - 0.55 + i * 0.22, y + 0.12, front + 0.01, 0.01);
  for (let c = 0; c < 4; c++) for (let i = 0; i < 9; i++) {   // flat ribbed ribbons, seen through the left glass under the floor
    const k = (i - 4) * 0.026, o = c * 0.07; b.add(tube([[x - 0.45 + c * 0.24 + k, y + 0.12, front + 0.03], [x - 0.5 + c * 0.16 + k, y + 0.05 - o * 0.6, front + 0.3 + o], [-1.45 + c * 0.05, y - 0.02 + o + k * 0.6, front + 0.34 + o - k], [-1.70 + c * 0.03, y + 0.12 + o * 0.6 + k * 0.5, 0.1 + o - k], [-1.70 + c * 0.05, y + 0.26 + o * 0.5 + k * 0.4, -0.45 + k], [-1.5 + c * 0.08, FLOOR - 0.24 + k * 0.4, -0.66 + k * 0.4], [FLOOR_CUT.x[0] - 0.2 + c * 0.1 + k, FLOOR - 0.14, FLOOR_CUT.z + 0.02], [FLOOR_CUT.x[0] - 0.1 + c * 0.1 + k, FLOOR - 0.16, TRAY_Z - 0.3]], 0.0135, 64, 6), M.cable);
  }
  b.box(W - 0.3, 0.006, 1.5, M.gun, 0, 0.045, 1.1, 0); b.box(0.16, 0.36, 0.03, M.steelWhite, -W / 2 + 0.2, BASE + 0.12, D / 2 - 0.13, 0.01); [0.05, -0.09].forEach(dy => b.cyl(0.042, 0.016, M.rubber, -W / 2 + 0.115, BASE + 0.14 + dy, D / 2 - 0.2, 'x', 24));
}

export function buildDesk(scene) {
  const { map, bump } = T.wood(); [map, bump].forEach(t => { t.repeat.set(1.5, 1); });
  const mat = lit({ zone: 'desk', color: 0x75777c, map, bumpMap: bump, bumpScale: 2.2, roughness: 0.62, bake: { a: 0.04 } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), mat); m.rotation.x = -Math.PI / 2; m.position.set(0, DESK_Y, 1.2); m.name = 'desk'; scene.add(m);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(14, 0.4, 9), lit({ zone: 'desk', color: 0x141414, roughness: 0.7 })); edge.position.set(0, DESK_Y - 0.203, 1.2); edge.name = 'desk'; scene.add(edge); return m;
}
