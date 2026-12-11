import assert from 'node:assert/strict';
import { solveTwoBus } from '../assets/js/five-bus-dispatch/two-bus-model.mjs';

for (const [load, limit, genA, genB, cost, priceB] of [
  [40, 30, 30, 10, 650, 35],
  [40, 40, 40, 0, 400, 35],
  [40, 41, 40, 0, 400, 10],
  [60, 30, 30, 30, 1350, 35],
  [40, 0, 0, 40, 1400, 35],
  [0, 30, 0, 0, 0, 10],
  [0, 0, 0, 0, 0, 35],
  [100, 100, 100, 0, 1000, 35]
]) {
  const result = solveTwoBus(load, limit);
  assert.deepEqual(result, {
    genA, genB, atLimit: load >= limit, cost, priceA: 10, priceB
  });
  assert.equal(result.genA + result.genB, load);
  assert.equal(solveTwoBus(load + 1, limit).cost - cost, priceB);
}

console.log('Two-bus dispatch: base case, prices at the capacity boundary, and zero endpoints passed.');
