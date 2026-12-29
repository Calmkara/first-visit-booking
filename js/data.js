/* Sample data for the prototype. Everything here is fictional. */
(function () {
  'use strict';
  const FV = (window.FV = window.FV || {});

  FV.PRICE = { first: 129, follow: 89 };

  FV.REASONS = [
    { id: 'focus', label: 'Focus and attention', hint: 'Hard to start, finish or stay on tasks', brief: 'focus and attention' },
    { id: 'anxiety', label: 'Anxiety or worry', hint: 'Racing thoughts, tension, panic', brief: 'anxiety or worry' },
    { id: 'mood', label: 'Low mood', hint: 'Feeling down, flat or worn out', brief: 'low mood' },
    { id: 'sleep', label: 'Sleep', hint: 'Trouble falling or staying asleep', brief: 'sleep' },
    { id: 'unsure', label: 'Not sure yet', hint: 'You can work it out together in the visit', brief: '' },
  ];

  FV.TZ = {
    PT: 'Pacific Time', MT: 'Mountain Time', CT: 'Central Time',
    ET: 'Eastern Time', AKT: 'Alaska Time', HT: 'Hawaii Time',
  };

  /* code, name, time zone, served (sample availability, not a real licence map) */
  const STATE_ROWS = [
    ['AL', 'Alabama', 'CT', 0], ['AK', 'Alaska', 'AKT', 0], ['AZ', 'Arizona', 'MT', 1],
    ['AR', 'Arkansas', 'CT', 0], ['CA', 'California', 'PT', 1], ['CO', 'Colorado', 'MT', 1],
    ['CT', 'Connecticut', 'ET', 1], ['DE', 'Delaware', 'ET', 0], ['DC', 'District of Columbia', 'ET', 1],
    ['FL', 'Florida', 'ET', 1], ['GA', 'Georgia', 'ET', 1], ['HI', 'Hawaii', 'HT', 0],
    ['ID', 'Idaho', 'MT', 0], ['IL', 'Illinois', 'CT', 1], ['IN', 'Indiana', 'ET', 1],
    ['IA', 'Iowa', 'CT', 0], ['KS', 'Kansas', 'CT', 0], ['KY', 'Kentucky', 'ET', 0],
    ['LA', 'Louisiana', 'CT', 0], ['ME', 'Maine', 'ET', 0], ['MD', 'Maryland', 'ET', 1],
    ['MA', 'Massachusetts', 'ET', 1], ['MI', 'Michigan', 'ET', 1], ['MN', 'Minnesota', 'CT', 1],
    ['MS', 'Mississippi', 'CT', 0], ['MO', 'Missouri', 'CT', 0], ['MT', 'Montana', 'MT', 0],
    ['NE', 'Nebraska', 'CT', 0], ['NV', 'Nevada', 'PT', 1], ['NH', 'New Hampshire', 'ET', 0],
    ['NJ', 'New Jersey', 'ET', 1], ['NM', 'New Mexico', 'MT', 0], ['NY', 'New York', 'ET', 1],
    ['NC', 'North Carolina', 'ET', 1], ['ND', 'North Dakota', 'CT', 0], ['OH', 'Ohio', 'ET', 0],
    ['OK', 'Oklahoma', 'CT', 0], ['OR', 'Oregon', 'PT', 1], ['PA', 'Pennsylvania', 'ET', 0],
    ['RI', 'Rhode Island', 'ET', 0], ['SC', 'South Carolina', 'ET', 0], ['SD', 'South Dakota', 'CT', 0],
    ['TN', 'Tennessee', 'CT', 1], ['TX', 'Texas', 'CT', 0], ['UT', 'Utah', 'MT', 0],
    ['VT', 'Vermont', 'ET', 0], ['VA', 'Virginia', 'ET', 1], ['WA', 'Washington', 'PT', 1],
    ['WV', 'West Virginia', 'ET', 0], ['WI', 'Wisconsin', 'CT', 1], ['WY', 'Wyoming', 'MT', 0],
  ];
  FV.STATES = STATE_ROWS.map(([code, name, tz, served]) => ({ code, name, tz, served: served === 1 }));

  FV.CLINICIANS = [
    {
      id: 'mc', name: 'Maya Chen', cred: 'PMHNP-BC', initials: 'MC',
      role: 'Psychiatric nurse practitioner',
      times: ['9:00 AM', '10:30 AM', '11:30 AM', '1:00 PM', '3:30 PM'],
    },
    {
      id: 'do', name: 'Daniel Ortiz', cred: 'MD', initials: 'DO',
      role: 'Psychiatrist',
      times: ['8:30 AM', '10:00 AM', '12:30 PM', '2:00 PM', '4:30 PM', '5:30 PM'],
    },
  ];

  FV.INSURERS = ['Aetna', 'Blue Cross Blue Shield', 'Cigna', 'UnitedHealthcare', 'Other or not listed'];

  FV.SAMPLE_PATIENT = {
    first: 'Alex', last: 'Morgan', email: 'alex.morgan@example.com', phone: '(415) 555-0136', consent: true,
  };

  /* Generic openers a clinician can use or ignore. Not clinical advice. */
  FV.OPENERS = {
    focus: ['What made you decide to book now?', 'Where does losing focus cost you most: work, study or home?', 'What have you already tried?'],
    anxiety: ['What made you decide to book now?', 'When does the worry show up most?', 'What helps, even a little?'],
    mood: ['What made you decide to book now?', 'How long has it felt this way?', 'What does a hard day look like?'],
    sleep: ['What made you decide to book now?', 'What does a typical night look like?', 'What have you already tried?'],
    unsure: ['What made you decide to book now?', 'If this visit goes well, what would be different afterwards?'],
  };

  /* Questions the booking flow leaves for the pre-visit health form. */
  FV.GAPS = ['Date of birth', 'Medical history', 'Current medications', 'Allergies'];
})();
