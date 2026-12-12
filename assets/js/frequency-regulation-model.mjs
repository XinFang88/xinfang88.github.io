import { Outcome, Solver } from './elct751/odex-2.0.4.js';

export const grid = Object.freeze({
  frequency: 60, synchronousBase: 700, inverterBase: 300, damping: 18,
  governorLag: 2.5, inverterLag: 0.18, rocofLag: 0.25, inverterLimit: 35,
  agcStart: 12, agcGain: 15, duration: 160
});

export const defaults = Object.freeze({
  synchronousInertia: 4, inverterInertia: 3, synchronousDroop: 5,
  inverterDroop: 5, load: 50, agc: true, droopEnabled: true
});

const clip = (power, limit) => Math.max(-limit, Math.min(limit, power));
const droopGain = (base, percent) => base / (grid.frequency * percent / 100);

export function simulateFrequency(settings = {}) {
  const p = { ...defaults, ...settings };
  const g = grid;
  const mass = 2 * p.synchronousInertia * g.synchronousBase / g.frequency;
  const virtualMass = 2 * p.inverterInertia * g.inverterBase / g.frequency;
  const synchronousGain = p.droopEnabled ? droopGain(g.synchronousBase, p.synchronousDroop) : 0;
  const inverterGain = p.droopEnabled ? droopGain(g.inverterBase, p.inverterDroop) : 0;
  const slope = ([df, governor, inverter, , , secondary]) =>
    (governor + secondary + inverter - p.load - g.damping * df) / mass;

  function dynamics(agc) {
    return (_, state) => {
      const [df, governor, inverter, measuredSlope, agcCommand, secondary] = state;
      const rocof = slope(state);
      const inverterCommand = clip(-inverterGain * df - virtualMass * measuredSlope, g.inverterLimit);
      return [
        rocof,
        (-synchronousGain * df - governor) / g.governorLag,
        (inverterCommand - inverter) / g.inverterLag,
        (rocof - measuredSlope) / g.rocofLag,
        agc ? -g.agcGain * df : 0,
        (agcCommand - secondary) / g.governorLag
      ];
    };
  }

  const points = [];
  let nadir;
  function record(t, state) {
    const [df, governor, inverter, , , secondary] = state;
    const rocof = slope(state);
    const point = {
      t, frequency: g.frequency + df, rocof, governor, inverter, secondary,
      inertia: -mass * rocof, loadRelief: -g.damping * df
    };
    if (!nadir || point.frequency < nadir.frequency) nadir = point;
    points.push(point);
  }

  function segment(start, state, end, agc) {
    const solver = new Solver(state.length);
    solver.denseOutput = true;
    solver.absoluteTolerance = solver.relativeTolerance = 1e-8;
    const result = solver.solve(dynamics(agc), start, state, end, solver.grid(0.05, (t, y) => {
      if (t > points.at(-1).t + 1e-8 && t < end - 1e-8) record(t, y);
    }));
    if (result.outcome !== Outcome.Converged) throw new Error('The frequency model did not converge.');
    record(end, result.y);
    return result.y;
  }

  const initial = [0, 0, 0, 0, 0, 0];
  record(0, initial);
  if (p.agc) {
    // Restart exactly when the secondary controller is enabled.
    const atStart = segment(0, initial, g.agcStart, false);
    segment(g.agcStart, atStart, g.duration, true);
  } else {
    segment(0, initial, g.duration, false);
  }

  const unboundedDrop = p.load / (g.damping + synchronousGain + inverterGain);
  const primaryDrop = inverterGain * unboundedDrop > g.inverterLimit ?
    (p.load - g.inverterLimit) / (g.damping + synchronousGain) : unboundedDrop;
  return { points, nadir, initialRoCoF: slope(initial), primaryFrequency: g.frequency - primaryDrop };
}
