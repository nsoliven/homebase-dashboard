// Assembles the whole build. Has no renderer or page dependencies, so the light bake can load it in Node too.
import * as THREE from 'three';
import { FANS, GPU_FANS, GPU, BZ } from './layout.js';
import { light } from './light-volume.js';
import { makeMaterials } from './materials.js';
import { buildShell } from './parts/shell.js';
import { buildInterior, buildDesk } from './parts/interior.js';
import { buildBoard } from './parts/board.js';
import { buildGpu } from './parts/gpu.js';
import { buildCooler } from './parts/cooler.js';
import { buildFan } from './parts/fan.js';

const Z = new THREE.Vector3(0, 0, 1);
const breathe = () => new Promise(r => setTimeout(r));   // the dashboard shares this thread, so hand it back between parts
export async function buildModel(scene) {
  const M = makeMaterials(), color = light.lvColor;
  await breathe(); const shell = buildShell(M); scene.add(shell.root); await breathe();
  buildInterior(M, scene); const desk = buildDesk(scene); await breathe(); const board = buildBoard(M, scene); await breathe(); const gpu = buildGpu(M, scene); await breathe(); const cooler = buildCooler(M, scene, color); await breathe();
  const fans = [...FANS, ...GPU_FANS.map((dy, i) => ({ group: 'gpu', kind: 'gpu', size: 0.838, pos: [GPU.x - 0.375, GPU.y + dy, BZ + GPU.fanZ], normal: [1, 0, 0], spin: i === 1 ? -1 : 1 }))].map((spec, idx) => {
    const f = buildFan(spec.kind, spec.size, M, color); f.group = spec.group; f.pos = new THREE.Vector3(...spec.pos); f.spin = spec.spin || 1; f.idx = idx; f.root.position.copy(f.pos); f.root.name = 'fan-' + spec.group;
    f.aim = n => { f.normal = n.clone().normalize(); f.root.quaternion.setFromUnitVectors(Z, f.normal); }; f.aim(new THREE.Vector3(...spec.normal)); if (spec.group === 'gpu' && f.spin > 0) f.rotor.children[0].scale.y = -1;   // the outer two fans are mirror images of the middle one
    scene.add(f.root); return f;
  });
  return { M, shell, desk, board, gpu, cooler, fans };
}
