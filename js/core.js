/* Shared helpers, state and the values both views derive from the answers. */
(function () {
  'use strict';
  const FV = (window.FV = window.FV || {});

  const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  FV.esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ENT[c]);

  const ICONS = {
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4.5"/><path d="M12 16h.01"/>',
    right: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    left: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
    video: '<rect x="2.5" y="6" width="13" height="12" rx="2"/><path d="m15.5 10.5 5-3v9l-5-3"/>',
    copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M5.5 15.5h-1a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    phone: '<path d="M21 16.5v2.6a1.9 1.9 0 0 1-2.1 1.9 18.6 18.6 0 0 1-8.1-2.9 18.3 18.3 0 0 1-5.6-5.6A18.6 18.6 0 0 1 2.3 4.3 1.9 1.9 0 0 1 4.2 2.2h2.6a1.9 1.9 0 0 1 1.9 1.6c.1.9.3 1.8.7 2.6a1.9 1.9 0 0 1-.4 2L7.9 9.5a15 15 0 0 0 5.6 5.6l1.1-1.1a1.9 1.9 0 0 1 2-.4c.8.3 1.7.6 2.6.7a1.9 1.9 0 0 1 1.8 2.2z"/>',
  };
  FV.icon = (name, size) => {
    const s = size || 18;
    return `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;
  };

  /* ---------- dates and slots ---------- */

  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pad = (n) => String(n).padStart(2, '0');

  /* The next five weekdays, starting tomorrow. */
  function buildDays(from) {
    const days = [];
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    while (days.length < 5) {
      d.setDate(d.getDate() + 1);
      const wd = d.getDay();
      if (wd === 0 || wd === 6) continue;
      days.push({
        key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        dow: DOW[wd], mon: MON[d.getMonth()], num: d.getDate(), idx: days.length,
      });
    }
    return days;
  }
  FV.DAYS = buildDays(new Date());
  FV.dayByKey = (key) => FV.DAYS.find((d) => d.key === key) || null;
  FV.dayLabel = (d) => `${d.dow}, ${d.mon} ${d.num}`;

  /* Fixed pattern of taken slots, so the calendar looks lived in and stays stable. */
  FV.slotsFor = (dayIdx) => FV.CLINICIANS.map((clinician, ci) => ({
    clinician,
    out: clinician.id === 'do' && dayIdx === 2,
    times: clinician.times.map((time, i) => ({ time, taken: (dayIdx * 3 + ci * 2 + i * 5) % 4 === 0 })),
  }));

  FV.slotValue = (day, clinician, time) => `${day.key}|${clinician.id}|${time}`;
  FV.parseSlot = (slot) => {
    const [dayKey, cid, time] = String(slot || '').split('|');
    const day = FV.dayByKey(dayKey);
    const clinician = FV.CLINICIANS.find((c) => c.id === cid);
    return day && clinician && time ? { day, clinician, time } : null;
  };

  /* A slot counts only if that clinician really has that time open on that day. */
  FV.slotOpen = (slot) => {
    const parsed = FV.parseSlot(slot);
    if (!parsed) return false;
    const row = FV.slotsFor(parsed.day.idx).find((d) => d.clinician.id === parsed.clinician.id);
    return Boolean(row) && !row.out && row.times.some((t) => t.time === parsed.time && !t.taken);
  };

  /* ---------- state ---------- */

  const blankAnswers = () => ({
    reason: '', state: '', adult: '', day: '', slot: '', pay: '', insurer: '',
    first: '', last: '', email: '', phone: '', consent: false,
  });
  const blank = () => ({
    step: 0, booked: false, answers: blankAnswers(), errors: {},
    waitlist: { email: '', done: false, error: '' },
    briefs: {}, selected: '', editing: false,
  });

  let state = blank();
  FV.get = () => state;
  FV.set = (patch) => { state = { ...state, ...patch }; return state; };
  FV.answer = (patch) => FV.set({ answers: { ...state.answers, ...patch } });
  FV.reset = () => { state = blank(); return state; };

  /* Review notes from a saved session: keep only the shapes the views expect. */
  function cleanBriefs(saved) {
    if (!saved || typeof saved !== 'object') return {};
    return Object.keys(saved).reduce((acc, id) => {
      const b = saved[id] || {};
      const lines = Array.isArray(b.lines) && b.lines.length && b.lines.every((l) => typeof l === 'string') ? b.lines : null;
      return { ...acc, [id]: { reviewedAt: typeof b.reviewedAt === 'string' ? b.reviewedAt : '', lines } };
    }, {});
  }

  /* Bring back a saved session, keeping only values that still make sense. */
  FV.restore = (saved) => {
    if (!saved || typeof saved !== 'object' || !saved.answers) return;
    const base = blankAnswers();
    const answers = Object.keys(base).reduce((acc, k) => {
      const v = saved.answers[k];
      return { ...acc, [k]: typeof v === typeof base[k] ? v : base[k] };
    }, {});
    const slotOk = FV.slotOpen(answers.slot);
    const clean = { ...answers, day: FV.dayByKey(answers.day) ? answers.day : '', slot: slotOk ? answers.slot : '' };
    const step = Number.isInteger(saved.step) ? Math.min(Math.max(saved.step, 0), 4) : 0;
    const st = FV.STATES.find((s) => s.code === clean.state);
    const served = st && st.served;
    state = {
      ...blank(),
      answers: clean,
      step: slotOk ? step : Math.min(step, 2),
      booked: saved.booked === true && slotOk && Boolean(served) && clean.adult === 'yes' && clean.first.trim() !== '',
      briefs: cleanBriefs(saved.briefs),
      selected: typeof saved.selected === 'string' ? saved.selected : '',
    };
  };

  /* ---------- values derived from answers ---------- */

  FV.reasonOf = (a) => FV.REASONS.find((r) => r.id === a.reason) || null;
  FV.stateOf = (a) => FV.STATES.find((s) => s.code === a.state) || null;

  FV.whenText = (a) => {
    const slot = FV.parseSlot(a.slot);
    if (!slot) return '';
    const st = FV.stateOf(a);
    return `${FV.dayLabel(slot.day)}, ${slot.time}${st ? ` ${st.tz}` : ''}`;
  };

  FV.costOf = (a) => {
    const price = `$${FV.PRICE.first}`;
    if (a.pay === 'self') return { main: price, sub: 'Charged after the visit', short: price };
    if (a.pay === 'insurance') {
      const named = a.insurer && a.insurer !== 'Other or not listed';
      return {
        main: named ? `Insurance, ${a.insurer}` : 'Insurance',
        sub: a.insurer ? 'Exact cost emailed before the visit' : 'Pick your plan to continue',
        short: 'Insurance',
      };
    }
    return { main: `${price} without insurance`, sub: 'Or use insurance. No payment today.', short: price };
  };

  /* ---------- records shown in the clinician view ---------- */

  FV.liveRecord = () => (state.booked ? { ...state.answers, id: 'live', live: true } : null);

  FV.samples = () => [
    {
      id: 's1', live: false, first: 'Jordan', last: 'Lee', email: 'jordan.lee@example.com', phone: '',
      reason: 'sleep', state: 'NY', adult: 'yes', pay: 'insurance', insurer: 'Cigna',
      slot: FV.slotValue(FV.DAYS[1], FV.CLINICIANS[0], '1:00 PM'),
    },
    {
      id: 's2', live: false, first: 'Sam', last: 'Rivera', email: 'sam.rivera@example.com', phone: '(312) 555-0142',
      reason: 'unsure', state: 'IL', adult: 'yes', pay: 'self', insurer: '',
      slot: FV.slotValue(FV.DAYS[3], FV.CLINICIANS[1], '10:00 AM'),
    },
  ];

  /* The draft summary: one statement per booking answer, each tied to its source. */
  FV.draftLines = (r) => {
    const reason = FV.reasonOf(r);
    const st = FV.stateOf(r);
    const lines = [
      reason && reason.brief
        ? { src: 'reason', text: `Booked a first visit for help with ${reason.brief}.` }
        : { src: 'reason', text: 'Did not name a concern at booking. Chose "Not sure yet".' },
      { src: 'state', text: `Lives in ${st ? st.name : 'an unknown state'}. Only clinicians licensed there were offered.` },
      { src: 'adult', text: 'Confirmed being 18 or older. Exact date of birth not collected yet.' },
      r.pay === 'insurance'
        ? { src: 'pay', text: `Wants to use insurance (${r.insurer}). Coverage check is still open.` }
        : { src: 'pay', text: `Paying without insurance: $${FV.PRICE.first} for this visit.` },
    ];
    return r.phone ? lines : lines.concat([{ src: 'contact', text: 'No mobile number given. Reminders go by email only.' }]);
  };
})();
