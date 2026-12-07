import assert from 'node:assert/strict';
import { yBus, powerFlow, powerTolerance, branch13, estimationH, originalReadings,
  originalSigma, predictAngles, fitAngles, measurementRank } from '../assets/js/elct751/network-solvers.js';
import { networkExampleModels } from '../assets/js/elct751/network-example-models.js';

const near = (actual, expected, tolerance = 1e-9) => assert.ok(
  Math.abs(actual - expected) <= tolerance, `Expected ${expected}, got ${actual}`
);
for (const matrix of Object.values(yBus())) {
  for (const [i, row] of matrix.entries()) {
    near(row.reduce((sum, value) => sum + value), 0);
    row.forEach((value, j) => near(value, matrix[j][i]));
  }
}

const pv = powerFlow();
assert.equal(pv.converged, true);
assert.equal(pv.trace.length, 5);
assert.ok(pv.trace.at(-2).error > powerTolerance);
assert.ok(pv.state.error < powerTolerance);
near(pv.firstCorrection[0], .000082772321);
near(pv.state.v[2], .955106504);
near(pv.state.q[1] + .30, .212493638);
near(branch13(pv.state).loss, .017459700);
near(branch13(pv.state).apparent, .485855060);
const pq = powerFlow({ q2: -.20 });
assert.equal(pq.converged, true);
near(pq.state.v[1], 1.014069527);
near(pq.state.q[1], -.20);
const stopped = powerFlow({ maxUpdates: 1 });
assert.equal(stopped.converged, false);
assert.equal(stopped.trace.length, 2);
near(stopped.state.error, .041844977);
for (const pd3 of [0, 1.5, 3]) for (const qd3 of [0, 1, 2]) {
  for (const initialVoltage of [.35, 1, 1.25]) for (const initialAngle of [-80, 0, 80]) {
    const fit = powerFlow({ pd3, qd3, initialVoltage, initialAngle, maxUpdates: 20 });
    assert.ok(fit.trace.length > 0 && fit.trace.length <= 21);
    assert.ok(fit.trace.every(step => Number.isFinite(step.error) && step.v.every(v => v > 0 && Number.isFinite(v))));
    if (fit.converged) assert.ok(fit.state.error < powerTolerance);
  }
}

for (const [i, value] of predictAngles([-.04, -.09]).entries()) {
  near(value, [.16, .20, .18, -.09][i]);
}
const fit = fitAngles(originalReadings, originalSigma);
near(fit.angles[0], -.051110048);
near(fit.angles[1], -.100550239);
near(fit.objective, .033361244);
const changed = [...originalReadings];
changed[2] = .270;
const flagged = fitAngles(changed, originalSigma);
near(flagged.normalized[2], 3.265432055);
near(flagged.objective, 10.684210526);
for (const sd of [.001, .020, .2]) {
  const measured = networkExampleModels['state-estimation-residuals']({ p13: .27, s13: sd });
  assert.ok(measured.chart.series.flatMap(series => series.values).every(Number.isFinite));
}
assert.equal(measurementRank([]).rank, 0);
assert.equal(measurementRank([estimationH[0], estimationH[0]]).rank, 1);
assert.equal(measurementRank([estimationH[0], estimationH[1]]).rank, 2);
for (let i = 0; i < estimationH.length; i += 1) {
  assert.equal(measurementRank(estimationH.filter((_, j) => i !== j)).rank, 2);
}
console.log('ELCT 751 network model checks passed.');
