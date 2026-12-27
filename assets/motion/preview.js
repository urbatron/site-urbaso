// Панель только для согласования. Не подключать на главной.
(() => {
  const motion = window.UrbaMotion;
  if (!motion || !window.URBA_MOTION?.enabled) return;
  const order = ['portrait','tape','ruler','graph','eggs','direct','crm','clip','coffee','price'];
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
      <p>Повторить сцену</p>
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
  order.forEach((id, i) => {
    const item = motion.items.get(id);
    if (!item) return;
    const button = document.createElement('button');
    const number = document.createElement('small');
    number.textContent = String(i+1).padStart(2,'0');
    button.append(number, item.label);
    button.onclick = () => {
      toggle(false);
      trigger.focus({preventScroll:true});
      motion.choose(true);
      if (item.tab) document.querySelector('.atelier-tabs [aria-controls="' + item.tab + '"]').click();
      const align = id === 'portrait' && item.target.offsetHeight > innerHeight * .85;
      if (id === 'price') document.querySelector('.markup-switch [data-layout="after"]').click();
      item.target.scrollIntoView({block:align ? 'start' : 'center', behavior:'instant', inline:'nearest'});
      if (align) window.scrollBy({top:-90,behavior:'instant'});
      focusTimer = setTimeout(() => {
        motion.choose(false);
        if (paused) { paused = false; motion.pause(false); render(); }
        motion.play(id, null, true);
      }, 240);
    };
    menu.append(button);
  });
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
