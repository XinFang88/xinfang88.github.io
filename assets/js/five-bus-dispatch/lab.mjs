import { MAX_LINES, busName, prepareDispatch, readDispatch } from './model.mjs';

function versionedModule(path) {
  const url = new URL(path, import.meta.url);
  url.search = new URL(import.meta.url).search;
  return url.href;
}

const { drawNetwork } = await import(versionedModule('./diagram.mjs'));

const lab = document.querySelector('.dispatch-lab');
const get = key => lab.querySelector(`[data-dispatch-${key}]`);
const initial = JSON.parse(get('case').textContent);
const form = get('form');
const scenario = get('preset');
const runButton = get('solve');
const addButton = get('add');
const results = get('results');
const plots = get('plots');
const plotNote = get('plot-note');
const status = lab.querySelector('.dispatch-status');
const formatNumber = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const format = value => value == null ? '\u2014' : formatNumber.format(Math.abs(value) < 0.005 ? 0 : value);
const dollars = value => value < 0 ? '-$' + format(-value) : '$' + format(value);
let worker, pending, answer, plotRenderer, version = 0;

const make = (tag, attributes = {}, text) => {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  if (text != null) el.textContent = text;
  return el;
};

function number(field, label, value, min, max, optional = false) {
  return make('input', {
    type: 'number', step: 'any', min, max, value: value ?? '',
    ...(optional ? { placeholder: 'None' } : { required: '' }),
    'data-field': field, 'aria-label': label
  });
}

function busSelect(field, label, selected) {
  const select = make('select', { 'data-field': field, 'aria-label': label });
  for (let bus = 1; bus <= 5; bus++) select.append(make('option', { value: bus }, busName(bus)));
  select.value = selected;
  return select;
}

function row([header, ...values], cls) {
  const tr = make('tr', cls ? { class: cls } : {});
  tr.append(make('th', { scope: 'row' }, header));
  for (const value of values) {
    const td = make('td');
    if (value instanceof Element) td.append(value);
    else td.textContent = value;
    tr.append(td);
  }
  return tr;
}

function renderLines(lines) {
  get('lines').replaceChildren(...lines.map((line, i) => {
    const name = `L${i + 1}`;
    const toggle = make('input', { type: 'checkbox', 'data-field': 'on', 'aria-label': name + ' in service' });
    toggle.checked = line.on;
    const remove = make('button', {
      type: 'button', class: 'dispatch-remove', 'data-remove': i, title: 'Remove ' + name,
      'aria-label': 'Remove ' + name
    }, '\u00d7');
    return row([name, toggle,
      busSelect('from', name + ' from bus', line.from), busSelect('to', name + ' to bus', line.to),
      number('x', name + ' reactance in per unit', line.x, .001, 5),
      number('limit', name + ' flow limit in megawatts', line.limit, 0, 10000, true), remove
    ]);
  }));
  addButton.disabled = lines.length >= MAX_LINES;
}

function renderInputs(data) {
  get('generators').replaceChildren(...data.generators.map(unit => {
    const { name } = unit;
    return row([name, busSelect('bus', name + ' bus', unit.bus),
      number('min', name + ' Pmin in megawatts', unit.min, 0, 10000),
      number('max', name + ' Pmax in megawatts', unit.max, 0, 10000),
      number('cost', name + ' bid in dollars per megawatt-hour', unit.cost, -1000, 10000)
    ]);
  }));
  get('loads').replaceChildren(...data.loads.map((load, i) =>
    row([`Bus ${busName(i + 1)}`, number('load', `Bus ${busName(i + 1)} load in megawatts`, load, 0, 10000)])));
  renderLines(data.lines);
}

function readInputs() {
  const rows = (key, read) => [...get(key).rows].map(tr => read(Object.fromEntries(
    [...tr.querySelectorAll('[data-field]')].map(el => [el.dataset.field, el.type === 'checkbox'
      ? el.checked : el.type === 'number'
        ? !el.required && el.value === '' && !el.validity.badInput ? null : el.valueAsNumber
        : Number(el.value)])
  )));
  return { baseMva: initial.baseMva, generators: rows('generators', x => x).map((unit, i) => ({
    ...initial.generators[i], ...unit
  })),
    loads: rows('loads', x => x.load), lines: rows('lines', x => x) };
}

function announce(message, state = '') {
  status.textContent = message;
  status.dataset.state = state;
}

function setBusy(busy) {
  runButton.textContent = busy ? 'Solving\u2026' : 'Run dispatch';
  runButton.disabled = busy;
  results.setAttribute('aria-busy', String(busy));
}

function invalidate(data) {
  version++;
  pending = answer = undefined;
  results.hidden = true;
  if (plots) plots.hidden = true;
  if (plotNote) plotNote.hidden = true;
  get('jump').hidden = true;
  get('price-key').hidden = true;
  setBusy(false);
  drawNetwork(get('network'), data, null, format);
}

async function renderPlots(data, result) {
  if (!plots) return;
  try {
    // Match the entry module's build version and keep charts optional.
    plotRenderer ||= import(versionedModule('./result-plots.mjs'))
      .then(module => module.mountDispatchPlots(plots, format));
    const update = await plotRenderer;
    if (answer !== result) return;
    plots.hidden = false;
    update(data, result);
  } catch {
    plotRenderer = undefined;
    if (answer !== result) return;
    plots.hidden = true;
    if (plotNote) plotNote.hidden = false;
  }
}

