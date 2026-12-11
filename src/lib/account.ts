import { supabase } from '@/integrations/supabase/client';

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

type AccountMetadata = {
  first_name?: string | null;
  last_name?: string | null;
  phone?: string | null;
  terms_accepted?: boolean | string | null;
  privacy_accepted?: boolean | string | null;
  terms_version?: string | null;
} | null | undefined;

function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function accepted(value: unknown): boolean {
  return value === true || value === 'true';
}

export function accountDetailsComplete(profile: AccountProfile, metadata?: AccountMetadata): boolean {
  const first = textOf(profile?.first_name) || textOf(metadata?.first_name);
  const last = textOf(profile?.last_name) || textOf(metadata?.last_name);
  const phone = textOf(profile?.phone) || textOf(metadata?.phone);
  const termsVersion = textOf(profile?.terms_version) || textOf(metadata?.terms_version);
  const termsOk = Boolean(profile?.terms_accepted_at) || accepted(metadata?.terms_accepted);
  const privacyOk = Boolean(profile?.privacy_accepted_at) || accepted(metadata?.privacy_accepted);
  return first.length >= 2 && last.length >= 2 && phone.length >= 8 && termsOk && privacyOk && termsVersion === TERMS_VERSION;
}

function missingAccountFunction(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  return error.code === 'PGRST202' || /could not find the function|schema cache/i.test(error.message || '');
}

/** Saves identity and consent. Uses the database function when it exists, and the account metadata when the hosted database has not been migrated yet. */
export async function saveAccountDetails(input: {
  userId: string;
  firstName: string;
  lastName: string;
  phone: string;
  marketing: boolean;
}): Promise<{ error: { message: string } | null }> {
  const firstName = normalizePersonName(input.firstName);
  const lastName = normalizePersonName(input.lastName);
  const phone = normalizeAccountPhone(input.phone);
  const { error } = await supabase.rpc('complete_account_details', {
    p_first_name: firstName,
    p_last_name: lastName,
    p_phone: phone,
    p_accept_terms: true,
    p_accept_privacy: true,
    p_marketing: input.marketing,
  });
  if (!error) return { error: null };
  if (!missingAccountFunction(error)) return { error };

  await supabase
    .from('profiles')
    .update({
      full_name: `${firstName} ${lastName}`,
      phone,
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.userId);

  const { error: metadataError } = await supabase.auth.updateUser({
    data: {
      first_name: firstName,
      last_name: lastName,
      full_name: `${firstName} ${lastName}`,
      phone,
      terms_accepted: true,
      privacy_accepted: true,
      marketing_consent: input.marketing,
      terms_version: TERMS_VERSION,
    },
  });
  return { error: metadataError ? { message: metadataError.message } : null };
}
