// Shared shape builders. Batch merges everything that shares a material, so a detailed part stays a few draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const plain = g => {   // same attributes everywhere, or they cannot be merged
  const o = g.index ? g.toNonIndexed() : g.clone();
  for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k);
  if (!o.attributes.uv) o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(o.attributes.position.count * 2), 2));
  o.morphAttributes = {}; o.clearGroups(); return o;
};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export const matrix = ([x, y, z], [rx, ry, rz] = [0, 0, 0], s = 1) => new THREE.Matrix4().compose(V(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)).clone(), Array.isArray(s) ? V(...s) : V(s, s, s));

export class Batch {
  constructor() { this.byMat = new Map(); }
  add(geo, mat, at = [0, 0, 0], rot, scale) {
    const g = plain(geo).applyMatrix4(at.isMatrix4 ? at : matrix(at, rot, scale));
    if (!this.byMat.has(mat)) this.byMat.set(mat, []);
    this.byMat.get(mat).push(g); return this;
  }
  box(w, h, d, mat, x, y, z, r = 0.012, rot) {
    const min = Math.min(w, h, d);
    return this.add(r && min > 0.02 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, min * 0.45)) : new THREE.BoxGeometry(w, h, d), mat, [x, y, z], rot);
  }
  cyl(r, len, mat, x, y, z, axis = 'z', seg = 32, r2 = r) {
    return this.add(new THREE.CylinderGeometry(r, r2, len, seg), mat, [x, y, z], axis === 'z' ? [Math.PI / 2, 0, 0] : axis === 'x' ? [0, 0, -Math.PI / 2] : undefined);
  }
  build(parent, name) {
    const meshes = [];
    for (const [mat, list] of this.byMat) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.name = name || ''; parent.add(m); meshes.push(m); }
    this.byMat.clear(); return meshes;
  }
}

export function rrPath(w, h, r, x = 0, y = 0, Kind = THREE.Shape) {
  const s = new Kind(), a = x - w / 2, b = y - h / 2, c = x + w / 2, d = y + h / 2;
  s.moveTo(a + r, b); s.lineTo(c - r, b); s.absarc(c - r, b + r, r, -Math.PI / 2, 0); s.lineTo(c, d - r); s.absarc(c - r, d - r, r, 0, Math.PI / 2);
  s.lineTo(a + r, d); s.absarc(a + r, d - r, r, Math.PI / 2, Math.PI); s.lineTo(a, b + r); s.absarc(a + r, b + r, r, Math.PI, Math.PI * 1.5); return s;
}
export const circle = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };
export const poly = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
export const extrude = (shape, depth, bevel = 0.006, curveSegments = 12) => new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments }).translate(0, 0, bevel);

// one rectangular tile of sheet metal with a hole punched through it; its outer walls are dropped because neighbours cover them
function tile(w, h, hole, t) {
  const s = poly([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]); s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -t / 2), p = g.attributes.position, keep = [];
  const edge = i => Math.abs(Math.abs(p.getX(i)) - w / 2) < 1e-5 || Math.abs(Math.abs(p.getY(i)) - h / 2) < 1e-5, n = g.attributes.normal;
  for (let i = 0; i < p.count; i += 3) if (!(Math.abs(n.getZ(i)) < 0.5 && edge(i) && edge(i + 1) && edge(i + 2))) keep.push(i, i + 1, i + 2);
  const o = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k], d = new Float32Array(keep.length * a.itemSize); keep.forEach((v, j) => { for (let c = 0; c < a.itemSize; c++) d[j * a.itemSize + c] = a.array[v * a.itemSize + c]; }); o.setAttribute(k, new THREE.BufferAttribute(d, a.itemSize)); }
  return o;
}
const slotHole = (l, h) => rrPath(l, h, h / 2 - 1e-4, 0, 0, THREE.Path);
const hexHole = (r, turn) => { const p = new THREE.Path(); for (let k = 0; k <= 6; k++) { const a = turn + k * Math.PI / 3; k ? p.lineTo(r * Math.cos(a), r * Math.sin(a)) : p.moveTo(r * Math.cos(a), r * Math.sin(a)); } return p; };

/* A punched grille centred on the origin in XY, laid like bricks. Slots: every other row closes with a short slot at each end,
   which reaches `over` past the full rows. Hexagons: `turn` 0 points them sideways, π/6 up. Fills w + 2·over by h exactly. */
