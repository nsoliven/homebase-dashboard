// A small photo studio for single parts: hundreds of slightly different exposures, each with its own lamp positions, averaged
// into one picture with soft shadows and clean edges. Pictures are 3× the size of the drawing they sit in.
import * as THREE from 'three';
import { GPU, GPU_FANS } from '../../src/case/layout.js';
import { makeMaterials } from '../../src/case/materials.js';
import { trace } from '../../src/case/geometry.js';
import { buildGpu } from '../../src/case/parts/gpu.js';
import { buildFan } from '../../src/case/parts/fan.js';
import { buildCpu, CPU_BOX } from './cpu.js';

const SHOTS = 320, SCALE = 3, V = (x, y, z) => new THREE.Vector3(x, y, z);
const say = (path, body) => fetch(`/__art/${path}`, { method: 'POST', body });
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false }); renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const vertexShader = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
const add = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, w: { value: 1 } }, vertexShader, fragmentShader: 'uniform sampler2D t;uniform float w;varying vec2 vUv;void main(){vec4 c=texture2D(t,vUv);gl_FragColor=vec4(min(c.rgb,vec3(6.0))*w,c.a*w);}', transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false });
const develop = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, exposure: { value: 1 } }, vertexShader, depthTest: false, blending: THREE.NoBlending,
  fragmentShader: `uniform sampler2D t;uniform float exposure;varying vec2 vUv;void main(){vec4 s=texture2D(t,vUv);vec3 c=s.rgb/max(s.a,1e-4)*exposure;
    float p=max(c.r,max(c.g,c.b));if(p>0.72){float n=1.0-0.0784/(p-0.72+0.28);c*=n/p;c=mix(c,vec3(n),0.35*(1.0-1.0/(0.15*(p-n)+1.0)));}   // highlights roll off instead of clipping
    c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1.0/2.4))-0.055,step(0.0031308,c));gl_FragColor=vec4(c,s.a);}` });

function studio(panels, room = 0x15171b) {   // softboxes that fade toward their edges, so flat plastic shows a gradient
  const s = new THREE.Scene(), c = document.createElement('canvas'); s.background = new THREE.Color(room); c.width = c.height = 128;
  const g = c.getContext('2d'), d = g.createRadialGradient(64, 64, 4, 64, 64, 64); d.addColorStop(0, '#fff'); d.addColorStop(0.45, '#8a8a8a'); d.addColorStop(1, '#000'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); const map = new THREE.CanvasTexture(c);
  for (const [w, h, pos, power] of panels) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: new THREE.Color().setScalar(power), side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m); }
  return new THREE.PMREMGenerator(renderer).fromScene(s, 0.02).texture;
}
// the case view's materials expect its baked light; here they are plain ones under studio lamps
const plain = new Map(), relight = root => root.traverse(o => {
  if (!o.isMesh) return; if (o.userData.fx || o.material.isShaderMaterial) { o.visible = false; return; }
  if (!plain.has(o.material)) { const src = o.material, m = src.isMeshPhysicalMaterial ? new THREE.MeshPhysicalMaterial() : new THREE.MeshStandardMaterial(); m.copy(src); m.defines = { ...m.defines }; for (const k of Object.keys(m.defines)) if (k.startsWith('LV_')) delete m.defines[k]; plain.set(src, m); }
  o.material = plain.get(o.material); o.castShadow = !o.material.transparent; o.receiveShadow = true; o.frustumCulled = false;
});

/* view: where the camera looks from and which way is up. frame: [left, right, bottom, top] in model units. spin: turn the lamps
   evenly round the viewing axis, for parts that rotate on screen and must not carry their highlights with them. */
