import './vendor/ml-matrix-6.12.1.mjs';

const { Matrix, LU, QR, SVD } = globalThis.mlMatrix;
export const defaultBranches = [[.02, .06], [.08, .24], [.06, .18]];
const endpoints = [[0, 1], [0, 2], [1, 2]];
const units = [0, 1, 2];
export const powerTolerance = 1e-8;

function admittance([r, x]) {
  const norm = r * r + x * x;
  return [r / norm, -x / norm];
}

export function yBus(branches = defaultBranches) {
  const g = units.map(() => [0, 0, 0]);
  const b = units.map(() => [0, 0, 0]);
  branches.forEach((z, k) => {
    const [i, j] = endpoints[k];
    const [conductance, susceptance] = admittance(z);
    for (const [matrix, value] of [[g, conductance], [b, susceptance]]) {
      matrix[i][i] += value;
      matrix[j][j] += value;
      matrix[i][j] -= value;
      matrix[j][i] -= value;
    }
  });
  return { g, b };
}

function injections(v, angle, { g, b }) {
  const p = [0, 0, 0], q = [0, 0, 0];
  for (const i of units) for (const j of units) {
    const d = angle[i] - angle[j];
    const scale = v[i] * v[j];
    p[i] += scale * (g[i][j] * Math.cos(d) + b[i][j] * Math.sin(d));
    q[i] += scale * (g[i][j] * Math.sin(d) - b[i][j] * Math.cos(d));
  }
  return { p, q };
}

function powerJacobian(v, angle, { g, b }, { p, q }, pq, equations) {
  return new Matrix(equations.map(([isQ, i]) => {
    const derivative = (j, magnitude) => {
      const d = angle[i] - angle[j];
      const c = Math.cos(d), s = Math.sin(d);
      if (magnitude) {
        if (i === j) return isQ ? q[i] / v[i] - b[i][i] * v[i] : p[i] / v[i] + g[i][i] * v[i];
        return v[i] * (isQ ? g[i][j] * s - b[i][j] * c : g[i][j] * c + b[i][j] * s);
      }
      if (i === j) return isQ ? p[i] - g[i][i] * v[i] ** 2 : -q[i] - b[i][i] * v[i] ** 2;
      return v[i] * v[j] * (isQ ? -g[i][j] * c - b[i][j] * s : g[i][j] * s - b[i][j] * c);
    };
    return [derivative(1, false), derivative(2, false), ...pq.map(j => derivative(j, true))];
  }));
}

export function powerFlow({ p2 = .4, pd3 = .9, qd3 = .35, v2 = 1.02, q2,
  initialVoltage = 1, initialAngle = 0, maxUpdates = 12 } = {}) {
  const network = yBus();
  const pq = q2 === undefined ? [2] : [2, 1];
  const equations = [[false, 1], [false, 2], ...pq.map(i => [true, i])];
  const target = [p2, -pd3, -qd3, q2];
  let v = [1.04, v2, initialVoltage], angle = [0, 0, initialAngle * Math.PI / 180];
  const trace = [];
  let firstCorrection;
  let reason = 'Update limit reached.';

  for (let k = 0; k <= maxUpdates; k += 1) {
    const power = injections(v, angle, network);
    const mismatch = equations.map(([isQ, i], j) => target[j] - (isQ ? power.q[i] : power.p[i]));
    const error = Math.max(...mismatch.map(Math.abs));
    if (!Number.isFinite(error)) {
      reason = 'The iteration produced nonfinite values.';
      break;
    }
    const state = { v, angle, ...power, mismatch, error };
    trace.push(state);
    if (error < powerTolerance) return { state, trace, firstCorrection, converged: true };
    if (k === maxUpdates) break;
    const lu = new LU(powerJacobian(v, angle, network, power, pq, equations));
    if (lu.isSingular()) {
      reason = 'The Jacobian is singular at the current guess.';
      break;
    }
    const correction = lu.solve(Matrix.columnVector(mismatch)).to1DArray();
    const nextV = [...v];
    const nextAngles = [0, angle[1] + correction[0], angle[2] + correction[1]];
    pq.forEach((i, j) => { nextV[i] += correction[j + 2]; });
    if (!correction.every(Number.isFinite) || !nextV.every(value => value > 0 && Number.isFinite(value)) ||
        !nextAngles.every(Number.isFinite)) {
      reason = 'The Newton correction did not give valid positive voltage magnitudes.';
      break;
    }
    if (k === 0) firstCorrection = correction;
    v = nextV;
    angle = nextAngles;
  }
  return { state: trace.at(-1), trace, firstCorrection, converged: false, reason };
}

export function branch13({ v, angle }) {
  const [r, x] = defaultBranches[1];
  const [g, b] = admittance([r, x]);
  const d = angle[0] - angle[2];
  const mag = v[0] * v[2];
  const sent = g * v[0] ** 2 - mag * (g * Math.cos(d) + b * Math.sin(d));
  const received = mag * (g * Math.cos(d) - b * Math.sin(d)) - g * v[2] ** 2;
  const qSent = -b * v[0] ** 2 - mag * (g * Math.sin(d) - b * Math.cos(d));
  return { sent, received, loss: sent - received, apparent: Math.hypot(sent, qSent), shortcut: d / x };
}

export const estimationH = [[-4, 0], [4, -4], [0, -2], [0, 1]];
export const originalReadings = [.204, .196, .199, -.101];
export const originalSigma = [.010, .020, .020, .004];
export const predictAngles = state => estimationH.map(([a, b]) => a * state[0] + b * state[1]);

export function fitAngles(z, sigma) {
  const scaled = new Matrix(estimationH.map((row, i) => row.map(value => value / sigma[i])));
  const qr = new QR(scaled);
  const angles = qr.solve(Matrix.columnVector(z.map((value, i) => value / sigma[i]))).to1DArray();
  const predicted = predictAngles(angles);
  const residuals = z.map((reading, i) => reading - predicted[i]);
  const contributions = residuals.map((value, i) => (value / sigma[i]) ** 2);
  const q = qr.orthogonalMatrix;
  // The residual variance in scaled coordinates is the diagonal of I - Q Qᵀ.
  const residualSD = sigma.map((sd, i) => sd * Math.sqrt(Math.max(0, 1 - q.getRow(i).reduce((sum, part) => sum + part ** 2, 0))));
  const normalized = residuals.map((value, i) => value / residualSD[i]);
  return { angles, predicted, residuals, contributions, normalized, residualSD,
    objective: contributions.reduce((sum, value) => sum + value, 0) };
}

export function measurementRank(rows) {
  if (!rows.length) return { rank: 0, singular: [0, 0] };
  const svd = new SVD(new Matrix(rows), { autoTranspose: true });
  const singular = svd.diagonal.slice(0, 2);
  while (singular.length < 2) singular.push(0);
  return { rank: singular.filter(value => value > singular[0] * 1e-10).length, singular };
}
