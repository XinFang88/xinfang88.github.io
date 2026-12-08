import { mountExampleLab } from '../elct751/example-controller.js';
import { exampleModels } from './example-models.js';

for (const lab of document.querySelectorAll('.elct451 [data-example-lab]')) {
  const calculate = exampleModels[lab.dataset.exampleLab];
  if (calculate) mountExampleLab(lab, calculate);
}
