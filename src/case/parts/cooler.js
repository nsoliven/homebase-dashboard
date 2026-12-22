// Lian Li Galahad II Trinity 360 as it is in the owner's photos: a frosted round pump head with an infinity mirror, white sleeved tubes in a DeepCool clip, white radiator.
import * as THREE from 'three';
import { PUMP, RAD, BZ } from '../layout.js';
import { Batch, extrude, instances, matrix, outward, poly, rrPath, tube } from '../geometry.js';
import { lit } from '../light-volume.js';
import * as T from '../textures.js';

export function buildCooler(M, scene, color) {
  const root = new THREE.Group(), b = new Batch(); root.name = 'cooler'; scene.add(root);
  const P = new THREE.Group(); P.position.set(PUMP.x, PUMP.y, BZ); root.add(P);
  const pb = new Batch(), R = 0.37, IN = 0.243, TOP = 0.72, BACK = 0.46;
  pb.cyl(0.33, 0.05, M.copper, 0, 0, 0.09, 'z', 56).cyl(0.345, 0.12, M.black, 0, 0, 0.16, 'z', 64).cyl(0.33, BACK - 0.2, M.plasticWhite, 0, 0, 0.2 + (BACK - 0.2) / 2, 'z', 72).cyl(0.336, 0.012, M.alu, 0, 0, 0.225, 'z', 72);   // the white body behind the lit cap
  // the "Sink-Hole" cap: flat face with a small step at its edge, a wide bore, lit from inside
  const frosted = lit({ color: 0xe2e4e9, roughness: 0.3, trans: 0.4, glow: 1, bake: { a: 0.7, e: 0.8 } });
  const prof = [[0.334, BACK], [R - 0.006, BACK], [R, BACK + 0.008], [R, TOP - 0.03], [R - 0.004, TOP - 0.024], [R - 0.02, TOP - 0.024], [R - 0.022, TOP - 0.02], [R - 0.022, TOP - 0.004], [R - 0.028, TOP], [IN + 0.006, TOP], [IN, TOP - 0.006], [IN, BACK + 0.02], [0.334, BACK]];
  const head = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(...p)), 112); { const p = head.attributes.position, gl = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)), z = p.getY(i); gl[i] = r < IN + 0.001 ? 2.4 : z > TOP - 0.01 ? 0.55 + 1.3 * Math.max(0, 1 - (r - IN) / 0.10) ** 2 : 0.55 + 0.3 * (z - BACK) / (TOP - BACK); } head.setAttribute('aGlow', new THREE.BufferAttribute(gl, 1)); }
  outward(head.rotateX(Math.PI / 2)); const flat = head.toNonIndexed(); flat.computeVertexNormals(); { const n = flat.attributes.normal, p = flat.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)) || 1, nr = Math.hypot(n.getX(i), n.getY(i)), out = n.getX(i) * p.getX(i) + n.getY(i) * p.getY(i) < 0 ? -1 : 1; n.setXYZ(i, p.getX(i) / r * nr * out, p.getY(i) / r * nr * out, n.getZ(i)); } }   // smooth round the ring, crisp across it
  P.add(new THREE.Mesh(flat, frosted));
  const mirror = new THREE.Mesh(new THREE.CircleGeometry(IN, 64), infinity(color, IN)); mirror.position.z = TOP - 0.03; mirror.userData.bakeSkip = true; mirror.userData.fx = true; P.add(mirror);
  // swivel elbows on the body, turned toward the front glass
  [-0.105, 0.105].forEach(x => { pb.cyl(0.075, 0.09, M.plasticWhite, x, 0.33, 0.31, 'y', 32).cyl(0.082, 0.018, M.alu, x, 0.375, 0.31, 'y', 32); pb.add(new THREE.SphereGeometry(0.082, 28, 18), M.plasticWhite, [x, 0.41, 0.31]); pb.cyl(0.078, 0.1, M.plasticWhite, x, 0.41, 0.37, 'z', 32).cyl(0.084, 0.016, M.alu, x, 0.41, 0.42, 'z', 32); });
  pb.build(P, 'cooler');

  // radiator: twelve flat tubes with stacked fins between them, in white painted channels
  const G = new THREE.Group(); G.position.set(RAD.x, RAD.y, RAD.z); root.add(G); const rb = new Batch();
  rb.add(new THREE.BoxGeometry(0.2, 3.6, 1.05), M.core); [-0.565, 0.565].forEach(z => rb.box(0.27, 3.66, 0.055, M.plasticWhite, 0, 0, z, 0.008)); instances(new THREE.BoxGeometry(0.215, 3.6, 0.018), M.plasticWhite, [...Array(12)].map((_, i) => matrix([0, 0, -0.495 + i * 0.09])), G);
  [-1, 1].forEach(s => rb.box(0.27, 0.2, 1.19, M.plasticWhite, 0, s * 1.885, 0, 0.03)); [-0.24, 0.24].forEach(z => { rb.cyl(0.07, 0.08, M.plasticWhite, -0.17, 1.88, z, 'x', 28).cyl(0.08, 0.016, M.alu, -0.21, 1.88, z, 'x', 28); rb.add(new THREE.SphereGeometry(0.08, 28, 18), M.plasticWhite, [-0.24, 1.875, z]); });
  [-0.42, 0.42].forEach(z => { rb.box(0.2, 0.05, 0.12, M.plasticWhite, -0.02, -1.985, z, 0.01); rb.box(0.34, 0.02, 0.16, M.plasticWhite, -0.05, -2.003, z, 0.006); });   // bracket feet
  [0.6, -0.6].forEach(y => { rb.box(0.07, 0.14, 0.03, M.capGrey, -0.2, y, 0.6, 0.008); });   // connectors bridging the fans
  const relief = (str, w, h, col = '#b4b6bb') => new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit({ map: T.squareTex(str, Math.round(w * 1500), Math.round(h * 1500), col, { lw: 1.1 }), transparent: true, depthWrite: false, roughness: 0.42, polygonOffset: true, polygonOffsetFactor: -2, bake: { skip: true } }));
  const maker = relief('LIAN LI', 0.68, 0.11); maker.position.set(0, 0, 0.5935); maker.rotation.z = Math.PI / 2; G.add(maker); rb.build(G, 'cooler');
  b.box(0.09, 0.05, 0.13, M.plasticWhite, RAD.x - 0.1, RAD.y - 2.0, RAD.z + 0.72, 0.01, [0, 0.5, 0.2]); for (let i = 0; i < 3; i++) b.add(tube([[RAD.x - 0.12, RAD.y - 1.99, RAD.z + 0.66], [RAD.x - 0.18 + i * 0.012, RAD.y - 1.94, RAD.z + 0.6], [RAD.x - 0.24, RAD.y - 1.8 + i * 0.012, RAD.z + 0.56]], 0.009, 16, 6), M.sleeve);

  // tubes: out toward the front glass, up through the clip, and back over to the top of the radiator
  const y = PUMP.y + 0.41, z = BZ + 0.42, port = RAD.x - 0.24, py = RAD.y + 1.87;
  const run = [[[PUMP.x - 0.105, y, z], [PUMP.x - 0.13, y - 0.02, z + 0.12], [0.36, 3.64, 0.12], [0.14, 3.72, 0.86], [0.0, 4.10, 1.2], [0.1, 4.58, 1.09], [0.5, 4.93, 0.84], [0.82, 5.14, 0.78], [port - 0.12, py - 0.005, RAD.z - 0.24], [port, py, RAD.z - 0.24]], [[PUMP.x + 0.105, y, z], [PUMP.x + 0.1, y - 0.01, z + 0.12], [0.54, 3.63, 0.3], [0.32, 3.69, 1.02], [0.17, 4.08, 1.37], [0.27, 4.55, 1.33], [0.6, 4.92, 1.24], [0.84, 5.13, 1.23], [port - 0.12, py - 0.005, RAD.z + 0.24], [port, py, RAD.z + 0.24]]];
  const curves = run.map(pts => { const g = tube(pts, 0.068, 150, 22); b.add(g, M.sleeve); return g.parameters.path; });
  const clip = (u, deep, w = 0.4) => {   // a clip square to both tubes at arc position u
    const [p, q] = curves.map(c => c.getPointAt(u)), t = curves[0].getTangentAt(u).add(curves[1].getTangentAt(u)).normalize(), X = q.clone().sub(p); X.addScaledVector(t, -X.dot(t)).normalize(); const Z = X.clone().cross(t), gap = p.distanceTo(q), s = rrPath(Math.max(w, gap + 0.18), 0.19, 0.085); s.holes.push(rrPath(Math.max(w, gap + 0.18) - 0.05, 0.14, 0.066, 0, 0, THREE.Path));
    const m = new THREE.Matrix4().makeBasis(X, t, Z).setPosition(p.add(q).multiplyScalar(0.5)); b.add(extrude(s, deep, 0.008).rotateX(-Math.PI / 2).translate(0, -deep / 2, 0), M.plasticWhite, m); return m;
  };
  clip(0.13, 0.11); const m = clip(0.56, 0.11), name = new THREE.Group(); name.applyMatrix4(m); root.add(name);
  const word = relief('DEEPCOOL', 0.2, 0.032, '#a9abb1'), bolt = new THREE.Mesh(new THREE.ShapeGeometry(poly([[-0.012, 0.03], [0.004, 0.03], [-0.002, 0.004], [0.014, 0.004], [-0.006, -0.032], [-0.001, -0.006], [-0.016, -0.006]])), M.capGrey); word.position.set(0.03, 0, 0.0965); word.rotation.z = Math.PI; bolt.position.set(-0.115, 0, 0.0962); bolt.rotation.z = Math.PI; bolt.userData.bakeSkip = true; name.add(word, bolt);   // embossed upside down, like the real one

  // white leads: one bundle off to the radiator fans, one short loop to a plug on the pump body
  for (let i = 0; i < 7; i++) b.add(tube([[PUMP.x + 0.22, PUMP.y + 0.2, BZ + 0.3 + i * 0.012], [PUMP.x + 0.38, PUMP.y + 0.16 - i * 0.016, BZ + 0.38 + i * 0.01], [PUMP.x + 0.48, PUMP.y + 0.04 - i * 0.02, BZ + 0.6], [RAD.x - 0.32, PUMP.y - 0.06 - i * 0.026, BZ + 0.95 + i * 0.012], [RAD.x - 0.26, PUMP.y - 0.12 - i * 0.026, RAD.z - 0.56]], 0.0115, 40, 7), M.sleeve);
  for (let i = 0; i < 3; i++) b.add(tube([[PUMP.x - 0.2, PUMP.y + 0.27, BZ + 0.3], [PUMP.x - 0.38, PUMP.y + 0.22 - i * 0.02, BZ + 0.34 + i * 0.02], [PUMP.x - 0.45 - i * 0.012, PUMP.y - 0.05, BZ + 0.36], [PUMP.x - 0.38, PUMP.y - 0.2 - i * 0.008, BZ + 0.36], [PUMP.x - 0.32, PUMP.y - 0.2 - i * 0.012, BZ + 0.36]], 0.0115, 40, 7), M.sleeve); b.box(0.08, 0.06, 0.06, M.plasticWhite, PUMP.x - 0.3, PUMP.y - 0.21, BZ + 0.36, 0.008, [0, 0, 0.5]);
  b.build(root, 'cooler'); return { root, mirror, frosted };
}

