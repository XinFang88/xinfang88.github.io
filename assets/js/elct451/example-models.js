import { number as n } from '../elct751/example-models.js';

const radians = Math.PI / 180;
const root3 = Math.sqrt(3);
const omega60 = 2 * Math.PI * 60;
const line = (label, tone, points, dash = false, markers = false) => ({kind: 'line', label, tone, points, dash, markers});
const point = (label, tone, x, y) => ({kind: 'point', label, tone, points: [[x, y]]});
const bars = (label, tone, values) => ({label, tone, values});
const sample = (start, end, fn) => Array.from({length: 81}, (_, i) => {
  const x = start + (end - start) * i / 80;
  return [x, fn(x)];
});
const xy = (title, xLabel, yLabel, series, settings = {}) => ({title, xLabel, yLabel, series, ...settings});
const groups = (title, xLabel, yLabel, labels, series) => ({title, xLabel, yLabel, labels, series});

function reserve({lost, local, remote, tie}) {
  const localUsed = Math.min(local, lost);
  const remoteAvailable = Math.min(remote, tie);
  const imported = Math.min(lost - localUsed, remoteAvailable);
  const shortfall = lost - localUsed - imported;
  return {
    summary: `${n(localUsed)} MW local + ${n(imported)} MW imported; ${n(shortfall)} MW shortfall.`,
    warning: shortfall > 0,
    steps: [
      ['Use local reserve', `Apply up to ${n(local)} MW locally to the ${n(lost)} MW outage. That supplies ${n(localUsed)} MW and leaves ${n(lost - localUsed)} MW to replace.`],
      ['Check the tie-line constraint', `The neighbor offers ${n(remote)} MW, but the tie can carry only ${n(tie)} MW more. At most ${n(remoteAvailable)} MW can reach the area; ${n(imported)} MW is used.`],
      ['Close the power balance', `${n(lost)} − ${n(localUsed)} − ${n(imported)} = ${n(shortfall)} MW still needed. This checks capacity, not response speed.`],
    ],
    chart: groups('Reserve used after the outage', 'Contribution', 'Power (MW)', ['Local', 'Imported', 'Shortfall'],
      [bars('', 'blue', [localUsed, imported, shortfall])]),
  };
}

function routeLoss({length, ac, dc, fixed}) {
  const acLoss = ac * length;
  const dcLoss = fixed + dc * length;
  const difference = acLoss - dcLoss;
  const crossover = ac > dc && fixed > 0 ? fixed / (ac - dc) : null;
  const end = Math.max(300, length * 1.2, crossover && crossover <= 1500 ? crossover * 1.1 : 0);
  const crossoverText = crossover === null
    ? Math.abs(ac - dc) < 1e-10 && fixed === 0
      ? 'These two loss curves coincide.'
      : 'There is no positive-distance crossover for these inputs.'
    : `Equal losses occur at ${n(crossover, 1)} km.`;
  const series = [
    line('AC', 'red', [[0, 0], [end, ac * end]]),
    line('DC', 'blue', [[0, fixed], [end, fixed + dc * end]], true),
    point('Selected length (AC)', 'red', length, acLoss),
    point('Selected length (DC)', 'blue', length, dcLoss),
  ];
  if (crossover !== null && crossover <= end) series.push(point('Equal losses', 'green', crossover, ac * crossover));
  return {
    summary: `At ${n(length)} km: AC ${n(acLoss, 2)} MW; DC ${n(dcLoss, 2)} MW. ${crossoverText}`,
    steps: [
      ['Calculate AC losses', `${n(ac)} MW/km × ${n(length)} km = ${n(acLoss, 2)} MW.`],
      ['Add both DC converter losses', `${n(fixed)} + ${n(dc)} × ${n(length)} = ${n(dcLoss, 2)} MW. The signed difference AC minus DC is ${n(difference, 2)} MW.`],
      ['Set the loss models equal', `Solve (AC loss/km − DC loss/km) × distance = converter loss. ${crossoverText} This is a loss comparison, not a project cost estimate.`],
    ],
    chart: xy('Illustrative route losses', 'Route length (km)', 'Loss (MW)', series),
  };
}

