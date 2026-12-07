import { number } from './example-models.js';
import { createPlotFrame } from './plot-frame.js';

export const plotColors = { blue: '#2d5578', green: '#146559', red: '#8b2332', muted: '#535a60' };

function ticks(values, includeZero = true) {
  let min = Math.min(...values), max = Math.max(...values);
  if (includeZero) {
    min = Math.min(0, min);
    max = Math.max(0, max) || (min === 0 ? 1 : 0);
  }
  if (min === max) {
    const padding = Math.abs(min) * .01 || .01;
    min -= padding;
    max += padding;
  }
  const rough = (max - min) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const factor = [1, 2, 2.5, 5, 10].find(candidate => candidate >= rough / magnitude) || 10;
  const step = factor * magnitude;
  const first = Math.floor(min / step);
  const last = Math.ceil(max / step);
  return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
}

function logTicks(values) {
  const lower = Math.floor(Math.log10(Math.min(...values)));
  const upper = Math.max(lower + 1, Math.ceil(Math.log10(Math.max(...values))));
  const step = Math.ceil((upper - lower) / 5);
  return Array.from({ length: Math.ceil((upper - lower) / step) + 1 },
    (_, i) => 10 ** Math.min(upper, lower + step * i));
}

export function renderExamplePlot(host, chart, summary) {
  const categories = chart.labels;
  const series = chart.series;
  const points = categories ? [] : series.flatMap(item => item.points);
  const values = categories ? series.flatMap(item => item.values) : points.map(([, y]) => y);
  const guides = chart.guides ?? [];
  const logScale = chart.yScale === 'log';
  const yTicks = logScale ? logTicks(values) : ticks([...values, ...guides], chart.includeZero ?? true);
  const xTicks = categories ? [] : chart.xTicks || ticks(points.map(([x]) => x));
  const { x, y, draw, show } = createPlotFrame(host, {
    description: `${chart.title}. ${chart.yLabel} by ${chart.xLabel}. ${summary}`,
    xLabel: chart.xLabel, yLabel: chart.yLabel, xTicks, yTicks, categories,
    formatX: tick => number(tick, 3),
    formatY: tick => logScale ? tick.toExponential(0).replace('e+', 'e') : number(tick, 3),
    scaleY: logScale ? Math.log10 : undefined,
    gridClass: 'elct-example-grid', zeroClass: 'elct-example-zero',
  });

  if (categories) {
    const groupWidth = x(1) - x(0);
    const barWidth = Math.min(60, groupWidth * .7 / series.length);
    series.forEach((item, seriesIndex) => item.values.forEach((value, index) => {
      const anchor = x(index + .5) + (seriesIndex - series.length / 2) * barWidth;
      draw('rect', { x: anchor + 1, y: Math.min(y(0), y(value)), width: barWidth - 2,
        height: Math.abs(y(value) - y(0)), fill: plotColors[item.tone], 'data-plot-mark': 'bar' });
    }));
    for (const guide of guides) draw('line', { x1: x(0), x2: x(categories.length), y1: y(guide), y2: y(guide),
      stroke: plotColors.muted, 'stroke-dasharray': '5 4', 'data-plot-mark': 'guide' });
  } else {
    for (const item of series) {
      const color = plotColors[item.tone];
      if (item.kind === 'point') {
        const [[px, py]] = item.points;
        draw('circle', { cx: x(px), cy: y(py), r: item.radius || 5, fill: color, stroke: '#fff',
          'stroke-width': 1.2, 'data-plot-mark': 'point' });
        continue;
      }
      const positions = item.points.map(([px, py]) => `${x(px).toFixed(2)},${y(py).toFixed(2)}`).join(' ');
      if (item.kind === 'area') {
        draw('polygon', { points: positions, fill: color, 'fill-opacity': .22, 'data-plot-mark': 'area' });
      } else {
        const attrs = { points: positions, fill: 'none', stroke: color, 'stroke-width': 2.5,
          'stroke-linejoin': 'round', 'data-plot-mark': 'line' };
        if (item.dash) attrs['stroke-dasharray'] = '5 4';
        draw('polyline', attrs);
        if (item.markers) for (const [px, py] of item.points) {
          draw('circle', { cx: x(px), cy: y(py), r: 3.4, fill: color, 'data-plot-mark': 'point' });
        }
      }
    }
  }
  show();
}
