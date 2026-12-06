const deg = Math.PI / 180;
const sqrt3 = Math.sqrt(3);
const faultBaseKA = 100 / (sqrt3 * 13.8);
const formatter = new Map();

export function number(value, digits = 3) {
  if (!formatter.has(digits)) formatter.set(digits, new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }));
  const clean = Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value;
  return formatter.get(digits).format(clean);
}

const line = (label, tone, points, dash = false) => ({ kind: 'line', label, tone, points, dash });
const point = (label, tone, x, y, radius) => ({ kind: 'point', label, tone, points: [[x, y]], radius });
const area = (label, tone, points) => ({ kind: 'area', label, tone, points });
const bars = (label, tone, values) => ({ label, tone, values });
const sample = (min, max, fn) => Array.from({ length: 81 }, (_, i) => {
  const x = min + (max - min) * i / 80;
  return [x, fn(x)];
});

function introduction({ power, low, high }) {
  const amps = voltage => 1000 * power / (sqrt3 * voltage);
  const before = amps(low);
  const after = amps(high);
  const loss = 100 * (after / before) ** 2;
  return {
    summary: `${number(before, 1)} A at ${number(low)} kV; ${number(after, 1)} A at ${number(high)} kV.`,
    steps: [
      ['Calculate the line currents', `I = 1,000 P / (√3 VLL). At ${number(power)} MW, substitute ${number(low)} kV to get ${number(before, 2)} A and ${number(high)} kV to get ${number(after, 2)} A.`],
      ['Compare resistive losses', `With equal resistance, the higher-voltage case has (${number(after, 2)} / ${number(before, 2)})² times the lower-voltage loss, or ${number(loss, 2)}% as much.`],
    ],
    chart: {
      title: 'Current versus transmission voltage', xLabel: 'Line-to-line voltage (kV)', yLabel: 'Line current (A)',
      series: [line('', 'blue', sample(low, high, amps)), point('Lower voltage', 'red', low, before), point('Higher voltage', 'green', high, after)],
    },
  };
}

function fundamentals({ p, q, kv, compensation }) {
  const cap = q * compensation / 100;
  const netQ = q - cap;
  const beforeS = Math.hypot(p, q);
  const afterS = Math.hypot(p, netQ);
  const beforeI = beforeS / (sqrt3 * kv);
  const afterI = afterS / (sqrt3 * kv);
  const capText = cap ? `Each delta branch needs |Xc| = 3 VLL² / Qc ≈ ${number(3000 * kv ** 2 / cap, 2)} Ω (use Qc in Mvar with kV).` :
    'No capacitor reactance is needed because the selected bank supplies zero kvar.';
  return {
    summary: `Line current: ${number(beforeI, 1)} A before and ${number(afterI, 1)} A after compensation.`,
    steps: [
      ['Find the original apparent power', `|S| = √(${number(p)}² + ${number(q)}²) = ${number(beforeS, 2)} kVA. Divide by √3 × ${number(kv)} kV for ${number(beforeI, 2)} A.`],
      ['Size the delta bank', `The bank supplies ${number(cap, 2)} kvar, leaving ${number(netQ, 2)} kvar at the source. ${capText}`],
      ['Find the compensated current', `|S| = √(${number(p)}² + ${number(netQ, 2)}²) = ${number(afterS, 2)} kVA. The line current is ${number(afterI, 2)} A and the power factor is ${number(p / afterS, 4)}${netQ ? ' lagging' : ' (unity)'}.`],
    ],
    chart: {
      title: 'Source power triangle', xLabel: 'Real power (kW)', yLabel: 'Reactive power (kvar)',
      series: [
        line('Before compensation', 'blue', [[0, 0], [p, q]]),
        line('After compensation', 'green', [[0, 0], [p, netQ]], netQ === q),
        line('', 'muted', [[p, netQ], [p, q]], true),
      ],
    },
  };
}

