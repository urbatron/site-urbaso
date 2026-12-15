(() => {
  'use strict';

  const banner = document.querySelector('.opening');
  const fields = document.querySelectorAll('[data-opening]');
  const moscow = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const calendar = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'UTC', day: 'numeric', month: 'long'
  });

  function format(text, date) {
    if (typeof text !== 'string') return '';
    return text.trim().replaceAll('{date}', date)
      .replace(/(^|\s)(а|в|во|и|к|на|не|но|о|об|по|с|со|у|до|за|из|от|для|ли) (?=\S)/giu, '$1$2\u00a0');
  }

  function render(config) {
    const day = moscow.format(new Date());
    const date = config?.date;
    let copy = {};
    let displayDate = '';
    if (config?.enabled === true && typeof date === 'string' &&
        /^\d{4}-\d\d-\d\d$/.test(date) && date >= day) {
      const start = new Date(date + 'T00:00:00Z');
      if (Number.isFinite(start.getTime()) && start.toISOString().slice(0, 10) === date) {
        displayDate = calendar.format(start).replace(' ', '\u00a0');
        copy = date === day ? { ...config, ...config.today } : config;
      }
    }

    const enabled = Boolean(format(copy.headline, displayDate));
    fields.forEach(field => {
      const value = enabled ? format(copy[field.dataset.opening], displayDate) : '';
      field.textContent = value;
      field.hidden = !value;
    });
    banner.hidden = !enabled;
  }

  let settings;
  let request = 0;
  async function refresh() {
    const id = ++request;
    let next;
    try {
      const response = await fetch('/assets/availability.json', { cache: 'no-store' });
      if (response.ok) next = await response.json();
    } catch {
      // A missing or malformed local file should leave the original page intact.
    }
    if (id !== request) return;
    settings = next;
    render(settings);
  }

  refresh();
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });
  // Re-evaluate the date in open tabs without polling the server.
  let day = moscow.format(new Date());
  setInterval(() => {
    const current = moscow.format(new Date());
    if (current !== day) {
      day = current;
      render(settings);
    }
  }, 30000);
})();
