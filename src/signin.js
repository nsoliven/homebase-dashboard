// Automatic sign-in: when Homebase has no session, go straight to Authentik.
// If Authentik still remembers the browser, this returns without a password prompt.
const ATTEMPT = 'homebase-signin-attempt', SIGNED_OUT = 'homebase-signed-out', RETRY_MS = 60_000;

export const loginPath = (loc = window.location) => `/auth/login?returnTo=${encodeURIComponent(loc.pathname + loc.search + loc.hash)}`;

/** True unless the user just signed out, or an automatic attempt already ran in the last minute (avoids loops). */
export function shouldAutoSignIn(storage, now = Date.now()) {
  try {
    if (storage.getItem(SIGNED_OUT)) return false;
    return now - Number(storage.getItem(ATTEMPT) || 0) > RETRY_MS;
  } catch { return false; }
}
export function noteAutoSignIn(storage, now = Date.now()) { try { storage.setItem(ATTEMPT, String(now)); } catch { /* storage unavailable */ } }
export function markSignedOut(storage) { try { storage.setItem(SIGNED_OUT, '1'); } catch { /* storage unavailable */ } }
export function clearSignedOut(storage) { try { storage.removeItem(SIGNED_OUT); } catch { /* storage unavailable */ } }
