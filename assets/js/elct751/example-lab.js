import { exampleModels } from './example-models.js';
import { plotColors, renderExamplePlot } from './example-plot.js';

for (const lab of document.querySelectorAll('[data-example-lab]')) {
  const model = lab.dataset.exampleLab;
  let calculate = exampleModels[model];
  if (!calculate) {
    try {
      const { networkExampleModels } = await import('./network-example-models.js');
      calculate = networkExampleModels[model];
    } catch (error) {
      console.warn('Interactive example unavailable; the original solution remains visible.', error);
    }
  }
  if (!calculate) continue;

  const form = lab.querySelector('form');
  const inputs = [...form.querySelectorAll('input')];
  const result = lab.querySelector('[data-example-result]');
  const steps = lab.querySelector('[data-example-steps]');
  const plots = lab.querySelector('[data-example-plots]');
  const template = lab.querySelector('[data-example-plot-template]');
  let current, views = [];

  function drawCharts() {
    views.forEach(({ host, chart }) => renderExamplePlot(host, chart, current.summary));
  }

  function updateCharts(charts) {
    if (views.length !== charts.length) {
      plots.replaceChildren(...charts.map(() => template.content.cloneNode(true)));
      views = [...plots.children].map(node => ({
        title: node.querySelector('[data-example-plot-title]'),
        host: node.querySelector('[data-example-chart]'),
        legend: node.querySelector('[data-example-legend]'),
      }));
    }
    views.forEach((view, index) => {
      const chart = charts[index];
      view.chart = chart;
      view.title.textContent = chart.title;
      const keys = chart.series.filter(entry => entry.label).map(entry => {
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
      view.legend.replaceChildren(...keys);
      view.legend.hidden = !keys.length;
    });
    drawCharts();
  }

  function update() {
    const invalid = inputs.find(input => input.type === 'number' &&
      (!input.validity.valid || !Number.isFinite(input.valueAsNumber)));
    if (invalid) {
      const label = invalid.labels[0].textContent.trim();
      result.dataset.invalid = 'true';
      result.textContent = `Check ${label}: use a value from ${invalid.min} to ${invalid.max}, in steps of ${invalid.step}.${current ? ' The last valid calculation is shown below.' : ''}`;
      return;
    }
    current = calculate(Object.fromEntries(inputs.map(input => [
      input.name, input.type === 'checkbox' ? input.checked : input.valueAsNumber,
    ])));
    delete result.dataset.invalid;
    result.toggleAttribute('data-warning', Boolean(current.warning));
    result.textContent = current.summary;
    steps.replaceChildren(...current.steps.map(([label, explanation]) => {
      const item = document.createElement('li');
      const heading = document.createElement('strong');
      heading.textContent = `${label}. `;
      item.append(heading, explanation);
      return item;
    }));

    updateCharts(current.charts ?? (current.chart ? [current.chart] : []));
  }

  form.addEventListener('input', update);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', () => requestAnimationFrame(update));
  lab.hidden = false;
  update();
  if (current) lab.parentElement.querySelector('[data-example-reference]').open = false;

  if ('ResizeObserver' in window) {
    let observedWidth = plots.clientWidth;
    const observer = new ResizeObserver(() => {
      if (current && plots.clientWidth !== observedWidth) {
        observedWidth = plots.clientWidth;
        drawCharts();
      }
    });
    observer.observe(plots);
  }
}
