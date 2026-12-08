const namespace = 'http://www.w3.org/2000/svg';
const measure = document.createElement('canvas').getContext('2d');

function wrapLabel(text, width, textWidth) {
  const lines = [];
  for (const word of text.split(' ')) {
    const index = lines.length - 1;
    const line = index >= 0 ? lines[index] + ' ' + word : word;
    if (index >= 0 && textWidth(line) <= width) lines[index] = line;
    else lines.push(word);
  }
  return lines;
}

export function createPlotFrame(host, {
  description, xLabel, yLabel, xTicks, yTicks, categories,
  formatX = String, formatY = String, scaleY = value => value,
  gridClass, zeroClass = gridClass,
}) {
  const width = host.clientWidth;
  const height = host.clientHeight;
  const style = getComputedStyle(host);
  const fontSize = parseFloat(style.fontSize);
  const leading = Math.ceil(fontSize * 1.2);
  measure.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
  const textWidth = text => measure.measureText(text).width;
  const xNames = xTicks.map(formatX);
  const yNames = yTicks.map(formatY);
  const left = Math.ceil(Math.max(26, ...yNames.map(text => textWidth(text) + 12), (textWidth(xNames[0] || '') / 2) + 6));
  const right = width - Math.ceil(Math.max(12, (textWidth(xNames.at(-1) || '') / 2) + 6));
  const yTitle = wrapLabel(yLabel, width - 16, textWidth);
  const xTitle = wrapLabel(xLabel, width - 16, textWidth);
  const groupWidth = categories ? (right - left) / categories.length : 0;
  const groups = categories?.map(name => wrapLabel(name, groupWidth - 6, textWidth)) ?? [];
  const categoryRows = Math.max(1, ...groups.map(lines => lines.length));
  // Leave room between the lowest y tick and a wide first x tick.
  const tickGap = categories ? 0 : Math.ceil(fontSize * .4);
  const titleGap = parseFloat(style.getPropertyValue('--plot-title-gap')) || 13;
  const top = yTitle.length * leading + titleGap;
  const bottom = height - (categoryRows + xTitle.length) * leading - 14 - tickGap;
  const xMin = categories ? 0 : xTicks[0];
  const xMax = categories ? categories.length : xTicks.at(-1);
  const yMin = scaleY(yTicks[0]);
  const yMax = scaleY(yTicks.at(-1));
  const x = value => left + (right - left) * (value - xMin) / (xMax - xMin);
  const y = value => bottom - (bottom - top) * (scaleY(value) - yMin) / (yMax - yMin);

  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', description);

  function draw(tag, attrs, text) {
    const child = document.createElementNS(namespace, tag);
    for (const [key, value] of Object.entries(attrs)) child.setAttribute(key, value);
    if (text !== undefined) child.textContent = text;
    svg.append(child);
  }

  function label(lines, px, py, anchor) {
    lines.forEach((line, index) => draw('text', { x: px, y: py + index * leading, 'text-anchor': anchor }, line));
  }

  yTicks.forEach((tick, index) => {
    draw('line', { x1: left, y1: y(tick), x2: right, y2: y(tick), class: tick === 0 ? zeroClass : gridClass });
    label([yNames[index]], left - 7, y(tick) + fontSize * .34, 'end');
  });
  if (categories) {
    groups.forEach((lines, index) => label(lines, x(index + .5), bottom + leading, 'middle'));
  } else {
    // Keep both endpoint labels and omit only interior labels that collide.
    let occupied = -Infinity;
    const endStart = right - textWidth(xNames.at(-1)) / 2;
    xTicks.forEach((tick, index) => {
      const px = x(tick);
      const half = textWidth(xNames[index]) / 2;
      draw('line', { x1: px, y1: top, x2: px, y2: bottom, class: gridClass });
      if (index === 0 || index === xTicks.length - 1 || (px - half >= occupied + 8 && px + half <= endStart - 8)) {
        label([xNames[index]], px, bottom + leading + tickGap, 'middle');
        occupied = px + half;
      }
    });
  }
  label(yTitle, 8, fontSize + 2, 'start');
  label(xTitle, width / 2, height - 5 - (xTitle.length - 1) * leading, 'middle');

  return { x, y, draw, show: () => host.replaceChildren(svg) };
}
