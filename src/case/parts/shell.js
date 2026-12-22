// The Tower 500 (Snow) shell: vented base, glass, perforated side strips, hex back and the hood with its front I/O.
// Sizes come from the owner's photos and from product shots of the empty case.
import * as THREE from 'three';
import { W, D, H, BASE, HB, HOOD, STRIP, TOP_GRILLE, REAR_HEX, PSU, DESK_Y } from '../layout.js';
import { Batch, V, framed, grille, rrPath, extrude, poly, screwGeo } from '../geometry.js';
import { lit } from '../light-volume.js';
import * as T from '../textures.js';

const POST = 0.11, SHEET = 0.045, STEEL = 0.012;   // plates are folded at their edges, but the punched steel itself is about a millimetre
const SLOT = { px: 0.191, slot: [0.152, 0.035], short: 0.09, over: 0.03, t: STEEL };   // one punch pattern for the base and the side strips
export function buildShell(M) {
  const S = M.shell, root = new THREE.Group(), b = new Batch(); root.name = 'shell';
  const put = (mesh, pos, rot = [0, 0, 0]) => { mesh.position.set(...pos); mesh.rotation.set(...rot); root.add(mesh); return mesh; };
  const vent = (w, h, gw, gh, dy, spec, pos, ry) => { b.add(framed(w, h, [[0, dy, gw + spec.over * 2, gh]], SHEET, 0.0015, 0.006), S.coat, pos, [0, ry, 0]); const o = (SHEET - STEEL) / 2 - 0.0005; put(grille({ w: gw, h: gh, ...spec, mat: S.coat }), [pos[0] + Math.sin(ry) * o, pos[1] + dy, pos[2] + Math.cos(ry) * o], [0, ry, 0]); };

  // corner posts run the full height of the body
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, z]) => b.box(POST, HB - 0.02, POST, S.coat, x * (W - POST) / 2, (HB - 0.02) / 2 + 0.01, z * (D - POST) / 2, 0.035));

  // base: ten rows of slots on three sides, punched straight into flat panels that stop a hairline short of the glass
  const baseH = BASE - 0.005, in2 = SHEET / 2;
  for (const [w, x, z, ry] of [[W, 0, D / 2 - in2, 0], [D, W / 2 - in2, 0, Math.PI / 2], [D, -W / 2 + in2, 0, -Math.PI / 2]]) vent(w - POST * 2 + 0.06, baseH, 17 * 0.191, 0.667, 0.515 - baseH / 2, { ...SLOT, py: 0.0667 }, [x, 0.01 + baseH / 2, z], ry);
  filters(root, M);
  b.box(W - 0.08, 0.03, D - 0.08, S.coat, 0, 0.02, 0, 0.01);   // underside
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, z]) => {
    const f = new THREE.BoxGeometry(0.23, -DESK_Y - 0.012, 0.30), p = f.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setXYZ(i, p.getX(i) * 0.79, p.getY(i), p.getZ(i) * 0.83); f.computeVertexNormals();
    const at = [x * (W / 2 - 0.225), DESK_Y / 2 + 0.006, z * (D / 2 - 0.26)]; b.add(f, S.coat, at); b.box(0.15, 0.014, 0.21, S.rubber, at[0], DESK_Y + 0.007, at[2], 0.004);
  });
  b.cyl(0.04, 0.07, S.rubber, 0, -0.03, D / 2 - 0.11, 'y', 20);

  // glass panes with their printed white border just behind the glass: [sides, top, bottom]
  const g0 = BASE + 0.012, g1 = HB - 0.012, gh = g1 - g0, gy = (g0 + g1) / 2;
  const pane = (w, at, ry, left, right, top, bottom) => {
    const g = new THREE.Group(); put(g, at, [0, ry, 0]);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, gh), S.glass); glass.position.z = 0.022; glass.renderOrder = 4; g.add(glass);
    const s = rrPath(w, gh, 0.02); s.holes.push(rrPath(w - left - right, gh - top - bottom, 0.012, (left - right) / 2, (bottom - top) / 2, THREE.Path)); g.add(new THREE.Mesh(extrude(s, 0.03, 0.006).translate(0, 0, -0.012), S.frit));
  };
  pane(W - 0.13, [0, gy, D / 2 - 0.022], 0, 0.22, 0.22, 0.16, 0.17);
  const sw = D - STRIP - 0.125; pane(sw, [-W / 2 + 0.022, gy, D / 2 - POST - sw / 2 + 0.005], -Math.PI / 2, 0.20, 0.16, 0.16, 0.17); pane(sw, [W / 2 - 0.022, gy, -D / 2 + POST + sw / 2 - 0.005], Math.PI / 2, 0.20, 0.16, 0.16, 0.17);

  // perforated strips, 63 rows: back-left, and front-right beside the radiator
  const st = STRIP - POST - 0.012; for (const x of [-1, 1]) vent(st, gh, 6 * 0.191, 62 * 0.066, 0.01, { ...SLOT, py: 0.066 }, [x * (W / 2 - in2), gy, x * (D / 2 - POST - st / 2)], x * Math.PI / 2);

  // back: one sheet with the hex field and the power supply opening, and the white magnetic filter that covers the holes
  const y0 = 0.01, yh = HB - 0.012 - y0, hexY = (REAR_HEX.y0 + REAR_HEX.y1) / 2, hexH = REAR_HEX.y1 - REAR_HEX.y0, z = -D / 2 + in2;
  b.add(framed(W - POST * 2 + 0.06, yh, [[0, hexY - y0 - yh / 2, REAR_HEX.x * 2, hexH], [-PSU.x, PSU.y - y0 - yh / 2, 1.56, 0.9, 0.02]], SHEET, 0.0015, 0.006), S.coat, [0, y0 + yh / 2, z], [0, Math.PI, 0]);
  put(grille({ kind: 'hex', w: hexH, h: REAR_HEX.x * 2, px: 0.158, py: 0.138, slot: [0.067], turn: Math.PI / 6, t: STEEL, mat: S.coat }), [0, hexY, z - (SHEET - STEEL) / 2 + 0.0005], [0, Math.PI, Math.PI / 2]);
  S.mesh ??= lit({ zone: 'out', color: 0xd9d9db, roughness: 0.8, transparent: true, opacity: 0.3, depthWrite: false, bake: { skip: true } }); S.mesh.userData.shell = true;
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(rrPath(3.24, 2.91, 0.09)), S.mesh); mesh.renderOrder = 3; put(mesh, [0, hexY, -D / 2 - 0.006], [0, Math.PI, 0]);
  // screw frame round the supply, its filter-tray handle, and the two thumbscrews
  b.add(framed(1.72, 1.02, [[0, 0, 1.44, 0.8, 0.03]], 0.02, 0.004, 0.04), S.coat, [PSU.x, PSU.y, -D / 2 - 0.01], [0, Math.PI, 0]);
  const screw = (x, y, sz, s, mat = S.metal) => { b.add(screwGeo.head, mat, [x, y, sz], [0, Math.PI, 0], s); b.add(screwGeo.cross, S.rubber, [x, y, sz], [0, Math.PI, 0.4], s); };
  [[-0.8, 0.45], [0.8, 0.45], [-0.8, -0.45], [0.8, -0.45]].forEach(([x, y]) => screw(PSU.x + x, PSU.y + y, -D / 2 - 0.02, 0.9)); b.box(0.55, 0.13, 0.03, S.coat, PSU.x, -0.07, -D / 2 + 0.02, 0.012);
  [-1.26, 1.26].forEach(x => { b.cyl(0.055, 0.05, S.rubber, x, HB - 0.08, -D / 2 - 0.025, 'z', 28); screw(x, HB - 0.08, -D / 2 - 0.05, 1.1, S.rubber); });

  // hood: the front rises straight to a fold, then leans; the back has a cable notch open at its lower edge
  const hw = W / 2 + 0.012, hd = D / 2 + 0.012, tx = hw - HOOD.side, zf = hd - HOOD.front, zb = -hd + HOOD.back, F = HB + HOOD.fold, fx = hw - HOOD.side * HOOD.fold / (H - HB);
  sheet(b, S.coat, [V(-hw, HB, hd), V(hw, HB, hd), V(fx, F, hd), V(-fx, F, hd)]); sheet(b, S.coat, [V(-fx, F, hd), V(fx, F, hd), V(tx, H, zf), V(-tx, H, zf)]);
  sheet(b, S.coat, [V(hw, HB, hd), V(hw, HB, -hd), V(tx, H, zb), V(tx, H, zf), V(fx, F, hd)]); sheet(b, S.coat, [V(-hw, HB, -hd), V(-hw, HB, hd), V(-fx, F, hd), V(-tx, H, zf), V(-tx, H, zb)]);
  const lean = Math.atan2(HOOD.back, H - HB), up = (x, y) => V(x, HB + y * Math.cos(lean), -hd + y * Math.sin(lean));
  sheet(b, S.coat, [up(hw, 0), up(0.80, 0), up(0.79, 0.12), up(0.735, 0.205), up(0.09, 0.175), up(0.05, 0.175), up(0.05, 0), up(-0.05, 0), up(-0.05, 0.175), up(-0.09, 0.175), up(-0.735, 0.205), up(-0.79, 0.12), up(-0.80, 0), up(-hw, 0), V(-tx, H, zb), V(tx, H, zb)]);
  const G = TOP_GRILLE, lz = (zf + zb) / 2, lid = zf - zb, gd = G.z1 - G.z0, gz = (G.z0 + G.z1) / 2;
  b.add(framed(tx * 2 - 0.004, lid - 0.004, [[0, -(gz - lz), G.x * 2, gd]], SHEET, 0.0015, 0.01), S.coat, [0, H - in2 + 0.004, lz], [-Math.PI / 2, 0, 0]);
  put(grille({ kind: 'hex', w: G.x * 2, h: gd, px: 0.12, py: 0.102, slot: [0.0485], t: STEEL, mat: S.coat }), [0, H + 0.004 - STEEL / 2 - 0.0005, gz], [-Math.PI / 2, 0, 0]);
  const ioRing = frontIO(b, root, S, F, hd, zf);

  b.build(root, 'shell'); return { root, ioRing };
}

