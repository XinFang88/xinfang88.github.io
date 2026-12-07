(() => {
  const root = document.querySelector('#course-workspace');
  if (!root) return;

  const sidebarToggle = root.querySelector('[data-sidebar-toggle]');
  if (sidebarToggle) {
    const sidebarKey = 'elct751-sidebar-collapsed';
    const scrollKey = 'elct751-sidebar-scroll';
    const lessonPage = root.hasAttribute('data-elct-submodule');
    const sidebar = sidebarToggle.closest('.elct-side');
    const panel = sidebar.querySelector('.elct-sidebar-body');
    const column = sidebarToggle.closest('.elct-sidebar-column');
    const desktop = window.matchMedia('(min-width: 851px)');
    let collapsed = false;
    let frame;
    try { collapsed = localStorage.getItem(sidebarKey) === 'true'; } catch (_) { /* In-memory fallback. */ }
    function saveSidebarScroll() {
      if (!lessonPage || collapsed || !desktop.matches || !panel?.clientHeight) return;
      try { sessionStorage.setItem(scrollKey, String(panel.scrollTop)); } catch (_) { /* Storage unavailable. */ }
    }
    function fitSidebar() {
      if (!column || !desktop.matches || collapsed || frame) return;
      frame = requestAnimationFrame(() => {
        frame = undefined;
        if (!desktop.matches || collapsed) return;
        const room = column.getBoundingClientRect().bottom - sidebar.getBoundingClientRect().bottom;
        sidebar.style.setProperty('--elct-sidebar-room', `${Math.max(0, Math.min(innerHeight, Math.floor(room)))}px`);
      });
    }
    function revealCurrentLesson() {
      if (collapsed || !desktop.matches || !panel?.clientHeight) return;
      const current = panel.querySelector('[data-elct-page][aria-current="page"]')
        || panel.querySelector('[data-course-module][aria-current="location"]');
      if (!current?.getClientRects().length) return;
      if (lessonPage) {
        try {
          const offset = Number.parseFloat(sessionStorage.getItem(scrollKey));
          if (Number.isFinite(offset)) panel.scrollTop = offset;
        } catch (_) { /* Use the current scroll position. */ }
      }
      const row = current.getBoundingClientRect();
      const top = panel.getBoundingClientRect().top + panel.clientTop;
      const bottom = top + panel.clientHeight;
      if (row.top < top) panel.scrollTop -= Math.ceil(top - row.top);
      else if (row.bottom > bottom) panel.scrollTop += Math.ceil(row.bottom - bottom);
    }
    function scheduleReveal() {
      if (!collapsed && desktop.matches) requestAnimationFrame(revealCurrentLesson);
    }
    function updateSidebar(reveal) {
      root.toggleAttribute('data-sidebar-collapsed', collapsed);
      const label = collapsed ? 'Show sidebar' : 'Hide sidebar';
      sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
      sidebarToggle.setAttribute('aria-label', label);
      sidebarToggle.title = label;
      fitSidebar();
      if (reveal) scheduleReveal();
    }
    sidebarToggle.hidden = false;
    updateSidebar(lessonPage);
    sidebarToggle.addEventListener('click', () => {
      saveSidebarScroll();
      collapsed = !collapsed;
      updateSidebar(true);
      try { localStorage.setItem(sidebarKey, String(collapsed)); } catch (_) { /* In-memory fallback. */ }
    });
    if (lessonPage) {
      // Lesson links load new documents; keep the last desktop offset in this tab.
      window.addEventListener('pagehide', saveSidebarScroll);
      window.addEventListener('pageshow', event => {
        if (!event.persisted) return;
        fitSidebar();
        scheduleReveal();
      });
    }
    if (column) {
      window.addEventListener('scroll', fitSidebar, { passive: true });
      window.addEventListener('resize', fitSidebar);
      if ('ResizeObserver' in window) new ResizeObserver(fitSidebar).observe(column);
    }
  }

  const views = [...root.querySelectorAll('[data-course-view]')];
  const cards = [...root.querySelectorAll('[data-course-card]')];
  const nav = [...root.querySelectorAll('[data-course-nav]')];
  const ids = new Set(nav.filter(link => link.dataset.courseModule).map(link => link.dataset.courseModule));
  const submodules = new Map([...root.querySelectorAll('[data-elct-page]')].map(link => [link.dataset.legacyFragment, link]));
  const topicPaths = new Set([...submodules.values()].map(link => link.pathname));
  const filters = root.querySelector('.elct-filters');
  const search = filters?.querySelector('input');
  const match = root.querySelector('#elct-match');
  const progress = root.querySelector('#elct-reading');
  const resume = root.querySelector('#elct-resume');
  const defaultModule = ids.values().next().value;
  const key = 'elct751-spring2027-progress';
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch (_) { /* In-memory fallback. */ }
  const read = new Set(Array.isArray(saved?.read) ? saved.read.filter(id => ids.has(id)) : []);
  let last = ids.has(saved?.last) ? saved.last : null;
  let lastPage = topicPaths.has(saved?.lastPage) ? saved.lastPage : null;

  function save() {
    try { localStorage.setItem(key, JSON.stringify({read: [...read], last, lastPage})); } catch (_) { /* In-memory fallback. */ }
  }

  function filter() {
    if (!filters) return;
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
    if (resume) {
      resume.href = lastPage || root.dataset.coursePath + '#' + (last || defaultModule);
      resume.textContent = last ? 'Resume reading' : 'Start with Module 01';
    }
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
    const legacyLink = submodules.get(hash);
    if (legacyLink) {
      location.replace(legacyLink.href);
      return;
    }
    const anchor = document.getElementById(hash);
    const section = anchor?.matches('[data-course-section]') ? anchor : null;
    const selected = views.find(view => view === anchor) || section?.closest('[data-course-view]') || views[0];
    views.forEach(view => { view.hidden = view !== selected; });
    nav.forEach(link => {
      if (link.hash === '#' + selected.id || (section && link.hash === '#' + section.id)) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    root.querySelectorAll('[data-subnav]').forEach(list => { list.hidden = list.dataset.subnav !== selected.id; });
    if (ids.has(selected.id)) {
      last = selected.id;
      lastPage = null;
      save();
    }
    updateProgress();
    if (moveFocus) {
      if (section) {
        (section.matches('h2, h3') ? section : section.querySelector('h2')).focus({preventScroll: true});
        section.scrollIntoView({block: 'start'});
      } else {
        selected.querySelector('h1').focus({preventScroll: true});
        window.scrollTo(0, 0);
      }
    }
  }

  progress.parentElement.hidden = false;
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
  if (views.length) {
    filters.hidden = false;
    match.hidden = false;
    filters.addEventListener('input', filter);
    filters.addEventListener('submit', event => event.preventDefault());
    const print = root.querySelector('#elct-print');
    print.hidden = false;
    print.addEventListener('click', () => window.print());
    // The site-wide smooth-scroll handler otherwise intercepts hub section links.
    root.addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]');
      if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = document.getElementById(link.hash.slice(1));
      if (!target?.matches('[data-course-view], [data-course-section]') || !root.contains(target)) return;
      event.preventDefault();
      event.stopPropagation();
      if (location.hash === link.hash) show(true);
      else location.hash = link.hash;
    }, true);
    window.addEventListener('hashchange', () => show(true));
    show(Boolean(location.hash));
  } else {
    last = root.dataset.elctSubmodule;
    lastPage = location.pathname;
    save();
    updateProgress();
  }

  const format = new Intl.NumberFormat('en', {maximumSignificantDigits: 5});
  const showNumber = (value, unit) => `${format.format(value)} ${unit}`;
  const radians = angle => angle * Math.PI / 180;
  const baseCurrent = (mva, kv) => mva / (Math.sqrt(3) * kv);

  const models = {
    introduction({power, hours, efficiency}) {
      const input = power * hours;
      const returned = input * efficiency / 100;
      return [['Grid energy used for pumping', input, 'MWh'], ['Grid energy returned', returned, 'MWh'], ['Cycle energy loss', input - returned, 'MWh']];
    },
    fundamentals({power, initial, target}) {
      const qLoad = power * Math.tan(Math.acos(initial));
      const qSource = power * Math.tan(Math.acos(target));
      return [['Load reactive demand', qLoad, 'kvar'], ['Source reactive power at target', qSource, 'kvar'], ['Required reactive injection', qLoad - qSource, 'kvar']];
    },
    transformers({mva, kv, x}) {
      const z = kv ** 2 / mva;
      return [['Impedance base', z, 'Ω'], ['Current base', baseCurrent(mva, kv), 'kA'], ['Reactance', x / z, 'p.u.']];
    },
    'symmetrical-faults'({v, x, mva, kv}) {
      const i = v / x;
      return [['Fault current', i, 'p.u.'], ['Symmetrical RMS current', i * baseCurrent(mva, kv), 'kA']];
    },
    'sequence-networks'({r, x, neutral, capacitor}) {
      const c = capacitor / 3;
      const g = r / (r ** 2 + x ** 2);
      const b = -x / (r ** 2 + x ** 2) + 1 / c;
      // Add the parallel branch admittances before inverting back to impedance.
      return [
        ['Positive- and negative-sequence impedance magnitude', 1 / Math.hypot(g, b), 'Ω'],
        ['Positive- and negative-sequence impedance angle', Math.atan2(-b, g) * 180 / Math.PI, '°'],
        ['Zero-sequence resistance', r, 'Ω'],
        ['Zero-sequence reactance', x + 3 * neutral, 'Ω']
      ];
    },
    'unsymmetrical-faults'({v, x1, x2, x0, xf, mva, kv}) {
      const i = v / (x1 + x2 + x0 + 3 * xf);
      return [['Phase A current magnitude', 3 * i, 'p.u.'], ['Phase A RMS current', 3 * i * baseCurrent(mva, kv), 'kA'], ['Each sequence current magnitude', i, 'p.u.'], ['Bolted three-phase comparison', v / x1, 'p.u.']];
    },
    stability({pm, pe, h, angle, cycles}) {
      const seconds = cycles / 60;
      const acceleration = Math.PI * 60 * (pm - pe) / h;
      const offset = 0.5 * acceleration * seconds ** 2 * 180 / Math.PI;
      return [['Fault-on duration', seconds, 's'], ['Accelerating power', pm - pe, 'p.u.'], ['Change in power angle', offset, '°'], ['Power angle at clearing', angle + offset, '°']];
    },
    protection({primary, backup}) {
      return [['Backup relay time minus primary clearing time', backup - primary, 's']];
    },
    distribution({length, q}) {
      return [['Capacitor bank size', 2 * q / 3, 'Mvar'], ['Distance from substation', 2 * length / 3, 'km']];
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
