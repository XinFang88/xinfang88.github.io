import { busName } from './model.mjs';

const nodes = [
  [92, 169, 68, 224],
  [192, 85, 192, 34],
  [348, 85, 348, 34],
  [448, 169, 472, 224],
  [270, 292, 270, 347]
];

const svgNS = 'http://www.w3.org/2000/svg';
const svgElement = (name, attributes = {}, text) => {
  const el = document.createElementNS(svgNS, name);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  if (text != null) el.textContent = text;
  return el;
};

export function drawNetwork(host, data, solution, format) {
  const svg = svgElement('svg', {
    viewBox: '0 0 540 368', width: 540, height: 368, role: 'img',
    'aria-labelledby': 'dispatch-svg-title dispatch-svg-desc'
  });
  svg.append(
    svgElement('title', { id: 'dispatch-svg-title' }, 'Five-bus one-line diagram'),
    svgElement('desc', { id: 'dispatch-svg-desc' },
      solution ? 'Arrows show the direction of solved power flows. Prices next to the buses are in dollars per megawatt-hour. Use the results tables for exact values.'
        : 'Solid lines are in service. Dashed lines are open. Run dispatch to see flow directions and bus prices.')
  );

  // Open corridors go behind any active branch with the same endpoints.
  const order = data.lines.map((line, i) => ({ line, i })).sort((a, b) => Number(a.line.on) - Number(b.line.on));
  for (const { line, i } of order) {
    const start = nodes[line.from - 1];
    const end = nodes[line.to - 1];
    if (!start || !end || start === end) continue;
    const [x1, y1] = start, [x2, y2] = end;
    const flow = solution?.flow[i];
    const cls = !line.on ? ' dispatch-branch--open' : flow?.atLimit ? ' dispatch-branch--limit' : '';
    const branch = svgElement('g', { class: 'dispatch-branch' + cls, 'data-line': i + 1 });
    const label = !line.on ? 'out of service'
      : flow ? `${format(flow.mw)} MW${line.limit === null ? ', no limit' : ', limit ' + format(line.limit) + ' MW'}` : 'in service';
    branch.append(
      svgElement('title', {}, `L${i + 1}: Bus ${busName(line.from)} to Bus ${busName(line.to)}, ${label}`),
      svgElement('line', { x1, y1, x2, y2 })
    );
    if (flow?.mw != null && Math.abs(flow.mw) > 0.005) {
      const direction = Math.sign(flow.mw);
      const fraction = direction > 0 ? .63 : .37;
      const x = x1 + (x2 - x1) * fraction;
      const y = y1 + (y2 - y1) * fraction;
      const angle = Math.atan2(direction * (y2 - y1), direction * (x2 - x1)) * 180 / Math.PI;
      branch.append(svgElement('path', {
        class: 'dispatch-arrow', d: 'M -8 -8 L 8 0 L -8 8 Z',
        transform: `translate(${x} ${y}) rotate(${angle})`
      }));
    }
    svg.append(branch);
  }
  nodes.forEach(([x, y, px, py], i) => {
    const group = svgElement('g');
    const price = solution?.bus[i].price;
    const name = busName(i + 1);
    group.append(
      svgElement('title', {}, `Bus ${name}${price != null ? `, LMP ${format(price)} dollars per megawatt-hour` : ''}`),
      svgElement('circle', { class: 'dispatch-bus', cx: x, cy: y, r: 28 }),
      svgElement('text', { class: 'dispatch-bus-number', x, y: y + 9 }, name)
    );
    if (price != null) group.append(svgElement('text', {
      class: 'dispatch-price', x: px, y: py
    }, price < 0 ? '-$' + format(-price) : '$' + format(price)));
    svg.append(group);
  });
  host.replaceChildren(svg);
}
