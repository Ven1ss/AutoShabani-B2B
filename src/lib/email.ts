/**
 * Signup email rules shared by the registration form.
 * The database enforces the same rules in public.is_valid_signup_email.
 */

export const DISPOSABLE_EMAIL_DOMAINS = [
  '10minutemail.com',
  '10minutemail.net',
  '1secmail.com',
  '1secmail.net',
  '1secmail.org',
  '20minutemail.com',
  'burnermail.io',
  'courriel.fr.nf',
  'discard.email',
  'discardmail.com',
  'dispostable.com',
  'dropmail.me',
  'email-fake.com',
  'emailfake.com',
  'emailondeck.com',
  'fakeinbox.com',
  'fakemail.net',
  'generator.email',
  'getairmail.com',
  'getnada.com',
  'grr.la',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'guerrillamailblock.com',
  'inboxkitten.com',
  'jetable.org',
  'mailcatch.com',
  'mailinator.com',
  'mailinator.net',
  'mailinator.org',
  'mailinator2.com',
  'mailnesia.com',
  'mailnull.com',
  'mintemail.com',
  'minuteinbox.com',
  'moakt.com',
  'mohmal.com',
  'mytemp.email',
  'notmailinator.com',
  'sharklasers.com',
  'spam4.me',
  'spamgourmet.com',
  'temp-mail.io',
  'temp-mail.org',
  'tempail.com',
  'tempinbox.com',
  'tempmail.com',
  'tempmail.ninja',
  'tempmail.plus',
  'tempmailaddress.com',
  'tempmailo.com',
  'throwaway.email',
  'throwawaymail.com',
  'tmpmail.net',
  'tmpmail.org',
  'trash-mail.com',
  'trashmail.com',
  'trashmail.de',
  'trashmail.net',
  'trashmail.org',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
] as const;

const DISPOSABLE = new Set<string>(DISPOSABLE_EMAIL_DOMAINS);

const RESERVED_DOMAINS = new Set([
  'example.com',
  'example.net',
  'example.org',
  'invalid',
  'localhost',
  'test.com',
]);

const RESERVED_TLDS = new Set(['example', 'invalid', 'local', 'localhost', 'test']);

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isDisposableDomain(domain: string): boolean {
  if (DISPOSABLE.has(domain) || RESERVED_DOMAINS.has(domain)) return true;
  for (const blocked of DISPOSABLE) {
    if (domain.endsWith(`.${blocked}`)) return true;
  }
  return false;
}

/** Returns an error message, or null when the address may be used to open an account. */
export function emailSignupError(email: string): string | null {
  const normalized = normalizeEmail(email);

  if (!normalized || normalized.length > 255) {
    return 'Please enter a valid email address';
  }

  if (!/^[^@\s]+@[^@\s]+$/.test(normalized)) {
    return 'Please enter a valid email address';
  }

  const at = normalized.lastIndexOf('@');
  const local = normalized.slice(0, at);
  const domain = normalized.slice(at + 1);

  if (!local || !domain || local.length > 64) {
    return 'Please enter a valid email address';
  }

  if (local.startsWith('.') || local.endsWith('.') || local.includes('..') || domain.includes('..')) {
    return 'Please enter a valid email address';
  }

  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) {
    return 'Please enter a valid email address';
  }

  const labels = domain.split('.');
  if (labels.length < 2) {
    return 'Please enter a valid email address with a proper domain';
  }

  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,24}$/.test(tld) || RESERVED_TLDS.has(tld)) {
    return 'Please enter a valid email address with a proper domain';
  }

  for (const label of labels) {
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) {
      return 'Please enter a valid email address';
    }
  }

  if (isDisposableDomain(domain)) {
    return 'Please use a real email address. Disposable and fake addresses are not allowed';
  }

  return null;
}

/** Syntax check for login and password reset. Does not block existing accounts. */
export function emailFormatError(email: string): string | null {
  const normalized = normalizeEmail(email);
  if (!normalized || normalized.length > 255 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)) {
    return 'Please enter a valid email address';
  }
  return null;
}
