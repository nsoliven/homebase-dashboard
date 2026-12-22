// The build in the scene, and everything that changes how it looks: RGB, panels, heat and fan motion.
import * as THREE from 'three';
import { GPU, PUMP, RAD, BZ } from './layout.js';
import { GROUPS, rpmOf, selection } from './state.js';
import { setLight } from './light-volume.js';
import { scene, setLighting, renderer, recapture } from './stage.js';
import { useFans, reduce, setRoom } from './air.js';
import { buildModel } from './model.js';
import * as T from './textures.js';
import lightUrl from './light.bin?url';

const model = await buildModel(scene); export const fans = model.fans; useFans(fans);
const parked = [0.4, 2.97, -1.75];   // where the card's fans came to rest in the owner's photo
fans.forEach(f => { f.phase = f.group === 'gpu' ? parked[f.idx - fans.findIndex(q => q.group === 'gpu')] : f.idx * 1.7; f.sel.material.color.set(GROUPS[f.group].color); });
export const lightReady = fetch(lightUrl).then(r => r.arrayBuffer()).then(b => { setLight(new Uint8Array(b)); recapture(); }).catch(() => {});   // without it the case is only dimmer

/* one key light, one shadow map: everything solid casts and receives, glass and glows stay out */
scene.traverse(o => { if (!o.isMesh || o.userData.fx || !o.material.isMeshStandardMaterial || o.material.userData.glass) return; o.receiveShadow = true; o.castShadow = !o.material.transparent && o.name !== 'desk'; });

/* RGB: off, or on in one colour, the way OpenRGB sets it */
export const rgb = { on: false, color: new THREE.Color(0x2f5bff) }; const tint = new THREE.Color(), BLACK = new THREE.Color(0);
export function paintRgb() {
  const on = rgb.on, c = tint.copy(rgb.color); c.setRGB(c.r ** 1.3, c.g ** 1.3, c.b ** 1.3);   // LEDs are purer than a screen's version of their colour
  c.multiplyScalar(1 / Math.max(1, (c.r + c.g + c.b) / 1.2));   // white drives all three dies: share the power, or it buries every detail
  setLighting(on, c); setRoom(on ? 0.3 : 0.5);
  model.board.rgb.forEach(m => { m.emissive.copy(on ? c : BLACK); m.emissiveIntensity = 3.6; });
  model.gpu.logo.emissive.copy(on ? c : BLACK); model.gpu.logo.emissiveIntensity = 1.5; model.gpu.strip.emissive.copy(on ? c : BLACK); model.gpu.strip.emissiveIntensity = 3.6;
  model.shell.ioRing.material.color.setRGB(1, 1, 1).multiplyScalar(on ? 2 : 0.9);
  fans.forEach(f => { if (f.blur) { f.blur.visible = on; if (f.blur.userData.twin) f.blur.userData.twin.visible = on; } });
}

/* Case, X-ray, Bare */
const shellMats = Object.values(model.M.shell), prints = []; model.shell.root.traverse(o => o.userData.print && prints.push(o));
shellMats.forEach(m => { m.userData.was = { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite }; });
export function setPanels(k) {
  model.shell.root.visible = k !== 'off'; const ghost = k === 'ghost';
  shellMats.forEach(m => { const w = m.userData.was; m.transparent = ghost || w.transparent; m.opacity = ghost && !m.userData.glass ? 0.1 : w.opacity; m.depthWrite = !ghost && w.depthWrite; m.needsUpdate = true; });
  prints.forEach(o => { o.visible = !ghost; }); model.shell.root.traverse(o => { if (o.isMesh && !o.userData.fx && o.material.isMeshStandardMaterial && !o.material.userData.glass) o.castShadow = k === 'on'; }); renderer.shadowMap.needsUpdate = true;
}

/* heat glows */
const glowTex = T.glow(), glows = [[GPU.x - 0.3, GPU.y, BZ + 0.6, 2.5, 0xffb27a], [RAD.x - 0.25, RAD.y, RAD.z, 1.2, 0xffa870], [PUMP.x, PUMP.y, BZ + 0.4, 1.3, 0xffbe8c]].map(([x, y, z, s, color]) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(x, y, z); m.scale.setScalar(s); m.userData.size = s; m.userData.fx = true; scene.add(m); return m; });
export const setHeat = on => glows.forEach(g => { g.visible = on; });
export const showCpuTemp = () => model.board.debug(GROUPS.rad.temp);

export function animate(t, dt, hover) {
  const since = t - selection.at, ring = selection.at < 0 ? 0 : since < 1.2 ? 1 : 0.55;   // nothing ringed until you pick a group; then a bright flash that settles
  fans.forEach(f => {
    const rpm = GROUPS[f.group].readonly ? 0 : rpmOf(f.group), speed = reduce ? 0 : Math.min(rpm / 60, 2.2) * Math.PI * 2 * 0.55;   // capped well below the strobe point
    f.phase += speed * dt * f.spin; f.rotor.rotation.z = f.phase; if (f.blur) { f.blur.material.uniforms.uPhase.value = f.phase; f.blur.material.uniforms.uAmt.value = 0.55 + Math.min(1, rpm / 2400) * 0.5; }
    f.sel.material.opacity = (f.group === selection.group ? 0.95 * ring : 0) + (hover && hover.group === f.group && f.group !== selection.group ? 0.5 : 0); f.sel.visible = f.sel.material.opacity > 0;
  });
  const cpu = Math.max(0, (GROUPS.rad.temp - 35) / 45), gpu = Math.max(0, (GROUPS.gpu.temp - 28) / 50), pulse = reduce ? 1 : 1 + Math.sin(t * 1.1) * 0.05;
  [gpu * 0.022 + 0.002, cpu * 0.03 + 0.003, cpu * 0.025 + 0.003].forEach((o, i) => { glows[i].material.opacity = o * (rgb.on ? 0.3 : 0.6); glows[i].scale.setScalar(glows[i].userData.size * pulse); });
}
