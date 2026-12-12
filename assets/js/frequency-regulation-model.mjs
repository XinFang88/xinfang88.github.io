import { Outcome, Solver } from './elct751/odex-2.0.4.js';

export const grid = Object.freeze({
  frequency: 60, synchronousBase: 700, inverterBase: 300, damping: 18,
  governorLag: 2.5, inverterLag: 0.18, rocofLag: 0.25, inverterLimit: 35,
  agcStart: 12, frequencyBias: 5, duration: 160
});

export const defaults = Object.freeze({
  synchronousInertia: 4, inverterInertia: 3, synchronousDroop: 5,
  inverterDroop: 5, load: 50, agc: true, droopEnabled: true,
  agcKp: 0.5, agcKi: 0.3, inverterShare: 30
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
  const betaInverter = p.inverterShare / 100;
  if (!Number.isFinite(betaInverter) || betaInverter < 0 || betaInverter > 1 ||
      ![p.agcKp, p.agcKi].every(value => Number.isFinite(value) && value >= 0)) {
    throw new RangeError('Invalid secondary regulation gains or participation share.');
  }
  const ace = df => 10 * g.frequencyBias * df;
  const secondaryRequest = (enabled, df, integratedAce) =>
    enabled ? -p.agcKp * ace(df) - p.agcKi * integratedAce : 0;
  const slope = ([df, governor, inverterPrimary, , , generatorSecondary, inverterSecondary]) =>
    (governor + inverterPrimary + generatorSecondary + inverterSecondary - p.load - g.damping * df) / mass;

  function dynamics(agc) {
    return (_, state) => {
      const [df, governor, inverterPrimary, measuredSlope, integratedAce, generatorSecondary, inverterSecondary, inverterDroop] = state;
      const rocof = slope(state);
      const request = secondaryRequest(agc, df, integratedAce);
      const generatorRequest = (1 - betaInverter) * request;
      const batteryDroopRequest = -inverterGain * df;
      const batteryPrimaryRequest = batteryDroopRequest - virtualMass * measuredSlope;
      const batteryPrimary = clip(batteryPrimaryRequest, g.inverterLimit);
      const batteryTotal = clip(batteryPrimaryRequest + betaInverter * request, g.inverterLimit);
      // Attribute clipped primary power proportionally without changing the combined response.
      const primaryScale = Math.abs(batteryPrimaryRequest) > g.inverterLimit ?
        g.inverterLimit / Math.abs(batteryPrimaryRequest) : 1;
      // Track the clipped primary part and the remaining SFR contribution through the same lag.
      return [
        rocof,
        (-synchronousGain * df - governor) / g.governorLag,
        (batteryPrimary - inverterPrimary) / g.inverterLag,
        (rocof - measuredSlope) / g.rocofLag,
        agc ? ace(df) : 0,
        (generatorRequest - generatorSecondary) / g.governorLag,
        (batteryTotal - batteryPrimary - inverterSecondary) / g.inverterLag,
        (primaryScale * batteryDroopRequest - inverterDroop) / g.inverterLag
      ];
    };
  }

  const points = [];
  let nadir;
  function record(t, state, agc = false) {
    const [df, governor, inverterPrimary, , integratedAce, generatorSecondary, inverterSecondary, inverterDroop] = state;
    const rocof = slope(state);
    const request = secondaryRequest(agc, df, integratedAce);
    const point = {
      t, frequency: g.frequency + df, rocof, governor, inverterPrimary,
      inverterDroop, inverterVirtualInertia: inverterPrimary - inverterDroop,
      inverter: inverterPrimary + inverterSecondary, generatorSecondary, inverterSecondary,
      secondary: generatorSecondary + inverterSecondary,
      ace: ace(df), integratedAce, generatorRequest: (1 - betaInverter) * request, inverterRequest: betaInverter * request,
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
      if (t > points.at(-1).t + 1e-8 && t < end - 1e-8) record(t, y, agc);
    }));
    if (result.outcome !== Outcome.Converged) throw new Error('The frequency model did not converge.');
    record(end, result.y, agc);
    return result.y;
  }

  const initial = [0, 0, 0, 0, 0, 0, 0, 0];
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
