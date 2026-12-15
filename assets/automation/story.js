(() => {
  'use strict';
  const workshop = document.querySelector('.atelier');
  if (!workshop) return;

  // desk.js normally promotes the questions on phones. In this preview
  // keep the service slips next to the portrait at every breakpoint.
  const services = document.getElementById('services');
  const questions = document.querySelector('.su-situations-v1');
  const keepCollage = () => {
    if (questions?.nextElementSibling === services) services.after(questions);
  };
  keepCollage();
  matchMedia('(max-width: 767px)').addEventListener('change', keepCollage);

  // Without JS every story and its public links remain readable.
  const list = workshop.querySelector('.atelier-tabs');
  const tabs = [...list.querySelectorAll('button')];
  const stories = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const select = index => {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      stories[i].hidden = i !== index;
    });
  };
  tabs.forEach((tab, index) => {
    tab.setAttribute('role', 'tab');
    const panel = stories[index];
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', event => {
      const keys = {
        Home: 0, End: tabs.length - 1,
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length
      };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      select(keys[event.key]);
      tabs[keys[event.key]].focus({ preventScroll: true });
    });
  });
  select(0);
  list.hidden = false;

  // Switch between two outputs of the same fictitious client record.
  const docSwitch = workshop.querySelector('.docs-switch');
  const docChoices = [...docSwitch.children];
  const previewDoc = selected => {
    for (const choice of docChoices) {
      choice.setAttribute('aria-pressed', String(choice === selected));
      document.getElementById(choice.getAttribute('aria-controls')).hidden = choice !== selected;
    }
  };
  docChoices.forEach(choice => choice.addEventListener('click', () => previewDoc(choice)));
  previewDoc(docChoices[0]);
  docSwitch.hidden = false;

  const report = workshop.querySelector('.night-report');
  const fold = report.querySelector('.night-fold');
  fold.hidden = false;
  fold.addEventListener('click', () => {
    const summary = report.querySelector('summary');
    report.open = false;
    summary.focus({preventScroll: true});
    summary.scrollIntoView({block: 'nearest', behavior: 'instant'});
  });

  // This is a local example. No calls, storage or real customer data.
  const buttons = workshop.querySelector('.call-buttons');
  const status = workshop.querySelector('.call-slip strong');
  const hint = workshop.querySelector('.call-hint');
  buttons.hidden = hint.hidden = false;
  for (const choice of buttons.children) {
    choice.addEventListener('click', () => {
      for (const option of buttons.children) {
        option.setAttribute('aria-pressed', String(choice === option));
      }
      status.textContent = choice.textContent;
      hint.textContent = 'Статус изменён';
    });
  }
})();

// Preview-only: reuse the existing public business card, keeping its number
// out of the draft. The links download the card if the number is unavailable.
(async () => {
  const links = document.querySelectorAll('[data-preview-phone]');
  if (!links.length) return;
  try {
    const response = await fetch(links[0].href, { mode: 'same-origin', redirect: 'error' });
    if (!response.ok) return;
    const match = (await response.text()).match(/^TEL;TYPE=CELL:(\+7)(\d{3})(\d{3})(\d{2})(\d{2})\s*$/im);
    if (!match) return;
    const [, prefix, area, start, middle, end] = match;
    const label = prefix + ' (' + area + ') ' + start + '-' + middle + '-' + end;
    for (const link of links) {
      link.removeAttribute('download');
      link.href = 'tel:' + prefix + area + start + middle + end;
      link.textContent = label;
    }
    for (const strip of document.querySelectorAll('.su-contacts-v1__strips span')) {
      strip.textContent = label;
    }
  } catch {
    // The existing download still works without this enhancement.
  }
})();