async function shoot(name, root, { view, up, frame, size, environment, key, keyPower = 2.4, sky = 1.6, soft = 0.22, reach = 3.2, glossy = 0.75, exposure = 1, spin = false, turn, quality = 0.88 }) {
  const W = Math.round(size[0] * SCALE), H = Math.round(size[1] * SCALE), scene = new THREE.Scene(); scene.add(root); scene.environment = environment; scene.environmentIntensity = glossy;
  const opt = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, one = new THREE.WebGLRenderTarget(W, H, { ...opt, type: THREE.HalfFloatType }), sum = new THREE.WebGLRenderTarget(W, H, opt);
  const far = 9, cam = new THREE.PerspectiveCamera(Math.atan(frame[3] / far) * 360 / Math.PI, W / H, 0.5, 30), dir = V(...view).normalize(); cam.up.set(...up); cam.position.copy(dir).multiplyScalar(far); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const right = V(0, 0, 0), top = V(0, 0, 0), back = V(0, 0, 0); cam.matrixWorld.extractBasis(right, top, back);
  const toWorld = (x, y, z) => V(0, 0, 0).addScaledVector(right, x).addScaledVector(top, y).addScaledVector(back, z);
  const lamp = (power, near) => { const l = near ? new THREE.SpotLight(0xffffff, power * near * near, 0, 0.75, 0.6, 2) : new THREE.DirectionalLight(0xffffff, power); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.008; if (near) l.shadow.camera.near = 0.8; else Object.assign(l.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 20 }); scene.add(l, l.target); return l; };
  const k = lamp(keyPower, reach), d = lamp(sky), radical = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  renderer.setSize(W, H, false); renderer.setRenderTarget(sum); renderer.clear(); renderer.autoClear = true;
  for (let i = 0; i < SHOTS; i++) {
    const [a, b, c, e, f, g] = [2, 3, 5, 7, 11, 13].map(p => radical(i + 1, p)), around = a * Math.PI * 2, r = Math.sqrt(b);
    const kd = V(...key).normalize(), ka = spin ? around : 0, kx = kd.x * Math.cos(ka) - kd.y * Math.sin(ka), ky = kd.x * Math.sin(ka) + kd.y * Math.cos(ka);
    k.position.copy(toWorld(kx + (c - 0.5) * 2 * soft, ky + (e - 0.5) * 2 * soft, kd.z)).normalize().multiplyScalar(reach);
    d.position.copy(toWorld(r * Math.cos(around), r * Math.sin(around), Math.sqrt(1 - b) + 0.08)).normalize().multiplyScalar(8);
    turn?.(i / SHOTS); if (spin) scene.environmentRotation.setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(back, around));
    cam.setViewOffset(W, H, (f - 0.5) * 1.3, (g - 0.5) * 1.3, W, H);
    renderer.setRenderTarget(one); renderer.render(scene, cam);
    quad.material = add; add.uniforms.t.value = one.texture; add.uniforms.w.value = 1 / SHOTS; renderer.autoClear = false; renderer.setRenderTarget(sum); renderer.render(quad, flat); renderer.autoClear = true;
  }
  const last = new THREE.WebGLRenderTarget(W, H); quad.material = develop; develop.uniforms.t.value = sum.texture; develop.uniforms.exposure.value = exposure; renderer.setRenderTarget(last); renderer.render(quad, flat);
  const px = new Uint8Array(W * H * 4), image = new ImageData(W, H); renderer.readRenderTargetPixels(last, 0, 0, W, H, px); for (let y = 0; y < H; y++) image.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; canvas.getContext('2d').putImageData(image, 0, 0);
  await say(name + '.webp', await new Promise(ok => canvas.toBlob(ok, 'image/webp', quality)));
  [one, sum, last].forEach(t => t.dispose()); renderer.setRenderTarget(null); cam.clearViewOffset(); cam.updateProjectionMatrix();
  return ([x, y, z]) => { const p = V(x, y, z).project(cam); return [+((p.x + 1) / 2 * size[0]).toFixed(1), +((1 - p.y) / 2 * size[1]).toFixed(1)]; };   // where a point of the model lands in the drawing
}

