/**
 * Admin referral link (/r/<code>): the first link a browser opened is kept
 * for 60 days and attached to the account if it signs up in that time.
 * Nothing about it is shown to the visitor; only admins see the result.
 */
export const REFERRAL_COOKIE = "mesto_ref";
export const REFERRAL_VISITOR_COOKIE = "mesto_rv";
export const REFERRAL_MAX_AGE = 60 * 60 * 24 * 60;

const codePattern = /^[a-z0-9]{3,24}$/;

/** Normalised manager code, or null when the value cannot be one. */
export function referralCode(value: string | null | undefined) {
  const code = value?.trim().toLowerCase();
  return code && codePattern.test(code) ? code : null;
}

const visitorPattern = /^[A-Za-z0-9_-]{16,64}$/;
export function referralVisitor(value: string | null | undefined) {
  return value && visitorPattern.test(value) ? value : null;
}
