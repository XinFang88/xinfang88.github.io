import { exampleModels } from './example-models.js';
import { plotColors, renderExamplePlot } from './example-plot.js';

for (const lab of document.querySelectorAll('[data-example-lab]')) {
  const calculate = exampleModels[lab.dataset.exampleLab];
  if (!calculate) continue;

  const form = lab.querySelector('form');
  const inputs = [...form.querySelectorAll('input')];
  const result = lab.querySelector('[data-example-result]');
  const steps = lab.querySelector('[data-example-steps]');
  const title = lab.querySelector('[data-example-plot-title]');
  const chartHost = lab.querySelector('[data-example-chart]');
  const legend = lab.querySelector('[data-example-legend]');
  let current;

  function update() {
    const invalid = inputs.find(input => !input.validity.valid || !Number.isFinite(input.valueAsNumber));
    if (invalid) {
      const label = invalid.labels[0].textContent.trim();
      result.dataset.invalid = 'true';
      result.textContent = `Check ${label}: use a value from ${invalid.min} to ${invalid.max}, in steps of ${invalid.step}. The last valid calculation is shown below.`;
      return;
    }
    current = calculate(Object.fromEntries(inputs.map(input => [input.name, input.valueAsNumber])));
    delete result.dataset.invalid;
    result.textContent = current.summary;
    title.textContent = current.chart.title;
    steps.replaceChildren(...current.steps.map(([label, explanation]) => {
      const item = document.createElement('li');
      const heading = document.createElement('strong');
      heading.textContent = `${label}. `;
      item.append(heading, explanation);
      return item;
    }));

    const keys = current.chart.series.filter(entry => entry.label).map(entry => {
      const item = document.createElement('li');
      const swatch = document.createElement('span');
      swatch.setAttribute('aria-hidden', 'true');
      swatch.className = 'elct-example-swatch';
      swatch.dataset.kind = entry.kind || 'bar';
      swatch.style.setProperty('--plot-key', plotColors[entry.tone]);
      if (entry.dash) swatch.dataset.dash = '';
      item.append(swatch, entry.label);
      return item;
    });
    legend.replaceChildren(...keys);
    legend.hidden = !keys.length;
    renderExamplePlot(chartHost, current.chart, current.summary);
  }

  form.addEventListener('input', update);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', () => requestAnimationFrame(update));
  lab.hidden = false;
  update();
  if (current) lab.parentElement.querySelector('[data-example-reference]').open = false;

  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(() => {
      if (current) renderExamplePlot(chartHost, current.chart, current.summary);
    });
    observer.observe(chartHost);
  }
}
