// Path-traces the light inside the case and writes src/case/light.bin. Run it after changing the model's geometry:
//   npm run bake:case            (10 to 30 minutes; RAYS=24 for a quick preview)
// Two things are stored: light from the RGB parts (without colour) and how much room light reaches each point.
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshBVH } from 'three-mesh-bvh';

const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : () => ctx, set: (t, k, v) => (t[k] = v, true) });   // textures are never read here
globalThis.document = { createElement: () => ({ getContext: () => ctx }), createElementNS: () => ({ getContext: () => ctx }) };
const { buildModel } = await import('../src/case/model.js');
const { GRID, DESK, RANGE } = await import('../src/case/light-volume.js');
const { DESK_Y } = await import('../src/case/layout.js');
const { glowAt } = await import('../src/case/parts/fan.js');

const scene = new THREE.Scene(); await buildModel(scene); scene.updateMatrixWorld(true);
const geos = [], surf = [], owner = [];   // surf: [albedo, emission] per merged piece; discs shine from both faces
const discs = new Set();
const push = (g, m, albedo, emit) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position.clone()); if (g.index) o.setIndex(g.index.clone()); const p = o.index ? o.toNonIndexed() : o; p.applyMatrix4(m); geos.push(p); const id = surf.push([albedo, emit]) - 1, n = p.attributes.position.count / 3; for (let i = 0; i < n; i++) owner.push(id); };
const im = new THREE.Matrix4(), lum = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
scene.traverse(o => {
  const disc = o.userData.emitDisc;
  if (disc) { const N = 6; for (let i = 0; i < N; i++) { const u0 = i / N, u1 = (i + 1) / N, r = u => disc.r0 + (disc.r1 - disc.r0) * u; push(new THREE.RingGeometry(r(u0), r(u1), 40), o.matrixWorld, 0.6, glowAt((u0 + u1) / 2) * 1.15); discs.add(surf.length - 1); } push(new THREE.CircleGeometry(disc.r0, 24), o.matrixWorld, 0.1, 0.1); }
  if (!o.isMesh || o.userData.bakeSkip || o.userData.fx || o.name === 'desk') return;
  if (o.parent?.parent?.userData.emitDisc) return;   // spinning blades of a lit fan: the disc above stands in for them
  const B = o.material.userData?.bake || {}; if (B.skip || !o.material.isMeshStandardMaterial) return;
  const a = B.a ?? lum(o.material.color) * 0.9, e = B.e || 0;
  if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); push(o.geometry, im.premultiply(o.matrixWorld), a, e); } else push(o.geometry, o.matrixWorld, a, e);
});
const desk = new THREE.PlaneGeometry(14, 9).rotateX(-Math.PI / 2).translate(0, DESK_Y, 1.2); push(desk, new THREE.Matrix4(), 0.05, 0);
const merged = mergeGeometries(geos); console.log(`${(owner.length / 1000).toFixed(0)}k triangles`);
merged.setAttribute('owner', new THREE.BufferAttribute(new Uint16Array(owner.flatMap(i => [i, i, i])), 1));
const bvh = new MeshBVH(merged, { maxLeafSize: 6 }), own = merged.attributes.owner, index = merged.index;   // the BVH build adds the index

const RAYS = +process.env.RAYS || 128, BOUNCES = 4, ray = new THREE.Ray();
let s = 12345; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const sky = y => y > 0 ? 0.55 + 0.75 * y : 0.38 + 0.17 * (1 + y);   // a softbox overhead, a dim floor

