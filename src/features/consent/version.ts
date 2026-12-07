/**
 * Version of the terms + privacy policy that people accept at sign-up.
 * Bump it (to the date of the change) only for a material change that needs
 * fresh consent: everyone is then asked to accept again at the next visit
 * to their account. Small wording fixes only change LEGAL_UPDATED.
 */
export const CONSENT_VERSION = "2026-12-07";

/** Short-lived cookie that carries a register-page choice through Google. */
export const CONSENT_COOKIE = "mesto-signup-consent";
