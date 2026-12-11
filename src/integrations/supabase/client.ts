import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const RECOVERY_FLAG = 'password_recovery';

function recoveryUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  if (hash.get('type') === 'recovery') return true;
  return new URLSearchParams(window.location.search).get('type') === 'recovery';
}

// Record the recovery link before the client removes it from the address bar.
if (recoveryUrl()) {
  try {
    sessionStorage.setItem(RECOVERY_FLAG, '1');
  } catch {
    // sessionStorage can be unavailable in private contexts
  }
}

// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  }
});

supabase.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY') {
    try {
      sessionStorage.setItem(RECOVERY_FLAG, '1');
    } catch {
      // ignore
    }
  }
});

export function passwordRecoveryPending(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return sessionStorage.getItem(RECOVERY_FLAG) === '1';
  } catch {
    return false;
  }
}

export function clearPasswordRecoveryFlag(): void {
  try {
    sessionStorage.removeItem(RECOVERY_FLAG);
  } catch {
    // ignore
  }
}