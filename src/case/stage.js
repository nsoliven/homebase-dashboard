// Renderer, reflections, lighting modes and post-processing.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
/* Lit surfaces keep their hue, but a bare LED overexposes the way it does on camera: each channel clips on its own, so blue
   burns through azure to an icy core instead of flattening to one blue. */
const TONE = THREE.ShaderChunk.tonemapping_pars_fragment, toneFn = TONE.indexOf('vec3 NeutralToneMapping'), toneBody = TONE.slice(toneFn)
  .replace('color *= toneMappingExposure;', 'color *= toneMappingExposure; float hot = max( color.r, max( color.g, color.b ) ); vec3 led = 1.0 - exp( - ( color + 0.085 * max( 0.0, hot - 2.6 ) ) * 1.15 ); float burn = smoothstep( 1.3, 3.4, hot );')
  .replace('color -= offset;', '')   // that subtraction is for matching flat product colours; here it turns dark grey parts into black with a tint
  .replace('Desaturation = 0.15', 'Desaturation = 0.05').replace('return mix( color, vec3( newPeak ), g );', 'return mix( mix( color, vec3( newPeak ), g ), led, burn );');
if (!toneBody.includes('led, burn') || !toneBody.includes('float burn') || toneBody.includes('color -= offset')) console.warn('LED tone curve not applied');
THREE.ShaderChunk.tonemapping_pars_fragment = TONE.slice(0, toneFn) + toneBody;
import { light } from './light-volume.js';

export const small = matchMedia('(max-width: 640px)').matches;
export const canvas = document.getElementById('view');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.info.autoReset = false;   // the readout counts a whole frame, not its last pass
renderer.toneMapping = THREE.NeutralToneMapping;   // keeps a saturated LED colour saturated as it gets brighter
export const scene = new THREE.Scene();
export const cam = new THREE.PerspectiveCamera(34, 1, 0.25, 70);

/* a small photo studio: overhead softbox, two strip lights and a dim room, used for reflections on the outside of the case */
const pmrem = new THREE.PMREMGenerator(renderer);
function studio() {
  const s = new THREE.Scene(), add = (w, h, pos, power, color = 0xffffff) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), d = g.createRadialGradient(32, 32, 6, 32, 32, 44); d.addColorStop(0, '#fff'); d.addColorStop(0.7, '#bbb'); d.addColorStop(1, '#000'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'varying vec3 p;void main(){float y=p.y*0.5+0.5;gl_FragColor=vec4(mix(vec3(0.055,0.058,0.066),vec3(0.34,0.35,0.38),smoothstep(0.25,1.0,y)),1.0);}' })));
  add(11, 7, [2, 12, 3], 5.2); add(3.4, 10, [-12, 4, 5], 8.5, 0xffffff); add(2, 11, [12, 4, -3], 3.4, 0xfff3e6); add(6, 2, [-2, 6, -13], 3.2); add(5, 6, [6, 5, 13], 0.9);
  return pmrem.fromScene(s, 0.02).texture;
}
scene.environment = studio();
const key = new THREE.DirectionalLight(0xffffff, 1); key.position.set(4.6, 11.5, 8.2); key.target.position.set(0, 2.8, 0); scene.add(key, key.target);
key.castShadow = true; { const c = key.shadow.camera; c.left = -4.6; c.right = 4.6; c.top = 4.9; c.bottom = -4.6; c.near = 6; c.far = 24; const s = small ? 1024 : 4096; key.shadow.mapSize.set(s, s); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 2.2; }
const rim = new THREE.DirectionalLight(0xf6f7fa, 0.5); rim.position.set(-8, 5, -7); scene.add(rim);

