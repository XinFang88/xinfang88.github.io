(() => {
  const form = document.querySelector('[data-elct-practice-check]');
  if (!form) return;

  const solution = document.querySelector('#practice-solution');
  const feedback = form.querySelector('#practice-feedback');
  const numberInputs = [...form.querySelectorAll('[data-practice-number]')];

  solution.hidden = true;
  form.hidden = false;

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.checkValidity()) return;

    const checks = numberInputs.map(input => {
      const answer = Number(input.dataset.practiceNumber);
      const tolerance = Number(input.dataset.tolerance);
      const value = input.valueAsNumber;
      const correct = Number.isFinite(value) &&
        Math.abs(value - answer) <= tolerance + Number.EPSILON * Math.max(1, Math.abs(answer));
      return {
        label: input.dataset.label,
        correct,
        message: correct ? 'Within rounding tolerance.' : input.dataset.hint
      };
    });
    const choice = form.querySelector('input[name="practice-choice"]:checked');
    if (choice) {
      checks.push({
        label: 'Concept question',
        correct: choice.hasAttribute('data-correct'),
        message: choice.dataset.feedback
      });
    }

    const correctCount = checks.filter(check => check.correct).length;
    const allCorrect = correctCount === checks.length;
    const heading = document.createElement('p');
    heading.className = allCorrect ? 'elct-practice-correct' : 'elct-practice-revisit';
    heading.textContent = allCorrect ? 'Correct.' :
      checks.length === 1 ? 'Not quite.' : `${correctCount} of ${checks.length} parts correct.`;
    const list = document.createElement('ul');
    for (const check of checks) {
      const row = document.createElement('li');
      const label = document.createElement('strong');
      label.textContent = `${check.label}: ${check.correct ? 'Correct.' : 'Revisit.'}`;
      row.append(label, ` ${check.message}`);
      list.append(row);
    }
    feedback.replaceChildren(heading, list);
    solution.hidden = false;
  });
})();