export function grille({ w, h, kind = 'slot', px, py, slot, short = 0, over = 0, turn = 0, t = 0.03, mat }) {
  const nx = Math.round(w / px), ny = Math.round(h / py), g = new THREE.Group(); px = w / nx; py = h / ny; const ew = px / 2 + over;
  const parts = [[tile(px, py, kind === 'hex' ? hexHole(slot[0], turn) : slotHole(...slot), t), []], [kind === 'hex' ? new THREE.BoxGeometry(ew, py, t) : tile(ew, py, slotHole(short || slot[0] * 0.45, slot[1]), t), []], [new THREE.BoxGeometry(Math.max(over, 1e-3), py, t), []]];
  for (let r = 0; r < ny; r++) {
    const y = -h / 2 + (r + 0.5) * py, odd = r % 2;
    for (let c = 0; c < nx - odd; c++) parts[0][1].push([-w / 2 + (c + 0.5 + odd / 2) * px, y]);
    if (odd) parts[1][1].push([-w / 2 + (px / 2 - over) / 2, y], [w / 2 - (px / 2 - over) / 2, y]); else if (over) parts[2][1].push([-w / 2 - over / 2, y], [w / 2 + over / 2, y]);
  }
  for (const [geo, at] of parts) { if (!at.length) continue; const m = new THREE.InstancedMesh(geo, mat, at.length); at.forEach(([x, y], i) => m.setMatrixAt(i, _m.makeTranslation(x, y, 0))); m.computeBoundingSphere(); g.add(m); }
  return g;
}
// a flat plate with a rectangular opening
export const framed = (w, h, holes, t, bevel = 0.01, r = 0.02) => { const s = rrPath(w, h, r); holes.forEach(([x, y, hw, hh, hr = 0.001]) => s.holes.push(rrPath(hw, hh, hr, x, y, THREE.Path))); return extrude(s, t, bevel).translate(0, 0, -t / 2); };

export function instances(geo, mat, matrices, parent) {
  const m = new THREE.InstancedMesh(geo, mat, matrices.length); matrices.forEach((x, i) => m.setMatrixAt(i, x)); m.computeBoundingSphere(); parent.add(m); return m;
}
export const tube = (pts, r, seg = 48, radial = 12) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p)), false, 'centripetal'), seg, r, radial, false);

// make a closed shape face outwards, whichever way its profile was drawn
export function outward(g) {
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, at = i => ix ? ix.getX(i) : i, a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0); let vol = 0;
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, at(i)); b.fromBufferAttribute(p, at(i + 1)); c.fromBufferAttribute(p, at(i + 2)); vol += a.dot(b.cross(c)); }
  if (vol < 0) for (let i = 0; i < n; i += 3) { const t = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, t); }
  g.computeVertexNormals(); return g;
}

/* A drawing surface in photo pixels. Outlines traced from a straight-on photo land on the part at true size:
   `o` is the pixel at the frame's origin, `k` pixels per decimetre, X/Y/N where the photo's right, up and toward-you point. */
export function trace({ origin, o, k, X, Y }) {
  const x = V(...X), y = V(...Y), n = x.clone().cross(y), base = new THREE.Matrix4().makeBasis(x, y, n).setPosition(V(...origin));
  const p = ([u, v]) => [(u - o[0]) / k, -(v - o[1]) / k];
  return { p, k, base, at: (u, v, z = 0) => V(...p([u, v]), z).applyMatrix4(base), shape: pts => poly(pts.map(p)), hole: pts => { const q = new THREE.Path(); pts.map(p).forEach(([a, b], i) => i ? q.lineTo(a, b) : q.moveTo(a, b)); q.closePath(); return q; },
    lift: z => base.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, z)),
    place: (u, v, z = 0, rz = 0) => base.clone().multiply(new THREE.Matrix4().makeTranslation(...p([u, v]), z)).multiply(new THREE.Matrix4().makeRotationZ(rz)) };
}
export const arc = (cx, cy, r, a0, a1, n = 24) => [...Array(n + 1)].map((_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });

// a Phillips screw facing +z, about 6 mm across, as [head, recess] geometries
export const screwGeo = (() => {
  const head = outward(new THREE.LatheGeometry([[0, 0.022], [0.012, 0.022], [0.024, 0.017], [0.031, 0.006], [0.032, 0]].map(p => new THREE.Vector2(...p)), 20).rotateX(Math.PI / 2));
  const cross = mergeGeometries([new THREE.BoxGeometry(0.034, 0.008, 0.004), new THREE.BoxGeometry(0.008, 0.034, 0.004)]).translate(0, 0, 0.0215);
  return { head, cross };
})();
