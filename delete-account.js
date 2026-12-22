// Deletes an account without the app. The code from the email proves that the account is theirs.
'use strict';

const SERVER = 'https://tgvzfqrbhorrqhfvhzpw.supabase.co';
// Public by design, the same key is in the app. It gives no rights without a sign-in.
const PUBLISHABLE_KEY = 'sb_publishable_qBKCat6LUlvRP0usGV_krA_egBvRY6_';
const TIMEOUT_MS = 20000;
const OFFLINE = 'That did not work. Check your connection and try again.';

const byId = (id) => document.getElementById(id);
const ask = byId('ask');
const confirmation = byId('confirm');
let email = '';
/** The sign-in, only in memory. Kept so that a failed deletion can be tried again. */
let token = '';

function post(path, body) {
  return fetch(SERVER + path, {
    method: 'POST',
    headers: {
      apikey: PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

function mark(input, isWrong) {
  byId(`${input.name}-error`).hidden = !isWrong;
  input.setAttribute('aria-invalid', String(isWrong));
  if (isWrong) input.focus();
  return isWrong;
}

/** Runs one step at a time and shows what went wrong. */
async function run(form, busyText, work) {
  const button = form.querySelector('button[type=submit]');
  const problem = form.querySelector('[role=alert]');
  if (button.disabled) return;
  const text = button.textContent;
  button.disabled = true;
  button.textContent = busyText;
  problem.textContent = '';
  try {
    problem.textContent = (await work()) ?? '';
  } catch {
    problem.textContent = OFFLINE;
  }
  button.disabled = false;
  button.textContent = text;
}

function show(form) {
  ask.hidden = form !== ask;
  confirmation.hidden = form !== confirmation;
}

ask.addEventListener('submit', (event) => {
  event.preventDefault();
  const input = ask.elements.email;
  if (mark(input, !/^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(input.value.trim()))) return;
  void run(ask, 'Sending…', async () => {
    email = input.value.trim().toLowerCase();
    token = '';
    // Never creates an account. For an unknown email the answer is 4xx, and the page says the same.
    const response = await post('/auth/v1/otp', { email, create_user: false });
    if (response.status === 429) return 'Please wait a minute before you ask for another code.';
    if (response.status >= 500) return OFFLINE;
    confirmation.reset();
    byId('sent').textContent = `If there is an account for ${email}, a code is on its way. Check your spam folder too.`;
    show(confirmation);
    byId('sent').focus();
  });
});

confirmation.addEventListener('submit', (event) => {
  event.preventDefault();
  const { code, sure } = confirmation.elements;
  const digits = code.value.replace(/\s/g, '');
  const isCodeWrong = mark(code, !/^\d{6,10}$/.test(digits));
  byId('sure-error').hidden = sure.checked;
  if (isCodeWrong) return;
  if (mark(sure, !sure.checked)) return;
  void run(confirmation, 'Deleting…', async () => {
    if (!token) {
      const signIn = await post('/auth/v1/verify', { type: 'email', email, token: digits });
      if (signIn.status === 429) return 'Too many attempts. Please try again later.';
      if (signIn.status >= 500) return OFFLINE;
      if (!signIn.ok) return 'This code is wrong or too old. Check it or get a new one.';
      token = (await signIn.json()).access_token;
    }
    const deletion = await post('/functions/v1/delete-account', {});
    if (!deletion.ok) return 'Your account was not deleted. Please try again.';
    token = '';
    confirmation.hidden = true;
    byId('done').hidden = false;
    byId('done').focus();
  });
});

byId('back').addEventListener('click', () => {
  token = '';
  show(ask);
  ask.elements.email.focus();
});
