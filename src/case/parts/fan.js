// One fan component for every fan in the build: moulded frame, screws, pitched aerofoil blades and light that spills from the hub.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lit } from '../light-volume.js';
import { Batch, rrPath, circle, poly, extrude, outward, screwGeo } from '../geometry.js';
import * as T from '../textures.js';

export const glowAt = u => 0.15 + 1.9 * Math.exp(-u * 4.6) + 0.10 * u;   // LED light along a blade, hub (0) to tip (1)

// what the camera sees along a clear blade: fierce at the hub LEDs, dimmer toward the tip
const ledAt = u => 0.16 + 3.4 * Math.exp(-u * 6.5) + 0.3 * Math.exp(-(1 - u) * 8);

/* Lofted blade: aerofoil sections from hub to tip, twisting flatter as they go out. The aGlow attribute carries the LED falloff. */
function blade({ r0, r1, chord0, chord1, pitch0, pitch1, sweep, thick, ridges = false }) {
  const NR = ridges ? 40 : 12, NC = 9, uv = [], pos = [], glow = [], idx = [];
  for (let i = 0; i <= NR; i++) {
    const u = i / NR, r = r0 + (r1 - r0) * u, chord = chord0 + (chord1 - chord0) * u, pitch = pitch0 + (pitch1 - pitch0) * u, mid = sweep * u * u;
    const ring = [];
    for (let k = 0; k <= NC; k++) ring.push([k / NC, 1]); for (let k = NC - 1; k > 0; k--) ring.push([k / NC, -1]);
    for (const [c, side] of ring) {
      const t = thick * (0.35 + 1.5 * Math.sqrt(c) * (1 - c)) * side * (1 - u * 0.35), s = (c - 0.5) * chord + (ridges ? c ** 5 * 0.011 * Math.abs(Math.sin(u * Math.PI * 6)) - (u > 0.9 ? (c - 0.5) * chord * ((u - 0.9) / 0.1) ** 3 * 0.22 : 0) : 0),   // six shallow scallops on one edge, blunt rounded tips
        camber = Math.sin(c * Math.PI) * chord * 0.09;
      const across = s * Math.cos(pitch) - (t + camber) * Math.sin(pitch), z = -s * Math.sin(pitch) + (t + camber) * -Math.cos(pitch), a = mid + across / r;
      pos.push(r * Math.cos(a), r * Math.sin(a), z); glow.push(ledAt(u)); uv.push(u, c);
    }
  }
  const n = NC * 2; for (let i = 0; i < NR; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; idx.push(a, a + n, b, b, a + n, b + n); }
  const tip = NR * n; for (let k = 1; k < n - 1; k++) idx.push(tip, tip + k + 1, tip + k);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 1)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function bladesGeo(s, count, opt) {
  const one = blade(opt), all = []; for (let i = 0; i < count; i++) all.push(one.clone().rotateZ(i / count * Math.PI * 2)); return mergeGeometries(all);
}
const withGlow = (g, v) => { g.setAttribute('aGlow', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1)); return g; };

