(() => {
  'use strict';
  const narrow = matchMedia('(max-width: 1023px)');
  const menu = document.querySelector('.menu');
  const nav = document.getElementById('sections');
  const closeMenu = () => {
    menu.hidden = !narrow.matches;
    menu.setAttribute('aria-expanded', 'false');
    nav.hidden = narrow.matches;
  };
  menu.addEventListener('click', () => {
    nav.hidden = !nav.hidden;
    menu.setAttribute('aria-expanded', String(!nav.hidden));
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && narrow.matches && !nav.hidden) {
      closeMenu();
      menu.focus();
    }
  });
  document.addEventListener('click', event => {
    if (narrow.matches && !nav.hidden && !menu.contains(event.target)) closeMenu();
  });
  const list = document.querySelector('.choices');
  const choices = [...document.querySelectorAll('.choice')];
  const sheets = choices.map(btn => document.getElementById(btn.getAttribute('aria-controls')));
  let selected = narrow.matches ? -1 : 0;
  function select(index, focus = false) {
    selected = index;
    choices.forEach((btn, i) => {
      const active = i === index;
      sheets[i].hidden = !active;
      btn.tabIndex = narrow.matches || active ? 0 : -1;
      btn.setAttribute(narrow.matches ? 'aria-expanded' : 'aria-selected', String(active));
    });
    if (focus) choices[index].focus({preventScroll:true});
  }
  function adapt() {
    closeMenu();
    const focused = choices.indexOf(document.activeElement);
    const mobile = narrow.matches;
    if (mobile) {
      list.removeAttribute('role');
      list.removeAttribute('aria-orientation');
    } else {
      list.setAttribute('role', 'tablist');
      list.setAttribute('aria-orientation', 'vertical');
    }
    choices.forEach((btn, i) => {
      btn.hidden = false;
      const panel = sheets[i];
      if (mobile) panel.before(btn);
      else list.append(btn);
      btn.removeAttribute(mobile ? 'aria-selected' : 'aria-expanded');
      if (mobile) btn.removeAttribute('role');
      else btn.setAttribute('role', 'tab');
      panel.setAttribute('aria-labelledby', btn.id);
      panel.setAttribute('role', mobile ? 'region' : 'tabpanel');
      panel.querySelector('.reselect').hidden = !mobile;
      panel.querySelector('.case-name').hidden = true;
    });
    select(selected < 0 && !mobile ? 0 : selected);
    if (focused >= 0) choices[focused].focus({preventScroll:true});
  }
  adapt();
  narrow.addEventListener('change', adapt);

  function revealChoice(btn) {
    const rect = btn.getBoundingClientRect();
    if (rect.top < 12 || rect.bottom > innerHeight - 135) {
      btn.scrollIntoView({block:'start'});
    }
  }
  choices.forEach((btn, i) => {
    btn.addEventListener('click', () => {
      select(narrow.matches && selected === i ? -1 : i);
      if (narrow.matches) revealChoice(btn);
    });
    btn.addEventListener('keydown', event => {
      if (narrow.matches) return;
      const keys = {Home:0, End:choices.length-1, ArrowDown:(i+1)%choices.length,
        ArrowUp:(i+choices.length-1)%choices.length};
      if (!Object.hasOwn(keys,event.key)) return;
      event.preventDefault();
      select(keys[event.key], true);
      choices[selected].scrollIntoView({block:'nearest'});
    });
    const panel = sheets[i];
    panel.querySelector('.reselect').addEventListener('click', () => {
      select(-1);
      btn.focus({preventScroll:true});
      revealChoice(btn);
    });
    const copy = panel.querySelector('.copy');
    const status = panel.querySelector('[role=status]');
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      const sample = panel.querySelector('.message p');
      try {
        await navigator.clipboard.writeText(sample.textContent.replaceAll('\u00a0',' '));
        status.textContent = 'Скопировано';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(sample);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = 'Скопируйте выделенный текст вручную';
      }
    });
    panel.querySelector('.message').addEventListener('toggle', () => {
      status.textContent = '';
    });
  });
  const control = document.querySelector('.switch');
  const proof = document.querySelector('.proof');
  control.hidden = false;
  control.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
    control.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed',String(b===button)));
    proof.dataset.state = button.dataset.layout;
    proof.querySelector('.caption').textContent = button.dataset.layout === 'after'
      ? 'Кнопку видно сразу под ценой' : 'До кнопки нужно прокрутить';
  }));

  // Both direct links and browser history must expose the requested content.
  function follow(hash) {
    const el = document.getElementById(hash.slice(1));
    if (!el) return;
    if (el.matches('details')) el.open = true;
    const i = choices.indexOf(el);
    const j = sheets.indexOf(el);
    if (i !== -1 || j !== -1) select(Math.max(i,j));
    const target = j !== -1 ? choices[j] : el.matches('details') ? el.querySelector('summary') : el;
    if (target.tabIndex < 0) target.tabIndex = -1;
    target.focus({preventScroll:true});
    const destination = i !== -1 || j !== -1 ? (narrow.matches ? target : list) : el;
    destination.scrollIntoView({block:'start'});
  }
  window.addEventListener('hashchange', () => follow(location.hash));
  document.addEventListener('click', event => {
    const a = event.target.closest('a[href^="#"]');
    if (!a || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (a.hash && a.hash === location.hash) {
      event.preventDefault();
      follow(a.hash);
    }
  });
  if (location.hash) follow(location.hash);
})();