/* the fine dust filters behind the base vents: they catch the bottom fans' light and make the slots glow */
function filters(root, M) {
  M.filter ??= lit({ color: 0x9fa1a6, roughness: 0.8, trans: 0.8, glow: 1, side: THREE.DoubleSide, bake: { skip: true } });
  for (const [w, x, z, ry] of [[W - 0.5, 0, D / 2 - 0.11, 0], [D - 0.5, W / 2 - 0.11, 0, Math.PI / 2], [D - 0.5, -W / 2 + 0.11, 0, -Math.PI / 2]]) {
    const g = new THREE.PlaneGeometry(w, 0.74, 48, 8), p = g.attributes.position, m = new THREE.Mesh(g, M.filter); m.position.set(x, 0.5, z); m.rotation.y = ry; m.updateMatrix(); const v = V(0, 0, 0), gl = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); for (const fx of [-0.955, 0.925]) gl[i] += 3.2 * Math.exp(-(((v.x - fx) / 0.8) ** 2 + ((v.z - 0.18) / 1.3) ** 2 * 0.55 + ((v.y - 0.85) / 0.65) ** 2)); }
    g.setAttribute('aGlow', new THREE.BufferAttribute(gl, 1)); m.userData.bakeSkip = true; root.add(m);
  }
}