/* The blur a spinning fan leaves, plus the scalloped halo its hub LEDs throw. Additive, so it only ever adds light. */
const blurMat = color => new THREE.ShaderMaterial({
  uniforms: { uColor: color, uPhase: { value: 0 }, uAmt: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 vP;void main(){vP=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: `uniform vec3 uColor;uniform float uPhase,uAmt;varying vec2 vP;void main(){float r=length(vP);if(r>1.0)discard;float u=clamp((r-0.40)/0.60,0.0,1.0);float a=atan(vP.y,vP.x);
    float bead=pow(0.5+0.5*cos(a*9.0),10.0);   // nine LEDs round the hub
    float halo=exp(-u*u*30.0)*(1.3+bead*3.2)+exp(-u*4.2)*(0.42+bead*0.35)+exp(-(1.0-u)*13.0)*0.15;float arcs=0.5+0.5*cos((a-uPhase-u*u*0.5)*9.0);
    vec3 c=uColor*(halo+0.05*arcs)*uAmt;c*=min(1.0,5.0/max(1e-3,max(c.r,max(c.g,c.b))));   // seen through a slot, anything hotter flashes
    gl_FragColor=vec4(c*step(0.40,r)*(1.0-smoothstep(0.96,1.0,r)),1.0);}`,
});

const KINDS = {
  spun: { blades: 9, hub: 0.185, frame: 'pads', cap: 'spun', rgb: true },    // Lian Li's radiator fans, spun-metal hub cap
  hex: { blades: 9, hub: 0.17, frame: 'hex', cap: 'black', rgb: true },     // roof fans, open five-sided corners
  argb: { blades: 9, hub: 0.17, frame: 'pads', cap: 'black', rgb: true },    // IceGALE 140 mm under the floor
  plain: { blades: 7, hub: 0.2, frame: 'pads', cap: 'plain', rgb: false },   // behind the board, no lighting
  gpu: { blades: 11, hub: 0.186, frame: null, cap: 'gigabyte', rgb: false },
};
const cache = {}; let caps;
function geometry(s, kind) {
  const key = s + kind; if (cache[key]) return cache[key]; const K = KINDS[kind], o = {}, hubR = s * K.hub, tipR = s * (kind === 'gpu' ? 0.485 : 0.455), dep = kind === 'gpu' ? 0.1 : 0.2;
  const gap = Math.PI * 2 / K.blades;
  o.blades = bladesGeo(s, K.blades, { r0: hubR * 0.97, r1: tipR, chord0: gap * hubR * (kind === 'gpu' ? 0.9 : 1.25), chord1: gap * tipR * (kind === 'gpu' ? 0.85 : 0.98), pitch0: kind === 'gpu' ? 0.7 : 0.85, pitch1: kind === 'gpu' ? 0.34 : 0.42, sweep: kind === 'gpu' ? 0.42 : 0.38, thick: s * 0.0075, ridges: kind === 'gpu' });
  o.hub = withGlow(new THREE.LatheGeometry([[0.0, -dep / 2], [hubR * 0.93, -dep / 2], [hubR * 0.985, -dep / 2 + 0.008], [hubR, -dep / 2 + 0.024], [hubR, dep / 2], [0, dep / 2]].map(p => new THREE.Vector2(...p)), 48).rotateX(Math.PI / 2), 3.0);
  outward(o.hub); outward(o.blades);
  o.cap = new THREE.CircleGeometry(hubR * (kind === 'gpu' ? 0.975 : 0.86), 64).rotateY(Math.PI).translate(0, 0, -dep / 2 - 0.0015);
  o.disc = new THREE.PlaneGeometry(tipR * 2, tipR * 2); o.sel = new THREE.RingGeometry(s * 0.51, s * 0.535, 72);
  if (K.frame) {
    const b = new Batch(), hs = s / 2, bore = s * 0.468, body = 'body', pad = 'pad', metal = 'metal', dark = 'dark';
    const ringShape = () => { const p = new THREE.Shape(); p.absarc(0, 0, s * 0.4985, 0, Math.PI * 2); p.holes.push(circle(0, 0, bore)); return p; };
    const corner = c => { const p = rrPath(s, s, s * 0.024); p.holes.push(circle(0, 0, bore)); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, y]) => p.holes.push(circle(x * s * 0.4375, y * s * 0.4375, c))); return p; };
    if (K.frame === 'hex') {   // open corners: only the bosses reach out to the screws
      b.add(extrude(ringShape(), 0.25, 0.008, 72).translate(0, 0, -0.125), body);
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, y]) => {   // thin-walled five-sided pockets with a screw hole at the bottom, webbed back to the ring
        const e = hs - 0.004, q = 0.205, pts = [[e, e - 0.03], [e, e - q], [e - 0.075, e - q - 0.035], [e - q - 0.035, e - 0.075], [e - q, e], [e - 0.03, e]].map(([a, c]) => [a * x, c * y]), out = x * y > 0 ? pts.reverse() : pts, cx = out.reduce((t, p) => t + p[0], 0) / 6, cy = out.reduce((t, p) => t + p[1], 0) / 6, wall = poly(out), inner = new THREE.Path();
        out.map(([a, c]) => [cx + (a - cx) * 0.8, cy + (c - cy) * 0.8]).reverse().forEach(([a, c], i) => i ? inner.lineTo(a, c) : inner.moveTo(a, c)); inner.closePath(); wall.holes.push(inner); b.add(extrude(wall, 0.25, 0.004).translate(0, 0, -0.125), body);
        const plate = poly(out); plate.holes.push(circle(cx, cy, 0.024)); b.add(extrude(plate, 0.02, 0.002).translate(0, 0, -0.03), body); b.cyl(0.024, 0.01, dark, cx, cy, -0.012, 'z', 18);
      });
      [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([x, y]) => b.box(x ? 0.014 : s * 0.62, y ? 0.014 : s * 0.62, 0.03, body, x * (hs - 0.009), y * (hs - 0.009), 0.1, 0.004));
    } else {
      b.add(extrude(corner(0.021), 0.25, 0.01, 72).translate(0, 0, -0.125), body);
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, y]) => {   // the raised line round each corner
        const L = new THREE.Shape(), c = s * 0.4375, a0 = Math.PI / 4; L.absarc(0, 0, bore + 0.022, a0 - 0.30, a0 + 0.30, false); const tip = (bore + 0.022) * Math.sin(a0 + 0.30), e = hs - 0.03; L.lineTo((bore + 0.022) * Math.cos(a0 + 0.30) - 0.02, tip + 0.02); L.lineTo(c - 0.07, e); L.lineTo(e - 0.02, e); L.lineTo(e, e - 0.02); L.lineTo(e, c - 0.07); L.lineTo(tip + 0.02, (bore + 0.022) * Math.cos(a0 + 0.30) - 0.02); L.closePath(); L.holes.push(circle(c, c, 0.036));   // raised pad round each screw, its inner edge following the bore
        b.add(extrude(L, 0.012, 0.004).translate(0, 0, -0.134).rotateZ(x > 0 ? (y > 0 ? 0 : -Math.PI / 2) : (y > 0 ? Math.PI / 2 : Math.PI)), pad);
        if (y > 0 && x > 0) [0, 1, 2, 3].forEach(k => { const g = new THREE.BoxGeometry(s * 0.62, 0.006, 0.014).translate(0, hs, 0).rotateZ(k * Math.PI / 2); b.add(g, pad); });   // the raised line down each side
      });
    }
    if (K.frame !== 'hex') [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, y]) => { const at = [x * s * 0.4375, y * s * 0.4375, -0.128]; b.add(screwGeo.head, metal, at, [Math.PI, 0, 0]); b.add(screwGeo.cross, dark, at, [Math.PI, 0, 0.5 + x + y * 0.4]); });
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.5; b.box(bore - hubR, 0.05, 0.03, body, Math.cos(a) * (bore + hubR) / 2, Math.sin(a) * (bore + hubR) / 2, 0.108, 0.008, [0, 0, a]); }   // stator arms at the back
    b.cyl(hubR * 1.02, 0.03, body, 0, 0, 0.108, 'z', 40);
    const g = new THREE.Group(); b.build(g); o.frame = {}; g.children.forEach(m => { o.frame[m.material] = m.geometry; });
    // the clear light ring moulded into the bore
    o.ring = withGlow(new THREE.TorusGeometry(bore, 0.011, 10, 96).translate(0, 0, -0.118), 1.1);
  }
  return cache[key] = o;
}

