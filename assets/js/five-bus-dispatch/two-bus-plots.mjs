import { createPlotFrame } from '../elct751/plot-frame.js';
import { solveTwoBus } from './two-bus-model.mjs';

const number = new Intl.NumberFormat('en-US');
const ticks = max => Array.from({ length: 5 }, (_, i) => i * max / 4);
const axis = { xLabel: 'Load at Bus B (MW)', gridClass: 'two-bus-plot-grid', zeroClass: 'two-bus-plot-zero' };

function line(frame, from, to, kind) {
  const { x, y } = frame;
  frame.draw('line', { x1: x(from[0]), y1: y(from[1]), x2: x(to[0]), y2: y(to[1]), class: kind });
}

function mark(frame, load, value, kind, radius, state) {
  frame.draw('circle', { cx: frame.x(load), cy: frame.y(value), r: radius,
    class: kind, 'data-marker': state, 'data-value': value });
}

function reference(frame, load, limit, maxY) {
  if (load !== limit) line(frame, [load, 0], [load, maxY], 'two-bus-plot-selected');
  line(frame, [limit, 0], [limit, maxY], 'two-bus-plot-limit');
}

export function mountTwoBusPlots(plots, maxLoad) {
  const costHost = plots.querySelector('[data-two-bus-plot="cost"]');
  const lmpHost = plots.querySelector('[data-two-bus-plot="lmp"]');
  const threshold = plots.querySelector('[data-two-bus-threshold]');
  const current = plots.querySelector('[data-two-bus-current-load]');
  const worst = solveTwoBus(maxLoad, 0);
  const costTop = Math.ceil(worst.cost / 1000) * 1000;
  const lmpTop = Math.ceil(worst.priceB / 10) * 10;
  const xTicks = ticks(maxLoad);
  let latest;

  function render() {
    if (!latest || !costHost.clientWidth || !lmpHost.clientWidth) return;
    const { load, limit, result } = latest;
    const change = solveTwoBus(limit, limit);
    const end = solveTwoBus(maxLoad, limit);
    const cost = createPlotFrame(costHost, {
      ...axis, xTicks, yTicks: ticks(costTop), yLabel: 'Total cost ($/h)', formatY: value => number.format(value),
      description: `Total cost rises faster beyond the ${limit} MW line limit. At ${load} MW of load, the cost is ${number.format(result.cost)} dollars per hour.`
    });
    reference(cost, load, limit, costTop);
    cost.draw('polyline', { points: [[0, 0], [limit, change.cost], [maxLoad, end.cost]]
      .map(([mw, dollars]) => `${cost.x(mw)},${cost.y(dollars)}`).join(' '), class: 'two-bus-cost-curve' });
    mark(cost, load, result.cost, 'two-bus-cost-dot', 5, 'operating-cost');
    cost.show();

    const lmp = createPlotFrame(lmpHost, {
      ...axis, xTicks, yTicks: ticks(lmpTop), yLabel: 'LMP ($/MWh)',
      description: `Bus A stays at ${change.priceA} dollars per megawatt-hour. At ${limit} MW the line is full, and Bus B's price for more demand is ${change.priceB}. At the selected load of ${load} MW, prices are ${result.priceA} at A and ${result.priceB} at B.`
    });
    reference(lmp, load, limit, lmpTop);
    line(lmp, [0, change.priceA], [maxLoad, change.priceA], 'two-bus-price-a');
    // Show a price jump rather than a ramp through values Bus B never takes.
    if (limit > 0) {
      line(lmp, [0, change.priceA], [limit, change.priceA], 'two-bus-price-b');
      mark(lmp, limit, change.priceA, 'two-bus-price-open', 4, 'before-limit');
    }
    if (limit < maxLoad) {
      line(lmp, [limit, change.priceB], [maxLoad, change.priceB], 'two-bus-price-b');
    }
    mark(lmp, limit, change.priceB, 'two-bus-price-b-dot', 4, 'at-limit');
    mark(lmp, load, result.priceA, 'two-bus-price-a-dot', 5, 'operating-a');
    const equal = result.priceA === result.priceB;
    mark(lmp, load, result.priceB, equal ? 'two-bus-price-ring' : 'two-bus-price-b-dot', equal ? 8 : 5, 'operating-b');
    lmp.show();
  }

  const sizeObserver = new ResizeObserver(render);
  sizeObserver.observe(costHost);
  sizeObserver.observe(lmpHost);
  plots.hidden = false;
  return (load, limit, result) => {
    latest = { load, limit, result };
    threshold.textContent = `Line fills at ${limit} MW`;
    current.textContent = `Selected load: ${load} MW`;
    render();
  };
}
