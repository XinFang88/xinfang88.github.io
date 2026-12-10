import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import Highs from '../assets/js/five-bus-dispatch/highs-1.8.0/highs.js';
import { prepareDispatch, readDispatch } from '../assets/js/five-bus-dispatch/model.mjs';

const reference = JSON.parse(await readFile(new URL('../_data/five_bus_dispatch.json', import.meta.url)));
const highs = await Highs();
const options = { solver: 'simplex', time_limit: 3 };
const near = (actual, expected, tolerance = .008) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

function solve(data) {
  const p = prepareDispatch(data);
  const result = readDispatch(data, p, highs.solve(p.networkLP, options), highs.solve(p.edLP, options));
  near(result.gen.reduce((sum, unit) => sum + unit.mw, 0), p.systemLoad);
  for (const [i, bus] of result.bus.entries()) {
    const outward = data.lines.reduce((sum, { from, to }, line) =>
      sum + (result.flow[line].mw || 0) * (Number(from === i + 1) - Number(to === i + 1)), 0);
    near(bus.gen - outward, bus.load);
  }
  for (const [i, branch] of data.lines.entries()) {
    const { mw } = result.flow[i];
    if (!branch.on) assert.equal(mw, null);
    else {
      const angleDifference = (result.bus[branch.from - 1].theta - result.bus[branch.to - 1].theta) * Math.PI / 180;
      near(mw, data.baseMva * angleDifference / branch.x);
      if (branch.limit != null) assert.ok(Math.abs(mw) <= branch.limit + .005);
    }
  }
  return result;
}

const base = solve(reference);
near(base.cost, 10535.136519);
near(base.edCost, 8140);
assert.deepEqual(base.flow.map(f => f.atLimit), [false, false, false, false, false, true]);
near(base.flow[5].mw, -240);
assert.deepEqual(base.gen.map(g => g.ed), [110, 40, 0, 0, 600, 300, 300]);
assert.deepEqual(base.bus.map(b => Number(b.price.toFixed(2))), [15.83, 23.68, 26.70, 35, 10]);
for (const [i, bus] of base.bus.entries()) {
  const bumped = structuredClone(reference);
  bumped.loads[i] += .1;
  near((solve(bumped).cost - base.cost) / .1, bus.price);
}

const relaxed = structuredClone(reference);
relaxed.lines.forEach(line => { line.limit = null; });
const free = solve(relaxed);
near(free.premium, 0);
assert.deepEqual(free.bus.map(b => b.price), [15, 15, 15, 15, 15]);
assert.ok(Math.abs(free.flow[5].mw) > 240);

const tie = structuredClone(reference);
tie.lines.push({ from: 1, to: 3, x: .025, limit: 300, on: true });
const tied = solve(tie);
assert.ok(tied.cost < base.cost && tied.flow[6].mw > 170);

const outage = structuredClone(reference);
outage.lines[5].on = false;
const isolatedLine = solve(outage);
assert.equal(isolatedLine.flow[5].mw, null);
assert.equal(isolatedLine.flow[1].atLimit, true);

const isolatedBus = structuredClone(reference);
isolatedBus.lines.filter(l => l.from === 5 || l.to === 5).forEach(l => { l.on = false; });
assert.equal(solve(isolatedBus).islands.length, 2);
isolatedBus.loads[4] = 601;
assert.throws(() => prepareDispatch(isolatedBus), /load in island E exceeds available generation/);

const blocked = structuredClone(reference);
blocked.lines.filter(l => l.from === 4 || l.to === 4).forEach(l => { l.limit = 0; });
assert.throws(() => solve(blocked), /network cannot deliver/);
const bad = structuredClone(reference);
bad.generators[0].min = 111;
assert.throws(() => prepareDispatch(bad), /G1 Pmax/);
bad.generators[0].min = 0;
bad.lines.push({ ...bad.lines[0], from: 2, to: 1 });
assert.throws(() => prepareDispatch(bad), /between buses A-B/);

console.log('PJM five-bus dispatch: costs, balances, flow law, LMP sensitivity, tie, outages, and infeasibility passed.');