function storage({power, pump, gen, efficiency}) {
  const absorbed = power * pump;
  const returned = absorbed * efficiency / 100;
  const output = returned / gen;
  const startGen = pump + 2;
  return {
    summary: `Use ${n(absorbed, 2)} MWh for pumping and return ${n(returned, 2)} MWh at ${n(output, 2)} MW.`,
    steps: [
      ['Find pumping energy', `${n(power)} MW × ${n(pump)} h = ${n(absorbed, 2)} MWh from the grid.`],
      ['Apply efficiency', `${n(efficiency)}% of that is ${n(returned, 2)} MWh returned; ${n(absorbed - returned, 2)} MWh is lost over the cycle.`],
      ['Divide by generating time', `${n(returned, 2)} MWh / ${n(gen)} h = ${n(output, 2)} MW. Area, not peak height, measures energy.`],
    ],
    chart: xy('Pumping and generating schedule', 'Time (h)', 'Grid export (MW)', [
      line('Pumping', 'blue', [[0, -power], [pump, -power], [pump, 0], [startGen, 0]]),
      line('Generating', 'red', [[startGen, 0], [startGen, output], [startGen + gen, output], [startGen + gen, 0]], true),
    ]),
  };
}

function phasorDelay({frequency, lag}) {
  const period = 1000 / frequency;
  const delay = period * lag / 360;
  const wave = shift => sample(0, period, t => Math.cos(2 * Math.PI * t / period - shift));
  return {
    summary: `${n(lag)}° of lag at ${n(frequency)} Hz corresponds to ${n(delay, 3)} ms.`,
    steps: [
      ['Calculate one period', `1 / ${n(frequency)} s = ${n(period, 3)} ms.`],
      ['Take a fraction of the cycle', `${n(lag)}° / 360° × ${n(period, 3)} ms = ${n(delay, 3)} ms.`],
      ['Read the two peaks', `Voltage peaks at 0 ms. The selected current peaks at ${n(delay, 3)} ms and is at phase angle ${n(-lag)}° relative to the voltage.`],
    ],
    chart: xy('Voltage and current timing', 'Time (ms)', 'Normalized waveform', [
      line('Voltage', 'red', wave(0)), line('Current', 'blue', wave(lag * radians), true),
      point('Voltage peak', 'red', 0, 1), point('Current peak', 'blue', delay, 1),
    ]),
  };
}

function instantaneousPower({v, i, lag}) {
  const apparent = v * i;
  const angle = lag * radians;
  const real = apparent * Math.cos(angle);
  const reactive = apparent * Math.sin(angle);
  return {
    summary: `${n(real, 1)} W of average power and ${n(reactive, 1)} var at ${n(lag)}° lag.`,
    steps: [
      ['Start with RMS values', `${n(v)} V × ${n(i)} A = ${n(apparent, 1)} VA. This is also the amplitude of the twice-frequency power ripple in watts.`],
      ['Split P and Q', `P = VI cos(${n(lag)}°) = ${n(real, 1)} W. Q = VI sin(${n(lag)}°) = ${n(reactive, 1)} var.`],
      ['Compare the waveforms', `p(t) = VI[cos(φ) + cos(2ωt − φ)]; the cosine ripple averages to zero. At the same V and I, the resistor averages ${n(apparent, 1)} W.`],
    ],
    chart: xy('Instantaneous power at 60 Hz', 'Time (ms)', 'Instantaneous power (kW)', [
      line('Resistor', 'red', sample(0, 1000 / 60, t => apparent * (1 + Math.cos(2 * omega60 * t / 1000)) / 1000)),
      line('Selected lag', 'blue', sample(0, 1000 / 60, t => (real + apparent * Math.cos(2 * omega60 * t / 1000 - angle)) / 1000), true),
    ]),
  };
}

