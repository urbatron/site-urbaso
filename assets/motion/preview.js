// Панель только для согласования. Не подключать на главной.
(() => {
  const motion = window.UrbaMotion;
  if (!motion || !window.URBA_MOTION?.enabled) return;
  const order = ['logo','tape','ruler','graph','eggs','direct','crm','clip','coffee','price'];
  const bar = document.createElement('aside');
  bar.className = 'um-review';
  bar.setAttribute('aria-label', 'Просмотр сцен');
  bar.innerHTML = `
    <button class="um-open" aria-expanded="false" aria-controls="um-choices">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <circle cx="12" cy="12" r="10"/><path d="M10 8l6 4-6 4z" fill="currentColor"/>
      </svg>Сцены
    </button>
    <div id="um-choices" hidden>
      <p>Выбрать сцену</p>
      <div class="um-menu"></div>
      <button class="um-pause"></button>
      <div class="um-notice" hidden>Анимации отключены в настройках движения</div>
    </div>`;
  document.body.append(bar);
  const panel = bar.querySelector('#um-choices'), trigger = bar.querySelector('.um-open');
  const menu = panel.querySelector('.um-menu'), pause = bar.querySelector('.um-pause');
  let paused = false, focusTimer;
  const toggle = open => {
    clearTimeout(focusTimer);
    panel.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    motion.choose(open);
  };
  function render() {
    pause.textContent = paused ? 'Включить показ' : 'Поставить на паузу';
    pause.hidden = menu.hidden = !motion.enabled();
    bar.querySelector('.um-notice').hidden = motion.enabled();
  }
  const names = {
    logo:'Макет сайта', tape:'Скотч', ruler:'Дизайн', graph:'Аналитика',
    eggs:'Карточка услуги', direct:'Яндекс Директ', crm:'Документы',
    clip:'Отдел продаж', coffee:'Отчёты', price:'До и после'
  };
  function jump(item, target, variant) {
    toggle(false);
    trigger.focus({preventScroll:true});
    motion.choose(true);
    if (item.tab) document.querySelector('.atelier-tabs [aria-controls="' + item.tab + '"]').click();
    target.scrollIntoView({block:'center', behavior:'instant', inline:'nearest'});
    focusTimer = setTimeout(() => {
      motion.choose(false);
      if (paused) { paused = false; motion.pause(false); render(); }
      motion.play(item.id, target, true, variant);
    }, 240);
  }

  for (const id of order) {
    const item = motion.items.get(id);
    if (!item) continue;
    const row = document.createElement('div');
    row.className = 'um-row';
    row.setAttribute('role','group');
    row.setAttribute('aria-label', names[id]);
    let target = item.target;
    if (item.targets.length > 1) {
      const select = document.createElement('select');
      select.setAttribute('aria-label', names[id]);
      item.targets.forEach((card, i) => select.add(new Option(card.querySelector('h2').textContent.trim(), i)));
      target = item.targets[0];
      select.onchange = () => { target = item.targets[select.selectedIndex]; };
      row.append(select);
    } else {
      const label = document.createElement('span');
      label.textContent = names[id];
      row.append(label);
    }
    item.variants.forEach((title,i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = i + 1;
      button.title = title;
      button.setAttribute('aria-label', (i+1) + '. ' + title);
      button.onclick = () => jump(item, target, i);
      row.append(button);
    });
    menu.append(row);
  }
  trigger.onclick = () => toggle(panel.hidden);
  pause.onclick = () => {
    motion.pause(paused = !paused);
    render();
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !panel.hidden) { toggle(false); trigger.focus({preventScroll:true}); }
  });
  for (const event of ['pointerdown', 'focusin']) document.addEventListener(event, e => {
    if (!panel.hidden && !bar.contains(e.target)) toggle(false);
  });
  document.addEventListener('urbamotion:change', render);
  render();
})();
