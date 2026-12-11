import { solveTwoBus } from './two-bus-model.mjs';
import { mountTwoBusPlots } from './two-bus-plots.mjs';

const lab = document.querySelector('[data-two-bus]');
const fields = new Map([...lab.querySelectorAll('[data-two-bus-field]')]
  .map(element => [element.dataset.twoBusField, element]));
const inputs = ['load', 'limit'].map(name => ({
  range: lab.querySelector('#two-bus-' + name),
  exact: lab.querySelector(`[data-two-bus-exact="${name}"]`)
}));
const put = (key, text) => { fields.get(key).textContent = text; };
const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 0
});
const updatePlots = mountTwoBusPlots(lab.querySelector('[data-two-bus-plots]'), Number(inputs[0].range.max));

function render(announce = false) {
  const [load, limit] = inputs.map(({ range }) => {
    range.setAttribute('aria-valuetext', range.value + ' MW');
    return range.valueAsNumber;
  });
  const { genA, genB, cost, priceA, priceB, atLimit } = solveTwoBus(load, limit);

  put('diagram-limit', `${limit} MW limit`);
  put('diagram-load', `${load} MW load`);
  put('diagram-desc', `G1 at Bus A bids $10 per MWh. G2 at Bus B bids $35 per MWh. The line limit is ${limit} MW, and Bus B has ${load} MW of load.`);
  const color = atLimit ? '#984118' : '#456876';
  fields.get('line').setAttribute('stroke', color);
  fields.get('diagram-limit').setAttribute('fill', color);

  put('gen-a', genA);
  put('gen-b', genB);
  put('price-a', priceA);
  put('price-b', priceB);
  put('cost', dollars.format(cost) + '/h');
  put('summary', load === 0 ? 'There is no load, so neither generator produces power.'
    : genA === 0 ? `No power crosses the line. G2 serves all ${genB} MW at Bus B.`
      : genB === 0 ? `G1 sends all ${genA} MW from A to B. G2 produces no power.`
        : `${genA} MW flows from A to B. G2 at Bus B supplies the remaining ${genB} MW.`);
  put('price-note', !atLimit ? 'The line has room, so the next MWh at either bus costs $10.'
    : limit === 0 ? 'The line cannot carry any power, so G2 supplies the next MWh at Bus B for $35.'
      : genB === 0 ? 'G2 produces no power yet, but the line is full. The next MWh at Bus B costs $35.'
        : 'The line is full, so the next MWh at Bus B costs $35.');
  updatePlots(load, limit, { cost, priceA, priceB });
  if (announce) put('announcement', `G1: ${genA} MW. G2: ${genB} MW. Total cost: ${dollars.format(cost)} per hour. LMP: ${priceA} dollars at A and ${priceB} dollars at B per megawatt-hour.`);
}

for (const { range, exact } of inputs) {
  range.addEventListener('input', () => {
    exact.value = range.value;
    render();
  });
  range.addEventListener('change', () => render(true));
  exact.addEventListener('input', () => {
    if (!exact.validity.valid) return;
    range.value = exact.value;
    render();
  });
  exact.addEventListener('change', () => {
    if (Number.isFinite(exact.valueAsNumber)) range.value = exact.value;
    exact.value = range.value;
    render(true);
  });
}

lab.querySelector('[data-two-bus-reset]').addEventListener('click', () => {
  for (const { range, exact } of inputs) {
    range.value = range.defaultValue;
    exact.value = range.value;
  }
  render(true);
});
lab.querySelector('[data-two-bus-controls]').hidden = false;
render();