function bank({v, q, frequency}) {
  const branchVar = 1000 * q / 3;
  const uf = branchVoltage => 1e6 * branchVar / (2 * Math.PI * frequency * branchVoltage ** 2);
  const delta = uf(v);
  const wye = uf(v / root3);
  return {
    summary: `Per branch: ${n(delta, 1)} µF in delta or ${n(wye, 1)} µF in wye.`,
    steps: [
      ['Split the bank rating', `${n(q)} kvar / 3 = ${n(q / 3, 2)} kvar per capacitor.`],
      ['Identify the voltage across a branch', `Delta sees ${n(v)} V. Wye sees ${n(v)} / √3 = ${n(v / root3, 1)} V.`],
      ['Solve for capacitance', `C = Qbranch / (2πf Vbranch²). The lower wye voltage requires three times the delta capacitance at the same kvar.`],
    ],
    chart: xy('Capacitance versus line voltage', 'Line-to-line voltage (V)', 'Capacitance per branch (µF)', [
      line('Delta', 'red', sample(.75 * v, 1.3 * v, uf)),
      line('Wye', 'blue', sample(.75 * v, 1.3 * v, voltage => uf(voltage / root3)), true),
      point('Delta at input', 'red', v, delta), point('Wye at input', 'blue', v, wye),
    ], {includeZero: false}),
  };
}

function turnsRatio({high, low}) {
  const primaryWinding = high * 1000;
  const secondaryWinding = low / root3;
  const lineRatio = primaryWinding / low;
  const turns = primaryWinding / secondaryWinding;
  return {
    summary: `Winding turns ratio ${n(turns, 2)}:1; nameplate line-voltage ratio ${n(lineRatio, 2)}:1.`,
    steps: [
      ['Find the delta winding voltage', `Each primary winding is across two lines and sees ${n(primaryWinding)} V.`],
      ['Find the wye winding voltage', `The secondary winding is line to neutral: ${n(low)} / √3 = ${n(secondaryWinding, 2)} V.`],
      ['Divide winding voltages', `${n(primaryWinding)} / ${n(secondaryWinding, 2)} ≈ ${n(turns, 2)}. The line-voltage ratio is smaller by √3, not because the winding turns change.`],
    ],
    chart: groups('Two ratios for the same transformer', 'Voltage basis', 'Primary divided by secondary', ['Line', 'Winding'],
      [bars('', 'blue', [lineRatio, turns])]),
  };
}

function excitation({v, i, p}) {
  const apparent = v * i;
  if (p >= apparent) return {
    summary: p > apparent
      ? `Measured real power ${n(p)} W exceeds apparent power ${n(apparent, 1)} VA. Check these readings.`
      : 'Measured watts equal volt-amperes, leaving no magnetizing current in this model.',
    warning: true,
    steps: [['Check the ratings', 'To estimate a finite magnetizing reactance, use measured power strictly below V × I.']],
  };
  const real = p / v;
  const reactive = Math.sqrt(i * i - real * real);
  const rc = v / real;
  const xm = v / reactive;
  return {
    summary: `Core-loss resistance ${n(rc, 1)} Ω; magnetizing reactance ${n(xm, 1)} Ω.`,
    steps: [
      ['Find in-phase current', `P / V = ${n(p)} / ${n(v)} = ${n(real, 4)} A. Divide V by that current for Rc = ${n(rc, 1)} Ω.`],
      ['Resolve the perpendicular component', `√(I² − (P/V)²) = ${n(reactive, 4)} A of magnetizing current.`],
      ['Compute the shunt reactance', `V / Im = ${n(v)} / ${n(reactive, 4)} ≈ ${n(xm, 1)} Ω. The figure shows component magnitudes.`],
    ],
    chart: xy('Open-circuit current components', 'In-phase current (A)', 'Lagging component (A)', [
      line('Excitation current', 'red', [[0, 0], [real, reactive]]),
      line('Components', 'blue', [[0, 0], [real, 0], [real, reactive]], true),
    ]),
  };
}

function voltageZones({v1, v2, v3, reading}) {
  const bases = [v1, v2, v3];
  const actual = bases.map(value => value * reading);
  const format = values => values.map(value => n(value, 3)).join(', ');
  return {
    summary: `${n(reading)} p.u. gives ${format(actual)} kV in zones 1, 2, and 3.`,
    steps: [
      ['Follow the voltage zones', `Base voltages are ${format(bases)} kV; the nominal secondary-to-primary ratios are ${n(v2 / v1, 4)} and ${n(v3 / v2, 4)}.`],
      ['Keep one power base', `On 50 MVA, Ibase = 50 / (√3 Vbase), giving ${format(bases.map(v => 50 / (root3 * v)))} kA.`],
      ['Convert the reading', `Multiply each base voltage by ${n(reading)} to obtain the corresponding actual line-to-line voltage.`],
    ],
    chart: groups('Base and actual voltage in each zone', 'Voltage zone', 'Line voltage (kV)', ['Zone 1', 'Zone 2', 'Zone 3'],
      [bars('Base', 'blue', bases), bars('Actual', 'green', actual)]),
  };
}

