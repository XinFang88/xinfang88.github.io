const nav = document.querySelector('.dispatch-section-nav');
const article = nav.closest('.page__content');
const links = [...nav.querySelectorAll('a[href^="#"]')];
const sections = links.map(link => document.getElementById(link.hash.slice(1)));

function targetFor(hash) {
  if (!hash) return sections[0];
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    return null;
  }
}

function selectSection(target, move, focus = false) {
  const selected = sections.find(section => section === target || section.contains(target));
  if (!selected) return;
  sections.forEach((section, index) => {
    section.hidden = section !== selected;
    if (section === selected) links[index].setAttribute('aria-current', 'location');
    else links[index].removeAttribute('aria-current');
  });

  if (focus) {
    const heading = target.querySelector('h2, h3') || target;
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }
  if (move) {
    const anchor = target.getClientRects().length ? target : selected;
    const masthead = document.querySelector('.masthead')?.offsetHeight || 0;
    const top = window.scrollY + anchor.getBoundingClientRect().top - masthead - nav.offsetHeight - 12;
    window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
  }
}

nav.setAttribute('data-section-switcher', '');
selectSection(targetFor(location.hash) || sections[0], Boolean(location.hash));
window.addEventListener('hashchange', () => selectSection(targetFor(location.hash), true));

// Handle section links before the site-wide smooth-scroll link handler.
article.addEventListener('click', event => {
  const link = event.target.closest('.dispatch-section-nav a, [data-dispatch-section-link]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = targetFor(link.hash);
  if (!target) return;
  event.preventDefault();
  event.stopPropagation();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  selectSection(target, true, true);
}, true);