/* Infinity mirror: the eye ray is followed into a tunnel between two mirrors, so the rings recede and shift as you orbit */
const infinity = (color, radius) => new THREE.ShaderMaterial({
  uniforms: { uColor: color, uR: { value: radius }, uIdle: { value: 0.05 } },
  vertexShader: 'varying vec3 vP,vE;void main(){vP=position;vE=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: `uniform vec3 uColor;uniform float uR,uIdle;varying vec3 vP,vE;
    void main(){vec3 d=normalize(vP-vE);float s=1.0/max(0.15,-d.z);vec3 c=vec3(0.0);float gain=1.0;
      for(int k=0;k<9;k++){float depth=0.035+float(k)*0.085;vec2 q=vP.xy+d.xy*s*depth;float r=length(q)/uR,a=atan(q.y,q.x);
        float line=exp(-pow((r-0.86)/0.035,2.0)),halo=exp(-abs(r-0.86)*9.0)*0.22,beads=0.94+0.06*cos(a*24.0);
        c+=(uColor*3.4+uIdle)*(line*beads+halo)*gain;gain*=0.56;}
      float fres=pow(1.0-max(0.0,-d.z),4.0);gl_FragColor=vec4(c+vec3(0.010,0.011,0.014)+fres*0.05,1.0);}`,
});
