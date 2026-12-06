(() => {
  const forms = document.querySelectorAll('#course-workspace [data-elct-quiz]');

  for (const form of forms) {
    const questions = [...form.querySelectorAll('[data-quiz-question]')];
    const submit = form.querySelector('button[type="submit"]');
    const retry = form.querySelector('[data-quiz-retry]');
    const score = form.querySelector('[data-quiz-score]');

    form.addEventListener('submit', event => {
      event.preventDefault();
      if (submit.hidden || !form.checkValidity()) return;

      let points = 0;
      for (const question of questions) {
        const number = question.querySelector('[data-quiz-value]');
        let correct;
        let expected;
        if (number) {
          const answer = Number(number.dataset.quizValue);
          const tolerance = Number(number.dataset.tolerance);
          correct = Math.abs(number.valueAsNumber - answer) <=
            tolerance + Number.EPSILON * Math.max(1, Math.abs(answer));
          expected = `${answer} ${number.dataset.unit}`;
        } else {
          const key = question.querySelector('[data-quiz-correct]');
          correct = key.checked;
          expected = key.nextElementSibling.textContent;
        }
        if (correct) points += 1;

        const feedback = question.querySelector('[data-quiz-feedback]');
        const verdict = document.createElement('strong');
        verdict.className = correct ? 'elct-practice-correct' : 'elct-practice-revisit';
        verdict.textContent = correct ? 'Correct.' : 'Not quite.';
        feedback.replaceChildren(verdict);
        if (!correct) feedback.append(` Correct answer: ${expected}${expected.endsWith('.') ? '' : '.'}`);
        feedback.append(` ${question.dataset.explanation}`);
        feedback.hidden = false;
        question.disabled = true;
      }

      score.textContent = `Score: ${points} of ${questions.length} correct.`;
      score.hidden = false;
      submit.hidden = true;
      retry.hidden = false;
      score.focus();
    });

    retry.addEventListener('click', () => {
      form.reset();
      for (const question of questions) {
        question.disabled = false;
        const feedback = question.querySelector('[data-quiz-feedback]');
        feedback.replaceChildren();
        feedback.hidden = true;
      }
      score.textContent = '';
      score.hidden = true;
      retry.hidden = true;
      submit.hidden = false;
      form.querySelector('input').focus();
    });

    form.hidden = false;
  }
})();
