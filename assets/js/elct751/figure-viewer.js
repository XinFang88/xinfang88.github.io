(() => {
  const dialog = document.querySelector('[data-elct-figure-dialog]');
  if (typeof dialog?.showModal !== 'function') return;
  const title = dialog.querySelector('[data-figure-title]');
  const scroll = dialog.querySelector('[data-figure-scroll]');
  const image = dialog.querySelector('[data-figure-image]');
  const fit = dialog.querySelector('[data-figure-fit]');
  const zoomOut = dialog.querySelector('[data-figure-out]');
  const zoomIn = dialog.querySelector('[data-figure-in]');
  const close = dialog.querySelector('[data-figure-close]');
  const widths = [0, 950, 1320, 1800];
  let level = 0;
  let opener;
  for (const link of document.querySelectorAll('[data-elct-figure-title]')) {
    link.setAttribute('aria-haspopup', 'dialog');
  }

  function zoom(next, keepCenter = false) {
    if (next < 0 || next >= widths.length) return;
    const centerX = (scroll.scrollLeft + scroll.clientWidth / 2) / Math.max(1, image.offsetWidth);
    const centerY = (scroll.scrollTop + scroll.clientHeight / 2) / Math.max(1, image.offsetHeight);
    level = next;
    image.style.width = level ? `max(${widths[level]}px, ${100 + 25 * level}%)` : '';
    if (keepCenter && level) {
      scroll.scrollTo(centerX * image.offsetWidth - scroll.clientWidth / 2,
        centerY * image.offsetHeight - scroll.clientHeight / 2);
    } else {
      scroll.scrollTo(0, 0);
    }
    fit.setAttribute('aria-pressed', String(level === 0));
    zoomOut.disabled = level === 0;
    zoomIn.disabled = level === widths.length - 1;
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-elct-figure-title]');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const preview = link.closest('figure').querySelector('img');
    // Open the course viewer before the theme's global image popup runs.
    event.preventDefault();
    event.stopPropagation();
    opener = link;
    title.textContent = link.dataset.elctFigureTitle;
    image.alt = preview.alt;
    image.src = link.href;
    dialog.showModal();
    zoom(scroll.clientWidth < 760 ? 1 : 0);
  }, true);
  fit.addEventListener('click', () => zoom(0));
  zoomOut.addEventListener('click', () => {
    zoom(level - 1, true);
    if (zoomOut.disabled) fit.focus();
  });
  zoomIn.addEventListener('click', () => {
    zoom(level + 1, true);
    if (zoomIn.disabled) zoomOut.focus();
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    image.removeAttribute('src');
    opener?.focus({ preventScroll: true });
  });
})();