function transformers({ kva, base, source, line: lineX, r, x }) {
  const vBase = [base, 2 * base, base / 2];
  const zBase = vBase.map(voltage => voltage ** 2 / (1000 * kva));
  const iBase = vBase.map(voltage => 1000 * kva / voltage);
  const t1 = .10 * (kva / 30) * (240 / vBase[0]) ** 2;
  const t2 = .10 * (kva / 20) * (460 / vBase[1]) ** 2;
  const feeder = lineX / zBase[1];
  const real = r / zBase[2];
  const imag = x / zBase[2] + t1 + feeder + t2;
  const iPu = (source / base) / Math.hypot(real, imag);
  const angle = -Math.atan2(imag, real) / deg;
  const actual = iBase.map(amps => amps * iPu);
  return {
    summary: `Series current: ${number(iPu, 4)} p.u.; load current: ${number(actual[2], 1)} A.`,
    steps: [
      ['Propagate the bases', `Voltage bases are ${vBase.map(value => number(value)).join(', ')} V. Zbase = Vbase² / Sbase gives ${zBase.map(value => number(value, 3)).join(', ')} Ω.`],
      ['Put all impedances on those bases', `T1 = j${number(t1, 4)}, line = j${number(feeder, 4)}, T2 = j${number(t2, 4)} p.u. With the load, the total is ${number(real, 4)} + j${number(imag, 4)} p.u.`],
      ['Solve and return to amperes', `Vsource = ${number(source / base, 4)} p.u. Divide by the series impedance to get ${number(iPu, 4)}∠${number(angle, 1)}° p.u. The three zone currents are ${actual.map(value => number(value, 1)).join(', ')} A.`],
      ['Check the choice of base', 'Changing only a voltage or power base changes the per-unit numbers, not the currents in amperes.'],
    ],
    chart: {
      title: 'Current bases and actual currents by zone', xLabel: 'Voltage zone', yLabel: 'Current magnitude (A)',
      labels: ['Zone 1', 'Zone 2', 'Zone 3'], series: [bars('Current base', 'blue', iBase), bars('Actual current', 'green', actual)],
    },
  };
}

function symmetricalFaults({ v, generator, motor }) {
  const g = v / generator;
  const m = v / motor;
  const total = g + m;
  return {
    summary: `Total initial symmetrical current: ${number(total, 3)} p.u. (${number(total * faultBaseKA, 2)} kA).`,
    steps: [
      ['Use the same bus voltage in each branch', `|Ig| = ${number(v)} / ${number(generator)} = ${number(g)} p.u. and |Im| = ${number(v)} / ${number(motor)} = ${number(m)} p.u.`],
      ['Add the two phasors', `Both currents are at −90° for this lossless case, so their magnitudes add to ${number(total)} p.u. The parallel reactance is ${number(1 / (1 / generator + 1 / motor), 5)} p.u.`],
      ['Apply the current base', `Ibase = 100 / (√3 × 13.8) = ${number(faultBaseKA)} kA. The contributions are ${number(g * faultBaseKA, 2)} kA and ${number(m * faultBaseKA, 2)} kA.`],
    ],
    chart: {
      title: 'Generator and motor contributions', xLabel: 'Fault current component', yLabel: 'Initial current (p.u.)',
      labels: ['Generator', 'Motor', 'Total'], series: [bars('', 'blue', [g, m, total])],
    },
  };
}

function sequenceNetworks({ a, c, angle }) {
  const transform = rotation => {
    const phi = (angle + rotation) * deg;
    return [(a + c * Math.cos(phi)) / 3, c * Math.sin(phi) / 3];
  };
  const [zero, positive, negative] = [0, 240, 120].map(transform);
  const polar = ([real, imag]) => Math.hypot(real, imag) < 1e-8 ? '0 A (no phase angle)' :
    `${number(Math.hypot(real, imag))}∠${number(Math.atan2(imag, real) / deg, 1)}° A`;
  const neutral = zero.map(part => 3 * part);
  return {
    summary: `Neutral return current: ${polar(neutral)}.`,
    steps: [
      ['Average the unrotated currents', `I₀ = (Ia + Ic) / 3 = (${number(a)}∠0° + ${number(c)}∠${number(angle)}°) / 3 = ${polar(zero)}. The neutral carries 3 I₀.`],
      ['Rotate phase C before summing', `For I₁, rotate Ic by 240°: the result is ${polar(positive)}. For I₂, rotate Ic by 120°: the result is ${polar(negative)}.`],
      ['Check the open phase', 'The inverse transform returns Ib = I₀ + a²I₁ + aI₂ = 0, where a is the 120° rotation operator.'],
    ],
    chart: {
      title: 'Sequence components with phase B open', xLabel: 'Sequence', yLabel: 'Current magnitude (A)',
      labels: ['Zero', 'Positive', 'Negative'], series: [bars('', 'green', [zero, positive, negative].map(pair => Math.hypot(...pair)))],
    },
  };
}

