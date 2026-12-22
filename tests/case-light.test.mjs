import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GRID, DESK } from '../src/case/light-volume.js';

// A changed grid with an old light.bin renders as coloured noise instead of failing.
test('the baked case light matches the grid the shaders read', () => {
  const cells = GRID.n.reduce((a, b) => a * b, 1), bytes = readFileSync(new URL('../src/case/light.bin', import.meta.url));
  assert.equal(bytes.length, cells * 8 + DESK.n[0] * DESK.n[1] * 2, 'run: npm run bake:case');
  assert.ok(bytes.subarray(0, cells * 4).some((v, i) => i % 4 === 0 && v > 60), 'the RGB volume is not empty');
});