function temperatureLoss({r, temp, i}) {
  const resistance = t => r * (1 + .004 * (t - 20));
  const loss = t => 3 * i * i * resistance(t) / 1000;
  const base = loss(20);
  const warm = loss(temp);
  return {
    summary: `At ${n(temp)} °C: ${n(resistance(temp), 4)} Ω per phase and ${n(warm, 3)} kW total loss.`,
    steps: [
      ['Correct the resistance', `R = ${n(r)}[1 + 0.004(${n(temp)} − 20)] = ${n(resistance(temp), 4)} Ω per phase.`],
      ['Use the three conductors', `3I²R / 1,000 gives ${n(base, 3)} kW at 20 °C and ${n(warm, 3)} kW at ${n(temp)} °C.`],
      ['Compare at fixed current', `Loss changes by ${n(warm - base, 3)} kW, or ${n(100 * (warm / base - 1), 2)}%.`],
    ],
    chart: xy('Loss versus conductor temperature', 'Temperature (°C)', 'Three-phase loss (kW)', [
      line('Loss at entered current', 'red', sample(20, 110, loss)), point('Selected temperature', 'blue', temp, warm),
    ], {includeZero: false}),
  };
}

function bundle({gmd, gmr, spacing}) {
  const effective = spacing => Math.sqrt(gmr * spacing);
  const x = radius => omega60 * 2e-4 * Math.log(gmd / radius);
  const single = x(gmr);
  const bundled = x(effective(spacing));
  return {
    summary: `One conductor: ${n(single, 4)} Ω/km. Two per phase: ${n(bundled, 4)} Ω/km.`,
    steps: [
      ['Compute the effective radius', `√(${n(gmr, 4)} m × ${n(spacing)} m) = ${n(effective(spacing), 5)} m.`],
      ['Use GMD for phase spacing', `X = 2π × 60 × 0.0002 ln(GMD/GMR) Ω/km; apply it with ${n(gmd)} m GMD to both radii.`],
      ['Compare the two choices', `The bundle reduces reactance by ${n(100 * (1 - bundled / single), 2)}% in this example.`],
    ],
    chart: xy('Series reactance at 60 Hz', 'Subconductor spacing (m)', 'Reactance per phase (Ω/km)', [
      line('Single conductor', 'blue', [[.15, single], [1, single]], true),
      line('Two-conductor bundle', 'red', sample(.15, 1, d => x(effective(d)))),
      point('Selected spacing', 'red', spacing, bundled),
    ], {includeZero: false}),
  };
}

function charging({length, v, overhead, cable}) {
  const capUf = rate => rate * length / 1000;
  const q = rate => omega60 * (capUf(rate) * 1e-6) * v ** 2;
  return {
    summary: `Overhead: ${n(q(overhead), 3)} Mvar. Cable: ${n(q(cable), 3)} Mvar.`,
    steps: [
      ['Find whole-line capacitance', `${n(length)} km gives ${n(capUf(overhead), 4)} µF per phase overhead and ${n(capUf(cable), 4)} µF per phase for the cable.`],
      ['Use the line-to-line voltage', `Q = ω Cphase VLL². Using kV and farads directly gives the result in Mvar.`],
      ['Compare at the same voltage', `The cable produces ${n(cable / overhead, 2)} times as much charging because that is the ratio of the selected capacitances.`],
    ],
    chart: groups('Three-phase charging at the same voltage', 'Circuit type', 'Charging (Mvar)', ['Overhead', 'Cable'],
      [bars('', 'blue', [q(overhead), q(cable)])]),
  };
}

