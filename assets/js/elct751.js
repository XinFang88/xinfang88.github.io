(() => {
  const root = document.querySelector('#course-workspace');
  if (!root) return;

  const views = [...root.querySelectorAll('[data-course-view]')];
  const cards = [...root.querySelectorAll('[data-course-card]')];
  const nav = [...root.querySelectorAll('[data-course-nav]')];
  const ids = new Set(cards.map(card => card.dataset.courseCard));
  const filters = root.querySelector('.elct-filters');
  const search = filters.querySelector('input');
  const match = root.querySelector('#elct-match');
  const progress = root.querySelector('#elct-reading');
  const resume = root.querySelector('#elct-resume');
  const defaultModule = cards[0].dataset.courseCard;
  const key = 'elct751-spring2027-progress';
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch (_) { /* In-memory fallback. */ }
  const read = new Set(Array.isArray(saved?.read) ? saved.read.filter(id => ids.has(id)) : []);
  let last = ids.has(saved?.last) ? saved.last : null;

  function save() {
    try { localStorage.setItem(key, JSON.stringify({read: [...read], last})); } catch (_) { /* In-memory fallback. */ }
  }

  function filter() {
    const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const topic = filters.elements.topic.value;
    const status = filters.elements.reading.value;
    let visible = 0;
    cards.forEach(card => {
      const reviewed = read.has(card.dataset.courseCard);
      const searchable = (card.textContent + ' ' + card.dataset.keywords + ' ' + card.dataset.topic).toLowerCase();
      card.hidden = !(terms.every(term => searchable.includes(term))
        && (!topic || card.dataset.topic === topic)
        && (!status || reviewed === (status === 'read')));
      if (!card.hidden) visible += 1;
    });
    root.querySelectorAll('.elct-module-group').forEach(group => {
      group.hidden = !group.querySelector('[data-course-card]:not([hidden])');
    });
    match.textContent = visible ? `${visible} of ${cards.length} modules` : 'No matching modules';
  }

  function updateProgress() {
    progress.value = read.size;
    root.querySelector('#elct-reading-count').textContent = `${read.size} / ${ids.size}`;
    resume.href = '#' + (last || defaultModule);
    resume.textContent = last ? 'Resume reading' : 'Start with Module 01';
    root.querySelectorAll('[data-tick]').forEach(tick => { tick.hidden = !read.has(tick.dataset.tick); });
    root.querySelectorAll('[data-review]').forEach(button => {
      const done = read.has(button.dataset.review);
      button.setAttribute('aria-pressed', String(done));
      button.textContent = done ? 'Reviewed' : 'Mark as reviewed';
    });
    filter();
  }

  function show(moveFocus) {
    const hash = location.hash.slice(1);
    const selected = views.find(view => view.id === hash) || views[0];
    views.forEach(view => { view.hidden = view !== selected; });
    nav.forEach(link => {
      if (link.hash === '#' + selected.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    if (ids.has(selected.id)) {
      last = selected.id;
      save();
    }
    updateProgress();
    if (moveFocus) {
      selected.querySelector('h1').focus({preventScroll: true});
      window.scrollTo(0, 0);
    }
  }

  filters.hidden = false;
  match.hidden = false;
  progress.parentElement.hidden = false;
  filters.addEventListener('input', filter);
  filters.addEventListener('submit', event => event.preventDefault());
  root.querySelectorAll('[data-review]').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', () => {
      const id = button.dataset.review;
      if (read.has(id)) read.delete(id);
      else read.add(id);
      save();
      updateProgress();
    });
  });
  const print = root.querySelector('#elct-print');
  print.hidden = false;
  print.addEventListener('click', () => window.print());
  // The site-wide smooth-scroll handler otherwise intercepts section links.
  root.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!views.some(view => '#' + view.id === link.hash)) return;
    event.preventDefault();
    event.stopPropagation();
    if (location.hash === link.hash) show(true);
    else location.hash = link.hash;
  }, true);
  window.addEventListener('hashchange', () => show(true));
  show(Boolean(location.hash));

  const format = new Intl.NumberFormat('en', {maximumSignificantDigits: 5});
  const showNumber = (value, unit) => `${format.format(value)} ${unit}`;
  const radians = angle => angle * Math.PI / 180;
  const baseCurrent = (mva, kv) => mva / (Math.sqrt(3) * kv);

  const models = {
    transformers({mva, kv, x}) {
      const z = kv ** 2 / mva;
      return [['Impedance base', z, 'Ω'], ['Current base', baseCurrent(mva, kv), 'kA'], ['Reactance', x / z, 'p.u.']];
    },
    'symmetrical-faults'({v, x, mva, kv}) {
      const i = v / x;
      return [['Fault current', i, 'p.u.'], ['Symmetrical RMS current', i * baseCurrent(mva, kv), 'kA']];
    },
    'unsymmetrical-faults'({x1, x2, x0, xf}) {
      const i = 1 / (x1 + x2 + x0 + 3 * xf);
      return [['Phase A current magnitude', 3 * i, 'p.u.'], ['Each sequence current magnitude', i, 'p.u.'], ['Bolted three-phase comparison', 1 / x1, 'p.u.']];
    },
    stability({pm, before, during, h}) {
      if (pm >= before) return 'These inputs do not give a stable prefault equilibrium below 90°. Reduce the mechanical input or raise the prefault limit.';
      const angle = Math.asin(pm / before);
      const pe = during * Math.sin(angle);
      return [['Initial rotor angle', angle * 180 / Math.PI, '°'], ['Fault-on electrical power', pe, 'p.u.'], ['Accelerating power', pm - pe, 'p.u.'], ['Initial acceleration (60 Hz)', Math.PI * 60 * (pm - pe) / h, 'rad/s²']];
    },
    distribution({kv, r, x, p, q}) {
      const drop = (r * p + x * q) / kv;
      if (Math.abs(drop) > 0.1 * kv) return 'The estimated voltage change exceeds 10%. Use a full feeder power-flow model for this operating point.';
      return [['Estimated drop', drop, 'kV'], ['Drop relative to nominal', 100 * drop / kv, '%'], ['Approximate receiving voltage', kv - drop, 'kV']];
    },
    'load-flow'({v1, v2, x, angle}) {
      const scale = v1 * v2 / x;
      const a = radians(angle);
      return [['Lossless AC real flow', scale * Math.sin(a), 'p.u.'], ['Linearized real flow', scale * a, 'p.u.'], ['Signed approximation error', scale * (a - Math.sin(a)), 'p.u.']];
    },
    'state-estimation'({z1, z2, s1, s2}) {
      const w1 = 1 / s1 ** 2;
      const w2 = 1 / s2 ** 2;
      const estimate = (w1 * z1 + w2 * z2) / (w1 + w2);
      return [['Estimated voltage', estimate, 'p.u.'], ['Sensor 1 residual', z1 - estimate, 'p.u.'], ['Sensor 2 residual', z2 - estimate, 'p.u.']];
    }
  };

  root.querySelectorAll('[data-model]').forEach(form => {
    form.hidden = false;
    const output = form.querySelector('output');
    const calculate = () => {
      const inputs = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, Number(v)]));
      const result = models[form.dataset.model](inputs);
      output.replaceChildren();
      if (typeof result === 'string') {
        output.textContent = result;
        return;
      }
      const list = document.createElement('ul');
      result.forEach(([label, value, unit]) => {
        const item = document.createElement('li');
        const number = document.createElement('strong');
        number.textContent = showNumber(value, unit);
        item.append(label + ': ', number);
        list.append(item);
      });
      output.append(list);
    };
    form.addEventListener('submit', event => {
      event.preventDefault();
      calculate();
    });
    form.addEventListener('reset', () => requestAnimationFrame(calculate));
    calculate();
  });
})();