;(() => {
  const viewer = document.querySelector('.doc-viewer');
  if (!viewer || typeof viewer.showModal !== 'function') return;
  const scans = [...document.querySelectorAll('#certificate-list a[data-su-qualification-index]')];
  const letter = document.querySelector('[data-su-references-open]');
  const stage = viewer.querySelector('.doc-stage');
  const status = viewer.querySelector('.doc-status');
  const heading = viewer.querySelector('#doc-view-title');
  const count = viewer.querySelector('.doc-counter');
  const zoom = viewer.querySelector('.doc-zoom');
  const prev = viewer.querySelector('.doc-prev');
  const next = viewer.querySelector('.doc-next');
  const close = viewer.querySelector('.doc-close');
  const original = viewer.querySelector('.doc-original');
  let current = null;
  let opener = null;
  let activeImage = null;

  function setZoom(large) {
    stage.classList.toggle('doc-enlarged', large);
    zoom.textContent = large ? 'Сбросить' : 'Увеличить';
    stage.scrollTop = stage.scrollLeft = 0;
  }

  function show(scan) {
    current = scan;
    const isLetter = scan === letter;
    prev.hidden = next.hidden = isLetter;
    count.textContent = isLetter ? 'Письмо' : (scans.indexOf(scan) + 1) + ' / ' + scans.length;
    heading.textContent = isLetter ? letter.querySelector('img').alt : scan.textContent.trim();
    original.href = scan.href;
    setZoom(false);
    zoom.disabled = true;
    stage.querySelector('img')?.remove();
    status.textContent = 'Загружаю документ…';

    const image = new Image();
    activeImage = image;
    image.alt = heading.textContent;
    image.onload = () => {
      if (activeImage !== image) return;
      status.textContent = '';
      stage.append(image);
      zoom.disabled = false;
    };
    image.onerror = () => {
      if (activeImage !== image) return;
      status.textContent = 'Не удалось загрузить документ. Попробуйте открыть оригинал.';
    };
    image.src = scan.href;
  }

  document.querySelectorAll('[data-su-references-open], [data-su-qualification-index]').forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const scan = link === letter ? letter : scans[Number(link.dataset.suQualificationIndex)];
      if (!scan || scan.href !== link.href) return;
      event.preventDefault();
      opener = link;
      show(scan);
      viewer.showModal();
      document.documentElement.classList.add('doc-locked');
      close.focus({preventScroll: true});
    });
  });

  function turn(step) {
    if (current === letter) return;
    if (document.activeElement === zoom) stage.focus({preventScroll: true});
    show(scans[(scans.indexOf(current) + step + scans.length) % scans.length]);
  }

  prev.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
  zoom.addEventListener('click', () => {
    const large = !stage.classList.contains('doc-enlarged');
    setZoom(large);
    if (large) stage.focus({preventScroll: true});
  });
  close.addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const bounds = viewer.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) viewer.close();
  });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'Tab') {
      const items = [...viewer.querySelectorAll('button:enabled, a[href], [tabindex="0"]')].filter(el => !el.hidden);
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    } else if (current !== letter && !stage.classList.contains('doc-enlarged') &&
               !event.altKey && !event.ctrlKey && !event.metaKey &&
               (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      turn(event.key === 'ArrowLeft' ? -1 : 1);
    }
    // Escape closes a native modal; arrow keys pan an enlarged scan.
  });
  viewer.addEventListener('close', () => {
    if (viewer.open) return;
    activeImage = null;
    stage.querySelector('img')?.remove();
    document.documentElement.classList.remove('doc-locked');
    opener?.focus({preventScroll: true});
    opener = null;
  });
})();
