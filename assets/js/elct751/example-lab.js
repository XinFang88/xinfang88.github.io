import { exampleModels } from './example-models.js';
import { mountExampleLab } from './example-controller.js';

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
  if (calculate) mountExampleLab(lab, calculate);
}
