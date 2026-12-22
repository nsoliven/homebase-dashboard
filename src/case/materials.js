// The palette of real surfaces in the build. `bake` overrides how a surface bounces light in the baked volume.
import * as THREE from 'three';
import { lit } from './light-volume.js';
import * as T from './textures.js';

const WHITE = 0xd3d4d6;   // Snow is a satin powder coat, not paper white
export function makeMaterials() {
  const braid = T.braid([46, 5]), white = { a: 0.72 };
  const M = {
    // inside
    steelWhite: lit({ color: WHITE, roughness: 0.5, grain: 210, bake: white }),
    plasticWhite: lit({ color: 0xdcdde0, roughness: 0.42, bake: white }),
    sleeve: lit({ color: 0xd9dadd, roughness: 0.82, bumpMap: braid, bumpScale: 1.6, bake: white }),
    rubber: lit({ color: 0x141518, roughness: 0.78 }),
    black: lit({ color: 0x1b1c1f, roughness: 0.46, grain: 120 }),
    gloss: lit({ color: 0x0c0d0f, roughness: 0.2 }),
    cable: lit({ color: 0x17181b, roughness: 0.5 }),
    gun: lit({ color: 0x2b2e35, roughness: 0.34, metalness: 0.85 }),
    gunLight: lit({ color: 0x666c78, roughness: 0.3, metalness: 0.85 }),
    alu: lit({ color: 0xb4b9c3, roughness: 0.28, metalness: 0.95 }),
    nickel: lit({ color: 0xccd0d8, roughness: 0.15, metalness: 1 }),
    satin: lit({ color: 0x202226, roughness: 0.4, metalness: 0.35, grain: 150 }),   // MSI's powder-coated heatsinks
    silver: lit({ color: 0x8f959e, roughness: 0.38, metalness: 0.3, grain: 130 }),
    copper: lit({ color: 0x8a5236, roughness: 0.36, metalness: 1 }),
    capGrey: lit({ color: 0x85868f, roughness: 0.55, metalness: 0.15 }),
    fr4: lit({ color: 0x94985f, roughness: 0.6 }),
    darkNickel: lit({ color: 0x5d6067, roughness: 0.24, metalness: 0.95 }),
    taupe: lit({ color: 0x9c948b, roughness: 0.6 }),
    greyPlug: lit({ color: 0xa9aaad, roughness: 0.55 }),
    gold: lit({ color: 0xc79a45, roughness: 0.25, metalness: 1 }),
    screw: lit({ color: 0xaeb4bf, roughness: 0.24, metalness: 1 }),
    ceramic: lit({ color: 0x74614c, roughness: 0.6 }),
    pcb: lit({ color: 0xffffff, map: T.pcb(), roughness: 0.4, metalness: 0.1, bake: { a: 0.03 } }),
    core: lit({ color: 0xffffff, map: T.radCore(12, 35), roughness: 0.42, metalness: 0.6, bake: { a: 0.35 } }),
  };
  // the shell: every one of these fades together in X-ray
  const shell = {
    coat: lit({ zone: 'out', color: WHITE, roughness: 0.48, grain: 210, bake: white }),
    rubber: lit({ zone: 'out', color: 0x101114, roughness: 0.8 }),
    port: lit({ zone: 'out', color: 0x08090b, roughness: 0.6 }),
    portBlue: lit({ zone: 'out', color: 0x123a8c, roughness: 0.45 }),
    metal: lit({ zone: 'out', color: 0xaeb4bf, roughness: 0.25, metalness: 1 }),
    // the white ceramic border printed on the back of each pane: light from the case bleeds through it
    frit: lit({ zone: 'out', color: 0xd8d9db, roughness: 0.32, trans: 0.42, bias: 0.12, bake: white }),
  };
  shell.glass = glass();
  Object.values(shell).forEach(m => { m.userData.shell = true; });
  return { ...M, shell };
}

// Glass adds its reflections and barely tints what is behind it
function glass() {
  const m = lit({ zone: 'out', color: 0x06080b, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false, bake: { skip: true } });
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.userData.glass = true;
  return m;
}
