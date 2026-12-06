import {
  criticalTimeMs, duration, electricalPower, initialAngle, mechanicalPower, plotLimit, simulate, unstableAngle
} from './equal-area-model.js';

const root = document.querySelector('[data-elct-equal-area]');
const slider = root.querySelector('[data-ea-time]');
const exact = root.querySelector('[data-ea-exact]');
const trajectory = root.querySelector('[data-ea-trajectory]');
const areas = root.querySelector('[data-ea-areas]');
const status = root.querySelector('[data-ea-status]');
const outcome = root.querySelector('[data-ea-outcome]');
const readings = Object.fromEntries([...root.querySelectorAll('[data-ea-value]')].map(node => [node.dataset.eaValue, node]));
const presets = [...root.querySelectorAll('[data-ea-preset]')].map(button => [
  button, button.dataset.eaPreset === 'critical' ? criticalTimeMs : Number(button.dataset.eaPreset)
]);
const height = 248;
const svgNamespace = 'http://www.w3.org/2000/svg';
const outcomes = {
  stable: ['Stable first swing.', 'A₁ is smaller than A₂. The rotor slows to zero relative speed before 150° and swings back.'],
  critical: ['At the critical limit.', 'The shaded areas are equal (A₁ = A₂). The rotor approaches 150° without swinging back.'],
  unstable: ['Loss of synchronism.', 'A₁ is larger than A₂. The rotor passes 150° with positive relative speed and keeps advancing.']
};

function element(parent, tag, attributes, text) {
  const node = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  parent.append(node);
}

function chart(host, { title, description, xTicks, yTicks, xLabel, yLabel }) {
  const width = host.clientWidth;
  const left = 46;
  const right = width - 15;
  const top = 26;
  const bottom = height - 45;
  const x = value => left + (right - left) * (value - xTicks[0]) / (xTicks.at(-1) - xTicks[0]);
  const y = value => bottom - (bottom - top) * (value - yTicks[0]) / (yTicks.at(-1) - yTicks[0]);
  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${title}. ${description}`);
  const draw = (tag, attrs, text) => element(svg, tag, attrs, text);

  for (const value of yTicks) {
    draw('line', { x1: left, y1: y(value), x2: right, y2: y(value), class: 'ea-grid' });
    draw('text', { x: left - 7, y: y(value) + 4, 'text-anchor': 'end' }, value);
  }
  for (const value of xTicks) {
    draw('line', { x1: x(value), y1: top, x2: x(value), y2: bottom, class: 'ea-grid' });
    draw('text', { x: x(value), y: bottom + 17, 'text-anchor': 'middle' }, value);
  }
  draw('text', { x: left, y: 13 }, yLabel);
  draw('text', { x: (left + right) / 2, y: height - 5, 'text-anchor': 'middle' }, xLabel);

  const points = values => values.map(([xValue, yValue]) => `${x(xValue).toFixed(2)},${y(yValue).toFixed(2)}`).join(' ');
  return {
    trace: (values, style) => draw('polyline', { points: points(values), class: style, fill: 'none' }),
    shade: (values, style) => draw('polygon', { points: points(values), class: style }),
    marker: (time, angle) => draw('circle', { cx: x(time), cy: y(angle), r: 3.5, class: 'ea-marker' }),
    show: () => host.replaceChildren(svg),
  };
}

function renderPlots(result) {
  const angleChart = chart(trajectory, {
    title: 'Rotor angle over time',
    description: `From 30 degrees at fault inception to ${result.clearingAngle.toFixed(1)} degrees at clearing. ${outcomes[result.stability].join(' ')}`,
    xTicks: [0, .5, 1, 1.5, duration], yTicks: [-60, 0, 60, 120, plotLimit],
    xLabel: 'Time from fault inception (s)', yLabel: 'Rotor angle (degrees)',
  });
  angleChart.trace([[0, unstableAngle], [duration, unstableAngle]], 'ea-limit');
  angleChart.trace(result.fault, 'ea-fault');
  angleChart.trace(result.recovery, 'ea-recovery');
  angleChart.marker(result.clearing, result.clearingAngle);
  angleChart.show();

  const powerChart = chart(areas, {
    title: 'Power-angle diagram',
    description: `Accelerating area ${result.accelerationArea.toFixed(5)} and available decelerating area ${result.brakingArea.toFixed(5)} per-unit radians.`,
    xTicks: [0, 30, 60, 90, 120, 150, 180], yTicks: [0, .4, .8, 1.2, 1.6],
    xLabel: 'Rotor angle (degrees)', yLabel: 'Power (p.u.)',
  });
  const clear = result.clearingAngle;
  powerChart.shade([[initialAngle, 0], [clear, 0], [clear, mechanicalPower], [initialAngle, mechanicalPower]], 'ea-acceleration');
  const curve = (start, end, segments) => Array.from({ length: segments + 1 }, (_, index) => {
    const angle = start + (end - start) * index / segments;
    return [angle, electricalPower(angle)];
  });
  powerChart.shade([[clear, mechanicalPower], ...curve(clear, unstableAngle, 48)], 'ea-braking');
  powerChart.trace(curve(0, 180, 120), 'ea-recovery');
  powerChart.trace([[0, mechanicalPower], [180, mechanicalPower]], 'ea-limit');
  powerChart.trace([[initialAngle, 0], [clear, 0]], 'ea-fault');
  powerChart.marker(clear, electricalPower(clear));
  powerChart.show();
}

let pending;
let result;
function update(time = slider.valueAsNumber) {
  slider.setAttribute('aria-valuetext', time === criticalTimeMs ?
    `Critical clearing, approximately ${slider.value} milliseconds` : `${time} milliseconds`);
  for (const [button, presetTime] of presets) {
    button.setAttribute('aria-pressed', String(time === presetTime));
  }
  result = simulate(time);
  const [headline, detail] = outcomes[result.stability];
  if (status.textContent !== headline) {
    status.textContent = headline;
    outcome.textContent = detail;
    root.dataset.stability = result.stability;
  }
  readings.angle.textContent = `${result.clearingAngle.toFixed(1)}°`;
  readings.acceleration.textContent = `${result.accelerationArea.toFixed(5)} p.u.·rad`;
  readings.braking.textContent = `${result.brakingArea.toFixed(5)} p.u.·rad`;
  renderPlots(result);
}

function queueUpdate(time) {
  cancelAnimationFrame(pending);
  pending = requestAnimationFrame(() => update(time));
}

slider.addEventListener('input', () => {
  exact.value = slider.value;
  queueUpdate();
});
exact.addEventListener('input', () => {
  if (exact.value === '' || !exact.validity.valid) return;
  slider.value = exact.value;
  queueUpdate();
});
exact.addEventListener('change', () => { exact.value = slider.value; });
for (const [button, time] of presets) {
  button.addEventListener('click', () => {
    // The controls show hundredths of a millisecond, but the critical case uses the exact threshold.
    slider.value = time.toFixed(2);
    exact.value = String(slider.valueAsNumber);
    queueUpdate(time);
  });
}

readings.critical.textContent = `≈ ${criticalTimeMs.toFixed(2)} ms`;
root.hidden = false;
update();
const resize = new ResizeObserver(() => renderPlots(result));
resize.observe(trajectory);
resize.observe(areas);
