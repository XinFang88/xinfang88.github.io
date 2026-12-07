import { number } from './example-models.js';
import { yBus, powerFlow, powerTolerance, branch13, estimationH, originalReadings,
  originalSigma, predictAngles, fitAngles, measurementRank } from './network-solvers.js';

const scientific = value => value.toExponential(2);
const list = (values, digits = 5) => values.map(value => number(value, digits)).join(', ');
const bars = (label, tone, values) => ({ label, tone, values });
const line = (label, tone, points, dash = false) => ({ kind: 'line', label, tone, points, dash });
const channels = ['1–2 flow', '2–3 flow', '1–3 flow', 'Bus 3 angle'];
const flowLabels = ['1–2', '2–3', '1–3'];
const readings = ({ p12, p23, p13, angle3 }) => [p12, p23, p13, angle3 / 1000];
const angleText = angles => `θ₂ = ${number(angles[0] * 1000, 3)} mrad; θ₃ = ${number(angles[1] * 1000, 3)} mrad.`;

function admittance({ r12, x12, r13, x13, r23, x23 }) {
  const { g, b } = yBus([[r12, x12], [r13, x13], [r23, x23]]);
  const rows = g.map((row, i) => row.map((value, j) => {
    const imag = b[i][j];
    return `${number(value, 4)} ${imag < 0 ? '−' : '+'} j${number(Math.abs(imag), 4)}`;
  }));
  return {
    summary: `Bus 1 diagonal: ${rows[0][0]} p.u. Each row sums to zero before rounding.`,
    steps: [
      ['Convert each branch', 'Use y = (R − jX)/(R² + X²). Add y to the two diagonals and subtract it at both off-diagonals.'],
      ...rows.map((row, i) => [`Read row ${i + 1}`, `[${row.join(', ')}] p.u.`]),
    ],
    chart: { title: 'Bus 1 admittance coefficients', yLabel: 'Admittance (p.u.)', xLabel: 'Voltage multiplied by the coefficient',
      labels: ['V₁', 'V₂', 'V₃'], series: [bars('Real part', 'blue', g[0]), bars('Imaginary part', 'red', b[0])] },
  };
}

function noFlow(fit, context) {
  return { warning: true, summary: `${context}: not converged. ${fit.reason}`,
    steps: [['Check the last power mismatch', `${scientific(fit.state.error)} p.u. Do not interpret the last iterate as a solved operating point.`]] };
}

function busLimit({ pg2, pd2, qd2, v2, qmax }) {
  const p2 = pg2 - pd2;
  const pv = powerFlow({ p2, v2 });
  if (!pv.converged) return noFlow(pv, 'PV solve');
  const qg = pv.state.q[1] + qd2;
  const limited = qg > qmax + powerTolerance;
  const state = limited ? powerFlow({ p2, v2, q2: qmax - qd2 }) : pv;
  if (!state.converged) return noFlow(state, 'Reactive-limit solve');
  return {
    summary: limited ? `Bus 2 switches to PQ. Solved voltage: ${number(state.state.v[1], 5)} p.u.` :
      `Bus 2 stays PV at ${number(v2, 5)} p.u.`,
    steps: [
      ['Find the net real injection', `P₂ = generation − demand = ${number(p2, 4)} p.u.`],
      ['Check the provisional PV solution', `Holding the voltage target requires generator Q = ${number(qg, 5)} p.u. The upper limit is ${number(qmax)} p.u.`],
      ['Choose the final equations', limited ?
        `Fix bus 2 net Q at ${number(qmax - qd2, 4)} p.u. and solve for |V₂| instead. There are four mismatch equations and four unknowns.` :
        'Keep |V₂| fixed. The three mismatch equations are P₂, P₃, and Q₃.'],
    ],
    chart: { title: 'Voltage target and solved magnitudes', yLabel: 'Voltage (p.u.)', xLabel: 'Bus and quantity',
      labels: ['V₂ target', 'V₂ solved', 'V₃ solved'], series: [bars('', 'green', [v2, state.state.v[1], state.state.v[2]])] },
  };
}

