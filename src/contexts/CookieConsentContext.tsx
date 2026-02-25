import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import {
  getConsent,
  setConsent,
  clearPreferenceCookies,
  type ConsentLevel,
} from '@/lib/cookies';

interface CookieConsentContextType {
  /** null = banner not answered yet; 'essential' | 'all' = choice made */
  consent: ConsentLevel | null;
  acceptAll: () => void;
  rejectNonEssential: () => void;
  /** Whether we can store/read preference cookies (language, UI, filters) */
  allowPreferences: boolean;
}

const CookieConsentContext = createContext<CookieConsentContextType | undefined>(undefined);

export function CookieConsentProvider({ children }: { children: ReactNode }) {
  const [consent, setConsentState] = useState<ConsentLevel | null>(() => getConsent());

  const acceptAll = useCallback(() => {
    setConsent('all');
    setConsentState('all');
  }, []);

  const rejectNonEssential = useCallback(() => {
    setConsent('essential');
    clearPreferenceCookies();
    setConsentState('essential');
  }, []);

  const allowPreferences = consent === 'all';

  return (
    <CookieConsentContext.Provider
      value={{
        consent,
        acceptAll,
        rejectNonEssential,
        allowPreferences,
      }}
    >
      {children}
    </CookieConsentContext.Provider>
  );
}

export function useCookieConsent() {
  const ctx = useContext(CookieConsentContext);
  if (ctx === undefined) {
    throw new Error('useCookieConsent must be used within CookieConsentProvider');
  }
  return ctx;
}
