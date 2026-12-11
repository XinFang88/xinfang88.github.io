import { busName } from './model.mjs';

const nodes = [
  [133, 310, 'left'],
  [177, 153, 'top'],
  [383, 153, 'top'],
  [427, 310, 'right'],
  [280, 461, 'bottom']
];
const loadMW = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const diagramMW = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const measure = document.createElement('canvas').getContext('2d');
const lineHeight = 27;

const svgNS = 'http://www.w3.org/2000/svg';
const svgElement = (name, attributes = {}, text) => {
  const el = document.createElementNS(svgNS, name);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  if (text != null) el.textContent = text;
  return el;
};

function textWidth(text, size) {
  if (!measure) return text.length * size * .64;
  measure.font = `650 ${size}px system-ui, sans-serif`;
  return measure.measureText(text).width;
}

function box(x, y, w, h) {
  return { left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2 };
}

function overlaps(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function crosses(rect, { start, end }) {
  let first = 0, last = 1;
  for (const [a, b, min, max] of [
    [start[0], end[0], rect.left, rect.right],
    [start[1], end[1], rect.top, rect.bottom]
  ]) {
    if (a === b) {
      if (a < min || a > max) return false;
    } else {
      const p = (min - a) / (b - a), q = (max - a) / (b - a);
      first = Math.max(first, Math.min(p, q));
      last = Math.min(last, Math.max(p, q));
      if (first > last) return false;
    }
  }
  return true;
}

function addDevices(svg, data, solution, format, occupied, bus, [x, y, side]) {
  const generators = data.generators.flatMap((unit, i) =>
    unit.bus === bus ? [{ ...unit, output: solution?.gen[i].mw }] : []);
  // Keep edited cases legible when many generators share one bus.
  const groups = generators.length <= 2 ? generators.map(unit => [unit])
    : ['thermal', 'wind'].map(kind => generators.filter(unit => unit.kind === kind)).filter(g => g.length);
  const devices = groups.map(group => ({
    kind: group[0].kind,
    ids: group.map(unit => unit.name).join(' '),
    labels: !solution ? [group.length === 1 ? group[0].name : `${group.length}\u00d7`]
      : group.length === 1 ? [group[0].name, `${diagramMW.format(group[0].output)} MW`]
        : group.map(unit => `${unit.name} ${diagramMW.format(unit.output)} MW`),
    readings: solution ? group : [],
    title: group.map(({ name, output }) => output == null ? name : `${name}: ${format(output)} MW`).join('; ')
  }));
  const load = data.loads[bus - 1];
  if (Number.isFinite(load) && load > 0) {
    const demand = { kind: 'load', labels: [`${loadMW.format(load)} MW`], readings: [], title: `${loadMW.format(load)} MW demand` };
    if (side === 'top' && x < 280) devices.unshift(demand);
    else devices.push(demand);
  }
  const vertical = side === 'top' || side === 'bottom';
  const sign = side === 'top' || side === 'left' ? -1 : 1;
  const lead = vertical ? y + sign * (side === 'top' ? 44 : 55) : (side === 'left' ? 78 : 482);
  const spacing = devices.map(({ labels }) => 96 + Math.max(0, labels.length - 2) * lineHeight);
  let sideOffset = 48 - spacing.reduce((sum, height) => sum + height, 0) / 2;
  devices.forEach(({ kind, ids, labels, readings, title }, i) => {
    const offset = i - (devices.length - 1) / 2;
    const cx = vertical ? x + offset * 76 : side === 'left' ? 38 : 522;
    const cy = vertical ? y + sign * (side === 'top' ? 73 : 102) : y + sideOffset;
    sideOffset += spacing[i];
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
    group.append(icon);
    occupied.push(box(cx, cy, 48, 48));
    labels.forEach((label, row) => {
      const amount = readings[readings.length === 1 ? row - 1 : row];
      const preferred = amount ? 21 : 25;
      const maxWidth = vertical && devices.length > 1 ? 73 : 91;
      const size = Math.min(preferred, preferred * maxWidth / textWidth(label, preferred));
      const py = cy + (side === 'top' ? -28 - (labels.length - 1 - row) * lineHeight : 39 + row * lineHeight);
      group.append(svgElement('text', { class: 'dispatch-device-label', x: cx, y: py, 'font-size': size,
        ...(amount ? { 'data-dispatch-unit': amount.name, 'data-dispatch-mw': amount.output } : {}) }, label));
      occupied.push(box(cx, py - size * .35, textWidth(label, size) + 7, size + 5));
    });
    svg.append(group);
  });
}

function addFlowLabels(svg, corridors, occupied, bounds) {
  const segments = [...corridors.values()].sort((a, b) =>
    a.start[1] + a.end[1] - b.start[1] - b.end[1] || a.length - b.length);
  for (const { start, end, length, i, flow, on } of segments) {
    const label = on ? `${diagramMW.format(Math.abs(flow.mw))} MW` : 'Open';
    const size = 21;
    let width = textWidth(label, size) + 14;
    const height = 30;
    const dx = end[0] - start[0], dy = end[1] - start[1];
    let placement;
    // Keep annotations off the conductors, arrowheads and other labels.
    for (const clearLines of [true, false]) {
      for (const offset of [26, -26, 39, -39, 52, -52, 60, -60, 70, -70, 90, -90, 110, -110]) {
        for (const fraction of [.5, .42, .58, .34, .66, .26, .74]) {
          const ax = start[0] + dx * fraction, ay = start[1] + dy * fraction;
          const x = ax - dy / length * offset, y = ay + dx / length * offset;
          const area = box(x, y, width + 8, height + 7);
          if (area.left < bounds.left || area.right > bounds.right || area.top < bounds.top || area.bottom > bounds.bottom) continue;
          if (occupied.some(rect => overlaps(area, rect))) continue;
          if (clearLines && segments.some(segment => crosses(area, segment))) continue;
          placement = { x, y, ax, ay };
          break;
        }
        if (placement) break;
      }
      if (placement) break;
    }
    const text = placement ? label : `L${i + 1}: ${label}`;
    if (!placement) {
      width = textWidth(text, size) + 14;
      placement = { x: 280, y: bounds.bottom + 18 };
      bounds.bottom += 38;
    }
    const { x, y, ax, ay } = placement;
    occupied.push(box(x, y, width + 8, height + 7));
    const group = svgElement('g', { class: 'dispatch-flow-label' + (!on ? ' dispatch-flow-label--open'
      : flow.atLimit ? ' dispatch-flow-label--limit' : ''), 'data-flow-label-line': i + 1,
      ...(on ? { 'data-flow-mw': flow.mw } : {}) });
    if (ax !== undefined) group.append(svgElement('line', {
      class: 'dispatch-flow-lead', x1: ax, y1: ay, x2: x, y2: y
    }));
    group.append(svgElement('rect', { x: x - width / 2, y: y - height / 2, width, height, rx: 4 }),
      svgElement('text', { x, y: y + 7, 'font-size': size }, text));
    svg.append(group);
  }
}

export function drawNetwork(host, data, solution, format) {
  const svg = svgElement('svg', {
    role: 'img',
    'aria-labelledby': 'dispatch-svg-title dispatch-svg-desc'
  });
  const busSummary = nodes.map((_, i) => {
    const bus = i + 1;
    const units = data.generators.flatMap((unit, index) => unit.bus === bus
      ? [`${unit.name} (${unit.kind}${solution ? ', ' + format(solution.gen[index].mw) + ' MW' : ''})`] : []);
    const load = data.loads[i];
    const price = solution?.bus[i].price;
    return `Bus ${busName(bus)}: ${units.join(', ') || 'no generators'}, ${Number.isFinite(load) ? load + ' MW load' : 'load not set'}`
      + (price == null ? '' : `, LMP ${format(price)} dollars per megawatt-hour`);
  }).join('. ');
  svg.append(
    svgElement('title', { id: 'dispatch-svg-title' }, 'Five-bus one-line diagram'),
    svgElement('desc', { id: 'dispatch-svg-desc' }, busSummary + '. '
      + (solution ? data.lines.map((line, i) => {
        const start = busName(line.from), end = busName(line.to);
        const mw = solution.flow[i].mw;
        if (!line.on) return `Line ${i + 1}, ${start} to ${end}: out of service.`;
        return `Line ${i + 1}: ${format(Math.abs(mw))} MW from ${mw < 0 ? end : start} to ${mw < 0 ? start : end}.`;
      }).join(' ') : 'Dashed transmission lines are out of service.'))
  );
  const occupied = nodes.map(([x, y]) => box(x, y, 104, 80));
  const corridors = new Map();

  // Open corridors go behind any active branch with the same endpoints.
  const order = data.lines.map((line, i) => ({ line, i })).sort((a, b) => Number(a.line.on) - Number(b.line.on));
  for (const { line, i } of order) {
    const start = nodes[line.from - 1];
    const end = nodes[line.to - 1];
    if (!start || !end || start === end) continue;
    const [x1, y1] = start, [x2, y2] = end;
    const flow = solution?.flow[i];
    if (solution) {
      const key = [line.from, line.to].sort().join('-');
      if (!corridors.has(key) || line.on) corridors.set(key,
        { i, start, end, on: line.on, flow, length: Math.hypot(x2 - x1, y2 - y1) });
    }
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
      occupied.push(box(x, y, 25, 25));
    }
    svg.append(branch);
  }
  nodes.forEach((node, i) => addDevices(svg, data, solution, format, occupied, i + 1, node));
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
  const bounds = { left: -17, right: 577,
    top: Math.floor(Math.min(0, ...occupied.map(rect => rect.top - 5))),
    bottom: Math.ceil(Math.max(538, ...occupied.map(rect => rect.bottom + 5))) };
  addFlowLabels(svg, corridors, occupied, bounds);
  svg.setAttribute('viewBox', `${bounds.left} ${bounds.top} ${bounds.right - bounds.left} ${bounds.bottom - bounds.top}`);
  svg.setAttribute('width', bounds.right - bounds.left);
  svg.setAttribute('height', bounds.bottom - bounds.top);
  host.replaceChildren(svg);
}