/* what the inside of the case reflects: a capture of the case itself, retaken when the lighting changes */
const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false }), cubeCam = new THREE.CubeCamera(0.05, 30, cubeRT); cubeCam.position.set(0.15, 3.1, 0.95); scene.add(cubeCam);
let rgbNow = false, glassMats = null, inside = null, insideMats = null, captureAt = 0;
function capture() {
  insideMats ??= (() => { const s = new Set(); scene.traverse(o => o.isMesh && [].concat(o.material).forEach(m => m.userData?.zone === 'in' && s.add(m))); return [...s]; })();
  const hidden = []; scene.traverse(o => { if ((o.userData.fx || o.material?.userData?.glass) && o.visible) { hidden.push(o); o.visible = false; } });
  const tm = renderer.toneMapping, bg = scene.background; renderer.toneMapping = THREE.NoToneMapping; scene.background = scene.environment; scene.backgroundIntensity = scene.environmentIntensity * (rgbNow ? 0.25 : 1);   // the studio shows through the glass
  for (let pass = 0; pass < 2; pass++) {   // the first pass drops the old reflections, the second lets parts reflect each other
    insideMats.forEach(m => { m.envMapIntensity = pass; }); cubeCam.update(renderer, scene);
    const next = pmrem.fromCubemap(cubeRT.texture); insideMats.forEach(m => { if (!m.envMap) m.needsUpdate = true; m.envMap = next.texture; m.envMapIntensity = 1; }); inside?.dispose(); inside = next;
  }
  renderer.toneMapping = tm; scene.background = bg; hidden.forEach(o => { o.visible = true; });
}
export const recapture = () => { captureAt = performance.now() + (inside ? 60 : 0); };

/* post: soft contact shadows, bloom on real highlights, then tone mapping with a little vignette and dither */
const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, cam));
const gtao = new GTAOPass(scene, cam, 2, 2); gtao.updateGtaoMaterial({ radius: 0.24, distanceExponent: 1.4, thickness: 0.6, scale: 1.15, samples: 20 }); gtao.output = GTAOPass.OUTPUT.Off; gtao.needsSwap = false; composer.addPass(gtao);
// contact shadows only darken reflected light: a glowing LED or a lit slot is left alone
const shade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tAO: { value: null }, uOn: { value: 1 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: 'uniform sampler2D tDiffuse,tAO;uniform float uOn;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);float m=max(c.r,max(c.g,c.b));c.rgb*=min(1.0,8.0/max(m,1e-3));float lit=smoothstep(0.55,1.7,m);gl_FragColor=vec4(c.rgb*mix(1.0,texture2D(tAO,vUv).r,0.85*uOn*(1.0-lit)),c.a);}' }); composer.addPass(shade);
{ const size = gtao.setSize.bind(gtao), draw = gtao.render.bind(gtao); let list = null;   // one sample per CSS pixel is plenty for soft shadows; blind to glass, air and glows
  gtao.setSize = (w, h) => { const k = Math.max(1, renderer.getPixelRatio()); size(Math.ceil(w / k), Math.ceil(h / k)); };
  gtao.render = (...a) => { list ??= (() => { const l = []; scene.traverse(o => { if (o.userData.fx || o.material?.userData?.glass || o.isSprite || o.userData.print) l.push(o); }); return l; })(); const on = list.filter(o => o.visible); on.forEach(o => { o.visible = false; }); draw(...a); shade.uniforms.tAO.value = gtao.pdRenderTarget.texture; on.forEach(o => { o.visible = true; }); }; }
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.5, 0.92); { // the stock filter picks highlights by luminance, which counts blue at 7%: blue LEDs would never bloom. Go by the brightest channel.
  const m = bloom.materialHighPassFilter, src = m.fragmentShader; m.fragmentShader = src.replace(/float v = [^;]+;/, 'float v = max( texel.r, max( texel.g, texel.b ) );'); if (m.fragmentShader === src) console.warn('bloom filter not patched'); }
composer.addPass(bloom);
const output = new OutputPass(); output.material.fragmentShader = output.material.fragmentShader.replace(/}\s*$/, `
  vec2 q=vUv-0.5; gl_FragColor.rgb*=1.0-dot(q,q)*0.55; gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0; }`); composer.addPass(output);

