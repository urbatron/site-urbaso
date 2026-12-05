(() => {
  'use strict';
  if (!document.body.classList.contains('seo-preview')) return;

  // Production visits are separated through the init page_variant parameter.
  // Goals must be configured in Metrika before they become conversion reports.
  const track = (goal, params = {}) => {
    if (typeof window.ym !== 'function') return;
    try { window.ym(33578164, 'reachGoal', `seo_preview_${goal}`, params); }
    catch (_) { /* Analytics must never interrupt navigation. */ }
  };

  const revealFragment = (hash, moveFocus) => {
    if (!hash || hash === '#') return;
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch (_) { return; }
    const target = document.getElementById(id);
    if (!target) return;
    const disclosure = target.closest('details');
    if (disclosure) disclosure.open = true;
    if (moveFocus && target.matches('details')) {
      // Run after the browser's native fragment navigation, which can move focus.
      window.requestAnimationFrame(() => {
        target.querySelector('summary')?.focus({ preventScroll: true });
      });
    }
  };

  // Links work without JS. JS additionally opens a linked service disclosure.
  revealFragment(location.hash, false);
  window.addEventListener('hashchange', () => revealFragment(location.hash, false));
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href');
    if (href.startsWith('#')) revealFragment(href, true);
    if (href.startsWith('tel:')) track('contact_phone');
    else if (href.startsWith('https://max.ru/')) track('contact_max');
    else if (/\.vcf(?:$|[?#])/.test(href)) track('contact_save');
    else if (link.hasAttribute('data-su-qualification-index')) {
      track('certificate_open', { certificate: Number(link.dataset.suQualificationIndex) + 1 });
    } else if (link.hasAttribute('data-su-references-open')) track('letter_open');
  });

  document.querySelectorAll('.seo-service, .seo-faq-list details').forEach((details) => {
    details.addEventListener('toggle', () => {
      if (!details.open) return;
      track(details.classList.contains('seo-service') ? 'service_open' : 'faq_open', { item: details.id });
    });
  });
})();