function openLine({length, sending}) {
  const nominal = angle => sending / (1 - angle * angle / 2);
  const distributed = angle => sending / Math.cos(angle);
  const end = Math.max(.35, length * 1.1);
  return {
    summary: `Receiving voltage: ${n(sending, 4)} p.u. short, ${n(nominal(length), 4)} p.u. nominal pi, ${n(distributed(length), 4)} p.u. distributed.`,
    steps: [
      ['Set external receiving current to zero', 'The two-port relation becomes Vs = A × Vr. The short-line model takes A = 1 and ignores charging.'],
      ['Calculate the pi approximation', `A = 1 − ${n(length)}² / 2 = ${n(1 - length ** 2 / 2, 5)}. Dividing ${n(sending)} p.u. by A gives ${n(nominal(length), 5)} p.u.`],
      ['Use the distributed coefficient', `A = cos(${n(length)}) = ${n(Math.cos(length), 5)}. The pi model differs from the distributed result by ${n(100 * (nominal(length) / distributed(length) - 1), 4)}%.`],
    ],
    chart: xy('Receiving voltage with no external load', 'Electrical length (rad)', 'Receiving voltage (p.u.)', [
      line('Short line', 'muted', [[0, sending], [end, sending]]),
      line('Distributed', 'blue', sample(0, end, distributed)),
      line('Nominal pi', 'red', sample(0, end, nominal), true),
      point('Selected distributed result', 'green', length, distributed(length)),
    ], {includeZero: false}),
  };
}

function voltageRegulation({p, x, before, after}) {
  const r = .02;
  const vs = q => Math.hypot(1 + r * p + x * q, x * p - r * q);
  const regulation = q => 100 * (vs(q) - 1);
  const complexVoltage = q => {
    const imag = x * p - r * q;
    return `${n(1 + r * p + x * q, 4)} ${imag < 0 ? '−' : '+'} j${n(Math.abs(imag), 4)}`;
  };
  return {
    summary: `Voltage regulation changes from ${n(regulation(before), 2)}% to ${n(regulation(after), 2)}%.`,
    steps: [
      ['Form the current at each load', `Use I = P − jQ because receiving voltage is 1∠0°. Keep P = ${n(p)} p.u. and compare Q = ${n(before)} and ${n(after)} p.u.`],
      ['Add the complex series drop', `Vs = 1 + (0.02 + j${n(x)})I gives ${complexVoltage(before)} before and ${complexVoltage(after)} p.u. after.`],
      ['Compare the magnitudes', `At the same sending voltage for each unload test, regulation is 100(|Vs| − 1). It changes by ${n(regulation(after) - regulation(before), 2)} percentage points.`],
    ],
    chart: xy('Regulation versus net reactive load', 'Net reactive load (p.u.)', 'Voltage regulation (%)', [
      line('Fixed real load', 'blue', sample(-.2, .6, regulation)),
      point('Before', 'red', before, regulation(before)),
      point('After', 'green', after, regulation(after)),
    ]),
  };
}

function loading({v, surge, length, angle}) {
  const sil = v * v / surge;
  const limit = sil / Math.sin(length * radians);
  const transfer = theta => limit * Math.sin(theta * radians);
  return {
    summary: `${n(transfer(angle), 2)} MW at ${n(angle)}°. Natural loading ${n(sil, 2)} MW; ideal peak ${n(limit, 2)} MW.`,
    steps: [
      ['Find natural loading', `${n(v)}² kV² / ${n(surge)} Ω = ${n(sil, 2)} MW.`],
      ['Form the ideal transfer curve', `P = SIL × sin(δ) / sin(${n(length)}°). At δ = ${n(angle)}°, P is ${n(transfer(angle), 2)} MW.`],
      ['Locate the two reference points', `At δ = ${n(length)}°, P equals SIL. At δ = 90°, P reaches the fixed-voltage ideal limit of ${n(limit, 2)} MW, not an operating rating.`],
    ],
    chart: xy('Power-angle curve', 'Bus angle difference (degrees)', 'Real-power transfer (MW)', [
      line('Ideal transfer', 'blue', sample(0, 180, transfer)),
      point('Natural loading', 'green', length, sil), point('Selected angle', 'red', angle, transfer(angle)),
    ]),
  };
}

