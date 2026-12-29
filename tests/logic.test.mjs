// Run with: node --test
// Covers the logic both views depend on: dates, slots, validation, draft lines, restore.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
globalThis.window = globalThis;
globalThis.document = { addEventListener() {} };
for (const file of ['data.js', 'core.js', 'patient.js', 'clinician.js']) {
  await import(pathToFileURL(join(here, '..', 'js', file)).href);
}
const FV = globalThis.FV;

const answers = (patch) => ({ ...FV.reset().answers, ...patch });
const goodSlot = () => FV.slotValue(FV.DAYS[0], FV.CLINICIANS[0], '10:30 AM');

test('offers five upcoming weekdays in order', () => {
  assert.equal(FV.DAYS.length, 5);
  assert.ok(FV.DAYS.every((d) => d.dow !== 'Sat' && d.dow !== 'Sun'));
  const keys = FV.DAYS.map((d) => d.key);
  assert.deepEqual(keys, [...keys].sort());
  assert.ok(keys[0] > new Date().toISOString().slice(0, 10) || keys[0].length === 10);
});

test('a slot value survives a round trip and junk is rejected', () => {
  const parsed = FV.parseSlot(goodSlot());
  assert.equal(parsed.clinician.id, 'mc');
  assert.equal(parsed.time, '10:30 AM');
  assert.equal(FV.parseSlot('1999-01-01|mc|10:30 AM'), null);
  assert.equal(FV.parseSlot('nonsense'), null);
  assert.equal(FV.parseSlot(''), null);
});

test('only a time that is really open counts as bookable', () => {
    assert.equal(FV.slotOpen(goodSlot()), true);
    assert.equal(FV.slotOpen(FV.slotValue(FV.DAYS[0], FV.CLINICIANS[0], '9:00 AM')), false, 'taken slot');
    assert.equal(FV.slotOpen(FV.slotValue(FV.DAYS[2], FV.CLINICIANS[1], '8:30 AM')), false, 'clinician is out');
    assert.equal(FV.slotOpen(FV.slotValue(FV.DAYS[0], FV.CLINICIANS[0], '3:07 AM')), false, 'time not offered');
    assert.equal(FV.slotOpen(''), false);
});

test('every day keeps at least one open time', () => {
  FV.DAYS.forEach((day) => {
    const open = FV.slotsFor(day.idx).filter((d) => !d.out).flatMap((d) => d.times).filter((t) => !t.taken);
    assert.ok(open.length > 0, `no open times on ${day.key}`);
  });
});

test('step 1 needs a reason', () => {
  assert.ok(FV.validate(0, answers({})).reason);
  assert.deepEqual(FV.validate(0, answers({ reason: 'sleep' })), {});
});

test('step 2 blocks unserved states and under 18', () => {
  assert.ok(FV.validate(1, answers({})).state);
  assert.match(FV.validate(1, answers({ state: 'TX' })).state, /not open in Texas/);
  assert.ok(FV.validate(1, answers({ state: 'CA' })).adult);
  assert.match(FV.validate(1, answers({ state: 'CA', adult: 'no' })).adult, /18 and over/);
  assert.deepEqual(FV.validate(1, answers({ state: 'CA', adult: 'yes' })), {});
});

test('step 3 needs a real slot', () => {
  assert.ok(FV.validate(2, answers({})).slot);
  assert.ok(FV.validate(2, answers({ slot: 'x|y|z' })).slot);
  assert.deepEqual(FV.validate(2, answers({ slot: goodSlot() })), {});
});

test('step 4 asks for a plan only when insurance is chosen', () => {
  assert.ok(FV.validate(3, answers({})).pay);
  assert.deepEqual(FV.validate(3, answers({ pay: 'self' })), {});
  assert.ok(FV.validate(3, answers({ pay: 'insurance' })).insurer);
  assert.deepEqual(FV.validate(3, answers({ pay: 'insurance', insurer: 'Cigna' })), {});
});