const look = new THREE.Vector3(0.4, 3, 0);
/* RGB on turns the room down to a warm evening; RGB off is a product shot */
export function setLighting(rgbOn, color) {
  rgbNow = rgbOn; light.lvColor.value.copy(color).multiplyScalar(rgbOn ? 1.35 : 0);
  glassMats ??= (() => { const s = new Set(); scene.traverse(o => o.material?.userData?.glass && s.add(o.material)); return [...s]; })(); glassMats.forEach(m => { m.envMap = scene.environment; m.envMapIntensity = rgbOn ? 0.07 : 0.8; });   // a dark room has no softboxes to mirror
  light.lvAmbient.value.set(...(rgbOn ? [0.020, 0.018, 0.019] : [1.4, 1.41, 1.42]));
  scene.environmentIntensity = rgbOn ? 0.30 : 1.05; key.intensity = rgbOn ? 0.03 : 2.1; key.color.set(rgbOn ? 0xfff0e2 : 0xfffaf4); rim.intensity = rgbOn ? 0.14 : 0.9;
  scene.background = new THREE.Color(rgbOn ? 0x030407 : 0x0a0c11); bloom.threshold = 1.6; renderer.toneMappingExposure = rgbOn ? 1.5 : 0.95;
  renderer.shadowMap.needsUpdate = true; recapture();
}

/* resolution follows the machine: start sharp, step down if frames run long, step back up when there is room */
const MAX = Math.min(devicePixelRatio, small ? 1.5 : 2), pinned = new URLSearchParams(location.search).has('hq'); let dpr = MAX, avg = 0, seen = 0, calm = 0;
const onSize = []; export const whenResized = f => { onSize.push(f); };
export function resize() { const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return; renderer.setPixelRatio(dpr); renderer.setSize(r.width, r.height, false); composer.setPixelRatio(dpr); composer.setSize(r.width, r.height); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); onSize.forEach(f => f(r, dpr)); }
function adapt(ms) {
  if (pinned || document.hidden || ms > 250) return; avg += (ms - avg) * 0.06; if (++seen < 70) return; seen = 0;
  if (avg > 24) { calm = 0; if (gtao.enabled && dpr <= 1.25) gtao.enabled = false; else if (dpr > 1) { dpr = Math.max(1, dpr - 0.25); resize(); } else if (dpr > 0.75 && avg > 34) { dpr = 0.75; resize(); } }
  else if (avg < 17.5 && ++calm > 8 && !gtao.enabled) { gtao.enabled = true; calm = -40; }
}
if (small) gtao.enabled = false;
export function render(ms) { renderer.info.reset(); if (captureAt && performance.now() >= captureAt) { captureAt = 0; capture(); }
  bloom.strength = rgbNow ? 0.11 + 0.25 * THREE.MathUtils.smoothstep(cam.position.distanceTo(look), 3, 12) : 0.05;   // glow from across the room, detail up close
  shade.uniforms.uOn.value = gtao.enabled ? 1 : 0; composer.render(); adapt(ms); }
export const quality = () => ({ dpr, ao: gtao.enabled, frameMs: +avg.toFixed(1), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles });
/* Get ready without freezing the page: shaders compile off the main thread, then textures, reflections and the effect
   passes each get a turn of their own instead of all landing in the first frame. */
const breathe = () => new Promise(r => setTimeout(r));
export async function warmUp() {
  renderer.setRenderTarget(rt); const compiled = renderer.compileAsync(scene, cam); renderer.setRenderTarget(null); await compiled;
  const maps = new Set(); scene.traverse(o => [].concat(o.material || []).forEach(m => ['map', 'bumpMap', 'emissiveMap'].forEach(k => m[k] && maps.add(m[k]))));
  for (const t of maps) { renderer.initTexture(t); await breathe(); }
}
export async function firstLight() { captureAt = 0; capture(); await breathe(); composer.render(); await breathe(); }
