import { supabase } from '@/integrations/supabase/client';
import {
  DebtRuleError,
  businessToday,
  emptyLedger,
  parseLedger,
  type Ledger,
  type LedgerClock,
} from '@/lib/debtLedger';

const PREFIX = 'autoshabani-debt-ledger:';
const QUERY_TYPE = 'debt_ledger';

type StoreError = { code?: string; message?: string; details?: string | null };

export function missingDebtFunction(error: StoreError | null): boolean {
  if (!error) return false;
  return error.code === 'PGRST202' || /could not find the function|schema cache/i.test(error.message || '');
}

function revisionOf(queryText: string): number {
  const value = Number(queryText.slice(PREFIX.length));
  return Number.isFinite(value) ? value : 0;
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
    if (!best || revisionOf(row.query_text) > revisionOf(best.query_text)) return row;
    return best;
  }, null);
}

async function persist(row: StoreRow | null, ledger: Ledger) {
  const revision = row ? revisionOf(row.query_text) + 1 : 1;
  const queryText = `${PREFIX}${revision}`;
  const responseText = JSON.stringify(ledger);
  if (!row) {
    const { data, error: userError } = await supabase.auth.getUser();
    if (userError || !data.user) throw new DebtRuleError('NOT_AUTHORIZED');
    const { error } = await supabase.from('ai_query_logs').insert({
      user_id: data.user.id,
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
  const rows = await loadRows();
  const row = newest(rows);
  const ledger = row ? parseLedger(row.response_text) : emptyLedger();
  return fn(ledger, businessToday());
}

export async function writeLedger<T>(fn: (ledger: Ledger, clockValue: LedgerClock) => { ledger: Ledger; result: T }): Promise<T> {
  let last: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const rows = await loadRows();
      const row = newest(rows);
      const ledger = row ? parseLedger(row.response_text) : emptyLedger();
      const ctx = await clock();
      const next = fn(ledger, ctx);
      await persist(row, next.ledger);
      const extras = rows.filter((item) => row && item.id !== row.id);
      if (extras.length > 0) {
        await supabase.from('ai_query_logs').delete().in('id', extras.map((item) => item.id));
      }
      return next.result;
    } catch (error) {
      last = error;
      if (error instanceof DebtRuleError && error.message === 'CONFLICT') continue;
      throw error;
    }
  }
  throw last;
}
