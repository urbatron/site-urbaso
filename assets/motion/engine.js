(() => {
  'use strict';
  const config = window.URBA_MOTION;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 767px)');
  const items = new Map(), seen = new Set();
  const supported = 'animate' in Element.prototype && 'IntersectionObserver' in window;
  const quietMs = Math.max(450, Number(config?.waitMs) || 1350);
  const stretch = 1 / Math.max(.15, Number(config?.speed) || .5);
  let active, timer, requested, touching = false, paused = false, choosing = false;
  const enabled = () => supported && config?.enabled && !reduced.matches && (!narrow.matches || config.mobile);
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

  function play(id, node, replay = false) {
    const item = items.get(id), target = node || item?.target;
    if (!allowed() || !item || !target.getClientRects().length || (item.ready && !item.ready())) return;
    if (active && !replay) return;
    stop();
    requested = null;
    if (node && node !== item.target) observer.observe(node);
    const track = active = { item, target, effects: [], jobs: [], undo: [] };
    const scope = {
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
    const clock = scope.animate(target, [], {duration:item.duration});
    clock.onfinish = () => {
      if (active !== track) return;
      if (score(target) >= 0) seen.add(id);
      stop();
      schedule();
    };
    build(item)(scope, node);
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
    if (requested) {
      const {id, node} = requested;
      requested = null;
      if (score(node) >= 0) return play(id, node);
    }
    if (!config.automatic) return;
    let best, highest = -1;
    for (const item of items.values()) {
      if (seen.has(item.id) || (item.ready && !item.ready())) continue;
      const weight = score(item.target);
      if (weight > highest) { highest = weight; best = item; }
    }
    if (best) play(best.id);
  }

  // Scroll events only reset a cheap timer. No layout reads per frame.
  function schedule() {
    clearTimeout(timer);
    if (!active && !paused && !choosing && !touching && !document.hidden)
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
  function sync() {
    stop();
    if (enabled()) for (const item of items.values()) build(item);
    document.dispatchEvent(new Event('urbamotion:change'));
    moved();
  }
  [reduced, narrow].forEach(q => q.addEventListener('change', sync));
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
      items.set(item.id, item);
      if (enabled()) build(item);
      if (observer) observer.observe(item.target);
    },
    play, enabled, items, schedule, request, withdraw,
    cancel(id) { if (active?.item.id === id) stop(); },
    pause(flag) { paused = flag; stop(); moved(); },
    choose(flag) { choosing = flag; stop(); moved(); }
  };
})();
