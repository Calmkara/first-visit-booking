# First visit booking

A concept prototype: how a new patient books a first video visit with a telehealth clinic, and what the clinician sees before that visit.

The clinic is fictional and all data is sample data. Nothing you type leaves the page.

## What to try

1. **Book a visit.** Five short steps: concern, state, time, payment, contact. The appointment slip beside the form fills in as you answer.
2. **Pick a state that is not served yet**, for example Texas. The flow stops early and offers a waitlist instead of letting you pick a time first.
3. **Answer "No" to the age question.** Same idea: a clear stop with a next step, before any effort is wasted.
4. **On the time step, open the third day in the row.** One clinician is out that day, and some slots are taken.
5. **Press Continue on an empty step.** You get an error summary with links to the fields, plus a message under each field. Fix a field and its error goes away at once.
6. **Finish the booking and open "Clinician brief".** Your booking is at the top of the list. Click a source tag next to any line, edit the summary, mark it reviewed.

## Decisions

- **Easiest question first.** The flow opens with one low-effort choice, and asks for contact details last.
- **Hard stops come early.** State licence and age are checked at step 2, before the patient spends time choosing a slot.
- **The price is visible from the first screen.** The slip shows the cost before any personal detail is asked. No payment is taken at booking, so there is no card field at all.
- **Less typing before the booking.** Age is one tap. The exact date of birth moves to the pre-visit health form.
- **One slip, two views.** The same answers that fill the patient's slip become the source list for the clinician's brief.
- **The draft shows its sources.** Every line in the brief points to the answer it came from. What the booking did not ask is listed as "Not known yet", so a gap is never mistaken for a "no".
- **Edits are visible.** A line the clinician rewrites loses its source tag and gets "Edited by you". Editing a reviewed brief sends it back to draft.

## States covered

Empty and filled slip, validation errors (summary and inline), unserved state with a waitlist, waitlist success, under 18, clinician out for the day, taken slots, a chosen time that stays visible while you browse other days, insurance with a named plan and with "other", booked, copied to clipboard and clipboard blocked, no booking yet in the clinician view, summary editing with an empty-text error, reviewed and back to draft. Light and dark themes, from 320 px wide.

## Accessibility

- Text and control colours are checked against WCAG 2.1 AA contrast in both themes.
- Native radios, checkboxes, selects and buttons, so the keyboard works without custom key handling. Focus moves to the step heading after each step and to the error summary after a failed submit.
- Errors are never shown by colour alone: icon, text, `aria-invalid`, and a link from the summary to the field.
- Buttons, options and time slots are at least 44 px tall. Motion is short and switches off with `prefers-reduced-motion`.
- The typeface is Atkinson Hyperlegible, designed for readers with low vision.

Not done yet: a full screen reader pass and tests with real patients or clinicians.

## What is simulated

- No backend. Booking, the waitlist and reminders only change what is on screen.
- The clinician "draft" is assembled by a template from the booking answers. No AI model is called.
- Clinicians, patients, prices, insurers' coverage and state availability are sample values.

## How it was built

Built with Claude Code as the coding agent: flow, interface, code, tests and browser checks.

- Plain HTML, CSS and JavaScript. No framework and no build step.
- `js/data.js` sample data, `js/core.js` state and derived values, `js/patient.js` booking flow, `js/clinician.js` brief, `js/main.js` routing and start-up.
- `node --test` runs the logic tests (dates, slots, validation, draft lines, restore).

## Run it

Open `index.html` in a browser, or serve the folder with any static server.

---

Karim Dovzhenko, product designer. Portfolio: https://karimdovzhenko.framer.website
