// In-memory customer debt ledger. Balances come from invoices and allocations.
// Used when the hosted database does not have the debt functions yet.

export type DebtStatus = 'unpaid' | 'partial' | 'paid' | 'overdue' | 'void';
export type DebtMethod = 'cash' | 'bank_transfer' | 'other';

export class DebtRuleError extends Error {
  details: string | null;

  constructor(message: string, details: string | null = null) {
    super(message);
    this.name = 'DebtRuleError';
    this.details = details;
  }
}

export interface LedgerCustomer {
  id: string;
  customer_code: string;
  full_name: string;
  company_name: string | null;
  phone: string;
  address: string | null;
  username: string | null;
  email: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface LedgerItem {
  id: string;
  invoice_id: string;
  description: string;
  sku: string | null;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface LedgerInvoice {
  id: string;
  customer_id: string;
  invoice_number: string;
  purchase_date: string;
  due_date: string | null;
  description: string;
  total_amount: number;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  voided_at: string | null;
  void_reason: string | null;
}

export interface LedgerPayment {
  id: string;
  customer_id: string;
  payment_date: string;
  amount: number;
  payment_method: DebtMethod;
  reference_number: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  reversed_at: string | null;
  reversed_by: string | null;
  reversal_reason: string | null;
}

export interface LedgerAllocation {
  id: string;
  payment_id: string;
  invoice_id: string;
  allocated_amount: number;
  created_at: string;
}

export interface LedgerAudit {
  id: string;
  admin_user_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface Ledger {
  customerSeq: number;
  invoiceSeq: number;
  customers: LedgerCustomer[];
  invoices: LedgerInvoice[];
  items: LedgerItem[];
  payments: LedgerPayment[];
  allocations: LedgerAllocation[];
  audit: LedgerAudit[];
}

export interface LedgerClock {
  now: string;
  today: string;
  adminId: string;
  newId: () => string;
}

export function emptyLedger(): Ledger {
  return {
    customerSeq: 0,
    invoiceSeq: 0,
    customers: [],
    invoices: [],
    items: [],
    payments: [],
    allocations: [],
    audit: [],
  };
}

export function businessToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Tirane',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function roundQty(value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

function blank(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim();
  return trimmed === '' ? null : trimmed;
}

function digits(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '');
}

function daysBetween(later: string, earlier: string): number {
  const a = Date.parse(`${later}T00:00:00Z`);
  const b = Date.parse(`${earlier}T00:00:00Z`);
  return Math.round((a - b) / 86400000);
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function audit(ledger: Ledger, clock: LedgerClock, action: string, entityType: string, entityId: string | null, details: Record<string, unknown>) {
  ledger.audit.push({
    id: clock.newId(),
    admin_user_id: clock.adminId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    details,
    created_at: clock.now,
  });
}

function paidOf(ledger: Ledger, invoiceId: string): number {
  const reversed = new Set(ledger.payments.filter((payment) => payment.reversed_at).map((payment) => payment.id));
  return roundMoney(ledger.allocations
    .filter((allocation) => allocation.invoice_id === invoiceId && !reversed.has(allocation.payment_id))
    .reduce((sum, allocation) => sum + allocation.allocated_amount, 0));
}

function invoiceStatus(invoice: LedgerInvoice, paid: number, today: string): DebtStatus {
  if (invoice.voided_at) return 'void';
  const remaining = roundMoney(invoice.total_amount - paid);
  if (remaining <= 0) return 'paid';
  if (invoice.due_date && invoice.due_date < today) return 'overdue';
  if (paid > 0) return 'partial';
  return 'unpaid';
}

function agingBucket(dueDate: string | null, today: string): 'current' | 'd1_30' | 'd31_60' | 'd61_90' | 'd90_plus' {
  if (!dueDate || dueDate >= today) return 'current';
  const age = daysBetween(today, dueDate);
  if (age <= 30) return 'd1_30';
  if (age <= 60) return 'd31_60';
  if (age <= 90) return 'd61_90';
  return 'd90_plus';
}

function invoiceJson(ledger: Ledger, invoice: LedgerInvoice, today: string) {
  const paid = paidOf(ledger, invoice.id);
  const items = ledger.items
    .filter((item) => item.invoice_id === invoice.id)
    .sort((a, b) => a.description.localeCompare(b.description))
    .map((item) => ({
      id: item.id,
      description: item.description,
      sku: item.sku,
      quantity: item.quantity,
      unit_price: item.unit_price,
      total_price: item.total_price,
    }));
  return {
    id: invoice.id,
    customer_id: invoice.customer_id,
    invoice_number: invoice.invoice_number,
    purchase_date: invoice.purchase_date,
    due_date: invoice.due_date,
    description: invoice.description,
    notes: invoice.notes,
    total_amount: invoice.total_amount,
    amount_paid: paid,
    remaining: roundMoney(invoice.total_amount - paid),
    status: invoiceStatus(invoice, paid, today),
    voided_at: invoice.voided_at,
    items,
  };
}

function customerJson(customer: LedgerCustomer) {
  return {
    id: customer.id,
    customer_code: customer.customer_code,
    full_name: customer.full_name,
    company_name: customer.company_name,
    phone: customer.phone,
    address: customer.address,
    username: customer.username,
    email: customer.email,
    notes: customer.notes,
    created_at: customer.created_at,
    updated_at: customer.updated_at,
    archived_at: customer.archived_at,
  };
}

function matches(ledger: Ledger, name: string, phone: string, email: string | null, company: string | null, exclude: string | null) {
  const nameKey = name.trim().toLowerCase();
  const phoneKey = digits(phone);
  const emailKey = (email ?? '').trim().toLowerCase();
  const companyKey = (company ?? '').trim().toLowerCase();
  return ledger.customers.filter((customer) => {
    if (exclude && customer.id === exclude) return false;
    const sameName = nameKey !== '' && customer.full_name.trim().toLowerCase() === nameKey;
    const customerDigits = digits(customer.phone);
    const samePhone = phoneKey.length >= 8 && customerDigits.length >= 8 && customerDigits.slice(-8) === phoneKey.slice(-8);
    const sameEmail = emailKey !== '' && (customer.email ?? '').trim().toLowerCase() === emailKey;
    const sameCompany = companyKey !== '' && customer.company_name !== null && customer.company_name.trim().toLowerCase() === companyKey;
    return sameName || samePhone || sameEmail || sameCompany;
  }).sort((a, b) => a.full_name.localeCompare(b.full_name));
}

function replaceItems(ledger: Ledger, invoiceId: string, rawItems: { description?: string; sku?: string; quantity?: number; unit_price?: number }[], clock: LedgerClock): number {
  if (!Array.isArray(rawItems) || rawItems.length === 0) throw new DebtRuleError('VALIDATION: Add at least one product');
  if (rawItems.length > 100) throw new DebtRuleError('VALIDATION: An invoice can contain at most 100 lines');
  ledger.items = ledger.items.filter((item) => item.invoice_id !== invoiceId);
  let grand = 0;
  for (const raw of rawItems) {
    const description = (raw.description ?? '').trim();
    const sku = blank(raw.sku);
    const quantity = roundQty(Number(raw.quantity ?? 0));
    const unitPrice = roundMoney(Number(raw.unit_price ?? -1));
    if (description.length < 1) throw new DebtRuleError('VALIDATION: Each product needs a description');
    if (!(quantity > 0)) throw new DebtRuleError('VALIDATION: Quantity must be greater than zero');
    if (unitPrice < 0) throw new DebtRuleError('VALIDATION: Price cannot be negative');
    const lineTotal = roundMoney(quantity * unitPrice);
    if (lineTotal < 0) throw new DebtRuleError('VALIDATION: Line total cannot be negative');
    ledger.items.push({
      id: clock.newId(),
      invoice_id: invoiceId,
      description,
      sku,
      quantity,
      unit_price: unitPrice,
      total_price: lineTotal,
    });
    grand = roundMoney(grand + lineTotal);
  }
  if (grand <= 0) throw new DebtRuleError('VALIDATION: Invoice total must be greater than zero');
  return grand;
}

function assertInvoiceNumber(ledger: Ledger, number: string, excludeId: string | null) {
  const key = number.trim().toLowerCase();
  const taken = ledger.invoices.some((invoice) => invoice.voided_at === null && invoice.id !== excludeId && invoice.invoice_number.trim().toLowerCase() === key);
  if (taken) throw new DebtRuleError('VALIDATION: That invoice number is already in use');
}

export function saveCustomer(
  source: Ledger,
  input: {
    id?: string | null;
    fullName: string;
    companyName?: string;
    phone: string;
    address?: string;
    username?: string;
    email?: string;
    notes?: string;
    acknowledge?: boolean;
  },
  clock: LedgerClock,
): { ledger: Ledger; result: ReturnType<typeof customerJson> } {
  const ledger = clone(source);
  const name = (input.fullName ?? '').trim();
  const phone = (input.phone ?? '').trim();
  const company = blank(input.companyName);
  const address = blank(input.address);
  const username = blank(input.username);
  const email = blank(input.email)?.toLowerCase() ?? null;
  const notes = blank(input.notes);
  if (name.length < 2 || name.length > 120) throw new DebtRuleError('VALIDATION: Enter the customer name');
  if (phone.length < 6 || phone.length > 30) throw new DebtRuleError('VALIDATION: Enter a phone number');
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new DebtRuleError('VALIDATION: Enter a valid email address');
  if (username) {
    const key = username.toLowerCase();
    const taken = ledger.customers.some((customer) => customer.id !== input.id && (customer.username ?? '').toLowerCase() === key);
    if (taken) throw new DebtRuleError('VALIDATION: That username is already in use');
  }
  const found = matches(ledger, name, phone, email, company, input.id ?? null);
  if (found.length > 0 && !input.acknowledge) {
    throw new DebtRuleError('DUPLICATE_CUSTOMER', JSON.stringify(found.map((customer) => ({
      id: customer.id,
      customer_code: customer.customer_code,
      full_name: customer.full_name,
      company_name: customer.company_name,
      phone: customer.phone,
      email: customer.email,
    }))));
  }

  if (!input.id) {
    ledger.customerSeq += 1;
    const customer: LedgerCustomer = {
      id: clock.newId(),
      customer_code: `C-${String(ledger.customerSeq).padStart(6, '0')}`,
      full_name: name,
      company_name: company,
      phone,
      address,
      username,
      email,
      notes,
      created_by: clock.adminId,
      created_at: clock.now,
      updated_at: clock.now,
      archived_at: null,
    };
    ledger.customers.push(customer);
    audit(ledger, clock, 'customer_created', 'customer', customer.id, {
      customer_code: customer.customer_code,
      full_name: customer.full_name,
      phone: customer.phone,
    });
    return { ledger, result: customerJson(customer) };
  }

  const customer = ledger.customers.find((row) => row.id === input.id);
  if (!customer) throw new DebtRuleError('NOT_FOUND');
  customer.full_name = name;
  customer.company_name = company;
  customer.phone = phone;
  customer.address = address;
  customer.username = username;
  customer.email = email;
  customer.notes = notes;
  customer.updated_at = clock.now;
  audit(ledger, clock, 'customer_updated', 'customer', customer.id, { full_name: customer.full_name, phone: customer.phone });
  return { ledger, result: customerJson(customer) };
}

export function archiveCustomer(source: Ledger, id: string, archiveFlag: boolean, clock: LedgerClock) {
  const ledger = clone(source);
  const customer = ledger.customers.find((row) => row.id === id);
  if (!customer) throw new DebtRuleError('NOT_FOUND');
  customer.archived_at = archiveFlag ? clock.now : null;
  customer.updated_at = clock.now;
  audit(ledger, clock, archiveFlag ? 'customer_archived' : 'customer_restored', 'customer', customer.id, {
    customer_code: customer.customer_code,
    full_name: customer.full_name,
  });
  return { ledger, result: { id: customer.id, archived_at: customer.archived_at } };
}

export function createInvoice(
  source: Ledger,
  input: {
    customerId: string;
    invoiceNumber?: string;
    purchaseDate: string;
    dueDate?: string | null;
    description?: string;
    notes?: string;
    items: { description?: string; sku?: string; quantity?: number; unit_price?: number }[];
  },
  clock: LedgerClock,
) {
  const ledger = clone(source);
  if (!ledger.customers.some((customer) => customer.id === input.customerId)) throw new DebtRuleError('NOT_FOUND');
  if (!input.purchaseDate) throw new DebtRuleError('VALIDATION: Choose a purchase date');
  const dueDate = blank(input.dueDate);
  if (dueDate && dueDate < input.purchaseDate) throw new DebtRuleError('VALIDATION: The due date cannot be before the purchase date');
  let description = (input.description ?? '').trim();
  if (description.length < 1) description = 'Purchase';
  let number = blank(input.invoiceNumber);
  if (!number) {
    ledger.invoiceSeq += 1;
    number = `INV-${clock.today.slice(0, 4)}-${String(ledger.invoiceSeq).padStart(5, '0')}`;
  }
  assertInvoiceNumber(ledger, number, null);
  const invoice: LedgerInvoice = {
    id: clock.newId(),
    customer_id: input.customerId,
    invoice_number: number,
    purchase_date: input.purchaseDate,
    due_date: dueDate,
    description,
    total_amount: 0.01,
    notes: blank(input.notes),
    created_by: clock.adminId,
    created_at: clock.now,
    updated_at: clock.now,
    voided_at: null,
    void_reason: null,
  };
  ledger.invoices.push(invoice);
  invoice.total_amount = replaceItems(ledger, invoice.id, input.items, clock);
  invoice.updated_at = clock.now;
  audit(ledger, clock, 'invoice_created', 'invoice', invoice.id, {
    customer_id: input.customerId,
    invoice_number: number,
    total_amount: invoice.total_amount,
  });
  return { ledger, result: invoiceJson(ledger, invoice, clock.today) };
}

export function updateInvoice(
  source: Ledger,
  input: {
    invoiceId: string;
    invoiceNumber?: string;
    purchaseDate: string;
    dueDate?: string | null;
    description?: string;
    notes?: string;
    items: { description?: string; sku?: string; quantity?: number; unit_price?: number }[] | null;
  },
  clock: LedgerClock,
) {
  const ledger = clone(source);
  const invoice = ledger.invoices.find((row) => row.id === input.invoiceId);
  if (!invoice || invoice.voided_at) throw new DebtRuleError('NOT_FOUND');
  if (!input.purchaseDate) throw new DebtRuleError('VALIDATION: Choose a purchase date');
  const dueDate = blank(input.dueDate);
  if (dueDate && dueDate < input.purchaseDate) throw new DebtRuleError('VALIDATION: The due date cannot be before the purchase date');
  const number = blank(input.invoiceNumber) ?? invoice.invoice_number;
  let description = (input.description ?? '').trim();
  if (description.length < 1) description = invoice.description;
  const paid = paidOf(ledger, invoice.id);
  if (input.items && paid > 0) {
    throw new DebtRuleError('VALIDATION: Products on a paid or partly paid invoice cannot be changed. Reverse the payments first.');
  }
  assertInvoiceNumber(ledger, number, invoice.id);
  if (input.items) invoice.total_amount = replaceItems(ledger, invoice.id, input.items, clock);
  invoice.invoice_number = number;
  invoice.purchase_date = input.purchaseDate;
  invoice.due_date = dueDate;
  invoice.description = description;
  invoice.notes = blank(input.notes);
  invoice.updated_at = clock.now;
  audit(ledger, clock, 'invoice_updated', 'invoice', invoice.id, { invoice_number: number, total_amount: invoice.total_amount });
  return { ledger, result: invoiceJson(ledger, invoice, clock.today) };
}

export function voidInvoice(source: Ledger, id: string, reason: string, clock: LedgerClock) {
  const ledger = clone(source);
  const invoice = ledger.invoices.find((row) => row.id === id);
  if (!invoice || invoice.voided_at) throw new DebtRuleError('NOT_FOUND');
  if (paidOf(ledger, invoice.id) > 0) throw new DebtRuleError('VALIDATION: Reverse the payments on this invoice before voiding it');
  invoice.voided_at = clock.now;
  invoice.void_reason = blank(reason);
  invoice.updated_at = clock.now;
  audit(ledger, clock, 'invoice_voided', 'invoice', invoice.id, { invoice_number: invoice.invoice_number, reason: invoice.void_reason });
  return { ledger, result: invoiceJson(ledger, invoice, clock.today) };
}

export function recordPayment(
  source: Ledger,
  input: {
    customerId: string;
    paymentDate: string;
    amount: number;
    method: string;
    reference?: string;
    notes?: string;
    allocations: { invoice_id: string; amount: number }[];
  },
  clock: LedgerClock,
) {
  const ledger = clone(source);
  if (!ledger.customers.some((customer) => customer.id === input.customerId)) throw new DebtRuleError('NOT_FOUND');
  if (!input.paymentDate) throw new DebtRuleError('VALIDATION: Choose a payment date');
  const amount = roundMoney(Number(input.amount ?? 0));
  const method = (input.method ?? '').trim().toLowerCase();
  if (!(amount > 0)) throw new DebtRuleError('VALIDATION: Payment amount must be greater than zero');
  if (method !== 'cash' && method !== 'bank_transfer' && method !== 'other') throw new DebtRuleError('VALIDATION: Choose a payment method');
  if (!Array.isArray(input.allocations) || input.allocations.length === 0) throw new DebtRuleError('VALIDATION: Allocate the payment to at least one invoice');

  const seen = new Set<string>();
  let sum = 0;
  for (const allocation of input.allocations) {
    const allocAmount = roundMoney(Number(allocation.amount ?? 0));
    if (!(allocAmount > 0)) throw new DebtRuleError('VALIDATION: Each allocation must be greater than zero');
    if (seen.has(allocation.invoice_id)) throw new DebtRuleError('VALIDATION: An invoice can only appear once in a payment');
    seen.add(allocation.invoice_id);
    sum = roundMoney(sum + allocAmount);
  }
  if (sum !== amount) throw new DebtRuleError(`VALIDATION: The allocated amounts (${sum}) must equal the payment (${amount})`);

  for (const allocation of input.allocations) {
    const invoice = ledger.invoices.find((row) => row.id === allocation.invoice_id && row.voided_at === null);
    if (!invoice) throw new DebtRuleError('VALIDATION: One of the invoices was not found');
    if (invoice.customer_id !== input.customerId) throw new DebtRuleError('VALIDATION: Every invoice must belong to the selected customer');
  }

  const payment: LedgerPayment = {
    id: clock.newId(),
    customer_id: input.customerId,
    payment_date: input.paymentDate,
    amount,
    payment_method: method,
    reference_number: blank(input.reference),
    notes: blank(input.notes),
    created_by: clock.adminId,
    created_at: clock.now,
    reversed_at: null,
    reversed_by: null,
    reversal_reason: null,
  };
  ledger.payments.push(payment);
  for (const allocation of input.allocations) {
    ledger.allocations.push({
      id: clock.newId(),
      payment_id: payment.id,
      invoice_id: allocation.invoice_id,
      allocated_amount: roundMoney(Number(allocation.amount)),
      created_at: clock.now,
    });
  }
  audit(ledger, clock, 'payment_recorded', 'payment', payment.id, {
    customer_id: input.customerId,
    amount,
    payment_method: method,
    allocations: input.allocations,
  });
  return {
    ledger,
    result: {
      id: payment.id,
      customer_id: payment.customer_id,
      payment_date: payment.payment_date,
      amount: payment.amount,
      payment_method: payment.payment_method,
      reference_number: payment.reference_number,
      notes: payment.notes,
      reversed_at: null,
    },
  };
}

export function reversePayment(source: Ledger, id: string, reason: string, clock: LedgerClock) {
  const ledger = clone(source);
  const cleaned = blank(reason);
  if (!cleaned) throw new DebtRuleError('VALIDATION: Enter a reason for the reversal');
  const payment = ledger.payments.find((row) => row.id === id);
  if (!payment) throw new DebtRuleError('NOT_FOUND');
  if (payment.reversed_at) throw new DebtRuleError('VALIDATION: This payment has already been reversed');
  payment.reversed_at = clock.now;
  payment.reversed_by = clock.adminId;
  payment.reversal_reason = cleaned;
  audit(ledger, clock, 'payment_reversed', 'payment', payment.id, {
    customer_id: payment.customer_id,
    amount: payment.amount,
    reason: cleaned,
  });
  return { ledger, result: { id: payment.id, amount: payment.amount, reversed_at: payment.reversed_at, reversal_reason: cleaned } };
}

export function customerDetail(ledger: Ledger, customerId: string, today: string) {
  const customer = ledger.customers.find((row) => row.id === customerId);
  if (!customer) throw new DebtRuleError('NOT_FOUND');
  const invoices = ledger.invoices.filter((invoice) => invoice.customer_id === customerId && invoice.voided_at === null);
  let totalPurchases = 0;
  let totalPaid = 0;
  let outstanding = 0;
  let unpaidCount = 0;
  let overdueCount = 0;
  for (const invoice of invoices) {
    const paid = paidOf(ledger, invoice.id);
    const remaining = roundMoney(invoice.total_amount - paid);
    totalPurchases = roundMoney(totalPurchases + invoice.total_amount);
    totalPaid = roundMoney(totalPaid + paid);
    outstanding = roundMoney(outstanding + remaining);
    if (remaining > 0) unpaidCount += 1;
    if (remaining > 0 && invoice.due_date && invoice.due_date < today) overdueCount += 1;
  }
  const invoiceRows = [...invoices]
    .sort((a, b) => b.purchase_date.localeCompare(a.purchase_date) || b.invoice_number.localeCompare(a.invoice_number))
    .map((invoice) => invoiceJson(ledger, invoice, today));
  const payments = ledger.payments
    .filter((payment) => payment.customer_id === customerId)
    .sort((a, b) => b.payment_date.localeCompare(a.payment_date) || b.created_at.localeCompare(a.created_at))
    .map((payment) => ({
      id: payment.id,
      payment_date: payment.payment_date,
      amount: payment.amount,
      payment_method: payment.payment_method,
      reference_number: payment.reference_number,
      notes: payment.notes,
      created_at: payment.created_at,
      reversed_at: payment.reversed_at,
      reversal_reason: payment.reversal_reason,
      allocations: ledger.allocations
        .filter((allocation) => allocation.payment_id === payment.id)
        .map((allocation) => ({
          invoice_id: allocation.invoice_id,
          invoice_number: ledger.invoices.find((invoice) => invoice.id === allocation.invoice_id)?.invoice_number ?? '',
          allocated_amount: allocation.allocated_amount,
        })),
    }));
  return {
    customer: customerJson(customer),
    summary: {
      total_purchases: totalPurchases,
      total_paid: totalPaid,
      outstanding,
      unpaid_count: unpaidCount,
      overdue_count: overdueCount,
    },
    invoices: invoiceRows,
    payments,
  };
}

interface SummaryRow {
  customer: LedgerCustomer;
  total_purchases: number;
  total_paid: number;
  outstanding: number;
  open_invoices: number;
  overdue_invoices: number;
  oldest_overdue: string | null;
}

function summaries(ledger: Ledger, today: string): SummaryRow[] {
  return ledger.customers.map((customer) => {
    const invoices = ledger.invoices.filter((invoice) => invoice.customer_id === customer.id && invoice.voided_at === null);
    let totalPurchases = 0;
    let totalPaid = 0;
    let outstanding = 0;
    let openInvoices = 0;
    let overdueInvoices = 0;
    let oldest: string | null = null;
    for (const invoice of invoices) {
      const paid = paidOf(ledger, invoice.id);
      const remaining = roundMoney(invoice.total_amount - paid);
      const status = invoiceStatus(invoice, paid, today);
      totalPurchases = roundMoney(totalPurchases + invoice.total_amount);
      totalPaid = roundMoney(totalPaid + paid);
      outstanding = roundMoney(outstanding + remaining);
      if (remaining > 0) openInvoices += 1;
      if (status === 'overdue') {
        overdueInvoices += 1;
        if (invoice.due_date && (oldest === null || invoice.due_date < oldest)) oldest = invoice.due_date;
      }
    }
    return {
      customer,
      total_purchases: totalPurchases,
      total_paid: totalPaid,
      outstanding,
      open_invoices: openInvoices,
      overdue_invoices: overdueInvoices,
      oldest_overdue: oldest,
    };
  });
}

export function searchCustomers(ledger: Ledger, query: string, filter: string, sort: string, limit: number, offset: number, today: string) {
  const q = (query ?? '').trim().replace(/[%_,]/g, '').toLowerCase();
  const lim = Math.min(Math.max(limit || 25, 1), 100);
  const off = Math.max(offset || 0, 0);
  const filtered = summaries(ledger, today).filter((row) => {
    const hay = [row.customer.full_name, row.customer.company_name ?? '', row.customer.phone, row.customer.username ?? '', row.customer.customer_code]
      .join('\n')
      .toLowerCase();
    if (q && !hay.includes(q)) return false;
    if (filter === 'archived') return row.customer.archived_at !== null;
    if (filter === 'all') return true;
    if (row.customer.archived_at) return false;
    if (filter === 'debt') return row.outstanding > 0;
    if (filter === 'overdue') return row.overdue_invoices > 0;
    if (filter === 'settled') return row.outstanding <= 0 && row.total_purchases > 0;
    return true;
  });
  filtered.sort((a, b) => {
    if (sort === 'name') {
      const byName = a.customer.full_name.localeCompare(b.customer.full_name);
      if (byName !== 0) return byName;
    } else if (sort === 'oldest') {
      if (a.oldest_overdue === null && b.oldest_overdue !== null) return 1;
      if (a.oldest_overdue !== null && b.oldest_overdue === null) return -1;
      if (a.oldest_overdue && b.oldest_overdue && a.oldest_overdue !== b.oldest_overdue) return a.oldest_overdue.localeCompare(b.oldest_overdue);
    }
    if (a.outstanding !== b.outstanding) return b.outstanding - a.outstanding;
    return a.customer.full_name.localeCompare(b.customer.full_name);
  });
  const page = filtered.slice(off, off + lim);
  return {
    total: filtered.length,
    rows: page.map((row) => ({
      ...customerJson(row.customer),
      total_purchases: row.total_purchases,
      total_paid: row.total_paid,
      outstanding: row.outstanding,
      open_invoices: row.open_invoices,
      overdue_invoices: row.overdue_invoices,
      oldest_overdue: row.oldest_overdue,
    })),
  };
}

export function dashboard(ledger: Ledger, from: string | null, to: string | null, today: string) {
  const start = from || today;
  const end = to || today;
  if (start > end) throw new DebtRuleError('VALIDATION: The start date must be on or before the end date');
  const open = ledger.invoices.filter((invoice) => invoice.voided_at === null);
  let outstanding = 0;
  let openInvoices = 0;
  let overdue = 0;
  let purchases = 0;
  const debtors = new Set<string>();
  for (const invoice of open) {
    const remaining = roundMoney(invoice.total_amount - paidOf(ledger, invoice.id));
    outstanding = roundMoney(outstanding + remaining);
    if (remaining > 0) {
      openInvoices += 1;
      debtors.add(invoice.customer_id);
    }
    if (remaining > 0 && invoice.due_date && invoice.due_date < today) overdue = roundMoney(overdue + remaining);
    if (invoice.purchase_date >= start && invoice.purchase_date <= end) purchases = roundMoney(purchases + invoice.total_amount);
  }
  const paymentsReceived = roundMoney(ledger.payments
    .filter((payment) => payment.reversed_at === null && payment.payment_date >= start && payment.payment_date <= end)
    .reduce((sum, payment) => sum + payment.amount, 0));
  const recent = [...ledger.audit].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8);
  return {
    from: start,
    to: end,
    outstanding,
    customers_with_debt: debtors.size,
    open_invoices: openInvoices,
    payments_received: paymentsReceived,
    overdue,
    purchases_in_range: purchases,
    recent_audit: recent.map((row) => ({
      id: row.id,
      action: row.action,
      entity_type: row.entity_type,
      entity_id: row.entity_id,
      details: row.details,
      created_at: row.created_at,
    })),
  };
}

export function aging(ledger: Ledger, bucket: string | null, today: string) {
  const keys = ['current', 'd1_30', 'd31_60', 'd61_90', 'd90_plus'] as const;
  const open = ledger.invoices
    .filter((invoice) => invoice.voided_at === null)
    .map((invoice) => ({ invoice, remaining: roundMoney(invoice.total_amount - paidOf(ledger, invoice.id)) }))
    .filter((row) => row.remaining > 0);
  const buckets = keys.map((key) => {
    const rows = open.filter((row) => agingBucket(row.invoice.due_date, today) === key);
    return {
      key,
      amount: roundMoney(rows.reduce((sum, row) => sum + row.remaining, 0)),
      invoices: rows.length,
      customers: new Set(rows.map((row) => row.invoice.customer_id)).size,
    };
  });
  const byCustomer = new Map<string, { outstanding: number; oldest: string | null; buckets: Set<string> }>();
  for (const row of open) {
    const key = agingBucket(row.invoice.due_date, today);
    const current = byCustomer.get(row.invoice.customer_id) ?? { outstanding: 0, oldest: null, buckets: new Set<string>() };
    current.outstanding = roundMoney(current.outstanding + row.remaining);
    current.buckets.add(key);
    if (row.invoice.due_date && row.invoice.due_date < today && (current.oldest === null || row.invoice.due_date < current.oldest)) {
      current.oldest = row.invoice.due_date;
    }
    byCustomer.set(row.invoice.customer_id, current);
  }
  const rank = ['d90_plus', 'd61_90', 'd31_60', 'd1_30', 'current'];
  const wanted = (bucket ?? '').trim();
  const customers = [...byCustomer.entries()].map(([id, value]) => {
    const customer = ledger.customers.find((row) => row.id === id);
    const worst = rank.find((key) => value.buckets.has(key)) ?? 'current';
    return {
      id,
      customer_code: customer?.customer_code ?? '',
      full_name: customer?.full_name ?? '',
      company_name: customer?.company_name ?? null,
      phone: customer?.phone ?? '',
      outstanding: value.outstanding,
      oldest_overdue: value.oldest,
      bucket: worst,
    };
  }).filter((row) => wanted === '' || row.bucket === wanted)
    .sort((a, b) => b.outstanding - a.outstanding || a.full_name.localeCompare(b.full_name));
  return { as_of: today, buckets, customers };
}

function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

function addMonth(date: string): string {
  const [year, month] = date.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, 1));
  next.setUTCMonth(next.getUTCMonth() + 1);
  return next.toISOString().slice(0, 10);
}