function convergence(inputs) {
  const fit = powerFlow(inputs);
  const updates = fit.trace.length - 1;
  const points = values => values.map((value, i) => [i, value]);
  const last = Math.max(1, updates);
  const stride = Math.ceil(last / 6);
  const xTicks = Array.from({ length: Math.floor(last / stride) + 1 }, (_, i) => i * stride);
  if (xTicks.at(-1) !== last) {
    if (last - xTicks.at(-1) < stride / 2) xTicks.pop();
    xTicks.push(last);
  }
  const errors = fit.trace.map(step => Math.max(1e-15, step.error));
  const magnitude = fit.trace.map(step => step.v[2]);
  return {
    warning: !fit.converged,
    summary: fit.converged ?
      `Converged after ${updates} Newton updates. Bus 3 voltage: ${number(fit.state.v[2], 5)} p.u.` :
      `Not converged after ${updates} Newton updates. ${fit.reason}`,
    steps: [
      ['Form the initial mismatch', `[ΔP₂, ΔP₃, ΔQ₃] = [${list(fit.trace[0].mismatch)}] p.u.`],
      ['Solve for a state correction', fit.firstCorrection ?
        `The first correction [Δθ₂, Δθ₃, Δ|V₃|] is [${list(fit.firstCorrection, 8)}] (radians, radians, p.u.).` :
        'No valid Newton correction was needed or accepted at this starting point.'],
      ['Check the last evaluated state', `The largest absolute mismatch is ${scientific(fit.state.error)} p.u. (tolerance 10⁻⁸). The plot floors small values at 10⁻¹⁵. A converged mismatch does not enforce generator or branch limits.`],
    ],
    charts: [
      { title: 'Newton–Raphson mismatch by update', yLabel: 'Mismatch (p.u., log scale)', xLabel: 'Newton updates completed',
        xTicks, yScale: 'log', series: [{ ...line('Maximum mismatch', 'blue', points(errors)), markers: true },
          line('Tolerance: 10⁻⁸', 'red', [[0, powerTolerance], [last, powerTolerance]], true)] },
      { title: 'Bus 3 voltage by update', yLabel: 'Voltage magnitude (p.u.)', xLabel: 'Newton updates completed', xTicks,
        includeZero: false, series: [{ ...line('Bus 3 voltage', 'green', points(magnitude)), markers: true }] },
    ],
  };
}

function branch(inputs) {
  const fit = powerFlow(inputs);
  if (!fit.converged) return noFlow(fit, 'AC solve');
  const { sent, received, loss, apparent, shortcut } = branch13(fit.state);
  const total = fit.state.p.reduce((sum, p) => sum + p, 0);
  return {
    summary: `Line 1–3 real loss: ${number(loss, 5)} p.u. Bus 1 apparent flow: ${number(apparent, 5)} p.u.`,
    steps: [
      ['Evaluate both AC terminals', `P₁₃ = ${number(sent, 5)} p.u. and −P₃₁ = ${number(received, 5)} p.u. A negative value indicates flow opposite to the 1-to-3 reference.`],
      ['Check the loss balance', `The difference is line 1–3 real loss. The sum of net real injections across all three buses is ${number(total, 5)} p.u.`],
      ['Compare with the shortcut', `Using the AC angle difference but setting both voltage magnitudes to 1 p.u. and neglecting R gives ${number(shortcut, 5)} p.u., without a separate loss term.`],
    ],
    chart: { title: 'AC branch flow and lossless shortcut', yLabel: 'Signed real power (p.u.)', xLabel: 'Positive from bus 1 to bus 3',
      labels: ['Sent', 'Delivered', 'Shortcut'], series: [bars('', 'blue', [sent, received, shortcut])] },
  };
}

function predict(inputs) {
  const z = readings(inputs);
  const predicted = predictAngles([inputs.theta2 / 1000, inputs.theta3 / 1000]);
  const r = z.map((value, i) => value - predicted[i]);
  return {
    summary: `Flow residuals: [${list(r.slice(0, 3))}] p.u. Bus 3 angle residual: ${number(r[3] * 1000, 3)} mrad.`,
    steps: [
      ['Predict the flow readings', `Evaluate [−4θ₂, 4(θ₂ − θ₃), −2θ₃] with angles in radians to get [${list(predicted.slice(0, 3))}] p.u.`],
      ['Subtract measured minus predicted', 'A flow residual is the discrepancy in one meter, not a correction to a bus angle.'],
      ['Keep units separate', `The direct angle prediction is ${number(predicted[3] * 1000, 3)} mrad. It is not plotted on the power axis.`],
    ],
    chart: { title: 'Measured and predicted line flows', yLabel: 'Real power (p.u.)', xLabel: 'Line', labels: flowLabels,
      series: [bars('Measured', 'blue', z.slice(0, 3)), bars('Predicted', 'green', predicted.slice(0, 3))] },
  };
}