// a flat sheet cut to any outline (counter-clockwise from outside, first edge along the bottom), thickened inwards
function sheet(b, mat, pts) {
  const ux = pts[1].clone().sub(pts[0]).normalize(), far = pts.reduce((a, p) => p.y > a.y ? p : a), n = ux.clone().cross(far.clone().sub(pts[0])).normalize(), uy = n.clone().cross(ux), o = pts[0];
  b.add(extrude(poly(pts.map(p => { const d = p.clone().sub(o); return [d.dot(ux), d.dot(uy)]; })), SHEET, 0.004).translate(0, 0, -SHEET), mat, new THREE.Matrix4().makeBasis(ux, uy, n).setPosition(o));
}

/* ports on an even 15 mm pitch either side of the power button, 16 mm up the slope from the fold */
function frontIO(b, root, S, F, hd, zf) {
  const lean = Math.atan2(hd - zf, H - F), io = new THREE.Group(), f = new Batch(), up = 0.16; io.position.set(0, F + up * Math.cos(lean), hd - up * Math.sin(lean) + 0.001); io.rotation.x = -lean; root.add(io);
  const rim = (w, h, r, x) => { const s = rrPath(w + 0.012, h + 0.012, r + 0.006); s.holes.push(rrPath(w, h, r, 0, 0, THREE.Path)); f.add(extrude(s, 0.006, 0.0015), S.metal, [x, 0, -0.001]); };
  [-0.75, -0.6, 0.6, 0.75].forEach(x => { f.box(0.052, 0.135, 0.006, S.port, x, 0, 0, 0); f.box(0.02, 0.108, 0.007, S.portBlue, x + 0.009, 0, 0.0005, 0); rim(0.052, 0.135, 0.004, x); });
  f.add(extrude(rrPath(0.032, 0.09, 0.0155), 0.006, 0.001), S.port, [-0.45, 0, -0.003]); rim(0.032, 0.09, 0.0155, -0.45);
  f.add(new THREE.TorusGeometry(0.036, 0.0025, 8, 32), S.port, [-0.3, 0, 0.0005]); [0.3, 0.45].forEach(x => { f.cyl(0.0235, 0.006, S.port, x, 0, 0, 'z', 28); f.add(new THREE.TorusGeometry(0.026, 0.003, 8, 28), S.metal, [x, 0, 0.002]); });
  f.add(new THREE.TorusGeometry(0.101, 0.0025, 8, 64), S.port, [0, 0, 0.0005]); f.build(io, 'front I/O');
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.076, 0.099, 64), new THREE.MeshBasicMaterial({ color: 0xffffff })); ring.position.z = 0.0035; ring.userData.bakeSkip = true; io.add(ring);
  const print = (tex, w, h, x, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, y, 0.003); m.userData.bakeSkip = true; m.userData.print = true; io.add(m); return m; };
  print(T.ioLegend(), ...T.LEGEND, 0, 0); print(T.coreSticker(), 0.185, 0.185, 1.68, 0).material.opacity = 1;
  return ring;
}
