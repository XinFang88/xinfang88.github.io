(() => {
  const course = document.querySelector('.elct451');
  if (!course) return;

  const read = (storage, key) => {
    try { return window[storage].getItem(key); } catch (_) { return null; }
  };
  const write = (storage, key, value) => {
    try { window[storage].setItem(key, value); } catch (_) { /* Optional local preference. */ }
  };
  const current = course.querySelector('[data-lesson-link][aria-current="page"]');
  const moduleLinks = [...course.querySelectorAll('[data-module-link]')];
  const active = current || course.querySelector('[data-module-link][aria-current="page"]');
  const ids = new Set(moduleLinks.map(link => link.dataset.moduleLink));
  const progressKey = 'elct451-reviewed';
  const lastKey = 'elct451-last-lesson';
  const reviewed = new Set();
  try {
    const saved = JSON.parse(read('localStorage', progressKey));
    if (Array.isArray(saved)) saved.filter(id => ids.has(id)).forEach(id => reviewed.add(id));
  } catch (_) { /* Start with no reviewed modules. */ }
  if (current) write('localStorage', lastKey, current.pathname);
  const resume = course.querySelector('[data-resume-reading]');
  if (resume) {
    const last = read('localStorage', lastKey);
    if (last && moduleLinks.some(link => last.startsWith(link.pathname) &&
        /^[1-9]\d*\/$/.test(last.slice(link.pathname.length)))) {
      resume.href = last;
      resume.textContent = 'Resume reading';
    }
  }

  const progress = course.querySelector('[data-course-progress]');
  const reviewButton = course.querySelector('[data-review-module]');
  function updateProgress() {
    progress.querySelector('progress').value = reviewed.size;
    progress.querySelector('[data-review-count]').textContent = `${reviewed.size} / ${ids.size}`;
    for (const tick of course.querySelectorAll('[data-reviewed]')) {
      tick.hidden = !reviewed.has(tick.dataset.reviewed);
    }
    if (reviewButton) {
      const complete = reviewed.has(reviewButton.dataset.reviewModule);
      reviewButton.setAttribute('aria-pressed', String(complete));
      reviewButton.textContent = complete ? 'Reviewed' : 'Mark as reviewed';
    }
  }
  updateProgress();
  progress.hidden = false;
  if (reviewButton) {
    reviewButton.hidden = false;
    reviewButton.addEventListener('click', () => {
      const id = reviewButton.dataset.reviewModule;
      if (reviewed.has(id)) reviewed.delete(id);
      else reviewed.add(id);
      write('localStorage', progressKey, JSON.stringify([...reviewed]));
      updateProgress();
    });
  }

  const toggle = course.querySelector('[data-course-toggle]');
  const aside = toggle.closest('.elct-side');
  const column = aside.closest('.elct-sidebar-column');
  const panel = document.getElementById(toggle.getAttribute('aria-controls'));
  const desktop = matchMedia('(min-width: 851px)');
  const collapsedKey = 'elct451-sidebar-collapsed';
  const scrollKey = 'elct451-sidebar-scroll';
  let collapsed = read('localStorage', collapsedKey) === 'true';
  let fitFrame;

  function fitSidebar() {
    if (collapsed || !desktop.matches || fitFrame) return;
    fitFrame = requestAnimationFrame(() => {
      fitFrame = undefined;
      if (collapsed || !desktop.matches) return;
      const room = Math.floor(column.getBoundingClientRect().bottom - aside.getBoundingClientRect().bottom);
      aside.style.setProperty('--elct-sidebar-room', `${Math.max(0, Math.min(innerHeight, room))}px`);
    });
  }
  function saveScroll() {
    if (active && desktop.matches && !collapsed && panel.clientHeight) {
      write('sessionStorage', scrollKey, String(panel.scrollTop));
    }
  }
  function revealActive() {
    if (!active || !desktop.matches || collapsed || !panel.clientHeight) return;
    const offset = Number.parseFloat(read('sessionStorage', scrollKey));
    if (Number.isFinite(offset)) panel.scrollTop = offset;
    const row = active.getBoundingClientRect();
    const top = panel.getBoundingClientRect().top + panel.clientTop;
    const bottom = top + panel.clientHeight;
    if (row.top < top) panel.scrollTop -= Math.ceil(top - row.top);
    else if (row.bottom > bottom) panel.scrollTop += Math.ceil(row.bottom - bottom);
  }
  function updateSidebar() {
    course.toggleAttribute('data-sidebar-collapsed', collapsed);
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.querySelector('[data-toggle-label]').textContent = collapsed ? 'Show sidebar' : 'Hide sidebar';
    fitSidebar();
    if (active && !collapsed && desktop.matches) requestAnimationFrame(revealActive);
  }
  toggle.hidden = false;
  updateSidebar();
  toggle.addEventListener('click', () => {
    saveScroll();
    collapsed = !collapsed;
    write('localStorage', collapsedKey, String(collapsed));
    updateSidebar();
  });
  window.addEventListener('scroll', fitSidebar, { passive: true });
  window.addEventListener('resize', fitSidebar);
  window.addEventListener('pagehide', saveScroll);
  window.addEventListener('pageshow', event => { if (event.persisted) updateSidebar(); });
  if ('ResizeObserver' in window) new ResizeObserver(fitSidebar).observe(column);

  const form = course.querySelector('[data-lesson-check]');
  if (form) {
    const solution = course.querySelector('[data-lesson-solution]');
    const input = form.querySelector('[data-answer]');
    const feedback = form.querySelector('[role="status"]');
    solution.hidden = true;
    form.hidden = false;
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.checkValidity()) return;
      const answer = Number(input.dataset.answer);
      const tolerance = Number(input.dataset.tolerance) + Number.EPSILON * Math.max(1, Math.abs(answer));
      const correct = Math.abs(input.valueAsNumber - answer) <= tolerance;
      feedback.className = correct ? 'elct451-feedback elct-practice-correct' : 'elct451-feedback elct-practice-revisit';
      const hint = input.dataset.hint || 'Check your setup and units, then try again.';
      feedback.textContent = correct ? 'Correct. You can reveal the steps below.' : `Not quite. ${hint}`;
      solution.hidden = false;
    });
  }
})();
