(() => {
  'use strict';
  const config = window.URBA_MOTION;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 767px)');
  const items = new Map(), seen = new Set(), visible = new Set();
  const supported = 'animate' in Element.prototype && 'IntersectionObserver' in window;
  let active, timer, paused = false, choosing = false;
  const enabled = () => supported && config?.enabled && !reduced.matches && (!narrow.matches || config.mobile);
  const canPlay = () => enabled() && !document.hidden && !paused && !choosing && !document.querySelector('dialog[open]');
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
    const item = items.get(id);
    if (!canPlay() || !item || !item.target.getClientRects().length) return;
    if (!replay && active?.replay) return;
    if (item.ready && !item.ready()) return;
    stop();
    seen.add(id);
    const track = active = { item, replay, effects: [], jobs: [], undo: [] };
    const scope = {
      animate(el, frames, options) {
        const fx = el.animate(frames, {fill: 'both', ...options});
        track.effects.push(fx);
        return fx;
      },
      after(delay, fn) {
        track.jobs.push(setTimeout(() => { if (active === track) fn(); }, delay));
      },
      cleanup(fn) { track.undo.push(fn); }
    };
    // Tie cleanup to the animation clock: a delayed first paint must not
    // cut the ending short. Cancelling a scene also cancels this timer.
    const clock = scope.animate(item.target, [], {duration:item.duration});
    clock.onfinish = () => {
      if (active !== track) return;
      stop();
      schedule();
    };
    build(item)(scope, node);
  }

  // Достаточно времени на чтение; никогда не играем два сюжета одновременно.
  function schedule() {
    clearTimeout(timer);
    if (!canPlay() || !config.automatic || active) return;
    const next = [...items.values()].find(s => !seen.has(s.id) && visible.has(s.target) && (!s.ready || s.ready()));
    if (next) timer = setTimeout(() => play(next.id), next.delay ?? 380);
  }
  const observer = supported && new IntersectionObserver(entries => {
    for (const {target, intersectionRatio: ratio} of entries) {
      if (ratio >= .46) visible.add(target);
      else visible.delete(target);
      if (ratio < .04 && active?.item.target === target && active.item.id !== 'eggs') stop();
    }
    schedule();
  }, {threshold: [0, .04, .46]});
  function sync() {
    stop();
    if (enabled()) for (const item of items.values()) build(item);
    document.dispatchEvent(new Event('urbamotion:change'));
    schedule();
  }
  [reduced, narrow].forEach(q => q.addEventListener('change', sync));
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : schedule());
  document.addEventListener('close', schedule, true);
  document.addEventListener('toggle', e => { if (e.target.matches?.('dialog[open]')) stop(); }, true);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', schedule);
  window.UrbaMotion = {
    add(item) {
      if (!item.target || !config?.scenes[item.id]) return;
      items.set(item.id, item);
      if (enabled()) build(item);
      if (observer) observer.observe(item.target);
    },
    play, enabled, items, schedule,
    cancel(id) { if (active?.item.id === id) stop(); },
    pause(flag) { paused = flag; stop(); schedule(); },
    choose(flag) { choosing = flag; stop(); schedule(); }
  };
})();
