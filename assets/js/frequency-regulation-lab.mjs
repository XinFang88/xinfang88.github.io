import { createPlotFrame } from './elct751/plot-frame.js';

const version = new URL(import.meta.url).search;
const { defaults, grid, simulateFrequency } = await import('./frequency-regulation-model.mjs' + version);

function ticks(min, max, steps) {
  const step = steps.find(size => size >= (max - min) / 4) ?? steps.at(-1);
  const start = Math.floor(min / step + 1e-9);
  const end = Math.ceil(max / step - 1e-9);
  return Array.from({ length: end - start + 1 }, (_, index) => (start + index) * step);
}

const powerSeries = ['inertia', 'governor', 'inverterVirtualInertia', 'inverterDroop', 'generatorSecondary', 'inverterSecondary', 'loadRelief'];
const units = {
  load: ' MW', synchronousInertia: ' s', inverterInertia: ' s',
  synchronousDroop: '%', inverterDroop: '%', agcKp: '', agcKi: ' s\u207b\u00b9'
};
const participation = percent => `${(percent / 100).toFixed(2)} (${percent}%)`;

for (const root of document.querySelectorAll('[data-fr-lab]')) {
  const find = selector => root.querySelector(selector);
  const form = find('[data-fr-form]');
  const results = find('[data-fr-results]');
  const status = find('[data-fr-status]');
  const range = [...form.querySelectorAll('input[type="range"]')];
  const chart = ['frequency', 'power'].map(key => find(`[data-fr-plot="${key}"]`));
  const early = find('[value="early"]');
  const compare = [...root.querySelectorAll('[data-fr-compare]')];
  let response, comparisons, currentLabel, pending, previousBox;

  function renderCharts() {
    if (!response || results.hidden || !chart[0].clientWidth) return;
    previousBox = chart.map(host => `${host.clientWidth}x${host.clientHeight}`).join();
    const full = !early.checked;
    const windowed = points => full ? points : points.filter(point => point.t <= 10 + 1e-9);
    const selected = windowed(response.points);
    const xTicks = full ? [0, 40, 80, 120, 160] : [0, 2, 4, 6, 8, 10];
    const agc = form.elements.agc.checked || comparisons.some(curve => curve.agc);
    find('[data-fr-agc-key]').hidden = !agc || !full;
    const curves = [{ trace: 'frequency', label: currentLabel, points: selected },
      ...comparisons.map(curve => ({ ...curve, points: windowed(curve.points) }))].map(curve => {
      const values = curve.points.map(point => point.frequency);
      return { ...curve, min: Math.min(...values), max: Math.max(...values) };
    });
    const fMin = Math.min(grid.frequency - .08, ...curves.map(curve => curve.min));
    const fMax = Math.max(grid.frequency, ...curves.map(curve => curve.max));
    const pMin = Math.min(0, ...selected.flatMap(point => powerSeries.map(key => point[key])));
    const pMax = Math.max(10, ...selected.flatMap(point => powerSeries.map(key => point[key])));
    const common = { xLabel: 'Time (s)', xTicks, gridClass: 'fr-gridline', zeroClass: 'fr-zeroline' };
    const timeLabel = full ? 'over 160 seconds' : 'over the first 10 seconds';
    const frequency = createPlotFrame(chart[0], {
      ...common,
      description: `Grid frequency ${timeLabel}. Lowest frequencies in this window: ${curves.map(
        curve => `${curve.label}, ${curve.min.toFixed(3)} hertz`).join('; ')}.`,
      yLabel: 'Frequency (Hz)', yTicks: ticks(fMin, fMax, [.025, .05, .1, .2, .5, 1, 2, 5]),
      formatY: x => x.toFixed(3).replace(/0$/, '')
    });
    const power = createPlotFrame(chart[1], {
      ...common,
      description: `Changes in power ${timeLabel}: spinning inertia, generator droop, battery virtual inertia, battery droop, generator secondary, battery secondary and load relief.`,
      yLabel: 'Change in power (MW)', yTicks: ticks(pMin, pMax, [2, 5, 10, 20, 25, 50, 100])
    });

    function drawReference(frame, key, t1, t2, v1, v2) {
      frame.draw('line', { class: `fr-trace--${key}`, x1: frame.x(t1), x2: frame.x(t2), y1: frame.y(v1), y2: frame.y(v2) });
    }
    drawReference(frequency, 'nominal', 0, xTicks.at(-1), grid.frequency, grid.frequency);
    if (agc && full) drawReference(frequency, 'marker', grid.agcStart, grid.agcStart, fMin, fMax);
    function drawSeries(frame, key, points, trace = key) {
      // Keep full resolution in the initial swing, even in the 160-second view.
      const sampled = full ? points.filter(({ t }, i) => t <= 12 || i % 10 === 0 || i === points.length - 1) : points;
      const path = sampled.map((point, index) =>
        `${index ? 'L' : 'M'}${frame.x(point.t).toFixed(2)} ${frame.y(point[key]).toFixed(2)}`).join(' ');
      frame.draw('path', { class: `fr-trace--${trace}`, 'data-fr-series': trace, d: path });
    }
    curves.forEach(({ points, trace }) => drawSeries(frequency, 'frequency', points, trace));
    if (response.nadir.t <= xTicks.at(-1)) frequency.draw('circle', {
      class: 'fr-nadir-dot', cx: frequency.x(response.nadir.t), cy: frequency.y(response.nadir.frequency), r: 4.5
    });
    powerSeries.forEach(key => drawSeries(power, key, selected));
    frequency.show();
    power.show();
  }

  function update() {
    const settings = { agc: form.elements.agc.checked };
    for (const input of range) {
      const { name, valueAsNumber } = input;
      const message = name === 'inverterShare' ? participation(valueAsNumber) :
        (name === 'agcKp' || name === 'agcKi' ? valueAsNumber.toFixed(2) : input.value) + units[name];
      input.setAttribute('aria-valuetext', name === 'inverterShare' ?
        `${valueAsNumber}% inverter, ${100 - valueAsNumber}% generator` : message);
      find(`[data-fr-value="${name}"]`).textContent = message;
      settings[name] = valueAsNumber;
    }
    find('[data-fr-generator-share]').textContent = participation(100 - settings.inverterShare);
    try {
      response = simulateFrequency(settings);
      currentLabel = `Current settings (AGC ${settings.agc ? 'on' : 'off'})`;
      find('[data-fr-current-key]').textContent = currentLabel;
      const virtualInertia = settings.inverterInertia === 0 ? defaults.inverterInertia : 0;
      const options = {
        agc: { label: settings.agc ? 'Primary only (AGC off)' : 'Same settings (AGC on)', agc: !settings.agc },
        virtual: { label: `Battery virtual inertia: ${virtualInertia} s`, inverterInertia: virtualInertia },
        spinning: { label: 'Spinning inertia only', inverterInertia: 0, droopEnabled: false, agc: false }
      };
      comparisons = compare.flatMap(input => {
        const legend = find(`[data-fr-compare-key="${input.value}"]`);
        legend.hidden = !input.checked;
        if (!input.checked) return [];
        const { label, ...overrides } = options[input.value];
        const alternative = { ...settings, ...overrides };
        legend.querySelector('span').textContent = label;
        return [{ trace: 'compare-' + input.value, label, agc: alternative.agc, points: simulateFrequency(alternative).points }];
      });
      const { points, nadir, initialRoCoF, primaryFrequency } = response;
      const set = (metric, value) => { find(`[data-fr-metric="${metric}"]`).textContent = value; };
      const hz = value => value.toFixed(3) + ' Hz';
      set('rocof', initialRoCoF.toFixed(3).replace('-', '\u2212') + ' Hz/s');
      set('nadir', hz(nadir.frequency));
      set('nadir-time', 'at ' + nadir.t.toFixed(2) + ' s');
      set('primary', hz(primaryFrequency));
      const final = points.at(-1);
      set('final', hz(final.frequency));
      const peak = Math.max(...points.map(point => point.inverter));
      find('[data-fr-cap]').textContent =
        `Peak battery response: ${Math.min(peak, grid.inverterLimit).toFixed(1)} MW of ${grid.inverterLimit} MW available` +
        (peak >= grid.inverterLimit - .01 ? ' (at limit)' : '');
      find('[data-fr-secondary-summary]').textContent = settings.agc ?
        `Secondary power at ${grid.duration} s: generator ${final.generatorSecondary.toFixed(1)} MW; battery ${final.inverterSecondary.toFixed(1)} MW.` :
        'Secondary control is off.';
      status.hidden = true;
      results.hidden = false;
      renderCharts();
    } catch (error) {
      results.hidden = true;
      status.textContent = 'The example could not calculate this response. Reset the controls to try again.';
      status.hidden = false;
      console.error(error);
    }
  }

  function schedule() {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(update);
  }

  form.hidden = false;
  form.addEventListener('input', schedule);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', () => {
    early.checked = false;
    find('[value="full"]').checked = true;
    compare.forEach(input => { input.checked = input.defaultChecked; });
    schedule();
  });
  compare.forEach(input => input.addEventListener('change', schedule));
  find('.fr-window').addEventListener('change', renderCharts);
  const resize = new ResizeObserver(() => {
    if (chart.map(host => `${host.clientWidth}x${host.clientHeight}`).join() !== previousBox) renderCharts();
  });
  chart.forEach(host => resize.observe(host));
  update();
}