function renderResult(data, result) {
  answer = result;
  const metrics = { load: format(result.systemLoad) + ' MW', cost: dollars(result.cost) + '/h',
    ed: dollars(result.edCost) + '/h', premium: dollars(result.premium) + '/h' };
  for (const [key, value] of Object.entries(metrics)) {
    lab.querySelector(`[data-dispatch-metric="${key}"]`).textContent = value;
  }
  get('prices').replaceChildren(...result.bus.map(({ load, gen, theta, price }, i) => {
    const tr = row([`Bus ${busName(i + 1)}`, format(load), format(gen), format(theta), format(price)]);
    tr.lastElementChild.classList.add('dispatch-price-cell');
    return tr;
  }));
  get('outputs').replaceChildren(...result.gen.map(({ mw, ed }, i) => {
    const unit = data.generators[i];
    return row([unit.name, busName(unit.bus), format(mw), format(ed), format(mw * unit.cost)]);
  }));
  get('flows').replaceChildren(...result.flow.map(({ mw, atLimit, utilization }, i) => {
    const { from, to, limit, on } = data.lines[i];
    const state = !on ? 'Out of service' : atLimit ? 'At limit' : 'In service';
    return row([`L${i + 1}`, `${busName(from)} \u2192 ${busName(to)}`, format(mw), limit === null ? 'None' : format(limit),
      utilization == null ? '\u2014' : format(utilization) + '%', state], atLimit ? 'dispatch-limit-row' : '');
  }));
  drawNetwork(get('network'), data, result, format);
  results.hidden = false;
  renderPlots(data, result);
  get('jump').hidden = false;
  get('price-key').hidden = false;
  const count = result.flow.filter(line => line.atLimit).length;
  const islands = result.islands.length;
  announce(`Optimal dispatch. ${count === 0 ? 'No lines at their flow limit' : count === 1 ? '1 line at its flow limit' : count + ' lines at their flow limits'}.`
    + (islands > 1 ? ` ${islands} separate islands; each is balanced independently.` : ''));
}

function openWorker() {
  const next = new Worker(new URL('solver-worker.js', import.meta.url));
  next.addEventListener('message', ({ data: message }) => {
    if (!pending || message.id !== pending.id) return;
    const { data, prepared } = pending;
    pending = undefined;
    setBusy(false);
    try {
      if (message.error) {
        next.terminate();
        worker = undefined;
        throw new Error('The browser solver could not finish. Try running the case again.');
      }
      renderResult(data, readDispatch(data, prepared, message.network, message.benchmark));
    } catch (error) { announce(error.message, 'error'); }
  });
  next.addEventListener('error', () => {
    next.terminate();
    worker = undefined;
    pending = undefined;
    setBusy(false);
    announce('The browser solver could not load. Reload the page and try again.', 'error');
  });
  return next;
}

function run() {
  const data = readInputs();
  invalidate(data);
  if (!form.reportValidity()) {
    announce('Correct the highlighted input and run dispatch again.', 'error');
    return;
  }
  try {
    const prepared = prepareDispatch(data);
    worker ||= openWorker();
    pending = { id: version, data, prepared };
    setBusy(true);
    announce('Solving network dispatch and economic dispatch\u2026');
    worker.postMessage({ id: version, networkLP: prepared.networkLP, edLP: prepared.edLP });
  } catch (error) {
    pending = undefined;
    setBusy(false);
    announce(error.message, 'error');
  }
}

function loadPreset(name) {
  const data = structuredClone(initial);
  if (name === 'relaxed') data.lines.forEach(line => { line.limit = null; });
  if (name === 'tie') data.lines.push({ from: 1, to: 3, x: .025, limit: 300, on: true });
  if (name === 'outage') data.lines[5].on = false;
  scenario.value = name;
  renderInputs(data);
  run();
}

function edited() {
  scenario.value = 'custom';
  invalidate(readInputs());
  announce('Inputs changed. Run dispatch to update flows and prices.');
}

form.addEventListener('submit', event => {
  event.preventDefault();
  run();
});
form.addEventListener('input', event => { if (event.target !== scenario) edited(); });
scenario.addEventListener('change', () => loadPreset(scenario.value));
get('reset').addEventListener('click', () => loadPreset('base'));
addButton.addEventListener('click', () => {
  const { lines } = readInputs();
  if (lines.length >= MAX_LINES) return;
  for (let from = 1; from <= 4; from++) {
    for (let to = from + 1; to <= 5; to++) {
      if (lines.some(l => (l.from === from && l.to === to) || (l.from === to && l.to === from))) continue;
      lines.push({ from, to, x: .1, limit: 60, on: true });
      renderLines(lines);
      get('lines').lastElementChild.querySelector('[data-field="from"]').focus();
      edited();
      return;
    }
  }
});
get('lines').addEventListener('click', event => {
  const button = event.target.closest('[data-remove]');
  if (!button) return;
  const { lines } = readInputs();
  const index = Number(button.dataset.remove);
  lines.splice(index, 1);
  renderLines(lines);
  (get('lines').querySelector(`[data-remove="${index}"]`) || addButton).focus();
  edited();
});
get('export').addEventListener('click', () => {
  if (!answer) return;
  const objectURL = URL.createObjectURL(new Blob([answer.networkLP], { type: 'text/plain' }));
  const download = make('a', { href: objectURL, download: 'five-bus-dc-dispatch.lp' });
  download.click();
  setTimeout(() => URL.revokeObjectURL(objectURL), 1000);
});

form.hidden = false;
loadPreset('base');
