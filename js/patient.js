/* Patient view: five short steps, then a confirmation. */
(function () {
  'use strict';
  const FV = window.FV;
  const { esc, icon } = FV;

  const TOTAL = 5;
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  /* Radios that reveal or hide fields repaint the step; selects and slots repaint only what depends on them. */
  const RERENDER_ON = ['adult', 'day', 'pay'];
  const REFRESH_ON = ['state', 'insurer', 'slot'];
  /* Errors that no longer apply once the field on the left changes. */
  const DEPENDS = { pay: ['insurer'], state: ['adult'] };

  const STEP_COPY = [
    { h: 'What would you like help with?', lede: 'Pick the closest one. You will have time to explain in the visit.' },
    { h: 'Where do you live?', lede: 'Clinicians are licensed state by state, so we check this first.' },
    { h: 'Pick a time for your first visit', lede: '' },
    { h: 'How would you like to pay?', lede: 'No payment today, either way.' },
    { h: 'Where should we send your visit link?', lede: 'Last step. Use the email you check most.' },
  ];

  /* Where an error link should put the cursor. */
  const FOCUS = {
    reason: '#f-reason-focus', state: '#f-state', adult: '#f-adult-yes',
    slot: '#f-slots input:not(:disabled)', pay: '#f-pay-self', insurer: '#f-insurer',
    first: '#f-first', last: '#f-last', email: '#f-email', phone: '#f-phone', consent: '#f-consent',
  };

  /* ---------- validation ---------- */

  function phoneOk(phone) {
    const digits = phone.replace(/\D/g, '');
    return digits.length === 10 || (digits.length === 11 && digits[0] === '1');
  }

  FV.validate = (step, a) => {
    const e = {};
    if (step === 0 && !a.reason) e.reason = 'Choose what you would like help with';
    if (step === 1) {
      const st = FV.stateOf(a);
      if (!st) e.state = 'Select the state you live in';
      else if (!st.served) e.state = `Visits are not open in ${st.name} yet. Pick another state or join the waitlist`;
      else if (!a.adult) e.adult = 'Tell us if you are 18 or older';
      else if (a.adult === 'no') e.adult = 'Online visits are for adults 18 and over';
    }
    if (step === 2 && !FV.slotOpen(a.slot)) e.slot = 'Pick a time for your visit';
    if (step === 3) {
      if (!a.pay) e.pay = 'Choose how you would like to pay';
      else if (a.pay === 'insurance' && !a.insurer) e.insurer = 'Select your insurance plan';
    }
    if (step === 4) {
      if (!a.first.trim()) e.first = 'Enter your first name';
      if (!a.last.trim()) e.last = 'Enter your last name';
      if (!a.email.trim()) e.email = 'Enter your email address';
      else if (!EMAIL.test(a.email.trim())) e.email = 'Enter an email address like name@example.com';
      if (a.phone.trim() && !phoneOk(a.phone)) e.phone = 'Enter a 10-digit US mobile number, or leave it empty';
      if (!a.consent) e.consent = 'Agree to the telehealth consent to book';
    }
    return e;
  };

  /* ---------- small building blocks ---------- */

  const err = (errors, k) => (errors[k]
    ? `<p class="err" id="e-${k}">${icon('alert', 16)}<span>${esc(errors[k])}</span></p>`
    : '');

  function errsHTML(errors) {
    const keys = Object.keys(errors);
    if (!keys.length) return '';
    const title = keys.length === 1 ? 'Check 1 thing to continue' : `Check ${keys.length} things to continue`;
    const items = keys.map((k) => `<li><button type="button" class="link link--err" data-act="goto" data-to="${k}">${esc(errors[k])}</button></li>`).join('');
    return `<div class="errs" id="errs" role="alert" tabindex="-1"><h2 class="errs__t">${icon('alert')}<span>${title}</span></h2><ul>${items}</ul></div>`;
  }

  function option(o) {
    return `<label class="opt">
      <input type="radio" name="${o.name}" id="${o.id}" value="${o.value}" data-k="${o.name}" ${o.checked ? 'checked' : ''}>
      <span class="opt__body"><span class="opt__t">${o.title}</span>${o.desc ? `<span class="opt__d">${o.desc}</span>` : ''}</span>
      ${o.side ? `<span class="opt__side">${o.side}</span>` : ''}
    </label>`;
  }

  function textField(k, label, a, errors, attrs, hint) {
    const described = [hint ? `h-${k}` : '', errors[k] ? `e-${k}` : ''].filter(Boolean).join(' ');
    return `<div class="field">
      <label for="f-${k}">${label}</label>
      ${hint ? `<p class="hint" id="h-${k}">${hint}</p>` : ''}
      <input class="input" id="f-${k}" data-k="${k}" value="${esc(a[k])}" ${attrs}${errors[k] ? ' aria-invalid="true"' : ''}${described ? ` aria-describedby="${described}"` : ''}>
      ${err(errors, k)}
    </div>`;
  }

  function selectField(k, label, a, errors, options, placeholder, attrs) {
    const opts = options.map((o) => `<option value="${esc(o.value)}"${a[k] === o.value ? ' selected' : ''}>${esc(o.label)}</option>`).join('');
    return `<div class="field">
      <label for="f-${k}">${label}</label>
      <div class="select-wrap"><select class="select" id="f-${k}" data-k="${k}" ${attrs || ''}${errors[k] ? ` aria-invalid="true" aria-describedby="e-${k}"` : ''}>
        <option value="">${placeholder}</option>${opts}
      </select></div>
      ${err(errors, k)}
    </div>`;
  }

  /* ---------- steps ---------- */

  function reasonStep(a, errors) {
    const opts = FV.REASONS.map((r) => option({
      name: 'reason', id: `f-reason-${r.id}`, value: r.id, checked: a.reason === r.id, title: r.label, desc: r.hint,
    })).join('');
    return `<div role="radiogroup" aria-labelledby="step-h"${errors.reason ? ' aria-describedby="e-reason"' : ''}>
      <div class="opts">${opts}</div>${err(errors, 'reason')}
    </div>`;
  }

  function eligibilityStep(a, errors) {
    const st = FV.stateOf(a);
    const states = FV.STATES.map((s) => ({ value: s.code, label: s.name }));
    const select = selectField('state', 'State', a, errors, states, 'Select a state', 'autocomplete="address-level1"');
    const region = (inner) => `${select}<div class="fields" data-region="after-state">${inner}</div>`;
    if (st && !st.served) return region('');
    const adult = `<div class="field" role="radiogroup" aria-labelledby="l-adult"${errors.adult ? ' aria-describedby="e-adult"' : ''}>
      <p class="label" id="l-adult">Are you 18 or older?</p>
      <div class="opts opts--row">
        ${option({ name: 'adult', id: 'f-adult-yes', value: 'yes', checked: a.adult === 'yes', title: 'Yes' })}
        ${option({ name: 'adult', id: 'f-adult-no', value: 'no', checked: a.adult === 'no', title: 'No' })}
      </div>${err(errors, 'adult')}
    </div>`;
    const minor = a.adult === 'no'
      ? `<div class="panel panel--warn"><p class="panel__t">Online visits are for adults</p><p>For someone under 18, their pediatrician can point to the right care.</p></div>`
      : '';
    return region(adult + minor);
  }

  function slotLabel(day, clinician, t, picked) {
    const value = FV.slotValue(day, clinician, t.time);
    const id = `f-slot-${clinician.id}-${t.time.replace(/\W/g, '')}`;
    return `<label class="slot${t.taken ? ' is-taken' : ''}">
      <input type="radio" name="slot" id="${id}" value="${value}" data-k="slot"${picked === value ? ' checked' : ''}${t.taken ? ' disabled' : ''}>
      <span>${t.time}</span><span class="sr"> with ${clinician.name}${t.taken ? ', taken' : ''}</span>
    </label>`;
  }

  function timeStep(a, errors) {
    const day = FV.dayByKey(a.day) || FV.DAYS[0];
    const days = FV.DAYS.map((d) => `<label class="day">
      <input type="radio" name="day" id="f-day-${d.key}" value="${d.key}" data-k="day"${d.key === day.key ? ' checked' : ''}>
      <span class="day__dow">${d.dow}</span><span class="day__num">${d.num}</span><span class="day__mon">${d.mon}</span>
    </label>`).join('');
    const docs = FV.slotsFor(day.idx).map(({ clinician: c, out, times }) => {
      const open = times.filter((t) => !t.taken).length;
      const body = out
        ? `<p class="doc__none">Not seeing patients on ${day.dow}. Try another day.</p>`
        : `<div class="slots">${times.map((t) => slotLabel(day, c, t, a.slot)).join('')}</div>`;
      return `<section class="doc" aria-label="${c.name}, ${c.role}">
        <div class="doc__head">
          <span class="avatar" aria-hidden="true">${c.initials}</span>
          <div class="doc__who"><p class="doc__name">${c.name}, ${c.cred}</p><p class="doc__role">${c.role}</p></div>
          ${out ? '' : `<p class="doc__count">${open} open</p>`}
        </div>${body}
      </section>`;
    }).join('');
    const picked = FV.parseSlot(a.slot);
    const pickedLine = picked
      ? `<p class="picked">${icon('check', 16)}<span>Selected: ${esc(FV.whenText(a))} with ${picked.clinician.name}</span></p>`
      : '';
    return `<div class="days" role="radiogroup" aria-label="Day">${days}</div>
      <div data-region="picked">${pickedLine}</div>
      <div class="docs" id="f-slots" role="radiogroup" aria-label="Times on ${FV.dayLabel(day)}"${errors.slot ? ' aria-describedby="e-slot"' : ''}>${docs}</div>
      ${err(errors, 'slot')}`;
  }

  function payStep(a, errors) {
    const P = FV.PRICE;
    const plans = FV.INSURERS.map((name) => ({ value: name, label: name }));
    const named = a.insurer && a.insurer !== 'Other or not listed';
    const note = !a.insurer ? '' : named
      ? `<p class="panel">We will check your ${esc(a.insurer)} coverage and email your exact cost before the visit. Nothing is charged until you approve it.</p>`
      : '<p class="panel">We will email you for your plan details, then send your exact cost before the visit. Nothing is charged until you approve it.</p>';
    const insurance = a.pay === 'insurance'
      ? `<div class="reveal">${selectField('insurer', 'Insurance plan', a, errors, plans, 'Select a plan')}<div data-region="insurer-note">${note}</div></div>`
      : '';
    return `<div role="radiogroup" aria-labelledby="step-h"${errors.pay ? ' aria-describedby="e-pay"' : ''}>
      <div class="opts">
        ${option({ name: 'pay', id: 'f-pay-self', value: 'self', checked: a.pay === 'self', title: 'Pay without insurance', desc: `Follow-up visits are $${P.follow}. Charged after each visit.`, side: `$${P.first}` })}
        ${option({ name: 'pay', id: 'f-pay-insurance', value: 'insurance', checked: a.pay === 'insurance', title: 'Use my insurance', desc: 'We check your coverage and email your cost first.' })}
      </div>${err(errors, 'pay')}
    </div>${insurance}`;
  }

  function detailsStep(a, errors) {
    return `<p class="shortcut">Prototype shortcut: <button type="button" class="link" data-act="sample">fill in sample details</button></p>
      <div class="pair">
        ${textField('first', 'First name', a, errors, 'type="text" autocomplete="given-name"')}
        ${textField('last', 'Last name', a, errors, 'type="text" autocomplete="family-name"')}
      </div>
      ${textField('email', 'Email', a, errors, 'type="email" autocomplete="email" inputmode="email" spellcheck="false"')}
      ${textField('phone', 'Mobile number (optional)', a, errors, 'type="tel" autocomplete="tel" inputmode="tel"', 'For a text reminder one hour before the visit.')}
      <div class="field">
        <label class="check">
          <input type="checkbox" id="f-consent" data-k="consent"${a.consent ? ' checked' : ''}${errors.consent ? ' aria-invalid="true" aria-describedby="e-consent"' : ''}>
          <span>I agree to get care by video (telehealth consent)</span>
        </label>${err(errors, 'consent')}
      </div>`;
  }

  const STEPS = [reasonStep, eligibilityStep, timeStep, payStep, detailsStep];

  /* ---------- appointment slip ---------- */

  FV.slipInner = (a) => {
    const reason = FV.reasonOf(a);
    const st = FV.stateOf(a);
    const slot = FV.parseSlot(a.slot);
    const cost = FV.costOf(a);
    const row = (k, label, value, sub) => `<div class="slip__row" data-row="${k}" data-v="${esc(`${value || ''}|${sub || ''}`)}">
      <dt>${label}</dt>
      <dd${value ? '' : ' class="is-empty"'}>${value ? esc(value) : 'Not chosen yet'}${sub ? `<span class="slip__sub">${esc(sub)}</span>` : ''}</dd>
    </div>`;
    return `<div class="slip__head"><h2 class="slip__title">Your visit</h2><p class="slip__kind">${icon('video', 16)}Video, 30 min</p></div>
      <dl>
        ${row('reason', 'Concern', reason ? reason.label : '')}
        ${row('state', 'State', st && st.served ? st.name : '')}
        ${row('when', 'When', slot ? FV.whenText(a) : '')}
        ${row('with', 'With', slot ? `${slot.clinician.name}, ${slot.clinician.cred}` : '')}
      </dl>
      <div class="slip__tear" aria-hidden="true"></div>
      <dl>${row('cost', 'Cost', cost.main, cost.sub)}</dl>`;
  };

  let slipSeen = null;
  let slipOpen = false;

  /* Repaint both copies of the slip and flash the rows that just changed. */
  FV.updateSlip = () => {
    const a = FV.get().answers;
    document.querySelectorAll('[data-slip]').forEach((el) => { el.innerHTML = FV.slipInner(a); });
    document.querySelectorAll('[data-slipcost]').forEach((el) => { el.textContent = FV.costOf(a).short; });
    const now = {};
    document.querySelectorAll('.flow__side [data-row], .slip-m [data-row]').forEach((row) => {
      now[row.dataset.row] = row.dataset.v;
      if (slipSeen && slipSeen[row.dataset.row] !== row.dataset.v) row.classList.add('is-new');
    });
    slipSeen = now;
  };

  const slipMobile = (a) => `<details class="slip-m"${slipOpen ? ' open' : ''}>
    <summary><span>Your visit so far</span><span class="slip-m__cost" data-slipcost>${FV.costOf(a).short}</span></summary>
    <div class="slip" data-slip></div>
  </details>`;

  const crisis = `<p class="crisis">${icon('phone', 16)}<span>In a crisis or thinking about harming yourself? Call or text 988 (US), any time. This service is not for emergencies.</span></p>`;

  /* ---------- screens ---------- */

  function stepHTML(s) {
    const a = s.answers;
    const copy = STEP_COPY[s.step];
    const st = FV.stateOf(a);
    const blockedState = s.step === 1 && st && !st.served;
    const blocked = blockedState || (s.step === 1 && a.adult === 'no');
    const lede = s.step === 2 && st
      ? `Video visit, 30 minutes. Times are in ${FV.TZ[st.tz]}, based on ${st.name}.`
      : copy.lede;
    const note = s.step === 0 ? 'Takes about 2 minutes. No payment today.'
      : s.step === 4 ? 'No payment today. Free to cancel or move up to 24 hours before.' : '';
    const actions = blocked ? '' : `<div class="actions">
      <button class="btn btn--primary" type="submit">${s.step === 4 ? 'Book visit' : 'Continue'}</button>
      ${note ? `<p class="actions__note">${note}</p>` : ''}
    </div>`;
    return `<div class="flow">
      <div class="flow__main">
        <div class="progress">
          ${s.step > 0 ? `<button type="button" class="link back" data-act="back">${icon('left', 16)}Back</button>` : ''}
          <p class="progress__txt">Step ${s.step + 1} of ${TOTAL}</p>
          <div class="progress__bar" aria-hidden="true"><span style="transform:scaleX(${(s.step + 1) / TOTAL})"></span></div>
        </div>
        ${slipMobile(a)}
        <form id="step" class="step" novalidate>
          <h1 id="step-h" tabindex="-1">${copy.h}</h1>
          ${lede ? `<p class="lede">${lede}</p>` : ''}
          <div data-region="errs">${errsHTML(s.errors)}</div>
          <div class="fields">${STEPS[s.step](a, s.errors)}</div>
          <div data-region="actions">${actions}</div>
        </form>
        <div data-region="waitlist">${blockedState ? waitlistHTML(s, st) : ''}</div>
        ${crisis}
      </div>
      <aside class="flow__side" aria-label="Your visit so far"><div class="slip" data-slip></div></aside>
    </div>`;
  }

  function waitlistHTML(s, st) {
    const w = s.waitlist;
    if (w.done) {
      return `<div class="panel panel--ok" id="waitlist-done" tabindex="-1">
        <p class="panel__t">${icon('check')}<span>You are on the list</span></p>
        <p>We will email ${esc(w.email)} when visits open in ${st.name}.</p>
      </div>`;
    }
    return `<form class="panel" id="waitlist" novalidate>
      <h2 class="panel__t">We are not in ${st.name} yet</h2>
      <p>Leave your email and we will tell you when visits open there. Nothing else will be sent.</p>
      <div class="inline">
        <div class="field">
          <label for="f-wl">Email</label>
          <input class="input" id="f-wl" type="email" autocomplete="email" inputmode="email" spellcheck="false" data-w="email" value="${esc(w.email)}"${w.error ? ' aria-invalid="true" aria-describedby="e-wl"' : ''}>
          ${w.error ? `<p class="err" id="e-wl">${icon('alert', 16)}<span>${esc(w.error)}</span></p>` : ''}
        </div>
        <button class="btn btn--ghost" type="submit">Notify me</button>
      </div>
    </form>`;
  }

  function doneHTML(s) {
    const a = s.answers;
    const slot = FV.parseSlot(a.slot);
    const st = FV.stateOf(a);
    return `<div class="flow">
      <div class="flow__main done">
        <span class="done__mark">${icon('check', 24)}</span>
        <h1 id="step-h" tabindex="-1">You're booked, ${esc(a.first.trim())}</h1>
        <p class="lede">${esc(FV.whenText(a))} with ${slot.clinician.name}, ${slot.clinician.cred}. Your visit link goes to ${esc(a.email.trim())}.</p>
        ${slipMobile(a)}
        <h2 class="h-md">What happens next</h2>
        <ol class="next">
          <li><span class="next__n">1</span><div><p class="next__t">Today</p><p>A confirmation email with your video link.</p></div></li>
          <li><span class="next__n">2</span><div><p class="next__t">Before the visit</p><p>A 10-minute health form: history, medications, allergies.</p></div></li>
          <li><span class="next__n">3</span><div><p class="next__t">${esc(slot.time)} ${st.tz}, ${FV.dayLabel(slot.day)}</p><p>Join from your phone or laptop. No app to install.</p></div></li>
        </ol>
        <div class="done__actions">
          <button type="button" class="btn btn--ghost" data-act="copy">${icon('copy')}Copy visit details</button>
          <button type="button" class="link" data-act="restart">Start a new booking</button>
        </div>
        <aside class="proto" aria-label="Prototype note">
          <p class="proto__t">Prototype note</p>
          <p>This booking now feeds the clinician's pre-visit brief. Every line there points back to an answer you gave.</p>
          <a class="btn btn--primary" href="#clinician">Open the clinician brief${icon('right')}</a>
        </aside>
        ${crisis}
      </div>
      <aside class="flow__side" aria-label="Your visit"><div class="slip" data-slip></div></aside>
    </div>`;
  }

  FV.patientHTML = () => {
    const s = FV.get();
    return s.booked ? doneHTML(s) : stepHTML(s);
  };

  /* ---------- actions ---------- */

  function next() {
    const s = FV.get();
    const errors = FV.validate(s.step, s.answers);
    if (Object.keys(errors).length) {
      FV.set({ errors });
      FV.render({ focus: '#errs' });
      return;
    }
    if (s.step === TOTAL - 1) {
      FV.set({ booked: true, errors: {}, selected: 'live' });
      FV.render({ focus: '#step-h', top: true });
      FV.announce('Visit booked.');
      return;
    }
    FV.set({ step: s.step + 1, errors: {} });
    FV.render({ focus: '#step-h', top: true });
  }

  function joinWaitlist() {
    const s = FV.get();
    const email = s.waitlist.email.trim();
    if (!EMAIL.test(email)) {
      FV.set({ waitlist: { ...s.waitlist, error: 'Enter an email address like name@example.com' } });
      FV.render({ focus: '#f-wl' });
      return;
    }
    FV.set({ waitlist: { email, done: true, error: '' } });
    FV.render({ focus: '#waitlist-done' });
  }

  function visitText(a) {
    const slot = FV.parseSlot(a.slot);
    const cost = FV.costOf(a);
    return [
      'First visit, video, 30 minutes',
      FV.whenText(a),
      `With ${slot.clinician.name}, ${slot.clinician.cred}`,
      `Cost: ${cost.main}. ${cost.sub}`,
    ].join('\n');
  }

  FV.actions = FV.actions || {};
  Object.assign(FV.actions, {
    back() {
      const s = FV.get();
      FV.set({ step: Math.max(s.step - 1, 0), errors: {} });
      FV.render({ focus: '#step-h', top: true });
    },
    goto(el) {
      const target = document.querySelector(FOCUS[el.dataset.to] || '');
      if (target) target.focus();
    },
    sample() {
      FV.answer(FV.SAMPLE_PATIENT);
      FV.set({ errors: {} });
      FV.render({ focus: '#f-first' });
      FV.announce('Sample details filled in.');
    },
    restart() {
      FV.reset();
      FV.render({ focus: '#step-h', top: true });
    },
    async copy() {
      try {
        await navigator.clipboard.writeText(visitText(FV.get().answers));
        FV.toast('Visit details copied');
      } catch (error) {
        FV.toast('Copying is blocked here. Select the details and copy them by hand.');
      }
    },
  });

  /* ---------- events ---------- */

  /* Once a field is touched again, its error goes away without waiting for the next submit. */
  function clearError(k) {
    const errors = FV.get().errors;
    if (!errors[k]) return;
    const rest = Object.keys(errors).filter((key) => key !== k).reduce((acc, key) => ({ ...acc, [key]: errors[key] }), {});
    FV.set({ errors: rest });
    const inline = document.getElementById(`e-${k}`);
    if (inline) inline.remove();
    document.querySelectorAll(`[aria-describedby~="e-${k}"]`).forEach((el) => {
      const left = el.getAttribute('aria-describedby').split(' ').filter((id) => id !== `e-${k}`).join(' ');
      if (left) el.setAttribute('aria-describedby', left); else el.removeAttribute('aria-describedby');
      el.removeAttribute('aria-invalid');
    });
    const summary = document.getElementById('errs');
    if (!summary) return;
    const left = Object.keys(rest).length;
    if (!left) { summary.remove(); return; }
    const item = summary.querySelector(`[data-to="${k}"]`);
    if (item) item.closest('li').remove();
    summary.querySelector('.errs__t span').textContent = left === 1 ? 'Check 1 thing to continue' : `Check ${left} things to continue`;
  }

  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset && el.dataset.k) {
      FV.answer({ [el.dataset.k]: el.type === 'checkbox' ? el.checked : el.value });
      [el.dataset.k].concat(DEPENDS[el.dataset.k] || []).forEach(clearError);
      FV.updateSlip();
    } else if (el.dataset && el.dataset.w) {
      FV.set({ waitlist: { ...FV.get().waitlist, [el.dataset.w]: el.value } });
    }
  });

  /* Repaint what depends on a select without replacing the select, so type-ahead ("Cal...") keeps working. */
  function refreshRegions() {
    const fresh = document.createElement('template');
    fresh.innerHTML = FV.patientHTML();
    document.querySelectorAll('#app [data-region]').forEach((live) => {
      const next = fresh.content.querySelector(`[data-region="${live.dataset.region}"]`);
      if (next) live.innerHTML = next.innerHTML;
    });
    FV.updateSlip();
  }

  document.addEventListener('change', (e) => {
    const k = e.target.dataset && e.target.dataset.k;
    if (k === 'state') FV.set({ waitlist: { email: FV.get().waitlist.email, done: false, error: '' } });
    if (REFRESH_ON.includes(k)) refreshRegions();
    else if (RERENDER_ON.includes(k)) FV.render({ keep: e.target.id });
    else return;
    const a = FV.get().answers;
    const st = FV.stateOf(a);
    if (k === 'state' && st && !st.served) FV.announce(`Visits are not open in ${st.name} yet. You can join the waitlist below.`);
    if (k === 'adult' && a.adult === 'no') FV.announce('Online visits are for adults 18 and over.');
    if (k === 'slot') FV.announce(`Selected ${FV.whenText(a)}.`);
  });

  document.addEventListener('submit', (e) => {
    if (e.target.id === 'step') { e.preventDefault(); next(); }
    if (e.target.id === 'waitlist') { e.preventDefault(); joinWaitlist(); }
  });

  document.addEventListener('toggle', (e) => {
    if (e.target.classList && e.target.classList.contains('slip-m')) slipOpen = e.target.open;
  }, true);
})();