async function gpu() {
  const M = makeMaterials(), root = new THREE.Group(), holder = new THREE.Group(), card = buildGpu(M, holder, { cables: false }); card.root.position.set(0, 0, -GPU.h / 2); root.add(holder);
  card.strip.color.set(0x8c919b);
  const environment = studio([[12, 7, [-5, 2, 9], 9], [5, 9, [-10, 4, -3], 5.5], [3, 9, [-7, -9, 0], 4.5]]), tilt = 14 * Math.PI / 180, size = [520, 236], unit = 171, wide = 160;   // wide: the card's own scale, a little smaller so the lens can lean in
  relight(root);
  const base = { view: [-Math.cos(tilt), 0, Math.sin(tilt)], up: [0, 0, 1], environment, key: [-0.75, 0.85, 0.95], keyPower: 3.4, sky: 1 };
  const at = await shoot('gpu-card', root, { ...base, size, frame: [-260 / wide, 260 / wide, -118 / wide, 118 / wide], exposure: 1.65 });
  const z = v => v - GPU.h / 2, EDGE = trace({ origin: [0.075, GPU.len / 2, z(GPU.h)], o: [98, 690], k: 478, X: [0, -1, 0], Y: [1, 0, 0] }), spot = (u, v, h = 0) => at(EDGE.at(u, v, h).toArray());
  await say('log', JSON.stringify({ unit, squash: Math.cos(tilt), fans: GPU_FANS.map(y => at([-0.43, y, z(GPU.fanZ)])), fanEdge: at([-0.43, 0.838 * 0.485, z(GPU.fanZ)]), fanPicture: 0.838 * 0.485 * unit, strip: [spot(862, 920, 0.031), spot(1146, 920, 0.031)], logo: spot(1012, 889, 0.03), plugs: [spot(1140, 700), spot(1440, 750)], fingers: [at([0, GPU.len / 2 - 0.5, z(0.07)]), at([0, GPU.len / 2 - 1.29, z(-0.005)])], bracket: [at([-0.37, GPU.len / 2 + 0.022, z(1.18)]), at([-0.37, GPU.len / 2 + 0.006, z(-0.02)])], tail: at([-0.38, -GPU.len / 2, z(0.6)]) }));
  // the fans on their own, seen square on: still, and smeared all the way round
  const rotorSize = 0.838 * 0.5, px = Math.ceil(rotorSize * unit) * 2 + 4;
  for (const [name, mirrored] of [['gpu-fan', true], ['gpu-fan-mid', false]]) {
    const fan = buildFan('gpu', 0.838, makeMaterials(), { value: new THREE.Color() }), only = new THREE.Group(); only.add(fan.rotor); if (mirrored) fan.rotor.children[0].scale.y = -1; fan.rotor.rotation.y = 0; relight(only);
    const shot = { view: [0, 0, -1], up: [0, 1, 0], size: [px, px], frame: [-px / 2 / unit, px / 2 / unit, -px / 2 / unit, px / 2 / unit], environment: studio([[7, 7, [0, 5, -9], 3], [4, 9, [8, 0, -6], 1.6]]), key: [-0.6, 0.6, 1], spin: true, exposure: 1.75 };
    await shoot(name, only, shot); if (mirrored) await shoot('gpu-fan-blur', only, { ...shot, turn: t => { fan.rotor.rotation.z = t * Math.PI * 2; } });
  }
  await say('log', `rotor picture ${px} px`);
}
async function cpu() {
  const root = buildCpu(), S = CPU_BOX[0]; relight(root);
  await shoot('cpu-package', root, { view: [0, 0, 1], up: [0, 1, 0], size: CPU_BOX, frame: [-S / 320, S / 320, -CPU_BOX[1] / 320, CPU_BOX[1] / 320], environment: studio([[9, 6, [-4, 5, 9], 4.5], [4, 9, [-10, -1, 5], 3], [5, 3, [7, -7, 7], 2]]), key: [-0.8, 1, 0.9], keyPower: 3.2, sky: 0.8, soft: 0.2, reach: 2.6, glossy: 0.55, exposure: 1.3 });
}
try { await Promise.all(['900 150px "Inter Variable"', '600 40px "Inter Variable"'].map(f => document.fonts.load(f))); await gpu(); await cpu(); await say('done'); } catch (e) { await say('error', String(e.stack || e)); }