function unsymmetricalFaults({ v, x1, x2, x0 }) {
  const agSequence = v / (x1 + x2 + x0);
  const bcPositive = v / (x1 + x2);
  const ag = 3 * agSequence * faultBaseKA;
  const bc = sqrt3 * bcPositive * faultBaseKA;
  return {
    summary: `A-to-ground: ${number(ag, 2)} kA in A. B-to-C: ${number(bc, 2)} kA in each faulted phase.`,
    steps: [
      ['Connect the ground-fault networks in series', `All three sequence current magnitudes are ${number(v)} / (${number(x1, 5)} + ${number(x2, 5)} + ${number(x0, 5)}) = ${number(agSequence)} p.u. They add in phase A to ${number(3 * agSequence)} p.u.`],
      ['Remove the zero-sequence path for B–C', `I₀ = 0. The positive sequence has magnitude ${number(bcPositive)} p.u. and is opposite to the negative sequence. Multiply by √3 to get ${number(sqrt3 * bcPositive)} p.u. in B and C.`],
      ['Convert to phase currents', `Multiply by ${number(faultBaseKA)} kA per unit. B and C have equal magnitudes but opposite phasors; the plot shows magnitudes only.`],
    ],
    chart: {
      title: 'Faulted phase currents at the same bus', xLabel: 'Phase', yLabel: 'Current magnitude (kA)',
      labels: ['A', 'B', 'C'], series: [bars('A to ground', 'red', [ag, 0, 0]), bars('B to C', 'green', [0, bc, bc])],
    },
  };
}

function stability({ clearing, inertia }) {
  const p = 1;
  const peak = 2.4638;
  const omega = 2 * Math.PI * 60;
  const initial = Math.asin(p / peak);
  const unstable = Math.PI - initial;
  const delta = initial + omega * p * (clearing / 1000) ** 2 / (4 * inertia);
  const a1 = p * (delta - initial);
  const braking = angle => peak * (Math.cos(delta) - Math.cos(angle)) - p * (angle - delta);
  const a2 = delta < unstable ? braking(unstable) : 0;
  const criticalAngle = Math.acos(Math.cos(unstable) + p / peak * (unstable - initial));
  const criticalMs = 1000 * Math.sqrt(4 * inertia * (criticalAngle - initial) / (omega * p));
  const state = Math.abs(a1 - a2) < 1e-10 ? 'Critical boundary.' :
    a1 < a2 ? 'Stable first swing.' : 'Loss of synchronism.';
  let turn;
  if (state === 'Stable first swing.') {
    // Braking area increases monotonically up to the unstable equilibrium.
    let low = delta;
    let high = unstable;
    for (let i = 0; i < 48; i += 1) {
      const mid = (low + high) / 2;
      if (braking(mid) < a1) low = mid;
      else high = mid;
    }
    turn = (low + high) / 2;
  }
  const electrical = degrees => peak * Math.sin(degrees * deg);
  const startDeg = initial / deg;
  const clearDeg = delta / deg;
  const limitDeg = unstable / deg;
  const series = [
    area('Accelerating area A₁', 'red', [[startDeg, 0], [startDeg, p], [clearDeg, p], [clearDeg, 0]]),
  ];
  if (delta < unstable) series.push(area('Available braking area A₂', 'green', [[clearDeg, p], ...sample(clearDeg, limitDeg, electrical)]));
  series.push(
    line('Restored electrical power', 'blue', sample(0, 180, electrical)),
    line('Mechanical input', 'muted', [[0, p], [180, p]], true),
    line('', 'muted', [[clearDeg, 0], [clearDeg, p]], true)
  );
  if (turn !== undefined) series.push(point('First turning angle', 'blue', turn / deg, electrical(turn / deg)));
  return {
    summary: `${state} Critical clearing time: ${number(criticalMs, 2)} ms.`,
    steps: [
      ['Integrate through the fault', `δc = δ₀ + ωs Pm t²/(4H). With H = ${number(inertia)} s and t = ${number(clearing / 1000, 4)} s, the rotor moves from ${number(startDeg, 2)}° to ${number(clearDeg, 2)}°.`],
      ['Compare the energy areas', `The accelerating area is ${number(a1, 5)} p.u.·rad and the available braking area is ${number(a2, 5)} p.u.·rad.`],
      ['Interpret the first swing', turn === undefined ?
        `${state} The postfault unstable equilibrium is ${number(limitDeg, 2)}°.` :
        `The rotor turns at ${number(turn / deg, 2)}°, before the unstable equilibrium at ${number(limitDeg, 2)}°.`],
      ['Find the boundary', `At the critical clearing angle of ${number(criticalAngle / deg, 2)}°, the two areas balance. Inverting the fault-on equation gives ${number(criticalMs, 2)} ms for this inertia.`],
    ],
    chart: {
      title: 'Power-angle areas for the lecture generator', xLabel: 'Rotor angle (degrees)', yLabel: 'Power (p.u.)',
      xTicks: [0, 30, 60, 90, 120, 150, 180], series,
    },
  };
}