export function report(ledger: Ledger, from: string | null, to: string | null, today: string) {
  const start = from || `${today.slice(0, 4)}-01-01`;
  const end = to || today;
  if (start > end) throw new DebtRuleError('VALIDATION: The start date must be on or before the end date');
  const open = ledger.invoices.filter((invoice) => invoice.voided_at === null);
  let totalOutstanding = 0;
  let openInvoices = 0;
  let overdue = 0;
  let purchases = 0;
  const byCustomer = new Map<string, { purchases: number; paid: number; outstanding: number }>();
  for (const invoice of open) {
    const paid = paidOf(ledger, invoice.id);
    const remaining = roundMoney(invoice.total_amount - paid);
    totalOutstanding = roundMoney(totalOutstanding + remaining);
    if (remaining > 0) openInvoices += 1;
    if (remaining > 0 && invoice.due_date && invoice.due_date < today) overdue = roundMoney(overdue + remaining);
    if (invoice.purchase_date >= start && invoice.purchase_date <= end) purchases = roundMoney(purchases + invoice.total_amount);
    const current = byCustomer.get(invoice.customer_id) ?? { purchases: 0, paid: 0, outstanding: 0 };
    current.purchases = roundMoney(current.purchases + invoice.total_amount);
    current.paid = roundMoney(current.paid + paid);
    current.outstanding = roundMoney(current.outstanding + remaining);
    byCustomer.set(invoice.customer_id, current);
  }
  const payments = ledger.payments
    .filter((payment) => payment.reversed_at === null && payment.payment_date >= start && payment.payment_date <= end)
    .sort((a, b) => b.payment_date.localeCompare(a.payment_date) || b.created_at.localeCompare(a.created_at));
  const highest = [...byCustomer.entries()]
    .filter(([, value]) => value.outstanding > 0)
    .sort((a, b) => b[1].outstanding - a[1].outstanding)
    .slice(0, 20)
    .map(([id, value]) => {
      const customer = ledger.customers.find((row) => row.id === id);
      return { id, customer_code: customer?.customer_code ?? '', full_name: customer?.full_name ?? '', phone: customer?.phone ?? '', outstanding: value.outstanding };
    });
  const settled = [...byCustomer.entries()]
    .filter(([, value]) => value.outstanding <= 0 && value.purchases > 0)
    .sort((a, b) => (ledger.customers.find((row) => row.id === a[0])?.full_name ?? '').localeCompare(ledger.customers.find((row) => row.id === b[0])?.full_name ?? ''))
    .slice(0, 50)
    .map(([id, value]) => {
      const customer = ledger.customers.find((row) => row.id === id);
      return { id, customer_code: customer?.customer_code ?? '', full_name: customer?.full_name ?? '', phone: customer?.phone ?? '', total_purchases: value.purchases, total_paid: value.paid };
    });
  const months: { month: string; purchases: number; payments: number; outstanding_after: number }[] = [];
  for (let cursor = monthStart(start); cursor <= monthStart(end); cursor = addMonth(cursor)) {
    const next = addMonth(cursor);
    const monthPurchases = roundMoney(open.filter((invoice) => invoice.purchase_date >= cursor && invoice.purchase_date < next).reduce((sum, invoice) => sum + invoice.total_amount, 0));
    const monthPayments = roundMoney(ledger.payments.filter((payment) => payment.reversed_at === null && payment.payment_date >= cursor && payment.payment_date < next).reduce((sum, payment) => sum + payment.amount, 0));
    const purchasesBefore = roundMoney(open.filter((invoice) => invoice.purchase_date < next).reduce((sum, invoice) => sum + invoice.total_amount, 0));
    const paymentsBefore = roundMoney(ledger.payments.filter((payment) => payment.reversed_at === null && payment.payment_date < next).reduce((sum, payment) => sum + payment.amount, 0));
    months.push({ month: cursor.slice(0, 7), purchases: monthPurchases, payments: monthPayments, outstanding_after: roundMoney(purchasesBefore - paymentsBefore) });
  }
  return {
    from: start,
    to: end,
    total_outstanding: totalOutstanding,
    payments_received: roundMoney(payments.reduce((sum, payment) => sum + payment.amount, 0)),
    purchases_on_credit: purchases,
    open_invoices: openInvoices,
    overdue,
    highest_debts: highest,
    settled_customers: settled,
    payments: payments.map((payment) => {
      const customer = ledger.customers.find((row) => row.id === payment.customer_id);
      return {
        id: payment.id,
        payment_date: payment.payment_date,
        amount: payment.amount,
        payment_method: payment.payment_method,
        reference_number: payment.reference_number,
        customer_id: payment.customer_id,
        customer_code: customer?.customer_code ?? '',
        full_name: customer?.full_name ?? '',
      };
    }),
    monthly: months,
  };
}

