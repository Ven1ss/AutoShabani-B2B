import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import * as ledger from '@/lib/debtLedger';
import { missingDebtFunction, readLedger, writeLedger } from '@/lib/debtStore';

export type DebtStatus = 'unpaid' | 'partial' | 'paid' | 'overdue' | 'void';
export type DebtMethod = 'cash' | 'bank_transfer' | 'other';
export type DebtFilter = 'active' | 'debt' | 'overdue' | 'settled' | 'archived' | 'all';
export type DebtSort = 'debt' | 'oldest' | 'name';

export interface DebtCustomer {
  id: string;
  customer_code: string;
  full_name: string;
  company_name: string | null;
  phone: string;
  address: string | null;
  username: string | null;
  email: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface DebtCustomerRow extends DebtCustomer {
  total_purchases: number;
  total_paid: number;
  outstanding: number;
  open_invoices: number;
  overdue_invoices: number;
  oldest_overdue: string | null;
}

export interface DebtInvoiceItem {
  id?: string;
  description: string;
  sku: string | null;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface DebtInvoice {
  id: string;
  customer_id: string;
  invoice_number: string;
  purchase_date: string;
  due_date: string | null;
  description: string;
  notes: string | null;
  total_amount: number;
  amount_paid: number;
  remaining: number;
  status: DebtStatus;
  voided_at?: string | null;
  items: DebtInvoiceItem[];
}

export interface DebtAllocation {
  invoice_id: string;
  invoice_number: string;
  allocated_amount: number;
}

export interface DebtPayment {
  id: string;
  payment_date: string;
  amount: number;
  payment_method: DebtMethod;
  reference_number: string | null;
  notes: string | null;
  created_at?: string;
  reversed_at: string | null;
  reversal_reason: string | null;
  allocations: DebtAllocation[];
}

export interface DebtDetail {
  customer: DebtCustomer;
  summary: {
    total_purchases: number;
    total_paid: number;
    outstanding: number;
    unpaid_count: number;
    overdue_count: number;
  };
  invoices: DebtInvoice[];
  payments: DebtPayment[];
}

export interface DebtDashboard {
  from: string;
  to: string;
  outstanding: number;
  customers_with_debt: number;
  open_invoices: number;
  payments_received: number;
  overdue: number;
  purchases_in_range: number;
  recent_audit: DebtAuditRow[];
}

export interface DebtBucket {
  key: 'current' | 'd1_30' | 'd31_60' | 'd61_90' | 'd90_plus';
  amount: number;
  invoices: number;
  customers: number;
}

export interface DebtAgingCustomer {
  id: string;
  customer_code: string;
  full_name: string;
  company_name: string | null;
  phone: string;
  outstanding: number;
  oldest_overdue: string | null;
  bucket: DebtBucket['key'];
}

export interface DebtAging {
  as_of: string;
  buckets: DebtBucket[];
  customers: DebtAgingCustomer[];
}

export interface DebtReport {
  from: string;
  to: string;
  total_outstanding: number;
  payments_received: number;
  purchases_on_credit: number;
  open_invoices: number;
  overdue: number;
  highest_debts: { id: string; customer_code: string; full_name: string; phone: string; outstanding: number }[];
  settled_customers: { id: string; customer_code: string; full_name: string; phone: string; total_purchases: number; total_paid: number }[];
  payments: {
    id: string;
    payment_date: string;
    amount: number;
    payment_method: DebtMethod;
    reference_number: string | null;
    customer_id: string;
    customer_code: string;
    full_name: string;
  }[];
  monthly: { month: string; purchases: number; payments: number; outstanding_after: number }[];
}

export interface DebtAuditRow {
  id: string;
  admin_user_id?: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface DebtMatch {
  id: string;
  customer_code: string;
  full_name: string;
  company_name: string | null;
  phone: string;
  email: string | null;
}

type DebtError = { message?: string; details?: string | null };

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatEur(value: number | string | null | undefined): string {
  const amount = typeof value === 'string' ? Number(value) : value ?? 0;
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' }).format(Number.isFinite(amount) ? amount : 0);
}

export function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function dateRange(preset: 'today' | '7' | '30' | 'month' | 'year'): { from: string; to: string } {
  const now = new Date();
  const to = isoDate(now);
  if (preset === 'today') return { from: to, to };
  if (preset === '7') {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { from: isoDate(start), to };
  }
  if (preset === '30') {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    return { from: isoDate(start), to };
  }
  if (preset === 'month') return { from: isoDate(new Date(now.getFullYear(), now.getMonth(), 1)), to };
  return { from: isoDate(new Date(now.getFullYear(), 0, 1)), to };
}

export function isDuplicateCustomer(error: DebtError): boolean {
  return (error.message || '').includes('DUPLICATE_CUSTOMER');
}

export function duplicateMatches(error: DebtError): DebtMatch[] {
  if (!error.details) return [];
  try {
    const parsed = JSON.parse(error.details) as DebtMatch[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function debtErrorText(error: DebtError, fallback: string): string {
  const message = error.message || '';
  if (message.includes('NOT_AUTHORIZED')) return fallback;
  const validation = message.split('VALIDATION:').pop();
  if (message.includes('VALIDATION:') && validation) return validation.trim();
  if (message.includes('DUPLICATE_CUSTOMER')) return fallback;
  return message || fallback;
}

let debtSource: Promise<'sql' | 'ledger'> | null = null;

function sourceOfDebts(): Promise<'sql' | 'ledger'> {
  if (!debtSource) {
    debtSource = chooseDebtSource().catch((error) => {
      debtSource = null;
      throw error;
    });
  }
  return debtSource;
}

async function chooseDebtSource(): Promise<'sql' | 'ledger'> {
  const probe = await supabase.rpc('debt_search_customers', {
    p_query: '',
    p_filter: 'all',
    p_sort: 'name',
    p_limit: 1,
    p_offset: 0,
  });
  if (probe.error) {
    if (missingDebtFunction(probe.error)) return 'ledger';
    throw probe.error;
  }
  const found = probe.data as { total?: number } | null;
  if ((found?.total ?? 0) > 0) return 'sql';
  const book = await readLedger((value) => value);
  if (book.customers.length === 0) return 'sql';
  const imported = await supabase.rpc('debt_import_ledger', { p_ledger: book as unknown as Json });
  if (imported.error) return 'ledger';
  return 'sql';
}

async function call<T>(
  run: () => PromiseLike<{ data: Json | null; error: DebtError | null }>,
  fallback: () => Promise<T>,
): Promise<T> {
  if (await sourceOfDebts() === 'ledger') return fallback();
  const { data, error } = await run();
  if (!error) return data as T;
  if (missingDebtFunction(error)) return fallback();
  throw error;
}

export function searchCustomers(query: string, filter: DebtFilter, sort: DebtSort, limit: number, offset: number) {
  return call<{ total: number; rows: DebtCustomerRow[] }>(() => supabase.rpc('debt_search_customers', {
    p_query: query,
    p_filter: filter,
    p_sort: sort,
    p_limit: limit,
    p_offset: offset,
  }), () => readLedger((book, today) => ledger.searchCustomers(book, query, filter, sort, limit, offset, today) as { total: number; rows: DebtCustomerRow[] }));
}

export function loadDashboard(from: string, to: string) {
  return call<DebtDashboard>(() => supabase.rpc('debt_dashboard', { p_from: from, p_to: to }), () => readLedger((book, today) => ledger.dashboard(book, from, to, today) as DebtDashboard));
}

export function loadCustomer(id: string) {
  return call<DebtDetail>(() => supabase.rpc('debt_customer_detail', { p_customer_id: id }), () => readLedger((book, today) => ledger.customerDetail(book, id, today) as DebtDetail));
}

export function loadAging(bucket: string | null) {
  return call<DebtAging>(() => supabase.rpc('debt_aging', { p_bucket: bucket }), () => readLedger((book, today) => ledger.aging(book, bucket, today) as DebtAging));
}

export function loadReport(from: string, to: string) {
  return call<DebtReport>(() => supabase.rpc('debt_report', { p_from: from, p_to: to }), () => readLedger((book, today) => ledger.report(book, from, to, today) as DebtReport));
}

export function loadAudit(limit: number, offset: number) {
  return call<{ total: number; rows: DebtAuditRow[] }>(() => supabase.rpc('debt_audit_log', {
    p_limit: limit,
    p_offset: offset,
  }), () => readLedger((book) => ledger.auditLog(book, limit, offset) as { total: number; rows: DebtAuditRow[] }));
}

export interface CustomerInput {
  id?: string | null;
  fullName: string;
  companyName: string;
  phone: string;
  address: string;
  username: string;
  email: string;
  notes: string;
  acknowledge: boolean;
}

export function saveCustomer(input: CustomerInput) {
  return call<DebtCustomer>(() => supabase.rpc('debt_save_customer', {
    p_id: input.id ?? null,
    p_full_name: input.fullName,
    p_company_name: input.companyName,
    p_phone: input.phone,
    p_address: input.address,
    p_username: input.username,
    p_email: input.email,
    p_notes: input.notes,
    p_acknowledge: input.acknowledge,
  }), () => writeLedger((book, ctx) => ledger.saveCustomer(book, input, ctx) as { ledger: ledger.Ledger; result: DebtCustomer }));
}

export function archiveCustomer(id: string, archive: boolean) {
  return call<{ id: string; archived_at: string | null }>(() => supabase.rpc('debt_archive_customer', {
    p_id: id,
    p_archive: archive,
  }), () => writeLedger((book, ctx) => ledger.archiveCustomer(book, id, archive, ctx)));
}

export function createInvoice(input: {
  customerId: string;
  invoiceNumber: string;
  purchaseDate: string;
  dueDate: string;
  description: string;
  notes: string;
  items: { description: string; sku: string; quantity: number; unit_price: number }[];
}) {
  return call<DebtInvoice>(() => supabase.rpc('debt_create_invoice', {
    p_customer_id: input.customerId,
    p_invoice_number: input.invoiceNumber,
    p_purchase_date: input.purchaseDate,
    p_due_date: input.dueDate || null,
    p_description: input.description,
    p_notes: input.notes,
    p_items: input.items as unknown as Json,
  }), () => writeLedger((book, ctx) => ledger.createInvoice(book, {
    customerId: input.customerId,
    invoiceNumber: input.invoiceNumber,
    purchaseDate: input.purchaseDate,
    dueDate: input.dueDate,
    description: input.description,
    notes: input.notes,
    items: input.items,
  }, ctx) as { ledger: ledger.Ledger; result: DebtInvoice }));
}

export function updateInvoice(input: {
  invoiceId: string;
  invoiceNumber: string;
  purchaseDate: string;
  dueDate: string;
  description: string;
  notes: string;
  items: { description: string; sku: string; quantity: number; unit_price: number }[] | null;
}) {
  return call<DebtInvoice>(() => supabase.rpc('debt_update_invoice', {
    p_invoice_id: input.invoiceId,
    p_invoice_number: input.invoiceNumber,
    p_purchase_date: input.purchaseDate,
    p_due_date: input.dueDate || null,
    p_description: input.description,
    p_notes: input.notes,
    p_items: input.items as unknown as Json,
  }), () => writeLedger((book, ctx) => ledger.updateInvoice(book, {
    invoiceId: input.invoiceId,
    invoiceNumber: input.invoiceNumber,
    purchaseDate: input.purchaseDate,
    dueDate: input.dueDate,
    description: input.description,
    notes: input.notes,
    items: input.items,
  }, ctx) as { ledger: ledger.Ledger; result: DebtInvoice }));
}

export function voidInvoice(id: string, reason: string) {
  return call<DebtInvoice>(() => supabase.rpc('debt_void_invoice', { p_invoice_id: id, p_reason: reason }), () => writeLedger((book, ctx) => ledger.voidInvoice(book, id, reason, ctx) as { ledger: ledger.Ledger; result: DebtInvoice }));
}

export function recordPayment(input: {
  customerId: string;
  paymentDate: string;
  amount: number;
  method: DebtMethod;
  reference: string;
  notes: string;
  allocations: { invoice_id: string; amount: number }[];
}) {
  return call<DebtPayment>(() => supabase.rpc('debt_record_payment', {
    p_customer_id: input.customerId,
    p_payment_date: input.paymentDate,
    p_amount: input.amount,
    p_method: input.method,
    p_reference: input.reference,
    p_notes: input.notes,
    p_allocations: input.allocations as unknown as Json,
  }), () => writeLedger((book, ctx) => ledger.recordPayment(book, input, ctx) as unknown as { ledger: ledger.Ledger; result: DebtPayment }));
}

export function reversePayment(id: string, reason: string) {
  return call<{ id: string }>(() => supabase.rpc('debt_reverse_payment', { p_payment_id: id, p_reason: reason }), () => writeLedger((book, ctx) => {
    const next = ledger.reversePayment(book, id, reason, ctx);
    return { ledger: next.ledger, result: { id: next.result.id } };
  }));
}