// every lit triangle, so light is sampled from the LEDs themselves instead of waiting for a ray to find one
const pos = merged.attributes.position, lights = []; let power = 0;
for (let f = 0; f < index.count / 3; f++) { const id = own.getX(index.getX(f * 3)), e = surf[id][1]; if (!e) continue; const [A, B, C] = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(pos, index.getX(f * 3 + k))), N = B.clone().sub(A).cross(C.clone().sub(A)), area = N.length() / 2; if (area < 1e-7) continue; power += e * area; lights.push({ A, B, C, N: N.normalize(), cum: power, e, both: id < surf.length && discs.has(id) }); }
console.log(`${lights.length} light triangles`);
const L = new THREE.Vector3(), W = new THREE.Vector3(), shadow = new THREE.Ray();
/* light arriving at o from one random spot on an LED; n = surface normal, or null in open air. Returns radiance × solid angle × cosine, with the direction in W */
function direct(o, n) {
  const pick = rnd() * power; let lo = 0, hi = lights.length - 1; while (lo < hi) { const m = lo + hi >> 1; lights[m].cum < pick ? lo = m + 1 : hi = m; } const t = lights[lo]; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
  L.copy(t.A).multiplyScalar(1 - u - v).addScaledVector(t.B, u).addScaledVector(t.C, v); W.subVectors(L, o); const d2 = W.lengthSq(), d = Math.sqrt(d2); W.divideScalar(d); let cl = -W.dot(t.N); if (cl < 0) { if (!t.both) return 0; cl = -cl; } const cs = n ? W.dot(n) : 1; if (cs <= 0 || cl <= 0) return 0;
  shadow.origin.copy(o); shadow.direction.copy(W); const h = bvh.raycastFirst(shadow, THREE.DoubleSide, 1e-4, d - 4e-3); if (h) return 0;
  return power * cl * cs / Math.max(d2, 0.02);
}
const out = [0, 0], n = new THREE.Vector3(), at = new THREE.Vector3();
function trace(o, d, back) {   // light arriving along d: [bounced RGB, room]. The LEDs' own direct light is added by the caller.
  let through = 1, rgb = 0, room = 0; ray.origin.copy(o); ray.direction.copy(d);
  for (let b = 0; b <= BOUNCES; b++) {
    const h = bvh.raycastFirst(ray, THREE.DoubleSide, 1e-4, 60); if (!h) { room += through * sky(ray.direction.y); break; }
    const [a] = surf[own.getX(index.getX(h.faceIndex * 3))]; n.copy(h.face.normal); const inside = n.dot(ray.direction) > 0; if (b === 0 && back && inside) back.n++;
    through *= a; if (through < 0.02) break; if (inside) n.negate(); at.copy(h.point).addScaledVector(n, 2e-3); rgb += through * Math.min(4, direct(at, n) / Math.PI);
    ray.origin.copy(at); const z = rnd() * 2 - 1, p = rnd() * 6.2831853, r = Math.sqrt(1 - z * z); ray.direction.set(n.x + r * Math.cos(p), n.y + r * Math.sin(p), n.z + z).normalize();   // cosine-weighted bounce
  }
  out[0] = rgb; out[1] = room; return out;
}
const enc = v => Math.max(0, Math.min(255, Math.round(v * 255)));
const DIRECT = RAYS * 3; const [nx, ny, nz] = GRID.n, cells = nx * ny * nz, vol = [new Float32Array(cells * 4), new Float32Array(cells * 4)], bad = new Uint8Array(cells), p = new THREE.Vector3(), d = new THREE.Vector3(), t0 = performance.now(), back = { n: 0 };
for (let k = 0, i = 0; k < nz; k++) { for (let j = 0; j < ny; j++) for (let q = 0; q < nx; q++, i++) {
  p.set(GRID.min[0] + (q + 0.5) / nx * GRID.size[0], GRID.min[1] + (j + 0.5) / ny * GRID.size[1], GRID.min[2] + (k + 0.5) / nz * GRID.size[2]); back.n = 0; const spin = rnd() * 6.283;
  for (let r = 0; r < RAYS; r++) {
    const z = 1 - 2 * (r + rnd()) / RAYS, a = r * 2.399963 + spin, c = Math.sqrt(1 - z * z); d.set(c * Math.cos(a), z, c * Math.sin(a)); const got = trace(p, d, back);
    for (let v = 0; v < 2; v++) { const o = i * 4, l = got[v] / RAYS; vol[v][o] += l; vol[v][o + 1] += 2 * l * d.x; vol[v][o + 2] += 2 * l * d.y; vol[v][o + 3] += 2 * l * d.z; }
  }
  if (back.n > RAYS * 0.42) bad[i] = 1;   // inside a solid part: filled from its neighbours below
  else for (let r = 0; r < DIRECT; r++) { const l = direct(p, null) / (4 * Math.PI) / DIRECT, o = i * 4; if (!l) continue; vol[0][o] += l; vol[0][o + 1] += 2 * l * W.x; vol[0][o + 2] += 2 * l * W.y; vol[0][o + 3] += 2 * l * W.z; }
} if (k % 6 === 5) console.log(`volume ${Math.round((k + 1) / nz * 100)}% · ${((performance.now() - t0) / 1000).toFixed(0)} s`); }
for (let pass = 0; pass < 3; pass++) { const src = vol.map(v => v.slice()), was = bad.slice(); for (let i = 0; i < cells; i++) if (was[i]) { const x = i % nx, y = (i / nx | 0) % ny, z = i / (nx * ny) | 0; let c = 0; const acc = [new Float32Array(4), new Float32Array(4)];
  for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + dx, Y = y + dy, Zz = z + dz; if (X < 0 || Y < 0 || Zz < 0 || X >= nx || Y >= ny || Zz >= nz) continue; const m = X + nx * (Y + ny * Zz); if (was[m]) continue; c++; for (let v = 0; v < 2; v++) for (let q = 0; q < 4; q++) acc[v][q] += src[v][m * 4 + q]; }
  if (c) { for (let v = 0; v < 2; v++) for (let q = 0; q < 4; q++) vol[v][i * 4 + q] = acc[v][q] / c; bad[i] = 0; } } }
