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
  const flow = 'cubic-bezier(.36,.03,.24,1)';
  function show(scope, node, duration, pause = .80) {
    scope.animate(node, [{ opacity: 0 }, { opacity: 1, offset: .08 },
      { opacity: 1, offset: pause }, { opacity: 0 }], { duration });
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

  const design = card('design');
  if (design) motion.add({
    id: 'ruler', label: 'Слишком ровно', target: design, duration: 3700,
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
        const { a, b } = new DOMMatrixReadOnly(getComputedStyle(design).transform);
        const angle = Math.atan2(b, a) * 180 / Math.PI;
        // Only rotate the three visible pieces. The hit area keeps its original position.
        design.querySelectorAll('.su-services-v2__sheet, .su-services-v2__icon, h2').forEach(el => {
          const origin = (design.clientWidth / 2 - el.offsetLeft) + 'px ' +
            (design.clientHeight / 2 - el.offsetTop) + 'px';
          const rest = getComputedStyle(el).transform;
          const frame = (offset, deg) => ({ offset, transformOrigin: origin,
            transform: 'rotate(' + deg + 'deg) ' + (rest === 'none' ? '' : rest), easing: flow });
          scope.animate(el, [frame(0, 0), frame(.24, -angle), frame(.63, -angle),
            frame(.83, 3.1), frame(.93, -.8), frame(1, 0)], { delay: 500, duration: 1510 });
        });
        scope.animate(strip, [
          { transform: 'translate(-11%,9%) rotate(-12deg)', opacity: 0, easing: flow },
          { transform: 'translate(0,7%) rotate(-' + angle + 'deg)', opacity: 1, offset: .30, easing: flow },
          { transform: 'rotate(-' + angle + 'deg)', opacity: 1, offset: .53 },
          { transform: 'rotate(-' + angle + 'deg)', opacity: 1, offset: .73, easing: 'ease-in' },
          { transform: 'translate(-13%,10%) rotate(-12deg)', opacity: 0 }
        ], { duration: 1560 });
        scope.animate(tape, [
          { transform: 'translate(-13%,-95%) rotate(42deg) scale(1.54)', opacity: 0 },
          { transform: 'rotate(27deg) scale(.96)', opacity: 1, offset: .14 },
          { transform: 'rotate(27deg)', opacity: 1, offset: .20 },
          { transform: 'rotate(27deg)', opacity: 1, offset: .76 },
          { transform: 'rotate(27deg)', opacity: 0 }
        ], { delay: 1880, duration: 1690 });
        show(scope, note, 3560, .88);
        draw(scope, note.querySelector('path'), 2070, 260);
        write(scope, note.querySelector('text'), 2190, 530);
      };
    }
  });

  const analytics = card('analytics');
  if (analytics) motion.add({
    id: 'graph', label: 'А заявки?', target: analytics, duration: 3450,
    setup() {
      const chart = svg(analytics, `
        <path d="M100 60l17 -7 17 10 29 -15 12 7 28 -12 7 6 24 -9"/>
        <path class="um-warm" stroke-width="3.5" d="M234 40c7 -17 32 -9 24 6 -4 7 -14 6 -13 16"/>
        <circle class="um-warm" cx="245" cy="71" r="1.45" fill="currentColor"/>
        <text transform="translate(134 148) rotate(-4)">А заявки?</text>
        <path class="um-warm" stroke-width="2" d="M132 159q46 -10 103 -8l-33 4"/>`);
      return scope => {
        show(scope, chart, 3310, .86);
        const [rise, hook, underline] = chart.querySelectorAll('path');
        draw(scope, rise, 50, 870);
        draw(scope, hook, 935, 410);
        scope.animate(chart.querySelector('circle'), { opacity: [0, 1] }, { delay: 1430, duration: 115 });
        write(scope, chart.querySelector('text'), 1580, 475);
        draw(scope, underline, 1950, 370);
      };
    }
  });

  // Micro-stories are drawn in the existing icons' coordinate system. No replacement images.
  const sketches = {
    site: {
      art: '<path d="M47 92h15v12H47zM70 92h17m-17 7h11m-34 12h38"/><path class="um-warm" d="M89 123l-6 -19 17 10 -7 2 6 8 -4 3 -6 -8z"/>'
    },
    support: {
      art: '<path class="um-warm" d="M28 105q-8 -7 0 -18M22 112q-14 -14 -1 -31M105 91q6 8 0 17"/><path d="M111 86q8 12 -1 25"/>',
      turn: [0, -8, 6, -4, 3, 0]
    },
    seo: {
      art: '<path class="um-warm" d="M68 85l9 -8v21m-8 0h16"/><path d="M58 67q8 -5 16 -5"/>',
      shift: ['0 0', '-12% 9%', '11% 1%', '0 0']
    },
    content: {
      art: '<path class="um-sketched" d="M53 124h17"/><path class="um-warm" d="M72 126l1 -8 16 -15 5 5 -16 16zM73 118l5 5M85 107l5 5"/>'
    },
    ads: {
      art: '<path d="M107 74l7 -6m-5 20 8 -2m-11 13 7 5"/><path class="um-warm" d="M88 46q7 13 16 11 -14 5 -10 15 -7 -12 -15 -10 13 -7 9 -16Z"/>',
      turn: [0, -12, 4, -7, 0]
    },
    crm: {
      art: '<path d="M43 74l2 -6 58 6 -2 31"/><path class="um-warm" d="M48 64l2 -5 58 10 -3 32"/>',
      shift: ['0 0', '-3% 12%', '-3% 12%', '0 0']
    },
    integrations: {
      art: '<path class="um-warm" d="M43 149v-18h20v-6c-3 -8 10 -11 8 0v6h16v16"/><path d="M25 67l7 8m5 -12 2 9m-19 6 8 3"/>',
      shift: ['0 0', '8% -7%', '0 0', '0 0']
    },
    email: {
      art: '<path d="M65 72C43 46 83 36 83 50S37 39 102 32" stroke-width="1.75"/><path class="um-warm" d="M99 24l34 4 -24 19 1 -11zM110 36l23 -8"/>',
      turn: [0, -8, 6, 0]
    },
    reports: {
      art: '<path class="um-warm" d="M79 88V59c17 0 29 13 29 29Z"/><path d="M105 58l5 -6m3 17 7 -3"/>',
      wedge: true
    }
  };
  const envelope = card('email');
  if (envelope) motion.add({
    id: 'eggs', label: 'Секреты записок', target: envelope, duration: 1430,
    setup() {
      const designs = new Map();
      const dialog = document.querySelector('.paper-dialog');
      let lastTouch;
      let timer;
      function hover(node) {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (!dialog?.open) motion.play('eggs', node);
        }, 155);
      }
      for (const [service, sketch] of Object.entries(sketches)) {
        const node = card(service);
        if (!node) continue;
        designs.set(node, { ...sketch, icon: node.querySelector('.su-services-v2__icon'),
          layer: svg(node, sketch.art) });
        node.addEventListener('pointerenter', event => {
          if (event.pointerType === 'mouse') hover(node);
        });
        node.addEventListener('pointerleave', () => clearTimeout(timer));
        node.addEventListener('focusin', event => {
          if (event.target.matches(':focus-visible')) hover(node);
        });
        node.addEventListener('focusout', () => clearTimeout(timer));
        node.addEventListener('pointerdown', event => {
          clearTimeout(timer);
          lastTouch = event.pointerType === 'touch' ? node : null;
        });
      }
      // A touch opens the description immediately; play the detail on the way back.
      dialog?.addEventListener('close', () => {
        if (lastTouch && lastTouch.contains(document.activeElement)) hover(lastTouch);
        lastTouch = null;
      });
      return (scope, node) => {
        const { layer, icon, turn, shift, wedge } = designs.get(node) || designs.get(envelope);
        show(scope, layer, 1340, .74);
        layer.querySelectorAll('path').forEach((path, i) => draw(scope, path, i * 375 + 95, 460));
        if (wedge) {
          const sector = 'polygon(0 0, 53% 0, 53% 49%, 100% 49%, 100% 100%, 0 100%)';
          scope.animate(icon, { clipPath: [sector, sector] }, { duration: 980, delay: 110, fill: 'none' });
        }
        if (turn) scope.animate(icon, { rotate: turn.map(t => t + 'deg') }, { duration: 710, easing: 'ease-in-out' });
        if (shift) scope.animate(icon, { translate: shift }, { duration: 680, easing: 'ease-in-out' });
      };
    }
  });
})();
