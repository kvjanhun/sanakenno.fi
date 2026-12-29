const LOGIN_ERRORS: Record<string, string> = {
  denied: 'Tällä Google-tilillä ei ole pääsyä ylläpitoon.',
  cancelled: 'Kirjautuminen peruttiin.',
  busy: 'Liian monta yritystä, odota hetki.',
  failed: 'Google-kirjautuminen epäonnistui. Yritä uudelleen.',
};

/** Return the message for the `login_error` that the server put in the address after a sign-in. */
export function readLoginError(): string | null {
  const query = window.location.hash.split('?')[1];
  const code = new URLSearchParams(query).get('login_error');
  if (!code) return null;
  return LOGIN_ERRORS[code] ?? LOGIN_ERRORS.failed!;
}

/** Remove the code from the address, so a reload does not show an old error. */
export function clearLoginError(): void {
  if (readLoginError() === null) return;
  window.history.replaceState(window.history.state, '', '#/admin');
}