// a lone cell far brighter than all its neighbours is a sampling fluke, and would show as a stray dot of light
for (const v of vol) { const src = v.slice(); for (let i = 0; i < cells; i++) { const x = i % nx, y = (i / nx | 0) % ny, z = i / (nx * ny) | 0, near = []; for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + dx, Y = y + dy, Z = z + dz; if (X >= 0 && Y >= 0 && Z >= 0 && X < nx && Y < ny && Z < nz) near.push(src[(X + nx * (Y + ny * Z)) * 4]); } const cap = 1.2 * near.sort((a, b) => b - a)[1]; if (src[i * 4] > cap && src[i * 4] > 0) for (let q = 0; q < 4; q++) v[i * 4 + q] = src[i * 4 + q] * cap / src[i * 4]; } }
for (let pass = 0; pass < 2; pass++) { const src = vol.map(v => v.slice()); for (let i = 0; i < cells; i++) { const x = i % nx, y = (i / nx | 0) % ny, z = i / (nx * ny) | 0;   // take the edge off sampling noise, but only between cells of similar brightness
  for (let v = 0; v < 2; v++) { const c = src[v][i * 4]; let w = 2; const acc = [0, 1, 2, 3].map(q => src[v][i * 4 + q] * 2); for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + dx, Y = y + dy, Z = z + dz; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue; const m = X + nx * (Y + ny * Z), n = src[v][m * 4], k = Math.min(c, n) / (Math.max(c, n) + 1e-6); if (k < 0.45) continue; w += k; for (let q = 0; q < 4; q++) acc[q] += src[v][m * 4 + q] * k; } for (let q = 0; q < 4; q++) vol[v][i * 4 + q] = acc[q] / w; } } }
const bytes = new Uint8Array(cells * 8 + DESK.n[0] * DESK.n[1] * 2), ranges = [RANGE.rgb, RANGE.sky];
vol.forEach((v, w) => { for (let i = 0; i < cells; i++) { const L = v[i * 4], o = w * cells * 4 + i * 4; bytes[o] = enc(Math.sqrt(L / ranges[w])); for (let q = 1; q < 4; q++) bytes[o + q] = enc((L > 1e-6 ? v[i * 4 + q] / L : 0) / 3.2 + 0.5); } });
const [dw, dh] = DESK.n; let o = cells * 8; const up = new THREE.Vector3(0, 1, 0);
for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) {
  p.set(DESK.min[0] + (i + 0.5) / dw * DESK.size[0], DESK_Y + 5e-4, DESK.min[1] + (j + 0.5) / dh * DESK.size[1]); let a = 0, b = 0; const N = RAYS * 1.5 | 0;
  for (let r = 0; r < N; r++) { const u = (r + rnd()) / N, t = r * 2.399963 + i * 0.7 + j * 1.3, c = Math.sqrt(u); d.set(c * Math.cos(t), Math.sqrt(1 - u), c * Math.sin(t)); const got = trace(p, d); a += got[0] + direct(p, up) / Math.PI; b += got[1]; }
  bytes[o++] = enc(Math.sqrt(a / N / RANGE.rgb)); bytes[o++] = enc(Math.sqrt(b / N / RANGE.sky));
}
let peak = 0; for (let i = 0; i < cells; i++) peak = Math.max(peak, vol[0][i * 4]);
writeFileSync(new URL('../src/case/light.bin', import.meta.url), bytes); console.log(`light.bin ${(bytes.length / 1024).toFixed(0)} kB · peak ${peak.toFixed(2)} · ${((performance.now() - t0) / 1000).toFixed(0)} s`);