function busRow({line31, line32, shunt}) {
  const diagonal = shunt - line31 - line32;
  return {
    summary: `Imaginary row entries: Y31 ${n(line31)}, Y32 ${n(line32)}, Y33 ${n(diagonal)} p.u.`,
    steps: [
      ['Change the sign for the off-diagonals', `Negating the two branch admittances gives +j${n(line31)} and +j${n(line32)} p.u.`],
      ['Add the incident branches and the shunt', `The signed imaginary part of Y33 is −${n(line31)} − ${n(line32)} + ${n(shunt)} = ${n(diagonal)} p.u.`],
      ['Check the sum', `The imaginary row entries sum to ${n(shunt)} p.u., exactly the local shunt value.`],
    ],
    chart: groups('Bus 3 admittance row', 'Matrix entry', 'Imaginary part (p.u.)', ['Y31', 'Y32', 'Y33'],
      [bars('', 'blue', [line31, line32, diagonal])]),
  };
}

function sweeps({a, b, y0, count, jacobi}) {
  let x = 0;
  let y = y0;
  const xs = [[0, x]];
  const ys = [[0, y]];
  for (let i = 1; i <= count; i++) {
    const nx = (a - y) / 2;
    y = (b - (jacobi ? x : nx)) / 2;
    x = nx;
    xs.push([i, x]);
    ys.push([i, y]);
  }
  const method = jacobi ? 'Jacobi' : 'Gauss-Seidel';
  const residual = Math.max(Math.abs(2 * x + y - a), Math.abs(x + 2 * y - b));
  return {
    summary: `${method} after ${n(count)} ${count === 1 ? 'sweep' : 'sweeps'}: x = ${n(x, 5)}, y = ${n(y, 5)}.`,
    steps: [
      ['Rearrange the two equations', `Use x = (a − y)/2 and y = (b − x)/2 with a = ${n(a)} and b = ${n(b)}.`],
      ['Compute the first sweep', `From (0, ${n(y0)}), get x = ${n(xs[1][1], 5)}. Use the ${jacobi ? 'previous' : 'new'} x to get y = ${n(ys[1][1], 5)}.`],
      ['Check the final estimates', `The exact pair is (${n((2 * a - b) / 3, 5)}, ${n((2 * b - a) / 3, 5)}). The largest equation residual after ${n(count)} sweeps is ${n(residual, 7)}.`],
    ],
    chart: xy(`${method} estimates by sweep`, 'Completed sweeps', 'Estimate', [
      line('x', 'red', xs, false, true), line('y', 'blue', ys, true, true),
    ], {xTicks: Array.from({length: count + 1}, (_, index) => index)}),
  };
}

function newton({load, x, start, tol}) {
  let delta = start * radians;
  const peak = 1 / x;
  const target = -load;
  const mismatchAt = theta => target - peak * Math.sin(theta);
  const initial = mismatchAt(delta);
  const trace = [[0, Math.max(Math.abs(initial), 1e-12)]];
  let first;
  let reason = load > peak + 1e-10 ? 'Demand exceeds the fixed-voltage transfer peak. No solution exists in this model.' : '';
  for (let k = 1; !reason && Math.abs(mismatchAt(delta)) >= tol && k <= 12; k++) {
    const slope = peak * Math.cos(delta);
    if (Math.abs(slope) < 1e-10) {
      reason = 'The local derivative is too small for a reliable correction.';
      break;
    }
    const change = mismatchAt(delta) / slope;
    const next = delta + change;
    if (first === undefined) first = change;
    if (Math.abs(next) > Math.PI / 2 + 1e-10) {
      reason = 'The Newton step left the chosen low-angle branch. Try an initial angle closer to zero or reduce loading.';
      break;
    }
    delta = next;
    trace.push([k, Math.max(Math.abs(mismatchAt(delta)), 1e-12)]);
  }
  const converged = !reason && Math.abs(mismatchAt(delta)) < tol;
  const count = trace.length - 1;
  const end = Math.max(count, 1);
  return {
    summary: converged ? `Converged after ${n(count)} ${count === 1 ? 'update' : 'updates'}; bus angle ${n(delta / radians, 3)}°.`
      : (reason || 'The update limit was reached before the tolerance was met.'),
    warning: !converged,
    steps: [
      ['Evaluate the starting mismatch', `Specified − calculated is ${n(target)} − ${n(peak, 4)} sin(${n(start)}°) = ${n(initial, 7)} p.u.`],
      ['Apply the local derivative', first !== undefined
        ? `Divide by (${n(peak, 4)}) cos(δ). The first proposed correction is ${n(first, 6)} rad (${n(first / radians, 3)}°).`
        : 'No correction is taken when the starting value already meets tolerance or the demand exceeds the ideal peak.'],
      ['Check the stopping rule', `The last absolute mismatch is ${n(Math.abs(mismatchAt(delta)), 10)} p.u.; stop when it is less than ${n(tol, 5)} p.u. Exact zero is plotted at 10⁻¹² on the log scale.`],
    ],
    chart: xy('Power mismatch during Newton iteration', 'Completed updates', 'Absolute mismatch (p.u., log scale)', [
      line('Mismatch', 'red', trace, false, true),
      line('Tolerance', 'blue', [[0, tol], [end, tol]], true),
    ], {yScale: 'log', xTicks: Array.from({length: end + 1}, (_, index) => index)}),
  };
}

