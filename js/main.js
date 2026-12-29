/* Routing between the two views, rendering, announcements and start-up. */
(function () {
  'use strict';
  const FV = window.FV;
  const TOAST_MS = 3200;

  FV.view = () => (window.location.hash === '#clinician' ? 'clinician' : 'patient');

  FV.announce = (message) => {
    const live = document.getElementById('live');
    live.textContent = '';
    window.setTimeout(() => { live.textContent = message; }, 40);
  };

  let toastTimer = 0;
  FV.toast = (message) => {
    const toast = document.getElementById('toast');
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    FV.announce(message);
    toastTimer = window.setTimeout(() => { toast.hidden = true; }, TOAST_MS);
  };

  /* opts.focus: selector to focus. opts.keep: id to refocus without scrolling. opts.top: scroll to top. */
  FV.render = (opts) => {
    const o = opts || {};
    const view = FV.view();
    document.querySelectorAll('.views a').forEach((a) => {
      if (a.dataset.view === view) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.getElementById('app').innerHTML = view === 'clinician' ? FV.clinicianHTML() : FV.patientHTML();
    if (view === 'patient') FV.updateSlip();
    if (o.top) window.scrollTo(0, 0);
    if (o.keep) {
      const el = document.getElementById(o.keep);
      if (el) el.focus({ preventScroll: true });
    } else if (o.focus) {
      const el = document.querySelector(o.focus);
      if (el) el.focus({ preventScroll: Boolean(o.top) });
    }
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const action = FV.actions[el.dataset.act];
    if (action) action(el, e);
  });

  /* The skip link moves focus itself, so it never touches the hash the views route on. */
  FV.actions.skip = (el, e) => {
    e.preventDefault();
    document.getElementById('main').focus();
  };

  function start(saved) {
    FV.restore(saved);
    let shown = FV.view();
    window.addEventListener('hashchange', () => {
      if (FV.view() === shown) return;
      shown = FV.view();
      FV.set({ editing: false, errors: {} });
      FV.render({ focus: shown === 'clinician' ? '#clin-h' : '#step-h', top: true });
    });
    FV.render();
    window.requestAnimationFrame(() => document.body.classList.add('is-live'));
  }

  /* When the page is hosted as a Claude artifact, keep the session across reloads. */
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => FV.get());
  if (hot && hot.ready) hot.ready((data) => start(data || {}));
  else start((hot && hot.data) || {});
})();
