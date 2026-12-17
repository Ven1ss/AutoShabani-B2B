import { supabase } from '@/integrations/supabase/client';
import {
  DebtRuleError,
  bestStoredLedger,
  businessToday,
  emptyLedger,
  ledgerFromStoredText,
  type Ledger,
  type LedgerClock,
} from '@/lib/debtLedger';

const PREFIX = 'autoshabani-debt-ledger:';
const BACKUP_PREFIX = 'autoshabani-debt-ledger-backup:';
const QUERY_TYPE = 'debt_ledger';
const BACKUP_TYPE = 'debt_ledger_backup';
const UNREADABLE = 'VALIDATION: The saved debt book could not be read. Nothing was changed.';
const WIPE = 'VALIDATION: The save would erase every customer. Nothing was changed.';

type StoreError = { code?: string; message?: string; details?: string | null };

export function missingDebtFunction(error: StoreError | null): boolean {
  if (!error) return false;
  return error.code === 'PGRST202' || /could not find the function|schema cache/i.test(error.message || '');
}

function revisionOf(queryText: string, prefix: string): number {
  const value = Number(queryText.slice(prefix.length));
  return Number.isFinite(value) ? value : 0;
}

async function adminId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new DebtRuleError('NOT_AUTHORIZED');
  return data.user.id;
}

async function clock(): Promise<LedgerClock> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new DebtRuleError('NOT_AUTHORIZED');
  const now = new Date();
  return {
    now: now.toISOString(),
    today: businessToday(now),
    adminId: data.user.id,
    newId: () => crypto.randomUUID(),
  };
}

interface StoreRow {
  id: string;
  query_text: string;
  response_text: string;
}

async function loadRows(): Promise<StoreRow[]> {
  const { data, error } = await supabase
    .from('ai_query_logs')
    .select('id, query_text, response_text')
    .eq('query_type', QUERY_TYPE)
    .like('query_text', `${PREFIX}%`);
  if (error) {
    if (error.code === '42501') throw new DebtRuleError('NOT_AUTHORIZED');
    throw error;
  }
  return (data ?? []) as StoreRow[];
}

function newest(rows: StoreRow[]): StoreRow | null {
  return rows.reduce<StoreRow | null>((best, row) => {
    if (!best || revisionOf(row.query_text, PREFIX) > revisionOf(best.query_text, PREFIX)) return row;
    return best;
  }, null);
}

function asCopies(rows: StoreRow[], prefix: string) {
  return rows.map((row) => ({ revision: revisionOf(row.query_text, prefix), text: row.response_text }));
}

async function loadBackups(): Promise<StoreRow[]> {
  const { data, error } = await supabase
    .from('ai_query_logs')
    .select('id, query_text, response_text')
    .eq('query_type', BACKUP_TYPE);
  if (error) {
    if (error.code === '42501') throw new DebtRuleError('NOT_AUTHORIZED');
    throw error;
  }
  return (data ?? []) as StoreRow[];
}

async function savedBook(): Promise<{ ledger: Ledger; live: StoreRow | null }> {
  const rows = await loadRows();
  const live = newest(rows);
  const fromLive = bestStoredLedger(asCopies(rows, PREFIX));
  if (fromLive && fromLive.customers.length > 0) return { ledger: fromLive, live };
  const backups = await loadBackups();
  const recovered = bestStoredLedger([...asCopies(rows, PREFIX), ...asCopies(backups, BACKUP_PREFIX)]);
  if (recovered) return { ledger: recovered, live };
  const unreadable = [...rows, ...backups].some((row) => row.response_text && !ledgerFromStoredText(row.response_text));
  if (unreadable) throw new DebtRuleError(UNREADABLE);
  return { ledger: emptyLedger(), live };
}

async function keepCopy(row: StoreRow) {
  const { error } = await supabase.from('ai_query_logs').insert({
    user_id: await adminId(),
    query_text: `${BACKUP_PREFIX}${revisionOf(row.query_text, PREFIX)}`,
    query_type: BACKUP_TYPE,
    response_text: row.response_text,
    created_at: '2000-01-01T00:00:00.000Z',
  });
  if (error) {
    if (error.code === '42501') throw new DebtRuleError('NOT_AUTHORIZED');
    throw error;
  }
}

async function persist(row: StoreRow | null, ledger: Ledger) {
  const revision = row ? revisionOf(row.query_text, PREFIX) + 1 : 1;
  const queryText = `${PREFIX}${revision}`;
  const responseText = JSON.stringify(ledger);
  if (!row) {
    const { error } = await supabase.from('ai_query_logs').insert({
      user_id: await adminId(),
      query_text: queryText,
      query_type: QUERY_TYPE,
      response_text: responseText,
      created_at: '2000-01-01T00:00:00.000Z',
    });
    if (error) {
      if (error.code === '42501') throw new DebtRuleError('NOT_AUTHORIZED');
      throw error;
    }
    return;
  }

  await keepCopy(row);
  const { data, error } = await supabase
    .from('ai_query_logs')
    .update({ query_text: queryText, response_text: responseText })
    .eq('id', row.id)
    .eq('query_text', row.query_text)
    .select('id');
  if (error) {
    if (error.code === '42501') throw new DebtRuleError('NOT_AUTHORIZED');
    throw error;
  }
  if (!data || data.length === 0) throw new DebtRuleError('CONFLICT');
}

export async function readLedger<T>(fn: (ledger: Ledger, today: string) => T): Promise<T> {
  const { ledger } = await savedBook();
  return fn(ledger, businessToday());
}

export async function writeLedger<T>(fn: (ledger: Ledger, clockValue: LedgerClock) => { ledger: Ledger; result: T }): Promise<T> {
  let last: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const { ledger: book, live } = await savedBook();
      const ctx = await clock();
      const next = fn(book, ctx);
      if (book.customers.length > 0 && next.ledger.customers.length === 0) throw new DebtRuleError(WIPE);
      await persist(live, next.ledger);
      return next.result;
    } catch (error) {
      last = error;
      if (error instanceof DebtRuleError && error.message === 'CONFLICT') continue;
      throw error;
    }
  }
  throw last;
}