function economicDispatch({demand, cap}) {
  const free = (.02 * demand + 2) / .06;
  const unit1 = Math.min(demand, cap, free);
  const unit2 = demand - unit1;
  const cost1 = output => 10 + .04 * output;
  const cost2 = output => 12 + .02 * output;
  const feasibleEnd = Math.min(demand, cap);
  const limited = unit1 + 1e-9 < Math.min(demand, free);
  return {
    summary: `Unit 1 supplies ${n(unit1, 2)} MW; unit 2 supplies ${n(unit2, 2)} MW.`,
    steps: [
      ['Use the power balance', `Set P2 = ${n(demand)} − P1. Equal incremental costs would give P1 = ${n(free, 2)} MW before checking bounds.`],
      ['Apply feasible limits', limited
        ? `Unit 1 reaches the ${n(cap)} MW limit. Unit 2 supplies the remaining ${n(unit2, 2)} MW.`
        : `The chosen feasible dispatch is ${n(unit1, 2)} MW and ${n(unit2, 2)} MW. If demand is low, the more expensive unit can remain at zero.`],
      ['Evaluate incremental costs', `At the selected outputs, the units have incremental costs ${n(cost1(unit1), 2)} and ${n(cost2(unit2), 2)} dollars/MWh. Only units free to adjust need equal marginal costs.`],
    ],
    chart: xy('Incremental costs over feasible outputs', 'Unit output (MW)', 'Incremental cost (dollars/MWh)', [
      line('Unit 1', 'red', [[0, cost1(0)], [feasibleEnd, cost1(feasibleEnd)]]),
      line('Unit 2', 'blue', [[0, cost2(0)], [demand, cost2(demand)]], true),
      point('Unit 1 dispatch', 'red', unit1, cost1(unit1)), point('Unit 2 dispatch', 'blue', unit2, cost2(unit2)),
    ], {includeZero: false}),
  };
}

function transferCapacity({limit, add, remote, local}) {
  const demand = 100;
  const newLimit = limit + add;
  const exported = cap => remote < local ? Math.min(demand, cap) : 0;
  const cost = cap => remote * exported(cap) + local * (demand - exported(cap));
  return {
    summary: `Hourly cost: $${n(cost(limit), 2)} → $${n(cost(newLimit), 2)}. Savings: $${n(cost(limit) - cost(newLimit), 2)}/h.`,
    steps: [
      ['Compare the bids', remote < local
        ? `The remote unit is cheaper by $${n(local - remote)}/MWh. Import as much as the limit and demand allow.`
        : 'Remote generation is not cheaper here. Local generation can meet the whole load at no higher cost.'],
      ['Balance the receiving bus', `Import ${n(exported(limit))} MW at the original limit and ${n(exported(newLimit))} MW at the new limit. Local generation supplies the remainder of ${n(demand)} MW.`],
      ['Calculate cost in each case', `Hourly cost equals $${n(remote)} × imported MW + $${n(local)} × local MW. Extra capacity produces no savings after the load is fully served by the cheaper unit.`],
    ],
    chart: xy('Hourly dispatch cost versus transfer limit', 'Transfer limit (MW)', 'Dispatch cost (dollars/hour)', [
      line('Minimum cost', 'blue', [[0, cost(0)], [demand, cost(demand)], [Math.max(120, newLimit * 1.05), cost(demand)]]),
      point('Original limit', 'red', limit, cost(limit)), point('Expanded limit', 'green', newLimit, cost(newLimit)),
    ], {includeZero: false}),
  };
}

