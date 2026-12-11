import { createPlotFrame } from '../elct751/plot-frame.js';
import { busName } from './model.mjs';

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
const scaleLabel = value => compact.format(value);

function axisTicks(values) {
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values) || (low < 0 ? 0 : 4);
  const target = Math.max(.01, (high - low) / 4);
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step = magnitude * [1, 2, 2.5, 5, 10].find(factor => factor * magnitude >= target);
  const first = Math.floor(low / step);
  const last = Math.ceil(high / step);
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((i + first) * step).toPrecision(9)));
}

function columnChart(host, categories, series, labels) {
  const yTicks = axisTicks(series.flatMap(item => item.values.filter(Number.isFinite)));
  const frame = createPlotFrame(host, { ...labels, yTicks, xTicks: [], categories, formatY: scaleLabel,
    gridClass: 'dispatch-chart-grid', zeroClass: 'dispatch-chart-zero' });
  const { x, y, draw } = frame;
  const width = Math.min(34, (x(1) - x(0)) * .72 / series.length);

  series.forEach(({ name, values }, s) => values.forEach((value, i) => {
    const center = x(i + .5) + width * (s - (series.length - 1) / 2);
    if (value === null) {
      const py = y(0) - y(yTicks.at(-1)) > 22 ? y(0) - 6 : y(0) + 16;
      draw('text', { x: center, y: py, 'text-anchor': 'middle', class: 'dispatch-chart-na',
        'data-plot-category': categories[i] }, 'N/A');
      return;
    }
    const lower = Math.min(y(0), y(value));
    draw('rect', { x: center - width / 2 + 1, y: value === 0 ? lower - 1 : lower,
      width: width - 2, height: value === 0 ? 2 : Math.abs(y(value) - y(0)),
      class: `dispatch-chart-bar dispatch-chart-bar--${name}`,
      'data-plot-category': categories[i], 'data-plot-series': name, 'data-plot-value': value });
  }));
  frame.show();
}

function element(tag, name, content) {
  const node = document.createElement(tag);
  if (name) node.className = name;
  if (content !== undefined) node.textContent = content;
  return node;
}

function renderLoading(host, lines, results, format) {
  if (!lines.length) {
    host.replaceChildren(element('p', 'dispatch-loading-empty', 'No transmission lines in this case.'));
    return;
  }

  const max = axisTicks(lines.flatMap(({ on, limit }, i) => on
    ? [limit ?? 0, Math.abs(results[i].mw)] : [])).at(-1);
  const axis = element('div', 'dispatch-loading-axis');
  axis.setAttribute('aria-hidden', 'true');
  const ticks = element('div', 'dispatch-loading-ticks');
  [0, max / 2, max].forEach(mw => ticks.append(element('span', '', scaleLabel(mw))));
  axis.append(ticks);

  const rows = element('ul', 'dispatch-loading-rows');
  rows.setAttribute('role', 'list');
  for (const [i, { from, to, on, limit }] of lines.entries()) {
    const flow = results[i];
    const row = element('li', 'dispatch-loading-row');
    row.dataset.line = 'L' + (i + 1);
    row.dataset.state = !on ? 'open' : flow.atLimit ? 'limit' : 'active';
    const id = element('span', 'dispatch-loading-label');
    id.append(element('strong', '', row.dataset.line), ' ' + busName(from) + '\u2013' + busName(to));
    const track = element('div', 'dispatch-loading-track');
    track.setAttribute('aria-hidden', 'true');
    const label = element('span', 'dispatch-loading-value');

    if (on) {
      const mw = Math.abs(flow.mw);
      const bar = element('span', 'dispatch-loading-bar');
      bar.style.width = (mw / max * 100) + '%';
      bar.dataset.flowMw = mw;
      track.append(bar);
      if (limit !== null) {
        const marker = element('span', 'dispatch-loading-rating');
        marker.style.left = (limit / max * 100) + '%';
        marker.dataset.limitMw = limit;
        track.append(marker);
      }
      const state = flow.atLimit ? (limit === 0 ? 'At 0 MW limit' : '100% \u00b7 At limit')
        : limit === null ? 'Unrated' : format(flow.utilization) + '% loaded';
      label.append(element('span', '', format(mw) + ' MW'), element('small', '', state));
      if (limit !== null) label.append(element('span', 'screen-reader-text', `Line limit ${format(limit)} megawatts.`));
    } else {
      label.textContent = 'Out of service';
    }

    row.append(id, track, label);
    rows.append(row);
  }
  host.replaceChildren(axis, rows);
}

export function mountDispatchPlots(plots, format) {
  const host = name => plots.querySelector(`[data-dispatch-plot="${name}"]`);
  const generators = host('generators'), lmp = host('lmp'), loading = host('loading');
  let latest;

  function renderColumns() {
    if (!latest || !generators.clientWidth || !lmp.clientWidth) return;
    const { data, result } = latest;
    const units = data.generators.map(unit => unit.name);
    const unitText = result.gen.map(({ mw, ed }, i) =>
      `${units[i]}: ${format(mw)} with network, ${format(ed)} ignoring network`);
    columnChart(generators, units, [
      { name: 'network', values: result.gen.map(g => g.mw) },
      { name: 'ed', values: result.gen.map(g => g.ed) }
    ], { yLabel: 'Output (MW)', xLabel: 'Generator',
      description: 'Generator dispatch in megawatts. ' + unitText.join('; ') + '.' });

    const buses = result.bus.map((_, i) => busName(i + 1));
    const busText = result.bus.map(({ price }, i) =>
      `Bus ${buses[i]}: ${price === null ? 'no price' : format(price)}`);
    columnChart(lmp, buses, [{ name: 'lmp', values: result.bus.map(bus => bus.price) }],
      { yLabel: 'LMP ($/MWh)', xLabel: 'Bus',
        description: 'Locational marginal prices in dollars per megawatt-hour. ' + busText.join('; ') + '.' });
  }

  const observer = new ResizeObserver(renderColumns);
  observer.observe(generators);
  observer.observe(lmp);
  return (data, result) => {
    latest = { data, result };
    renderLoading(loading, data.lines, result.flow, format);
    renderColumns();
  };
}
