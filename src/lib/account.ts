/** Bump this when the Terms of Use or Privacy Notice change in a way that needs a new acceptance. */
export const TERMS_VERSION = '2026-12-11';

export function normalizePersonName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function personNameError(value: string): string | null {
  const name = normalizePersonName(value);
  if (name.length < 2 || name.length > 80) {
    return 'Please enter your real name';
  }
  if (/[0-9<>]/.test(name)) {
    return 'Please enter your name without numbers';
  }
  return null;
}

export function phoneAccountError(phone: string): string | null {
  const cleaned = phone.replace(/[\s\-()]/g, '');
  if (!/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return 'Please enter a valid phone number in international format';
  }
  const fakeNumbers = ['+1234567890', '+0000000000', '+1111111111', '+9999999999'];
  if (fakeNumbers.includes(cleaned)) {
    return 'Please use a real phone number';
  }
  return null;
}

export function normalizeAccountPhone(phone: string): string {
  return phone.replace(/[\s\-()]/g, '');
}

export function splitFullName(fullName: string | null | undefined): { first: string; last: string } {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: '', last: '' };
  if (parts.length === 1) return { first: parts[0], last: '' };
  return { first: parts.slice(0, -1).join(' '), last: parts[parts.length - 1] };
}

type AccountProfile = {
  first_name?: string | null;
  last_name?: string | null;
  phone?: string | null;
  terms_accepted_at?: string | null;
  privacy_accepted_at?: string | null;
  terms_version?: string | null;
} | null | undefined;

export function accountDetailsComplete(profile: AccountProfile): boolean {
  if (!profile) return false;
  const first = profile.first_name?.trim() ?? '';
  const last = profile.last_name?.trim() ?? '';
  const phone = profile.phone?.trim() ?? '';
  return (
    first.length >= 2 &&
    last.length >= 2 &&
    phone.length >= 8 &&
    Boolean(profile.terms_accepted_at) &&
    Boolean(profile.privacy_accepted_at) &&
    profile.terms_version === TERMS_VERSION
  );
}