function marginalPrices({demand, limit, bid1, bid2}) {
  const minFlow = demand / 3;
  const maxFlow = demand / 2;
  const epsilon = 1e-8;
  if (limit < minFlow - epsilon) return {
    summary: `No feasible base dispatch: even unit 2 alone sends ${n(minFlow, 3)} MW on line 1-3.`,
    warning: true,
    steps: [['Compare the limit with minimum flow', `The chosen limit is ${n(limit)} MW, below demand / 3. Increase the limit or reduce demand before comparing prices.`]],
    chart: groups('Base flow compared with the limit', 'Line 1-3 flow', 'Power (MW)', ['Minimum', 'Limit'],
      [bars('', 'blue', [minFlow, limit])]),
  };

  const p1 = Math.max(0, Math.min(demand, 6 * limit - 2 * demand));
  const p2 = demand - p1;
  const congested = limit <= maxFlow + epsilon;
  const canServeBus3 = limit > minFlow + epsilon;
  const price2 = congested ? bid2 : bid1;
  const price3 = congested ? 3 * bid2 - 2 * bid1 : bid1;
  const labels = canServeBus3 ? ['Bus 2', 'Bus 3'] : ['Bus 2'];
  const prices = canServeBus3 ? [price2, price3] : [price2];
  return {
    summary: canServeBus3 ? `Marginal prices: bus 2 $${n(price2)}/MWh; bus 3 $${n(price3)}/MWh.`
      : `Bus 2: $${n(price2)}/MWh. Bus 3 cannot accept a marginal load increase at this limit.`,
    warning: !canServeBus3,
    steps: [
      ['Find the cheapest feasible base dispatch', `Use P1 + P2 = ${n(demand)} and flow = 0.5 P1 + P2/3. This gives P1 = ${n(p1, 3)} MW, P2 = ${n(p2, 3)} MW, and line flow ${n(p1 / 2 + p2 / 3, 3)} MW.`],
      ['Price more load at bus 2', congested
        ? `Unit 2 supplies a local increment without changing line flow. Its bid sets the price at $${n(price2)}/MWh.`
        : `The line is not binding. Unit 1 supplies the marginal load at $${n(price2)}/MWh.`],
      ['Price more load at bus 3', !canServeBus3
        ? 'Unit 1 is already off, and unit 2 alone reaches the limit. No positive load increment is feasible.'
        : congested ? `The marginal response is −2 at unit 1 and +3 at unit 2 per added MW. The cost is 3 × $${n(bid2)} − 2 × $${n(bid1)} = $${n(price3)}/MWh.`
          : `The lower-cost unit supplies the added load at $${n(price3)}/MWh while the limit remains slack.`],
    ],
    chart: groups('Cost of a marginal load increase', 'Location of added demand', 'Price (dollars/MWh)', labels,
      [bars('', 'blue', prices)]),
  };
}

export const exampleModels = {
  'grid-overview-1': reserve, 'grid-overview-2': routeLoss, 'grid-overview-3': storage,
  'three-phase-1': phasorDelay, 'three-phase-2': instantaneousPower, 'three-phase-3': bank,
  'transformers-1': turnsRatio, 'transformers-2': excitation, 'transformers-3': voltageZones,
  'line-parameters-1': temperatureLoss, 'line-parameters-2': bundle, 'line-parameters-3': charging,
  'line-operation-1': openLine, 'line-operation-2': voltageRegulation, 'line-operation-3': loading,
  'power-flow-1': busRow, 'power-flow-2': sweeps, 'power-flow-3': newton,
  'grid-economics-1': economicDispatch, 'grid-economics-2': transferCapacity, 'grid-economics-3': marginalPrices,
};