export function buildFan(kind, size, M, color) {
  const K = KINDS[kind], G = geometry(size, kind), root = new THREE.Group(), rotor = new THREE.Group(); caps ??= { spun: T.hubSpun(), gigabyte: T.hubGigabyte(), plain: T.hubPlain() };
  M.fan ??= {
    blade: lit({ color: 0xe2e4e8, roughness: 0.34, trans: 0.5, glow: 0.95, bake: { a: 0.7 } }), ring: lit({ color: 0xe9ebef, roughness: 0.25, trans: 0.4, glow: 1.1, bake: { a: 0.7 } }),
    dull: lit({ color: 0xcfd1d6, roughness: 0.45, trans: 0.2, bake: { a: 0.6 } }), dark: lit({ color: 0x17181b, roughness: 0.34, bake: { a: 0.03 } }), ridged: lit({ color: 0x17181b, roughness: 0.36, bumpMap: T.ridges(), bumpScale: 5, bake: { a: 0.03 } }),
    spun: lit({ color: 0xffffff, map: caps.spun, roughness: 0.3, metalness: 0.35, bake: { a: 0.1 } }), black: lit({ color: 0x0e0f11, roughness: 0.16, bake: { a: 0.02 } }), gigabyte: lit({ color: 0xffffff, map: caps.gigabyte, roughness: 0.3, metalness: 0.75, bake: { a: 0.2 } }), plain: lit({ color: 0xffffff, map: caps.plain, roughness: 0.4, bake: { a: 0.6 } }),
  };
  const F = M.fan, bladeMat = kind === 'gpu' ? F.ridged : K.rgb ? F.blade : F.dull;
  if (G.frame) { const own = kind === 'argb' ? M.black : M.plasticWhite, mats = { body: own, pad: own, metal: M.screw, dark: M.rubber }; for (const [k, g] of Object.entries(G.frame)) root.add(new THREE.Mesh(g, mats[k])); if (K.rgb) root.add(new THREE.Mesh(G.ring, F.ring)); }
  rotor.add(new THREE.Mesh(G.blades, bladeMat), new THREE.Mesh(G.hub, kind === 'gpu' ? F.dark : bladeMat));
  const cap = new THREE.Mesh(G.cap, F[K.cap]); (K.cap === 'spun' ? root : rotor).add(cap); root.add(rotor);
  let blur = null;
  if (K.rgb) { blur = new THREE.Mesh(G.disc, blurMat(color)); blur.position.z = -0.127; blur.renderOrder = 2; blur.userData.fx = true; root.add(blur); }
  if (kind === 'argb') { const up = new THREE.Mesh(G.disc, blurMat(color)); up.position.z = 0.098; up.scale.x = -1; up.renderOrder = 2; up.userData.fx = true; up.material.uniforms.uPhase = blur.material.uniforms.uPhase; up.material.uniforms.uAmt.value = 2.6; root.add(up); blur.userData.twin = up; }   // the floor fans face down, so the light you see from inside the case comes off their backs
  if (K.rgb) root.userData.emitDisc = { r0: size * K.hub, r1: size * 0.455 };   // what the light bake sees instead of the blades
  const sel = new THREE.Mesh(G.sel, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); sel.position.z = -0.15; sel.userData.fx = true; root.add(sel);
  return { root, rotor, blur, sel, size, rgb: K.rgb };
}
