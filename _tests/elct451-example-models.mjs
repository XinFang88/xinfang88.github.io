import assert from 'node:assert/strict';
import { exampleModels as models } from '../assets/js/elct451/example-models.js';

function near(actual, expected, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `Expected ${expected}, got ${actual}`);
}

const seen = new Set();
function calculate(id, input, chart = true) {
  const result = models[id](input);
  seen.add(id);
  assert.ok(result.summary && result.steps.length > 0, id);
  assert.doesNotMatch(result.summary + result.steps.flat().join(' '), /NaN|Infinity|undefined/, id);
  if (chart) {
    assert.ok(result.chart.series.length > 0, id);
    for (const series of result.chart.series) {
      const values = series.values || series.points.flat();
      assert.ok(values.length && values.every(Number.isFinite), id);
      if (result.chart.yScale === 'log') assert.ok(series.points.every(([, y]) => y > 0), id);
    }
  } else assert.equal(result.chart, undefined);
  return result;
}

const bars = result => result.chart.series[0].values;
const pt = (result, series) => result.chart.series[series].points[0];
const reserve = calculate('grid-overview-1', {lost: 30, local: 12, remote: 25, tie: 17});
assert.deepEqual(bars(reserve), [12, 17, 1]);
assert.equal(reserve.warning, true);
assert.deepEqual(bars(calculate('grid-overview-1', {lost: 10, local: 12, remote: 25, tie: 17})), [10, 0, 0]);

const route = calculate('grid-overview-2', {length: 200, ac: .04, dc: .025, fixed: 3});
near(pt(route, 4)[0], 200);
near(pt(route, 4)[1], 8);
assert.match(calculate('grid-overview-2', {length: 300, ac: .02, dc: .04, fixed: 5}).summary, /no positive-distance crossover/);

const storage = calculate('grid-overview-3', {power: 30, pump: 4, gen: 3, efficiency: 80});
assert.deepEqual(storage.chart.series[1].points[2], [9, 32]);
assert.match(storage.summary, /120 MWh.*96 MWh/);

const phasor = calculate('three-phase-1', {frequency: 60, lag: 60});
near(pt(phasor, 3)[0], 1000 / 360);
const power = calculate('three-phase-2', {v: 120, i: 5, lag: 90});
assert.match(power.summary, /^0 W.*600 var/);
near(pt(power, 0)[1], 1.2);
near(pt(power, 1)[1], 0);
const bank = calculate('three-phase-3', {v: 480, q: 36, frequency: 60});
near(pt(bank, 2)[1], 138.155332545);
near(pt(bank, 3)[1] / pt(bank, 2)[1], 3);

const ratio = calculate('transformers-1', {high: 12.47, low: 480});
near(bars(ratio)[0], 12470 / 480);
near(bars(ratio)[1] / bars(ratio)[0], Math.sqrt(3));
const excitation = calculate('transformers-2', {v: 240, i: 1.2, p: 60});
assert.match(excitation.summary, /960 Ω.*204.5 Ω/);
assert.equal(calculate('transformers-2', {v: 240, i: 1, p: 500}, false).warning, true);
const zones = calculate('transformers-3', {v1: 69, v2: 13.8, v3: 4.16, reading: .95});
assert.deepEqual(bars(zones), [69, 13.8, 4.16]);
near(zones.chart.series[1].values[2], 3.952);

near(pt(calculate('line-parameters-1', {r: .6, temp: 80, i: 100}), 1)[1], 22.32);
near(pt(calculate('line-parameters-2', {gmd: 8, gmr: .01, spacing: .4}), 2)[1], .3649403712);
const charge = bars(calculate('line-parameters-3', {length: 20, v: 115, overhead: 10, cable: 200}));
near(charge[0], .9971415082);
near(charge[1], 19.942830165);

near(pt(calculate('line-operation-1', {length: .2, sending: 1}), 3)[1], 1 / Math.cos(.2));
const regulation = calculate('line-operation-2', {p: .8, x: .1, before: .3, after: .1});
near(pt(regulation, 1)[1], 4.8614323763);
near(pt(regulation, 2)[1], 2.8960640647);
const loading = calculate('line-operation-3', {v: 230, surge: 400, length: 25, angle: 25});
near(pt(loading, 2)[1], 132.25);
near(loading.chart.series[0].points[40][1], 312.9301593719);

const row = bars(calculate('power-flow-1', {line31: 3, line32: 4.5, shunt: .8}));
near(row[2], -6.7);
near(row.reduce((sum, value) => sum + value), .8);
const sweep = {a: 4, b: 3, y0: 0, count: 5};
assert.deepEqual(calculate('power-flow-2', {...sweep, jacobi: false}).chart.series[1].points[1], [1, .5]);
assert.deepEqual(calculate('power-flow-2', {...sweep, jacobi: true}).chart.series[1].points[1], [1, 1.5]);
const newton = calculate('power-flow-3', {load: 1.5, x: .4, start: 0, tol: .001});
assert.equal(newton.warning, false);
assert.equal(newton.chart.series[0].points.length, 4);
near(newton.chart.series[0].points.at(-1)[1], 3.272651474e-7, 1e-12);
assert.match(calculate('power-flow-3', {load: 4, x: .4, start: 0, tol: .001}).summary, /No solution/);
assert.match(calculate('power-flow-3', {load: 1.5, x: .4, start: 80, tol: .001}).summary, /left the chosen/);
assert.match(calculate('power-flow-3', {load: 1.25, x: .4, start: -30, tol: .001}).summary, /after 0 updates/);

const dispatch = calculate('grid-economics-1', {demand: 120, cap: 50});
assert.deepEqual(pt(dispatch, 2), [50, 12]);
assert.deepEqual(pt(dispatch, 3), [70, 13.4]);
const transfer = calculate('grid-economics-2', {limit: 55, add: 10, remote: 10, local: 30});
assert.deepEqual(pt(transfer, 1), [55, 1900]);
assert.deepEqual(pt(transfer, 2), [65, 1700]);
assert.match(calculate('grid-economics-2', {limit: 55, add: 10, remote: 40, local: 30}).summary, /Savings: \$0\/h/);
const market = {demand: 100, limit: 50, bid1: 10, bid2: 30};
assert.deepEqual(bars(calculate('grid-economics-3', market)), [30, 70]);
assert.deepEqual(bars(calculate('grid-economics-3', {...market, limit: 51})), [10, 10]);
assert.deepEqual(bars(calculate('grid-economics-3', {...market, demand: 120, limit: 40})), [30]);
assert.match(calculate('grid-economics-3', {...market, limit: 25}).summary, /No feasible base dispatch/);

assert.deepEqual([...seen].sort(), Object.keys(models).sort());
console.log('ELCT 451/551: all 21 models and key edge cases passed.');
