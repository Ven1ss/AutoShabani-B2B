/**
 * Lightweight cookie helpers for non-sensitive data only.
 * Do not store passwords or sensitive personal data in cookies.
 * Auth sessions: use secure, HTTP-only cookies set by your backend when possible.
 */

const COOKIE_CONSENT_DAYS = 365;
const PREFERENCES_DAYS = 30;

function isSecure() {
  return typeof location !== 'undefined' && location.protocol === 'https:';
}

export interface CookieOptions {
  maxAgeDays?: number;
  path?: string;
  sameSite?: 'Strict' | 'Lax' | 'None';
}

const defaultOptions: Required<CookieOptions> = {
  maxAgeDays: PREFERENCES_DAYS,
  path: '/',
  sameSite: 'Lax',
};

export function setCookie(
  name: string,
  value: string,
  options: CookieOptions = {}
): void {
  const { maxAgeDays, path, sameSite } = { ...defaultOptions, ...options };
  const maxAge = maxAgeDays * 24 * 60 * 60;
  const secure = isSecure();
  let cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; path=${path}; max-age=${maxAge}; SameSite=${sameSite}`;
  if (secure) cookie += '; Secure';
  document.cookie = cookie;
}

export function getCookie(name: string): string | null {
  const nameEq = `${encodeURIComponent(name)}=`;
  const ca = document.cookie.split(';');
  for (let i = 0; i < ca.length; i++) {
    let c = ca[i];
    while (c.charAt(0) === ' ') c = c.slice(1);
    if (c.indexOf(nameEq) === 0) {
      return decodeURIComponent(c.slice(nameEq.length));
    }
  }
  return null;
}

export function deleteCookie(name: string, path = '/'): void {
  document.cookie = `${encodeURIComponent(name)}=; path=${path}; max-age=0`;
}

export type ConsentLevel = 'essential' | 'all';

export const COOKIE_CONSENT_NAME = 'cookie_consent';
export const PREFERENCES_COOKIE_NAME = 'prefs';

export function getConsent(): ConsentLevel | null {
  const raw = getCookie(COOKIE_CONSENT_NAME);
  if (raw === 'essential' || raw === 'all') return raw;
  return null;
}

export function setConsent(level: ConsentLevel): void {
  setCookie(COOKIE_CONSENT_NAME, level, { maxAgeDays: COOKIE_CONSENT_DAYS });
}

export interface StoredPreferences {
  language?: 'en' | 'sq';
  viewMode?: 'list' | 'grid';
  showOutOfStock?: boolean;
  priceSort?: 'lowest' | 'highest';
}

export function getStoredPreferences(): StoredPreferences | null {
  const consent = getConsent();
  if (consent !== 'all') return null;
  const raw = getCookie(PREFERENCES_COOKIE_NAME);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredPreferences;
    return parsed;
  } catch {
    return null;
  }
}

export function setStoredPreferences(prefs: StoredPreferences): void {
  if (getConsent() !== 'all') return;
  setCookie(PREFERENCES_COOKIE_NAME, JSON.stringify(prefs), {
    maxAgeDays: PREFERENCES_DAYS,
  });
}

export function clearPreferenceCookies(): void {
  deleteCookie(PREFERENCES_COOKIE_NAME);
}