function protection({ r, x, location, reach }) {
  const measured = [r * location / 100, x * location / 100];
  const limit = [r * reach / 100, x * reach / 100];
  const impedance = ([real, imaginary]) => `${number(real, 2)} + j${number(imaginary, 2)} Ω`;
  const relation = location === reach ? 'at the illustrative reach' :
    location < reach ? 'inside the illustrative reach' : 'beyond the illustrative reach';
  return {
    summary: `The fault at ${number(location)}% is ${relation}.`,
    steps: [
      ['Scale impedance by distance', `The apparent impedance is (${number(location)}/100)(${impedance([r, x])}) = ${impedance(measured)}.`],
      ['Place the reach on the same locus', `The ${number(reach)}% example reach corresponds to ${impedance(limit)}.`],
      ['Compare the points along the line', `The selected fault lies ${relation}. This comparison is for a bolted fault on the ideal locus, not a general relay characteristic.`],
    ],
    chart: {
      title: 'Fault and relay reach on the line locus', xLabel: 'Resistance (Ω)', yLabel: 'Reactance (Ω)',
      series: [
        line('Line impedance locus', 'blue', [[0, 0], [r, x]]),
        point('Reach', 'green', ...limit, 8),
        point('Measured fault', 'red', ...measured, 4),
      ],
    },
  };
}

function distribution({ p, q, cap }) {
  const netQ = q - cap;
  const real = 3000 * p / 13.8;
  const beforeX = 6000 * q / 13.8;
  const afterX = 6000 * netQ / 13.8;
  const before = real + beforeX;
  const after = real + afterX;
  return {
    summary: `Estimated drop: ${number(before, 1)} V before and ${number(after, 1)} V after compensation.${after < 0 ? ' The negative drop is a voltage rise.' : ''}`,
    steps: [
      ['Separate the two terms', `RP / VLL ≈ ${number(real, 1)} V, and XQ / VLL ≈ ${number(beforeX, 1)} V before the bank. Their sum gives ${number(before, 1)} V.`],
      ['Subtract the local capacitor output', `Feeder Q changes from ${number(q)} to ${number(netQ)} Mvar. The reactive term becomes ${number(afterX, 1)} V; the real-power term is unchanged.`],
      ['Add the new terms', `The estimated drop is ${number(after, 1)} V, a reduction of ${number(before - after, 1)} V. A large voltage change warrants a full feeder calculation.`],
    ],
    chart: {
      title: 'Feeder voltage-drop components', xLabel: 'Contribution', yLabel: 'Approximate voltage drop (V)',
      labels: ['R term', 'X term', 'Total'], series: [bars('Without bank', 'blue', [real, beforeX, before]), bars('With local bank', 'green', [real, afterX, after])],
    },
  };
}

export const exampleModels = {
  introduction, fundamentals, transformers, 'symmetrical-faults': symmetricalFaults,
  'sequence-networks': sequenceNetworks, 'unsymmetrical-faults': unsymmetricalFaults,
  stability, protection, distribution,
};
