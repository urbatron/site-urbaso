(() => {
  'use strict';

  // An original paper slip opens its matching description over the same spot.
  const sheet = document.querySelector('.paper-dialog');
  if (sheet && typeof sheet.showModal === 'function') {
    const title = sheet.querySelector('h2');
    const body = sheet.querySelector('.paper-dialog__body');
    let origin;
    document.querySelectorAll('[data-sheet]').forEach(label => {
      const service = document.getElementById(label.dataset.sheet);
      const card = label.closest('article');
      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = card ? 'paper-hit' : 'paper-more';
      trigger.setAttribute('aria-haspopup', 'dialog');
      if (card) {
        trigger.setAttribute('aria-label', label.textContent);
        card.append(trigger);
      } else {
        trigger.textContent = label.textContent;
        label.replaceWith(trigger);
      }
      trigger.addEventListener('click', () => {
        origin = trigger;
        title.textContent = service.querySelector('h3').textContent;
        body.replaceChildren(service.querySelector('.seo-service-body').cloneNode(true));
        sheet.showModal();
        sheet.scrollTop = 0;
      });
    });
    sheet.addEventListener('click', e => {
      if (e.target === sheet) sheet.close();
    });
    sheet.addEventListener('close', () => origin?.focus({preventScroll: true}));
  }

  // On narrow screens each note unfolds under its own question. Keep other
  // open notes in place to avoid moving the user's tap target up the page.
  const section = document.querySelector('.su-situations-v1');
  const services = document.getElementById('services');
  const stack = section.querySelector('.su-situations-v1__tabs');
  const tabs = [...stack.children];
  const answer = section.querySelector('.su-situations-v1__answer');
  const pages = answer.querySelector('.su-situations-v1__panels');
  const panels = [...pages.children];
  const mode = matchMedia('(max-width: 1023px)');
  const phone = matchMedia('(max-width: 767px)');
  let active = 0;
  const place = () => {
    if (phone.matches) services.before(section);
    else services.after(section);
  };
  const select = index => {
    active = index;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
  };
  // Only clone the paper decoration, never text or element IDs.
  const shells = panels.map(() => {
    const node = answer.cloneNode(false);
    node.append(answer.firstElementChild.cloneNode(true), answer.querySelector('img').cloneNode(true),
      pages.cloneNode(false));
    return node;
  });
  const arrange = () => {
    if (mode.matches) {
      stack.removeAttribute('role');
      stack.removeAttribute('aria-orientation');
      answer.hidden = true;
      tabs.forEach((tab, i) => {
        tab.removeAttribute('role');
        tab.removeAttribute('aria-selected');
        tab.tabIndex = 0;
        tab.setAttribute('aria-expanded', 'false');
        panels[i].setAttribute('role', 'region');
        panels[i].hidden = false;
        shells[i].hidden = true;
        shells[i].lastElementChild.append(panels[i]);
        tab.after(shells[i]);
      });
    } else {
      stack.setAttribute('role', 'tablist');
      stack.setAttribute('aria-orientation', 'vertical');
      tabs.forEach((tab, i) => {
        tab.setAttribute('role', 'tab');
        tab.removeAttribute('aria-expanded');
        panels[i].setAttribute('role', 'tabpanel');
        pages.append(panels[i]);
        shells[i].remove();
      });
      answer.hidden = false;
      select(active);
    }
  };
  tabs.forEach((tab, i) => {
    tab.style.setProperty('--selected-paper', 'url("' + tab.dataset.activeImage + '")');
    tab.addEventListener('click', () => {
      if (!mode.matches) return select(i);
      active = i;
      shells[i].hidden = !shells[i].hidden;
      tab.setAttribute('aria-expanded', String(!shells[i].hidden));
    });
    tab.addEventListener('keydown', e => {
      if (mode.matches) return;
      const next = { ArrowUp: i-1, ArrowLeft: i-1, ArrowDown: i+1, ArrowRight: i+1,
        Home: 0, End: tabs.length-1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      select((next + tabs.length) % tabs.length);
      tabs[active].focus();
    });
  });
  place();
  arrange();
  mode.addEventListener('change', arrange);
  phone.addEventListener('change', place);
  section.classList.add('has-choices');

  document.querySelectorAll('.draft').forEach(draft => {
    const button = draft.querySelector('button');
    const text = draft.querySelector('p');
    const status = draft.querySelector('[role=status]');
    button.hidden = false;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(text.textContent.replaceAll('\u00a0', ' '));
        status.textContent = 'Скопировано. Вставьте текст в MAX.';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(text);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = 'Текст выделен. Скопируйте его вручную.';
      }
    });
    draft.addEventListener('toggle', () => { status.textContent = ''; });
  });

  const desk = document.querySelector('.markup-desk');
  const controls = document.querySelector('.markup-switch');
  const caption = desk.querySelector('.markup-sticky span');
  const original = caption.cloneNode(true);
  controls.hidden = false;
  controls.querySelectorAll('button').forEach(button => {
    button.addEventListener('click', () => {
      desk.dataset.state = button.dataset.layout;
      for (const item of controls.children) item.setAttribute('aria-pressed', String(item === button));
      if (desk.dataset.state === 'before') caption.textContent = 'А где цена?\nНужно\nлистать';
      else caption.replaceChildren(...original.cloneNode(true).childNodes);
    });
  });
})();