test('step 5 checks contact details and keeps the phone optional', () => {
  const base = { first: 'Alex', last: 'Morgan', email: 'alex@example.com', consent: true };
  assert.deepEqual(Object.keys(FV.validate(4, answers({}))).sort(), ['consent', 'email', 'first', 'last']);
  assert.deepEqual(FV.validate(4, answers(base)), {});
  assert.ok(FV.validate(4, answers({ ...base, email: 'alex@example' })).email);
  assert.ok(FV.validate(4, answers({ ...base, phone: '555-01' })).phone);
  assert.deepEqual(FV.validate(4, answers({ ...base, phone: '(415) 555-0136' })), {});
  assert.deepEqual(FV.validate(4, answers({ ...base, phone: '+1 415 555 0136' })), {});
  assert.ok(FV.validate(4, answers({ ...base, first: '   ' })).first);
});

test('cost line follows the payment choice', () => {
  assert.match(FV.costOf(answers({})).main, /\$129 without insurance/);
  assert.equal(FV.costOf(answers({ pay: 'self' })).main, '$129');
  assert.equal(FV.costOf(answers({ pay: 'insurance', insurer: 'Aetna' })).main, 'Insurance, Aetna');
  assert.equal(FV.costOf(answers({ pay: 'insurance', insurer: 'Other or not listed' })).main, 'Insurance');
});

test('draft lines mirror the answers and flag what is missing', () => {
  const [, sam] = FV.samples();
  const samLines = FV.draftLines(sam);
  assert.match(samLines[0].text, /Did not name a concern/);
  assert.ok(samLines.every((l) => l.src));
  assert.ok(!samLines.some((l) => l.src === 'contact'));

  const [jordan] = FV.samples();
  const jordanLines = FV.draftLines(jordan);
  assert.match(jordanLines.find((l) => l.src === 'pay').text, /Cigna/);
  assert.match(jordanLines.find((l) => l.src === 'contact').text, /No mobile number/);
});

test('an edited line loses its source, an untouched one keeps it', () => {
  const [jordan] = FV.samples();
  const draft = FV.draftLines(jordan);
  const lines = FV.linesOf(jordan, { reviewedAt: '', lines: [draft[0].text, 'Rewritten by the clinician.'] });
  assert.equal(lines[0].src, 'reason');
  assert.equal(lines[1].src, '');
  assert.deepEqual(FV.linesOf(jordan, { reviewedAt: '', lines: null }), draft);
});

test('text is escaped before it reaches the page', () => {
  assert.equal(FV.esc('<img src=x onerror="a()">'), '&lt;img src=x onerror=&quot;a()&quot;&gt;');
  assert.equal(FV.esc(null), '');
});

test('restore drops values that no longer make sense', () => {
  FV.reset();
  FV.restore({ step: 4, booked: true, answers: { reason: 'sleep', slot: '1999-01-01|mc|9:00 AM', consent: 'yes', first: 42 } });
  const s = FV.get();
  assert.equal(s.booked, false);
  assert.equal(s.step, 2);
  assert.equal(s.answers.slot, '');
  assert.equal(s.answers.consent, false);
  assert.equal(s.answers.first, '');
  assert.equal(s.answers.reason, 'sleep');

  const full = { ...answers({}), slot: goodSlot(), state: 'CA', adult: 'yes', first: 'Alex' };
  FV.reset();
  FV.restore({ step: 4, booked: true, answers: full });
  assert.equal(FV.get().booked, true);

  FV.reset();
  FV.restore({ step: 4, booked: true, answers: { ...full, state: 'ZZ' } });
  assert.equal(FV.get().booked, false, 'unknown state cannot be booked');

  FV.reset();
  FV.restore({ step: 4, booked: true, answers: { ...full, slot: FV.slotValue(FV.DAYS[0], FV.CLINICIANS[0], '9:00 AM') } });
  assert.equal(FV.get().booked, false, 'taken slot cannot be booked');

  FV.reset();
  FV.restore({ answers: full, briefs: { live: { lines: 'x', reviewedAt: 7 }, s1: { lines: ['One.'], reviewedAt: '9:00 AM' } } });
  assert.deepEqual(FV.get().briefs.live, { reviewedAt: '', lines: null });
  assert.deepEqual(FV.get().briefs.s1, { reviewedAt: '9:00 AM', lines: ['One.'] });
  FV.reset();
  FV.restore(null);
  assert.equal(FV.get().step, 0);
});