export function auditLog(ledger: Ledger, limit: number, offset: number) {
  const lim = Math.min(Math.max(limit || 50, 1), 200);
  const off = Math.max(offset || 0, 0);
  const rows = [...ledger.audit].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return { total: rows.length, rows: rows.slice(off, off + lim) };
}

export function ledgerFromStoredText(raw: string | null | undefined): Ledger | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Ledger>;
    if (!parsed || !Array.isArray(parsed.customers) || !Array.isArray(parsed.invoices)) return null;
    return {
      customerSeq: Number(parsed.customerSeq) || 0,
      invoiceSeq: Number(parsed.invoiceSeq) || 0,
      customers: parsed.customers,
      invoices: parsed.invoices,
      items: Array.isArray(parsed.items) ? parsed.items : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      allocations: Array.isArray(parsed.allocations) ? parsed.allocations : [],
      audit: Array.isArray(parsed.audit) ? parsed.audit : [],
    };
  } catch {
    return null;
  }
}

export function parseLedger(raw: string | null | undefined): Ledger {
  return ledgerFromStoredText(raw) ?? emptyLedger();
}

// The newest readable copy wins. A blank book does not hide an older copy that still has customers.
export function bestStoredLedger(copies: { revision: number; text: string }[]): Ledger | null {
  const parsed = copies
    .map((copy) => ({ revision: copy.revision, ledger: ledgerFromStoredText(copy.text) }))
    .filter((copy): copy is { revision: number; ledger: Ledger } => copy.ledger !== null)
    .sort((a, b) => b.revision - a.revision);
  if (parsed.length === 0) return null;
  if (parsed[0].ledger.customers.length > 0) return parsed[0].ledger;
  const earlier = parsed.find((copy) => copy.ledger.customers.length > 0);
  return earlier ? earlier.ledger : parsed[0].ledger;
}
