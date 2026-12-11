import { busName } from './model.mjs';

const nodes = [
  [133, 265, 'left'],
  [177, 153, 'top'],
  [383, 153, 'top'],
  [427, 265, 'right'],
  [280, 376, 'bottom']
];
const loadMW = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

const svgNS = 'http://www.w3.org/2000/svg';
const svgElement = (name, attributes = {}, text) => {
  const el = document.createElementNS(svgNS, name);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  if (text != null) el.textContent = text;
  return el;
};

function addDevices(svg, data, solution, format, bus, [x, y, side]) {
  const generators = data.generators.flatMap((unit, i) =>
    unit.bus === bus ? [{ ...unit, output: solution?.gen[i].mw }] : []);
  // Keep edited cases legible when many generators share one bus.
  const groups = generators.length <= 2 ? generators.map(unit => [unit])
    : ['thermal', 'wind'].map(kind => generators.filter(unit => unit.kind === kind)).filter(g => g.length);
  const devices = groups.map(group => ({
    kind: group[0].kind,
    ids: group.map(unit => unit.name).join(' '),
    label: group.length === 1 ? group[0].name : `${group.length}\u00d7`,
    title: group.map(({ name, output }) => output == null ? name : `${name}: ${format(output)} MW`).join('; ')
  }));
  const load = data.loads[bus - 1];
  if (Number.isFinite(load) && load > 0) {
    const demand = { kind: 'load', label: `${loadMW.format(load)} MW`, title: `${loadMW.format(load)} MW demand` };
    if (side === 'top' && x < 280) devices.unshift(demand);
    else devices.push(demand);
  }
  const vertical = side === 'top' || side === 'bottom';
  const sign = side === 'top' || side === 'left' ? -1 : 1;
  const lead = vertical ? (side === 'top' ? 100 : 431) : (side === 'left' ? 78 : 482);
  devices.forEach(({ kind, ids, label, title }, i) => {
    const offset = i - (devices.length - 1) / 2;
    const cx = vertical ? x + offset * 76 : side === 'left' ? 50 : 510;
    const cy = vertical ? (side === 'top' ? 60 : 478) : y + offset * 84;
    const path = vertical ? `M${x} ${y}V${lead}H${cx}V${cy}` : `M${x} ${y}H${lead}V${cy}H${cx}`;
    const group = svgElement('g', { class: `dispatch-device dispatch-device--${kind}`,
      'data-device': kind, 'data-bus': busName(bus), ...(ids ? { 'data-units': ids } : { 'data-load-mw': load }) });
    const icon = svgElement('g', { transform: `translate(${cx} ${cy})` });
    group.append(svgElement('title', {}, `Bus ${busName(bus)}, ${kind}: ${title}`),
      svgElement('path', { class: 'dispatch-device-lead', d: path }));
    if (kind === 'load') {
      icon.append(svgElement('path', { class: 'dispatch-load-head', d: 'M0 -18 L15 9 H-15 Z',
        transform: `rotate(${vertical ? (sign < 0 ? 0 : 180) : sign * 90})` }));
    } else {
      icon.append(svgElement('circle', { class: 'dispatch-device-shell', r: 18 }));
      icon.append(svgElement('path', { class: 'dispatch-device-mark',
        d: kind === 'thermal' ? 'M-11 0 C-6 -10 -4 -10 0 0 S6 10 11 0'
          : 'M0 -4 V-13 M0 -4 L-10 2 M0 -4 L10 2 M0 -4 V12' }));
    }
    const fontSize = Math.min(26, 139 / label.length);
    group.append(icon, svgElement('text', { class: 'dispatch-device-label', x: cx,
      y: cy + (side === 'top' ? -29 : 42), 'font-size': fontSize }, label));
    svg.append(group);
  });
}

export function drawNetwork(host, data, solution, format) {
  const svg = svgElement('svg', {
    viewBox: '0 0 560 536', width: 560, height: 536, role: 'img',
    'aria-labelledby': 'dispatch-svg-title dispatch-svg-desc'
  });
  const busSummary = nodes.map((_, i) => {
    const bus = i + 1;
    const units = data.generators.filter(unit => unit.bus === bus).map(unit => `${unit.name} (${unit.kind})`);
    const load = data.loads[i];
    const price = solution?.bus[i].price;
    return `Bus ${busName(bus)}: ${units.join(', ') || 'no generators'}, ${Number.isFinite(load) ? load + ' MW load' : 'load not set'}`
      + (price == null ? '' : `, LMP ${format(price)} dollars per megawatt-hour`);
  }).join('. ');
  svg.append(
    svgElement('title', { id: 'dispatch-svg-title' }, 'Five-bus one-line diagram'),
    svgElement('desc', { id: 'dispatch-svg-desc' }, busSummary + '. '
      + (solution ? 'Arrows along the transmission lines show flow direction.' : 'Dashed transmission lines are out of service.'))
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
  nodes.forEach((node, i) => addDevices(svg, data, solution, format, i + 1, node));
  nodes.forEach(([x, y], i) => {
    const group = svgElement('g');
    const price = solution?.bus[i].price;
    const name = busName(i + 1);
    group.append(
      svgElement('title', {}, `Bus ${name}${price != null ? `, LMP ${format(price)} dollars per megawatt-hour` : ''}`),
      svgElement('rect', { class: 'dispatch-bus', x: x - 47, y: y - 35, width: 94, height: 70, rx: 9 }),
      svgElement('text', { class: 'dispatch-bus-number', x, y: y + (price == null ? 9 : -5) }, name)
    );
    if (price != null) {
      const value = price < 0 ? '-$' + format(-price) : '$' + format(price);
      group.append(svgElement('text', { class: 'dispatch-price', x, y: y + 23,
        'font-size': Math.min(24, 144 / value.length) }, value));
    }
    svg.append(group);
  });
  host.replaceChildren(svg);
}
