const buses = [1, 2, 3, 4, 5];
export const busName = id => 'ABCDE'[id - 1];
export const MAX_LINES = 10;
const genName = i => `p${i + 1}`;
const flowName = i => `f${i + 1}`;
const angleName = bus => `theta${bus}`;
const balanceName = bus => `balance_${bus}`;

function range(value, min, max, label) {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${label} must be between ${min} and ${max}.`);
  }
}

function validate({ loads, generators, lines }) {
  loads.forEach((value, i) => range(value, 0, 10000, `Bus ${busName(i + 1)} load`));
  generators.forEach(({ bus, min, max, cost, name }, i) => {
    const label = name || `G${i + 1}`;
    if (!buses.includes(bus)) throw new Error(`${label} needs a bus from A to E.`);
    range(min, 0, 10000, `${label} Pmin`);
    range(max, min, 10000, `${label} Pmax`);
    range(cost, -1000, 10000, `${label} cost`);
  });
  if (lines.length > MAX_LINES) throw new Error(`Use at most ${MAX_LINES} lines.`);
  const pairs = new Set();
  lines.forEach(({ from, to, x, limit, on }, i) => {
    const name = `L${i + 1}`;
    if (!buses.includes(from) || !buses.includes(to) || from === to) {
      throw new Error(`${name} must connect two different buses.`);
    }
    range(x, 0.001, 5, `${name} reactance`);
    if (limit !== null) range(limit, 0, 10000, `${name} flow limit`);
    if (!on) return;
    const pair = [from, to].sort().map(busName).join('-');
    if (pairs.has(pair)) throw new Error(`Only one in-service line is allowed between buses ${pair}.`);
    pairs.add(pair);
  });
}

function components(active) {
  const neighbors = new Map(buses.map(bus => [bus, []]));
  for (const { from, to } of active) {
    neighbors.get(from).push(to);
    neighbors.get(to).push(from);
  }
  const unseen = new Set(buses);
  const groups = [];
  for (const root of unseen) {
    const group = [root];
    unseen.delete(root);
    for (const bus of group) {
      for (const next of neighbors.get(bus)) {
        if (unseen.delete(next)) group.push(next);
      }
    }
    groups.push(group);
  }
  return groups;
}

// CPLEX LP accepts explicit coefficients and signed sums.
function expression(terms) {
  return terms.map(([factor, variable]) =>
    `${factor < 0 ? '-' : '+'} ${Math.abs(factor)} ${variable}`).join(' ');
}

export function prepareDispatch(data) {
  validate(data);
  const { baseMva, generators, loads, lines } = data;
  const active = lines.map((line, i) => ({ ...line, i })).filter(line => line.on);
  const islands = components(active);
  for (const group of islands) {
    const units = generators.filter(unit => group.includes(unit.bus));
    const load = group.reduce((sum, bus) => sum + loads[bus - 1], 0);
    const min = units.reduce((sum, unit) => sum + unit.min, 0);
    const max = units.reduce((sum, unit) => sum + unit.max, 0);
    const where = group.length === 5 ? 'the system' : `island ${[...group].sort().map(busName).join(', ')}`;
    if (load > max + 1e-7) throw new Error(`Infeasible: load in ${where} exceeds available generation.`);
    if (load < min - 1e-7) throw new Error(`Infeasible: load in ${where} is below total generator minimum output.`);
  }

  const systemLoad = loads.reduce((sum, load) => sum + load, 0);
  const objective = expression(generators.map((unit, i) => [unit.cost, genName(i)]));
  const generationBounds = generators.map((unit, i) => `${unit.min} <= ${genName(i)} <= ${unit.max}`);
  const balances = [];
  for (const bus of buses) {
    const terms = generators.flatMap((unit, i) => unit.bus === bus ? [[1, genName(i)]] : []);
    for (const { from, to, i } of active) {
      if (bus === from || bus === to) terms.push([bus === from ? -1 : 1, flowName(i)]);
    }
    // An isolated bus with zero load and no generation has no marginal price.
    if (terms.length) balances.push(`${balanceName(bus)}: ${expression(terms)} = ${loads[bus - 1]}`);
  }

  const laws = active.map(({ from, to, x, i }) => {
    const b = baseMva / x;
    return `dc_${i + 1}: ${expression([[1, flowName(i)], [-b, angleName(from)], [b, angleName(to)]])} = 0`;
  });
  const limits = active.map(({ i, limit }) => limit === null
    ? `${flowName(i)} free` : `${-limit} <= ${flowName(i)} <= ${limit}`);
  const references = islands.flatMap(group => group.length > 1
    ? group.map((bus, i) => i === 0 ? `${angleName(bus)} = 0` : `${angleName(bus)} free`)
    : []);
  const lp = (rows, bounds) => [
    'Minimize', `  cost: ${objective}`, 'Subject To', ...rows.map(row => '  ' + row),
    'Bounds', ...bounds.map(bound => '  ' + bound), 'End', ''
  ].join('\n');

  return {
    systemLoad, islands,
    networkLP: lp([...balances, ...laws], [...generationBounds, ...limits, ...references]),
    edLP: lp([`system_balance: ${expression(generators.map((_, i) => [1, genName(i)]))} = ${systemLoad}`], generationBounds)
  };
}

export function readDispatch(data, prepared, network, benchmark) {
  if (network.Status === 'Infeasible') {
    throw new Error('Infeasible: the network cannot deliver the required power with these limits. Try relaxing a line limit or restoring a connection.');
  }
  if (network.Status !== 'Optimal' || benchmark.Status !== 'Optimal') {
    throw new Error(`No optimal dispatch returned (network: ${network.Status}; benchmark: ${benchmark.Status}).`);
  }
  const value = (solution, name) => {
    const mw = solution.Columns[name]?.Primal;
    if (!Number.isFinite(mw)) throw new Error('The solver returned an incomplete dispatch.');
    return Math.abs(mw) < 1e-7 ? 0 : mw;
  };
  const dual = new Map(network.Rows.map(row => [row.Name, row.Dual]));
  const gen = data.generators.map((_, i) => ({
    mw: value(network, genName(i)),
    ed: value(benchmark, genName(i))
  }));
  const flow = data.lines.map(({ on, limit }, i) => {
    if (!on) return { mw: null, atLimit: false, utilization: null };
    const mw = value(network, flowName(i));
    return { mw, atLimit: limit !== null && Math.abs(Math.abs(mw) - limit) <= 5.1e-6 * Math.max(1, limit),
      utilization: limit > 0 ? 100 * Math.abs(mw) / limit : null };
  });
  const bus = buses.map(id => ({
    price: Number.isFinite(dual.get(balanceName(id))) ? dual.get(balanceName(id)) : null,
    theta: network.Columns[angleName(id)] ? value(network, angleName(id)) * 180 / Math.PI : 0,
    gen: data.generators.reduce((total, unit, i) => unit.bus === id ? total + gen[i].mw : total, 0),
    load: data.loads[id - 1]
  }));
  return {
    ...prepared, gen, flow, bus,
    cost: network.ObjectiveValue,
    edCost: benchmark.ObjectiveValue,
    premium: Math.max(0, network.ObjectiveValue - benchmark.ObjectiveValue)
  };
}
