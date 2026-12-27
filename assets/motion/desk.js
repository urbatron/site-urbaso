(() => {
  'use strict';
  const motion = window.UrbaMotion;
  const grid = document.querySelector('#services .su-services-v2__grid');
  if (!motion || !grid) return;
  const card = name => grid.querySelector('[data-sheet="service-' + name + '"]')?.closest('article');
  const svg = (node, content, cls = 'um-ink') => {
    const layer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    layer.setAttribute('class', cls);
    layer.setAttribute('viewBox', '0 0 300 193.55');
    layer.setAttribute('aria-hidden', 'true');
    layer.setAttribute('focusable', 'false');
    layer.innerHTML = content;
    node.append(layer);
    return layer;
  };
  const flow = 'cubic-bezier(.38,0,.32,1)';
  function show(scope, node, duration, pause = .80) {
    scope.animate(node, [{ opacity: 0 }, { opacity: 1, offset: .08 },
      { opacity: 1, offset: pause, easing:'ease-in-out' }, { opacity: 0 }], { duration });
  }
  function draw(scope, path, delay, duration) {
    const length = path.getTotalLength() + 1;
    scope.animate(path, {
      strokeDasharray: [length + 'px', length + 'px'],
      strokeDashoffset: [length + 'px', '0px'],
      opacity: [0, 1, 1, 1, 1, 1]
    }, { delay, duration, easing: flow });
  }
  function write(scope, text, delay, duration) {
    scope.animate(text, { clipPath: ['inset(-50% 101% -50% -10%)', 'inset(-50% -10% -50% -10%)'] },
      { delay, duration, easing: 'ease-out' });
  }
  // Keep the original headings and button hit areas in place between takes.
  function slip(scope, node, content, duration) {
    const layer = svg(node, content);
    scope.cleanup(() => layer.remove());
    show(scope, layer, duration, .88);
    return layer;
  }
  function nudge(scope, heading, frames, delay, duration) {
    scope.animate(heading, frames.map(([offset, translate]) => ({offset, translate, easing:flow})),
      {delay, duration});
  }

  const design = card('design');
  if (design) motion.add({
    id: 'ruler', label: 'Слишком ровно', target: design, duration: 3700,
    variants: ['Слишком ровно', 'Чуть левее', 'Добавим огня?'],
    setup() {
      const strip = svg(design, `
        <defs>
          <linearGradient id="um-maple" x1="0" x2="0" y1="0" y2="1">
            <stop stop-color="#dfad68"/><stop offset=".23" stop-color="#f8d699"/>
            <stop offset=".28" stop-color="#fbe0ad"/><stop offset=".31" stop-color="#eac082"/>
            <stop offset=".85" stop-color="#f2d394"/><stop offset="1" stop-color="#dbab63"/>
          </linearGradient>
          <mask id="um-hole">
            <rect x="7" y="156" width="286" height="35" fill="white"/>
            <circle cx="274" cy="174" r="5" fill="black"/>
          </mask>
        </defs>
        <g mask="url(#um-hole)">
          <rect x="9" y="158" width="282" height="31" rx="1.5" fill="url(#um-maple)" stroke="#ae783c" stroke-width=".5"/>
          <path d="M10 183q53 -1 147 1t132 -1M10 186q83 0 108 -1t173 0" fill="none" stroke="#975514" stroke-width=".56" opacity=".34"/>
          <circle cx="274" cy="174" r="5.6" fill="none" stroke="#bb874b"/>
          ${Array.from({ length: 101 }, (_, i) => {
            const x = 20 + i * 2.4;
            return '<path stroke="#45301a" stroke-width=".7" d="M' + x + ' 158v' + (i % 10 === 0 ? 10 : i % 5 === 0 ? 7 : 4) + '"/>' +
              (i % 10 === 0 ? '<text x="' + x + '" y="177">' + i / 10 + '</text>' : '');
          }).join('')}
        </g>`, 'um-wood');
      const note = svg(design, `
        <text transform="translate(149 151) rotate(-5)">Так лучше</text>
        <path stroke-width="1.9" d="M143 152Q127 171 99 161m8 -3 -9 3 6 7"/>`);
      const tape = document.createElement('span');
      tape.className = 'um-stamp';
      tape.setAttribute('aria-hidden', 'true');
      design.append(tape);
      return scope => {
        const title = design.querySelector('h2');
        if (scope.variant === 1) {
          const edit = slip(scope, design, `
            <text class="um-caption" x="125" y="52">Чуть левее…</text>
            <path d="M192 64q-29 3-81 1l9-7m-9 7 9 6"/>
            <path class="um-warm" d="M119 118q27 3 81 0l-8-6m8 6-8 7"/>
            <text class="um-caption" x="102" y="151">Нет, как было!</text>`, 3570);
          const [left, right] = edit.querySelectorAll('path');
          const [ask, answer] = edit.querySelectorAll('text');
          write(scope, ask, 30, 530);
          draw(scope, left, 420, 390);
          nudge(scope, title, [[0,'0 0'], [.32,'-11% 0'], [.7,'-11% 0'], [1,'0 0']], 650, 2000);
          write(scope, answer, 1440, 560);
          draw(scope, right, 1880, 370);
          return;
        }
        if (scope.variant === 2) {
          const edit = slip(scope, design, `
            <text class="um-caption" x="118" y="54">Добавим огня?</text>
            <path class="um-warm" d="M39 128q-18-7-10-25l6 9q0-12 9-27-1 15 9 23 9 13-7 20 6-10-4-16-7 10-3 16Z"/>
            <path d="M248 125v-31q0-13 9-13t9 13v31zm1-24h16m-16 8h16m-8-28v-8l13 3m-12-3-7-4m6 11q-15-9-20 9l-3 6m-2-1 7 4-5 8-9-5z"/>
            <text class="um-caption" x="48" y="156">Где огнетушитель?</text>`, 3570);
          const [ask, answer] = edit.querySelectorAll('text');
          const [fire, can] = edit.querySelectorAll('path');
          write(scope, ask, 50, 550);
          nudge(scope, design.querySelector('.su-services-v2__icon'),
            [[0,'0 0'], [.42,'17% -8%'], [.76,'17% -8%'], [1,'0 0']], 370, 2690);
          draw(scope, fire, 650, 540);
          nudge(scope, fire, [[0,'0 0'], [.35,'2px -5px'], [.72,'-2px -3px'], [1,'0 0']], 950, 1570);
          write(scope, answer, 1440, 580);
          draw(scope, can, 1890, 640);
          return;
        }
        const { a, b } = new DOMMatrixReadOnly(getComputedStyle(design).transform);
        const angle = Math.atan2(b, a) * 180 / Math.PI;
        // Only rotate the three visible pieces. The hit area keeps its original position.
        design.querySelectorAll('.su-services-v2__sheet, .su-services-v2__icon, h2').forEach(el => {
          const origin = (design.clientWidth / 2 - el.offsetLeft) + 'px ' +
            (design.clientHeight / 2 - el.offsetTop) + 'px';
          const rest = getComputedStyle(el).transform;
          const frame = (offset, deg) => ({ offset, transformOrigin: origin,
            transform: 'rotate(' + deg + 'deg) ' + (rest === 'none' ? '' : rest), easing: flow });
          scope.animate(el, [frame(0, 0), frame(.26, -angle), frame(.69, -angle),
            frame(.91, 1.4), frame(1, 0)], { delay: 390, duration: 1700 });
        });
        scope.animate(strip, [
          { transform: 'translate(-11%,9%) rotate(-12deg)', opacity: 0, easing: flow },
          { transform: 'translate(0,7%) rotate(-' + angle + 'deg)', opacity: 1, offset: .30, easing: flow },
          { transform: 'rotate(-' + angle + 'deg)', opacity: 1, offset: .53 },
          { transform: 'rotate(-' + angle + 'deg)', opacity: 1, offset: .70, easing: flow },
          { transform: 'translate(-13%,10%) rotate(-12deg)', opacity: 0 }
        ], { duration: 1560 });
        scope.animate(tape, [
          { transform: 'translate(-6%,-53%) rotate(34deg) scale(1.25)', opacity: 0, easing: flow },
          { transform: 'rotate(27deg)', opacity: 1, offset: .21 },
          { transform: 'rotate(27deg)', opacity: 1, offset: .76 },
          { transform: 'rotate(27deg)', opacity: 0 }
        ], { delay: 1900, duration: 1670 });
        show(scope, note, 3570, .88);
        draw(scope, note.querySelector('path'), 2070, 260);
        write(scope, note.querySelector('text'), 2190, 530);
      };
    }
  });

  const analytics = card('analytics');
  if (analytics) motion.add({
    id: 'graph', label: 'А заявки?', target: analytics, duration: 3450,
    variants: ['А заявки?', 'Продажи удвоились', 'Ночной трафик'],
    setup() {
      const chart = svg(analytics, `
        <path d="M112 63l12 -8 10 5 12 -13 7 6 12 -14m-10 0 10 0 0 10"/>
        <text class="um-clicks" x="177" y="58">Клики растут!</text>
        <text transform="translate(126 151) rotate(-3)">А заявки?</text>
        <path class="um-warm" stroke-width="2" d="M124 162q45 -8 104 -6l-34 4"/>`);
      return scope => {
        if (scope.variant === 1) {
          const double = slip(scope, analytics, `
            <text class="um-caption" x="119" y="60">Продажи ×2!</text>
            <path class="um-warm" d="M238 65v-12h11v12zm18 0v-24h11v24z"/>
            <text class="um-caption" x="71" y="159">Была одна. Стало две</text>`, 3390);
          const [claim, detail] = double.querySelectorAll('text');
          write(scope, claim, 60, 570);
          draw(scope, double.querySelector('path'), 460, 750);
          write(scope, detail, 1450, 760);
          return;
        }
        if (scope.variant === 2) {
          const visits = slip(scope, analytics, `
            <path d="M111 62l18-1 13-27 6 25 14-4 9 5"/>
            <text class="um-clicks" x="179" y="57">Пик в 03:00</text>
            <text class="um-caption" x="97" y="151">Кот сел на Enter</text>
            <path class="um-warm" transform="translate(4 10)" d="M70 154q-12 1-7-10 9-12 15 1 4 9-8 9Z
              M56 142l-2-5m9-3-1-6m11 5 1-5m7 11 3-4"/>`, 3390);
          const [line, paw] = visits.querySelectorAll('path');
          const [peak, cat] = visits.querySelectorAll('text');
          draw(scope, line, 30, 610);
          write(scope, peak, 480, 550);
          draw(scope, paw, 1270, 400);
          write(scope, cat, 1560, 620);
          return;
        }
        show(scope, chart, 3400, .86);
        const [rise, underline] = chart.querySelectorAll('path');
        const [boast, question] = chart.querySelectorAll('text');
        draw(scope, rise, 50, 610);
        write(scope, boast, 520, 510);
        // The boast and the punchline occupy separate rows, even on a narrow phone.
        write(scope, question, 1490, 530);
        draw(scope, underline, 1990, 430);
      };
    }
  });

  // Micro-stories are drawn in the existing icons' coordinate system. No replacement images.
  const sketches = {
    site: {
      aside: 'И всё на первый экран?',
      art: '<path d="M47 92h15v12H47zM70 92h17m-17 7h11m-34 12h38"/><path class="um-warm" d="M89 123l-6 -19 17 10 -7 2 6 8 -4 3 -6 -8z"/>'
    },
    support: {
      aside: 'Баг ушёл на обед',
      art: '<path class="um-warm" d="M28 105q-8 -7 0 -18M22 112q-14 -14 -1 -31M105 91q6 8 0 17"/><path d="M111 86q8 12 -1 25"/>',
      turn: [0, -5, 2, 0]
    },
    seo: {
      aside: 'В топ за час?',
      strike: true,
      art: '<path class="um-warm" d="M68 85l9 -8v21m-8 0h16"/><path d="M58 67q8 -5 16 -5"/>',
      shift: ['0 0', '-12% 9%', '11% 1%', '0 0']
    },
    content: {
      aside: 'В наше время…',
      strike: true,
      art: '<path class="um-sketched" d="M53 124h17"/><path class="um-warm" d="M72 126l1 -8 16 -15 5 5 -16 16zM73 118l5 5M85 107l5 5"/>'
    },
    ads: {
      aside: 'Тише, я уже купил!',
      art: '<path d="M107 74l7 -6m-5 20 8 -2m-11 13 7 5"/><path class="um-warm" d="M88 46q7 13 16 11 -14 5 -10 15 -7 -12 -15 -10 13 -7 9 -16Z"/>',
      turn: [0, -9, 2, 0]
    },
    crm: {
      aside: 'Excel, прости',
      art: '<path d="M43 74l2 -6 58 6 -2 31"/><path class="um-warm" d="M48 64l2 -5 58 10 -3 32"/>',
      shift: ['0 0', '-3% 12%', '-3% 12%', '0 0']
    },
    integrations: {
      aside: 'А говорили, не пара',
      art: '<path class="um-warm" d="M43 149v-18h20v-6c-3 -8 10 -11 8 0v6h16v16"/><path d="M25 67l7 8m5 -12 2 9m-19 6 8 3"/>',
      shift: ['0 0', '8% -7%', '0 0', '0 0']
    },
    email: {
      aside: 'Ой. Ответить всем?',
      art: '<path d="M65 72C43 46 83 36 83 50S37 39 102 32" stroke-width="1.75"/><path class="um-warm" d="M99 24l34 4 -24 19 1 -11zM110 36l23 -8"/>',
      turn: [0, -8, 6, 0]
    },
    reports: {
      aside: 'А кусочек мне?',
      art: '<path class="um-warm" d="M79 88V59c17 0 29 13 29 29Z"/><path d="M105 58l5 -6m3 17 7 -3"/>',
      wedge: true
    }
  };
  // Two more drawings for each paper. Stroke order is the setup, then the reveal.
  const doodle = (aside, line, accent, motion = {}) => ({
    aside, art: '<path d="' + line + '"/><path class="um-warm" d="' + accent + '"/>', ...motion
  });
  const encores = {
    site: [
      doodle('Ещё одну кнопочку…', 'M47 88h38v9H47zM47 100h38v9H47z',
        'M47 112h38v9H47zM93 112v10m-5-5h10'),
      doodle('А на утюге откроется?', 'M134 63q12-19 34-19h24l10 19zM155 45l3-10h30v9',
        'M204 49q22 1 11-13t19 0M151 68v4m11-4v4m11-4v4')
    ],
    support: [
      doodle('Вчера работало!', 'M150 31h38v32h-38zm0 9h38m-29-13v8m19-8v8',
        'M159 51l6 6 13-13', {turn:[0,5,-3,0]}),
      doodle('Я ничего не трогал', 'M140 47h56v17h-56zm9 6h2m8 0h2m8 0h2m8 0h2',
        'M184 55v-17q0-6 5-5v12q3-4 6 1 3-3 6 1 8 0 3 17h-19l-7-10q-1-6 6 1z')
    ],
    seo: [
      doodle('Ключи под ковриком', 'M135 57l10-17h50l-8 17h-52M138 60h44',
        'M189 62a6 6 0 1 0 0-1m0 1 21-4v6m-7-4v5', {shift:['0 0','10% -7%','10% -7%','0 0']}),
      doodle('Ищу себя. В поиске', 'M142 39h59q17 12 0 22h-59q-16-9 0-22Z',
        'M156 48v2m11-2v2m-11 3q5 7 11 0m18-4a5 5 0 1 0 10 0 5 5 0 0 0-10 0m9 4 5 4')
    ],
    content: [
      doodle('Воды на три абзаца', 'M116 61q-9-5 0-18 10 14 0 18M145 58q-10-6 0-23 13 19 0 23',
        'M179 65q-18-6 0-30 17 19 0 30M174 55l3 5'),
      doodle('Ещё короче? Ок', 'M127 42h74m-74 10h52m-52 10h25',
        'M179 34l36 28m-42 0 43-27', {shift:['0 0','0 6%','0 6%','0 0']})
    ],
    ads: [
      doodle('Аудитория: все люди', 'M143 50a16 16 0 1 0 32 0 16 16 0 0 0-32 0M151 50a8 8 0 1 0 16 0 8 8 0 0 0-16 0',
        'M193 65l29-30m-25 29-5 2 1-7m22-16 8-2 6-7-7 1 1-7-7 5z'),
      doodle('А теперь шёпотом', 'M128 50h78m-49-6v13m15-13v13m17-13v13',
        'M134 41h8v17h-8zM27 88l10-8m-11 25 10 5', {turn:[0,-5,3,0]})
    ],
    crm: [
      doodle('Перезвонить вчера', 'M151 51a16 16 0 1 0 32 0 16 16 0 0 0-32 0m16-9v9l-8-3',
        'M147 43q-2-12 11-11zm27-11q14-3 13 11zm-17 30-4 6m23-6 5 6'),
      doodle('Иван, это тоже вы?', 'M128 61q1-14 17-11 6 2 6 11zm6-20a6 6 0 1 0 12 0 6 6 0 0 0-12 0m24 7h15m-15 6h15',
        'M181 61q1-14 17-11 6 2 6 11zm6-20a6 6 0 1 0 12 0 6 6 0 0 0-12 0')
    ],
    integrations: [
      doodle('Сошлись по API', 'M145 65l-12-9m14-2-4-10m54 20 12-10m-14-1 6-12',
        'M171 62q-24-14-14-22 8-6 14 4 5-10 13-5 11 8-13 23Z', {turn:[0,7,-4,0]}),
      doodle('Тут был один провод', 'M111 49q15 17 34-3c22-22 42 21 15 18s39-41 31-19-24 13-5 5q16-10 36 4',
        'M107 43l9 9-7 6-9-9zm-6 2-6-6m11 1-5-6m114 19 9-9 7 8-9 9Z')
    ],
    email: [
      doodle('И снова без вложения', 'M83 76l15-18c13-14 24 2 14 11L93 89q-13 11-15-2',
        'M83 87l20-24m15 6 7 2m-13-19 5-5', {turn:[0,6,-3,0]}),
      doodle('Re: Re: Re: Обед?', 'M46 69q3-19 20-13l9 4m-9 3 9-3-7-8',
        'M88 51l-7 6 8 7m-6-7q24-2 24 15')
    ],
    reports: [
      doodle('Подросли на пиксель', 'M147 69h19v-6h16v-5h17v-5h13',
        'M196 68l24-20m-13 1 13-1-1 12'),
      doodle('Выложились на 146%', 'M45 95a24 24 0 0 1 23-26v25z',
        'M42 89l-8-10m13 1-4-12m13 4-1-10', {turn:[0,-12,6,0]})
    ]
  };
  const envelope = card('email');
  if (envelope) motion.add({
    id: 'eggs', label: 'Секреты записок', target: envelope, duration: 2320,
    variants: ['Первый дубль', 'Второй дубль', 'Третий дубль'],
    targets: Object.keys(sketches).map(card).filter(Boolean),
    setup() {
      const designs = new Map();
      const dialog = document.querySelector('.paper-dialog');
      let lastTouch;
      function hover(node) {
        if (!dialog?.open) motion.request('eggs', node);
      }
      for (const [service, sketch] of Object.entries(sketches)) {
        const node = card(service);
        if (!node) continue;
        const row = service === 'reports' || service === 'email' ? 136 : 146;
        designs.set(node, {row, icon: node.querySelector('.su-services-v2__icon'), takes:[sketch,...encores[service]]});
        node.addEventListener('pointerenter', event => {
          if (event.pointerType === 'mouse') hover(node);
        });
        node.addEventListener('pointerleave', () => motion.withdraw('eggs', node));
        node.addEventListener('focusin', event => {
          if (event.target.matches(':focus-visible')) hover(node);
        });
        node.addEventListener('focusout', () => motion.withdraw('eggs', node));
        node.addEventListener('pointerdown', event => {
          motion.withdraw('eggs', node);
          lastTouch = event.pointerType === 'touch' ? node : null;
        });
      }
      // A touch opens the description immediately; play the detail on the way back.
      dialog?.addEventListener('close', () => {
        if (lastTouch && lastTouch.contains(document.activeElement)) hover(lastTouch);
        lastTouch = null;
      });
      return (scope, node) => {
        const target = designs.has(node) ? node : envelope;
        const { row, icon, takes } = designs.get(target);
        const { art, aside, strike, turn, shift, wedge } = takes[scope.variant || 0];
        const layer = slip(scope, target, art +
          '<text class="um-aside" x="170" y="' + row + '">' + aside + '</text>' +
          (strike ? '<path class="um-warm" d="M108 143l119 -7"/>' : ''), 2250);
        layer.querySelectorAll('path').forEach((path, i) => draw(scope, path, i === 2 ? 1320 : i * 325 + 60, 400));
        write(scope, layer.querySelector('text'), 610, 470);
        if (wedge) {
          const sector = 'polygon(0 0, 53% 0, 53% 49%, 100% 49%, 100% 100%, 0 100%)';
          scope.animate(icon, { clipPath: [sector, sector] }, { duration: 1750, delay: 110, fill: 'none' });
        }
        if (turn) scope.animate(icon, turn.map(t => ({rotate:t + 'deg', easing:flow})), { duration: 860 });
        if (shift) scope.animate(icon, shift.map(translate => ({translate, easing:flow})), { duration: 920 });
      };
    }
  });
})();
