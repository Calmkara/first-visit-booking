/* Clinician view: a draft brief built from booking answers, with a source for every line. */
(function () {
  'use strict';
  const FV = window.FV;
  const { esc, icon } = FV;

  const SRC = {
    reason: { label: 'Reason for visit', chip: 'Reason' },
    state: { label: 'State', chip: 'State' },
    adult: { label: 'Age check', chip: 'Age' },
    visit: { label: 'Visit', chip: 'Visit' },
    pay: { label: 'Payment', chip: 'Payment' },
    contact: { label: 'Contact', chip: 'Contact' },
  };

  /* ---------- data ---------- */

  FV.records = () => {
    const live = FV.liveRecord();
    return (live ? [live] : []).concat(FV.samples());
  };

  function current() {
    const records = FV.records();
    return records.find((r) => r.id === FV.get().selected) || records[0];
  }

  const briefOf = (id) => FV.get().briefs[id] || { reviewedAt: '', lines: null };

  function setBrief(id, patch) {
    const s = FV.get();
    FV.set({ briefs: { ...s.briefs, [id]: { ...briefOf(id), ...patch } } });
  }

  /* Edited lines keep their source only while the wording is untouched. */
  FV.linesOf = (r, brief) => {
    const draft = FV.draftLines(r);
    if (!brief.lines) return draft;
    return brief.lines.map((text) => draft.find((d) => d.text === text) || { src: '', text });
  };

  function answersOf(r) {
    const reason = FV.reasonOf(r);
    const st = FV.stateOf(r);
    const slot = FV.parseSlot(r.slot);
    return [
      ['reason', reason ? reason.label : 'Not answered'],
      ['state', st ? st.name : 'Not answered'],
      ['adult', 'Yes, 18 or older'],
      ['visit', slot ? `${FV.whenText(r)}. Video with ${slot.clinician.name}` : 'Not booked'],
      ['pay', r.pay === 'insurance' ? `Insurance, ${r.insurer}` : `Without insurance, $${FV.PRICE.first}`],
      ['contact', r.phone ? `${r.email}, ${r.phone}` : `${r.email}. No mobile number`],
    ];
  }

  /* ---------- pieces ---------- */

  const statusChip = (brief, short) => (brief.reviewedAt
    ? `<span class="chip chip--ok">${icon('check', 14)}${short ? 'Reviewed' : `Reviewed ${esc(brief.reviewedAt)}`}</span>`
    : `<span class="chip chip--warn">${icon('alert', 14)}${short ? 'Needs review' : 'Draft, needs your review'}</span>`);

  function scheduleHTML(records, selectedId) {
    const empty = FV.get().booked ? '' : `<div class="sched__empty">
      <p class="sched__empty-t">No booking from this session yet</p>
      <p>Book a visit in the patient view and its brief shows up here.</p>
      <a class="link" href="#patient">Go to patient booking</a>
    </div>`;
    const items = records.map((r) => `<li>
      <button type="button" class="sched__item" data-act="pick" data-id="${r.id}"${r.id === selectedId ? ' aria-current="true"' : ''}>
        <span class="sched__name">${esc(r.first)} ${esc(r.last)}</span>
        <span class="sched__when">${esc(FV.whenText(r))}</span>
        <span class="sched__tags">${statusChip(briefOf(r.id), true)}<span class="chip">${r.live ? 'Your booking' : 'Sample'}</span></span>
      </button>
    </li>`).join('');
    return `<nav class="sched" aria-labelledby="sched-h">
      <h2 class="h-sm" id="sched-h">New patients this week</h2>
      ${empty}<ul class="sched__list">${items}</ul>
    </nav>`;
  }

  function summaryHTML(r, brief, editing) {
    const lines = FV.linesOf(r, brief);
    if (editing) {
      const error = FV.get().errors.summary;
      return `<form id="sum-form" class="sum-form" novalidate>
        <label for="sum-edit" class="sr">Summary, one statement per line</label>
        <p class="hint" id="h-sum">One statement per line. Lines you change lose their source tag.</p>
        <textarea class="input input--area" id="sum-edit" rows="7" aria-describedby="h-sum${error ? ' e-sum' : ''}"${error ? ' aria-invalid="true"' : ''}>${esc(lines.map((l) => l.text).join('\n'))}</textarea>
        ${error ? `<p class="err" id="e-sum">${icon('alert', 16)}<span>${esc(error)}</span></p>` : ''}
        <div class="row-actions">
          <button class="btn btn--primary btn--sm" type="submit">Save summary</button>
          <button class="btn btn--ghost btn--sm" type="button" data-act="cancel-edit">Cancel</button>
        </div>
      </form>`;
    }
    const items = lines.map((l) => `<li class="line">
      <span class="line__t">${esc(l.text)}</span>
      ${l.src
    ? `<button type="button" class="src" data-act="src" data-src="${l.src}" aria-label="Show source: ${SRC[l.src].label}">${SRC[l.src].chip}</button>`
    : '<span class="chip">Edited by you</span>'}
    </li>`).join('');
    return `<ul class="lines">${items}</ul>`;
  }

  function briefHTML(r, brief, editing) {
    const openers = (FV.OPENERS[r.reason] || FV.OPENERS.unsure).map((q) => `<li>${esc(q)}</li>`).join('');
    const gaps = FV.GAPS.map((g) => `<li>${g}</li>`).join('');
    const review = brief.reviewedAt
      ? `<button type="button" class="btn btn--ghost" id="review-btn" data-act="unreview"${editing ? ' disabled' : ''}>Undo review</button>`
      : `<button type="button" class="btn btn--primary" id="review-btn" data-act="review"${editing ? ' disabled' : ''}>Mark as reviewed</button>`;
    return `<article class="brief" aria-labelledby="brief-h">
      <header class="brief__head">
        <div>
          <h2 id="brief-h" tabindex="-1">${esc(r.first)} ${esc(r.last)}</h2>
          <p class="brief__meta">New patient. Video, 30 min. ${esc(FV.whenText(r))}</p>
        </div>
        ${statusChip(brief, false)}
      </header>
      <section class="brief__sec" aria-labelledby="sum-h">
        <div class="brief__row">
          <h3 id="sum-h">Summary</h3>
          ${editing ? '' : '<button type="button" class="link" id="edit-btn" data-act="edit">Edit</button>'}
        </div>
        ${summaryHTML(r, brief, editing)}
      </section>
      <section class="brief__sec" aria-labelledby="gap-h">
        <h3 id="gap-h">Not known yet</h3>
        <ul class="gaps">${gaps}</ul>
        <p class="hint">Asked in the pre-visit health form, which is not completed yet.</p>
      </section>
      <section class="brief__sec" aria-labelledby="open-h">
        <h3 id="open-h">Openers you could use</h3>
        <ul class="openers">${openers}</ul>
      </section>
      <footer class="brief__foot">
        <p class="hint">Drafted automatically from the booking answers. It is not a diagnosis.</p>
        ${review}
      </footer>
    </article>`;
  }

  function answersHTML(r) {
    const rows = answersOf(r).map(([k, v]) => `<div class="ans__row" id="src-${k}">
      <dt>${SRC[k].label}</dt><dd>${esc(v)}</dd>
    </div>`).join('');
    return `<aside class="answers" aria-labelledby="ans-h">
      <h2 class="h-sm" id="ans-h">Booking answers</h2>
      <p class="hint">What the patient entered, unchanged.</p>
      <dl class="ans">${rows}</dl>
    </aside>`;
  }

  FV.clinicianHTML = () => {
    const s = FV.get();
    const records = FV.records();
    const r = current();
    const brief = briefOf(r.id);
    return `<div class="clin">
      <header class="clin__head">
        <h1 id="clin-h" tabindex="-1">Pre-visit briefs</h1>
        <p class="lede">A draft built from each patient's booking answers. Read it, fix it, mark it reviewed.</p>
      </header>
      <div class="clin__grid">
        ${scheduleHTML(records, r.id)}
        ${briefHTML(r, brief, s.editing)}
        ${answersHTML(r)}
      </div>
      <p class="proto proto--line"><span class="proto__t">Prototype note</span> Drafts are assembled by a template from the answers. No AI model is called here.</p>
    </div>`;
  };

  /* ---------- actions ---------- */

  function saveSummary() {
    const r = current();
    const typed = document.getElementById('sum-edit').value.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!typed.length) {
      FV.set({ errors: { summary: 'Keep at least one statement, or cancel the edit' } });
      FV.render({ focus: '#sum-edit' });
      return;
    }
    const same = (a, b) => a.length === b.length && a.every((t, i) => t === b[i]);
    const brief = briefOf(r.id);
    const shown = FV.linesOf(r, brief).map((l) => l.text);
    const draft = FV.draftLines(r).map((l) => l.text);
    const changed = !same(typed, shown);
    const needsReview = changed && Boolean(brief.reviewedAt);
    if (changed) setBrief(r.id, { lines: same(typed, draft) ? null : typed, reviewedAt: '' });
    FV.set({ editing: false, errors: {} });
    FV.render({ focus: '#edit-btn' });
    FV.toast(needsReview ? 'Summary saved. It needs review again.' : changed ? 'Summary saved' : 'No changes to save');
  }

  FV.actions = FV.actions || {};
  Object.assign(FV.actions, {
    pick(el) {
      FV.set({ selected: el.dataset.id, editing: false, errors: {} });
      FV.render({ focus: '#brief-h' });
    },
    edit() {
      FV.set({ editing: true, errors: {} });
      FV.render({ focus: '#sum-edit' });
    },
    'cancel-edit'() {
      FV.set({ editing: false, errors: {} });
      FV.render({ focus: '#edit-btn' });
    },
    review() {
      const time = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      setBrief(current().id, { reviewedAt: time });
      FV.render({ focus: '#review-btn' });
      FV.toast('Brief marked as reviewed');
    },
    unreview() {
      setBrief(current().id, { reviewedAt: '' });
      FV.render({ focus: '#review-btn' });
      FV.toast('Back to draft');
    },
    src(el) {
      const row = document.getElementById(`src-${el.dataset.src}`);
      if (!row) return;
      document.querySelectorAll('.ans__row.is-hit, .src.is-on').forEach((n) => n.classList.remove('is-hit', 'is-on'));
      row.classList.add('is-hit');
      el.classList.add('is-on');
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      row.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
      FV.announce(`Source. ${row.querySelector('dt').textContent}: ${row.querySelector('dd').textContent}`);
    },
  });

  document.addEventListener('submit', (e) => {
    if (e.target.id === 'sum-form') { e.preventDefault(); saveSummary(); }
  });
})();