function estimate(inputs) {
  const sigma = [inputs.s12, inputs.s23, inputs.s13, inputs.sAngle / 1000];
  const fit = fitAngles(readings(inputs), sigma);
  return {
    summary: `${angleText(fit.angles)} Weighted objective J = ${number(fit.objective, 5)}.`,
    steps: [
      ['Use the meter uncertainty', 'Divide each measurement equation by its standard deviation σ, converting the angle and its σ to radians first.'],
      ['Solve for both angles', `Fit the scaled equations by QR. The predicted flows are [${list(fit.predicted.slice(0, 3))}] p.u.; the predicted angle is ${number(fit.angles[1] * 1000, 3)} mrad.`],
      ['Read the objective by channel', `Each bar is (r/σ)²; their sum is J = ${number(fit.objective, 5)}. The σ here belongs to the meter, not to its residual after fitting.`],
    ],
    chart: { title: 'Measurement contributions to the weighted fit', yLabel: 'Squared scaled residual (r/σ)²', xLabel: 'Measurement',
      labels: ['P₁₂', 'P₂₃', 'P₁₃', 'θ₃'], series: [bars('', 'green', fit.contributions)] },
  };
}

function observability(inputs) {
  const choices = [['p12', 0, channels[0]], ['copy12', 0, 'duplicate 1–2 flow'], ['p23', 1, channels[1]],
    ['p13', 2, channels[2]], ['angle3', 3, channels[3]]].filter(([key]) => inputs[key]);
  const rows = choices.map(([, i]) => estimationH[i]);
  const { rank, singular } = measurementRank(rows);
  const critical = rank === 2 ? choices.filter((_, j) => measurementRank(rows.filter((_, i) => i !== j)).rank < 2) : [];
  return {
    warning: rank < 2,
    summary: `Rank ${rank} of 2. ${rank === 2 ? 'Both angles are observable.' : 'The selected meters do not determine both angles.'}`,
    steps: [
      ['Build the sensitivity rows', choices.length ? choices.map(([, i, label]) => `${label}: [${list(estimationH[i])}]`).join('; ') + '.' : 'No measurement rows are selected.'],
      ['Count independent directions', `The selected Jacobian has ${rank} nonzero singular ${rank === 1 ? 'value' : 'values'} out of two. Their magnitudes depend on the chosen units; rank counts independent directions.`],
      ['Check meter removal', rank < 2 ? 'Add a reading sensitive to the missing angle direction.' :
        critical.length ? `Removing any one of these meters loses observability: ${critical.map(([, , label]) => label).join(', ')}.` :
          'Removing any one selected meter still leaves both angles observable.'],
    ],
    chart: { title: 'Independent measurement directions', yLabel: 'Singular value of H', xLabel: 'State direction',
      labels: ['Direction 1', 'Direction 2'], series: [bars('', 'blue', singular)] },
  };
}

function residuals({ p13, s13 }) {
  const sigma = [...originalSigma];
  sigma[2] = s13;
  const before = fitAngles(originalReadings, sigma);
  const changed = [...originalReadings];
  changed[2] = p13;
  const after = fitAngles(changed, sigma);
  const largest = after.normalized.map(Math.abs).reduce((max, value, i, all) => value > all[max] ? i : max, 0);
  const flagged = after.objective > 5.991;
  return {
    warning: flagged,
    summary: `J = ${number(after.objective, 3)}. ${flagged ? 'Global check flags inconsistency.' : 'Global check does not flag this fit.'} Largest |normalized residual|: ${number(Math.abs(after.normalized[largest]), 3)} (${channels[largest]}).`,
    steps: [
      ['Refit before comparing', `${angleText(after.angles)} The baseline objective is ${number(before.objective, 4)} at the selected uncertainty.`],
      ['Use postfit residual uncertainty', `For 1–3, the residual is ${number(after.residuals[2], 5)} p.u. and its postfit standard deviation is ${number(after.residualSD[2], 5)} p.u. Dividing gives ${number(after.normalized[2], 3)}.`],
      ['Separate the two checks', 'The global test compares J with 5.991 (2 degrees of freedom, upper 5% under the stated error model). The ±3 lines screen individual channels. Verify readings and topology before excluding data.'],
    ],
    chart: { title: 'Normalized residuals before and after the change', yLabel: 'Signed normalized residual', xLabel: 'Measurement',
      labels: ['P₁₂', 'P₂₃', 'P₁₃', 'θ₃'], guides: [-3, 3],
      series: [bars('Original reading', 'green', before.normalized), bars('Changed 1–3 reading', 'red', after.normalized)] },
  };
}

export const networkExampleModels = {
  'load-flow-admittance': admittance, 'load-flow-bus-limit': busLimit, 'load-flow-newton': convergence,
  'load-flow-branch': branch, 'state-estimation-predict': predict, 'state-estimation-fit': estimate,
  'state-estimation-observability': observability, 'state-estimation-residuals': residuals,
};
