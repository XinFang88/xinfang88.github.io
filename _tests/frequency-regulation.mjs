import assert from 'node:assert/strict';
import { grid, simulateFrequency } from '../assets/js/frequency-regulation-model.mjs';

const near = (actual, expected, tolerance = 1e-5) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`);
const last = result => result.points.at(-1);

const base = simulateFrequency();
const noAgc = simulateFrequency({ agc: false });
const lowInertia = simulateFrequency({ synchronousInertia: 2 });
const noVirtual = simulateFrequency({ inverterInertia: 0 });
const strong = simulateFrequency({ synchronousDroop: 2, inverterDroop: 2, agc: false });

near(base.initialRoCoF, -50 * 60 / (2 * 4 * grid.synchronousBase));
near(lowInertia.initialRoCoF, 2 * base.initialRoCoF);
near(noVirtual.initialRoCoF, base.initialRoCoF);
near(strong.initialRoCoF, base.initialRoCoF);
near(lowInertia.primaryFrequency, base.primaryFrequency);
near(noVirtual.primaryFrequency, base.primaryFrequency);
near(base.nadir.frequency, 59.7474, 0.001);
assert.ok(base.nadir.frequency > lowInertia.nadir.frequency);
assert.ok(base.nadir.frequency > noVirtual.nadir.frequency);
assert.ok(strong.nadir.frequency > base.nadir.frequency);
assert.ok(strong.primaryFrequency > base.primaryFrequency);
near(last(noAgc).frequency, noAgc.primaryFrequency);
near(last(base).frequency, grid.frequency, .001);
near(last(base).secondary, 50, .15);
near(last(noAgc).secondary, 0);
const agcIndex = base.points.findIndex(({ t }) => t === grid.agcStart);
for (const point of base.points.slice(0, agcIndex + 1)) near(point.secondary, 0);
near(base.points[agcIndex].frequency, noAgc.points[agcIndex].frequency);

const capped = simulateFrequency({ load: 100, synchronousDroop: 12, inverterDroop: 2, agc: false });
near(last(capped).inverter, grid.inverterLimit);
near(last(capped).frequency, capped.primaryFrequency);

const spinning = simulateFrequency({ droopEnabled: false, inverterInertia: 0, agc: false });
const mass = 2 * 4 * grid.synchronousBase / grid.frequency;
near(spinning.initialRoCoF, base.initialRoCoF);
for (const point of spinning.points) {
  near(point.governor, 0);
  near(point.inverter, 0);
  near(point.secondary, 0);
  near(point.frequency, grid.frequency - 50 / grid.damping * (1 - Math.exp(-grid.damping * point.t / mass)));
}

for (const synchronousInertia of [1, 9]) for (const inverterInertia of [0, 8]) {
  for (const synchronousDroop of [2, 12]) for (const inverterDroop of [2, 12]) {
    for (const load of [10, 100]) for (const agc of [true, false]) {
      const result = simulateFrequency({ synchronousInertia, inverterInertia, synchronousDroop, inverterDroop, load, agc });
      assert.equal(last(result).t, grid.duration);
      assert.ok(result.nadir.frequency > 55 && result.nadir.frequency < grid.frequency);
      let t = -1;
      for (const point of result.points) {
        assert.ok(point.t > t);
        assert.ok(Math.abs(point.inverter) < grid.inverterLimit + 1e-4);
        near(point.governor + point.inverter + point.secondary + point.inertia + point.loadRelief, load);
        t = point.t;
      }
      if (!agc) near(last(result).frequency, result.primaryFrequency);
      else near(last(result).frequency, grid.frequency, .02);
    }
  }
}
console.log('Frequency regulation: initial RoCoF, nadir, primary equilibrium, AGC transition, power balance and headroom passed.');
