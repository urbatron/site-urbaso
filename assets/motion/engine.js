(() => {
  'use strict';
  const config = window.URBA_MOTION;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(min-width: 768px) and (hover: hover) and (pointer: fine)');
  const control = document.querySelector('.um-toggle');
  const preference = 'urbaso:motion-off';
  let muted = false;
  try { muted = localStorage.getItem(preference) === '1'; } catch {}
  const items = new Map(), next = new WeakMap(), rounds = new Map();
  const supported = 'animate' in Element.prototype && 'IntersectionObserver' in window;
  const quietMs = Math.max(450, Number(config?.waitMs) || 1350);
  const gap = Math.max(1000, Number(config?.pauseMs) || 3200);
  const stretch = 1 / Math.max(.15, Number(config?.speed) || .5);
  let active, timer, requested, touching = false, paused = false, choosing = false;
  let lastGroup, resumeAt = 0;
  const groupOf = id => ['logo','tape'].includes(id) ? 'hero'
    : ['eggs','ruler','graph'].includes(id) ? 'services' : id;
  const available = () => supported && config?.enabled && !reduced.matches && (desktop.matches || config.mobile);
  const enabled = () => available() && !muted;
  const allowed = () => enabled() && !document.hidden && !paused && !choosing && !touching && !document.querySelector('dialog[open]');
  const build = item => item.run ||= item.setup();

  function stop() {
    clearTimeout(timer);
    if (!active) return;
    const { effects, jobs, undo } = active;
    active = null;
    for (const id of jobs) clearTimeout(id);
    for (const fx of effects) fx.cancel();
    for (const fn of undo.reverse()) fn();
  }

  function play(id, node, replay = false, pick, advance) {
    const item = items.get(id), target = node || item?.target;
    if (!allowed() || !item || !target.getClientRects().length || (item.ready && !item.ready())) return;
    if (active && !replay) return;
    stop();
    requested = null;
    const variant = pick ?? next.get(target) ?? 0;
    const duration = Array.isArray(item.duration) ? item.duration[variant] : item.duration;
    const track = active = { item, target, effects: [], jobs: [], undo: [] };
    const scope = {
      variant,
      animate(el, frames, options) {
        const {duration, delay = 0, ...rest} = options;
        const fx = el.animate(frames, {
          fill: 'both', ...rest, duration: duration * stretch, delay: delay * stretch
        });
        track.effects.push(fx);
        return fx;
      },
      after(delay, fn) {
        track.jobs.push(setTimeout(() => { if (active === track) fn(); }, delay * stretch));
      },
      cleanup(fn) { track.undo.push(fn); }
    };
    // Mark only a complete viewing. Scrolling past a scene must not use it up.
    const clock = scope.animate(target, [], {duration});
    clock.onfinish = () => {
      if (active !== track) return;
      if (score(target) >= 0) {
        next.set(target, (variant + 1) % item.variants.length);
        lastGroup = groupOf(id);
        resumeAt = performance.now() + gap;
        if (advance) advance();
      }
      stop();
      schedule();
    };
    build(item)(scope, target);
  }

  // Sample geometry only at rest. In a row of cards prefer the one closest
  // to the centre, not whichever crossed an intersection threshold first.
  function score(node) {
    const {top, bottom, height, left, right, width} = node.getBoundingClientRect();
    const h = Math.min(innerHeight, height), w = Math.min(innerWidth, width);
    if (!w || !h) return -1;
    const visibleY = Math.min(innerHeight,bottom) - Math.max(0,top);
    const visibleX = Math.min(innerWidth,right) - Math.max(0,left);
    if (visibleY < h * .72 || visibleX < w * .6) return -1;
    return 2 - Math.abs((top+bottom)/2 - innerHeight/2)/innerHeight
      - Math.abs((left+right)/2 - innerWidth/2)/innerWidth * .12;
  }

  function startAtRest() {
    if (!allowed() || active) return;
    const visible = [];
    for (const item of items.values()) {
      if (item.ready && !item.ready()) continue;
      for (const node of item.targets) {
        const weight = score(node);
        if (weight >= 0) visible.push({item,node,weight,group:groupOf(item.id)});
      }
    }
    const wanted = requested && visible.find(v => v.node === requested.node && v.item.id === requested.id);
    if (!wanted && !config.automatic) return;
    const best = wanted || visible.reduce((a,b) => !a || a.weight < b.weight ? b : a, null);
    if (!best) return;
    const group = best.group;
    const remaining = resumeAt - performance.now();
    if (group === lastGroup && remaining > 0) {
      timer = setTimeout(startAtRest, Math.ceil(remaining));
      return;
    }
    if (wanted) return play(wanted.item.id, wanted.node);

    // Share a single turn between nearby props. On the first screen this
    // alternates paper and tape for a full round of three + two sketches.
    const peers = visible.filter(v => v.group === group);
    if (group === 'services') {
      const focused = peers.find(v => v.node.matches(':focus-within') ||
        (matchMedia('(hover:hover)').matches && v.node.matches(':hover')));
      if (focused) return play(focused.item.id, focused.node);
      peers.sort((a,b) => b.weight - a.weight);
      peers.splice(3);
    }
    const round = rounds.get(group);
    const same = round && peers.length === round.nodes.length && peers.every((v,i) => v.node === round.nodes[i]);
    const queue = [];
    for (let i=0; peers.some(p => i < p.item.variants.length); i++) {
      for (const p of peers) if (i < p.item.variants.length) queue.push(p);
    }
    const turn = same ? round.turn % queue.length : 0;
    const slot = queue[turn];
    play(slot.item.id, slot.node, false, undefined, () => {
      rounds.set(group, {nodes:peers.map(v => v.node), turn:turn + 1});
    });
  }

  // Scroll events only reset a cheap timer. No layout reads per frame.
  function schedule() {
    clearTimeout(timer);
    if (enabled() && !active && !paused && !choosing && !touching && !document.hidden)
      timer = setTimeout(startAtRest, quietMs);
  }
  function moved() {
    requested = null;
    schedule();
  }
  function request(id, node) {
    if (!allowed() || !items.has(id)) return;
    requested = {id, node};
    schedule();
  }
  function withdraw(id, node) {
    if (requested?.id === id && requested.node === node) requested = null;
  }

  const observer = supported && new IntersectionObserver(entries => {
    for (const {target, intersectionRatio: ratio} of entries) {
      if (active?.target === target && ratio < .35 && score(target) < 0) stop();
    }
    schedule();
  }, {threshold:[0, .35, .72]});
  // The template is inert until motion is wanted. Install the styles before
  // adding any decorative DOM, even on a cold cache.
  async function loadScenes() {
    const template = document.getElementById('um-scenes');
    if (!template) return;
    const files = template.content;
    template.remove();
    const styles = [...files.querySelectorAll('link')].map(link => new Promise(resolve => {
      link.onload = () => resolve(true);
      link.onerror = () => resolve(false);
      document.head.append(link);
    }));
    if (!(await Promise.all(styles)).every(Boolean)) return;
    for (const entry of files.querySelectorAll('script')) {
      const script = document.createElement('script');
      script.async = false;
      script.src = entry.getAttribute('src');
      document.head.append(script);
    }
  }
  function sync() {
    stop();
    document.documentElement.classList.toggle('um-enabled', enabled());
    if (control) {
      control.hidden = !available() || !desktop.matches;
      control.querySelector('span').textContent = muted ? 'Включить анимацию' : 'Отключить анимацию';
    }
    if (observer) observer.disconnect();
    if (enabled()) {
      loadScenes();
      for (const item of items.values()) {
        build(item);
        for (const target of item.targets) observer.observe(target);
      }
    }
    document.dispatchEvent(new Event('urbamotion:change'));
    moved();
  }
  control?.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(preference, muted ? '1' : '0'); } catch {}
    sync();
  });
  window.addEventListener('storage', event => {
    if (event.key !== preference && event.key !== null) return;
    muted = event.newValue === '1';
    sync();
  });
  [reduced, desktop].forEach(q => q.addEventListener('change', sync));
  window.addEventListener('scroll', moved, {passive:true});
  window.addEventListener('resize', moved, {passive:true});
  for (const type of ['touchstart','touchend','touchcancel']) {
    window.addEventListener(type, ev => {
      touching = ev.touches.length > 0;
      schedule();
    }, {passive:true});
  }
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : moved());
  document.addEventListener('close', schedule, true);
  document.addEventListener('toggle', e => { if (e.target.matches?.('dialog[open]')) stop(); }, true);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', moved);
  window.UrbaMotion = {
    add(item) {
      if (!item.target || !config?.scenes[item.id]) return;
      item.targets ||= [item.target];
      item.variants ||= [item.label];
      items.set(item.id, item);
      if (enabled()) {
        build(item);
        for (const target of item.targets) observer.observe(target);
      }
    },
    play, enabled, items, schedule, request, withdraw,
    cancel(id) { if (active?.item.id === id) stop(); },
    pause(flag) { paused = flag; stop(); moved(); },
    choose(flag) { choosing = flag; stop(); moved(); }
  };
  sync();
})();
