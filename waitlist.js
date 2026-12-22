// The sign-up form of the beta. The list lives in Supabase, this page can only add to it.
'use strict';

// Shows the form. The server has its own switch: select admin.open_waitlist(true);
const IS_OPEN = false;
const ENDPOINT = 'https://tgvzfqrbhorrqhfvhzpw.supabase.co/functions/v1/waitlist';
// Raise it (here and in the Edge Function) when the text of the consent changes.
const CONSENT_VERSION = 1;
const TIMEOUT_MS = 15000;

const COUNTRIES =
  'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');

const PROBLEMS = {
  closed: 'Sign-ups are closed at the moment. Please try again later.',
  too_many: 'Too many attempts. Please try again in an hour.',
  full: 'Many people signed up today. Please try again tomorrow.',
  invalid_email: 'This email does not look right. Please check it.',
  other: 'That did not work. Check your connection and try again.',
};

const byId = (id) => document.getElementById(id);
const form = byId('waitlist');
const fields = form.elements;
const button = form.querySelector('button');

byId('soon').hidden = IS_OPEN;
form.hidden = !IS_OPEN;

const names = new Intl.DisplayNames(['en'], { type: 'region' });
COUNTRIES.map((code) => [names.of(code), code])
  .sort((a, b) => a[0].localeCompare(b[0], 'en'))
  .forEach(([name, code]) => fields.country.add(new Option(name, code)));

/** Shows or hides the text under a field. */
function mark(name, isWrong) {
  byId(`${name}-error`).hidden = !isWrong;
  const inputs = name === 'platform' ? [...fields.platform] : [fields[name]];
  inputs.forEach((input) => input.setAttribute('aria-invalid', String(isWrong)));
  return isWrong ? inputs[0] : null;
}

function findWrongField() {
  const email = fields.email.value.trim();
  const wrong = [
    mark('email', !/^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(email)),
    mark('platform', !fields.platform.value),
    mark('country', !fields.country.value),
    mark('isAdult', !fields.isAdult.checked),
    mark('consent', !fields.consent.checked),
  ];
  return wrong.find(Boolean);
}

form.addEventListener('change', ({ target }) => {
  if (byId(`${target.name}-error`)) mark(target.name, false);
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  byId('problem').textContent = '';
  const wrong = findWrongField();
  if (wrong) return wrong.focus();

  button.disabled = true;
  button.textContent = 'Sending…';
  let status = 'other';
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        email: fields.email.value.trim(),
        platform: fields.platform.value,
        country: fields.country.value,
        isAdult: fields.isAdult.checked,
        consent: fields.consent.checked,
        consentVersion: CONSENT_VERSION,
        website: fields.website.value,
      }),
    });
    const answer = await response.json();
    status = answer.status ?? answer.error;
  } catch {
    // No connection or no answer in time.
  }
  button.disabled = false;
  button.textContent = 'Join the waitlist';
  if (status !== 'ok') {
    byId('problem').textContent = PROBLEMS[status] ?? PROBLEMS.other;
    return;
  }
  form.reset();
  form.hidden = true;
  byId('thanks').hidden = false;
  byId('thanks').focus();
});
