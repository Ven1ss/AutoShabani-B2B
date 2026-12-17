import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DebtRuleError,
  aging,
  archiveCustomer,
  createInvoice,
  customerDetail,
  dashboard,
  bestStoredLedger,
  emptyLedger,
  recordPayment,
  reversePayment,
  saveCustomer,
  searchCustomers,
  type LedgerClock,
} from './debtLedger.ts';

let seq = 0;
const clock: LedgerClock = {
  now: '2026-12-12T10:00:00.000Z',
  today: '2026-12-12',
  adminId: 'admin',
  newId: () => {
    seq += 1;
    return `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`;
  },
};

function later(days: number): LedgerClock {
  return { ...clock, now: `2026-12-12T10:00:0${days}.000Z` };
}

test('saves a debt customer when the database function is missing', () => {
  const saved = saveCustomer(emptyLedger(), {
    fullName: 'Venis Asllani',
    companyName: '',
    phone: '048 732 731',
    address: '',
    username: '',
    email: 'venisasllani01@gmail.com',
    notes: 'Auto pjese',
  }, clock);
  assert.equal(saved.result.full_name, 'Venis Asllani');
  assert.equal(saved.result.customer_code, 'C-000001');
  assert.equal(saved.result.email, 'venisasllani01@gmail.com');
  assert.equal(saved.result.notes, 'Auto pjese');
  const found = searchCustomers(saved.ledger, 'venis', 'active', 'name', 25, 0, clock.today);
  assert.equal(found.total, 1);
  assert.equal(found.rows[0].phone, '048 732 731');
});

test('warns on a duplicate name until the admin confirms it', () => {
  const first = saveCustomer(emptyLedger(), { fullName: 'Ana Berisha', phone: '044111222' }, clock);
  assert.throws(
    () => saveCustomer(first.ledger, { fullName: 'ana berisha', phone: '049000111' }, clock),
    (error: unknown) => error instanceof DebtRuleError && error.message === 'DUPLICATE_CUSTOMER' && (error.details ?? '').includes('Ana Berisha'),
  );
  const second = saveCustomer(first.ledger, { fullName: 'ana berisha', phone: '049000111', acknowledge: true }, clock);
  assert.equal(second.ledger.customers.length, 2);
});

test('pays an invoice down to zero and keeps one extra euro as advance', () => {
  const customer = saveCustomer(emptyLedger(), { fullName: 'Ana Berisha', phone: '044111222' }, clock);
  const invoice = createInvoice(customer.ledger, {
    customerId: customer.result.id,
    purchaseDate: '2026-12-01',
    dueDate: '2026-12-20',
    description: 'Parts',
    items: [{ description: 'Filter', sku: 'F1', quantity: 2, unit_price: 250 }],
  }, clock);
  assert.equal(invoice.result.total_amount, 500);
  assert.equal(invoice.result.remaining, 500);
  let book = invoice.ledger;
  for (const amount of [200, 100, 200]) {
    const payment = recordPayment(book, {
      customerId: customer.result.id,
      paymentDate: '2026-12-12',
      amount,
      method: 'cash',
      allocations: [{ invoice_id: invoice.result.id, amount }],
    }, later(amount));
    book = payment.ledger;
  }
  const detail = customerDetail(book, customer.result.id, clock.today);
  assert.equal(detail.summary.outstanding, 0);
  assert.equal(detail.summary.total_paid, 500);
  assert.equal(detail.invoices[0].status, 'paid');
  const advance = recordPayment(book, {
    customerId: customer.result.id,
    paymentDate: '2026-12-12',
    amount: 1,
    method: 'cash',
    allocations: [{ invoice_id: invoice.result.id, amount: 1 }],
  }, clock);
  assert.equal(customerDetail(advance.ledger, customer.result.id, clock.today).summary.outstanding, -1);
});

test('a payment above the debt is kept as advance', () => {
  const customer = saveCustomer(emptyLedger(), { fullName: 'Ana Berisha', phone: '044111222' }, clock);
  const invoice = createInvoice(customer.ledger, {
    customerId: customer.result.id,
    purchaseDate: '2026-12-01',
    items: [{ description: 'Parts', quantity: 1, unit_price: 99 }],
  }, clock);
  const payment = recordPayment(invoice.ledger, {
    customerId: customer.result.id,
    paymentDate: '2026-12-12',
    amount: 100,
    method: 'cash',
    allocations: [{ invoice_id: invoice.result.id, amount: 100 }],
  }, clock);
  assert.equal(customerDetail(payment.ledger, customer.result.id, clock.today).summary.outstanding, -1);
  const next = createInvoice(payment.ledger, {
    customerId: customer.result.id,
    purchaseDate: '2026-12-13',
    items: [{ description: 'Oil', quantity: 1, unit_price: 10 }],
  }, clock);
  assert.equal(customerDetail(next.ledger, customer.result.id, clock.today).summary.outstanding, 9);
});

test('splits one payment across invoices and restores a balance after reversal', () => {
  const customer = saveCustomer(emptyLedger(), { fullName: 'Ana Berisha', phone: '044111222' }, clock);
  const first = createInvoice(customer.ledger, {
    customerId: customer.result.id,
    purchaseDate: '2026-11-01',
    dueDate: '2026-11-10',
    items: [{ description: 'A', quantity: 1, unit_price: 100 }],
  }, clock);
  const second = createInvoice(first.ledger, {
    customerId: customer.result.id,
    purchaseDate: '2026-12-01',
    dueDate: '2026-12-20',
    items: [{ description: 'B', quantity: 1, unit_price: 150 }],
  }, clock);
  const payment = recordPayment(second.ledger, {
    customerId: customer.result.id,
    paymentDate: '2026-12-12',
    amount: 180,
    method: 'bank_transfer',
    allocations: [
      { invoice_id: first.result.id, amount: 100 },
      { invoice_id: second.result.id, amount: 80 },
    ],
  }, clock);
  let detail = customerDetail(payment.ledger, customer.result.id, clock.today);
  const remaining = detail.invoices.map((invoice) => invoice.remaining).sort((a, b) => a - b);
  assert.deepEqual(remaining, [0, 70]);
  const reversed = reversePayment(payment.ledger, payment.result.id, 'Wrong customer', clock);
  detail = customerDetail(reversed.ledger, customer.result.id, clock.today);
  assert.equal(detail.summary.outstanding, 250);
  const view = dashboard(reversed.ledger, '2026-12-01', '2026-12-12', clock.today);
  assert.equal(view.outstanding, 250);
  assert.equal(view.payments_received, 0);
});

test('places open invoices into aging buckets', () => {
  const customer = saveCustomer(emptyLedger(), { fullName: 'Ana Berisha', phone: '044111222' }, clock);
  let book = customer.ledger;
  const specs = [
    ['2026-12-20', 90],
    ['2026-12-01', 15],
    ['2026-11-01', 90],
    ['2026-08-01', 220],
  ] as const;
  for (const [due, price] of specs) {
    const invoice = createInvoice(book, {
      customerId: customer.result.id,
      purchaseDate: '2026-01-15',
      dueDate: due,
      items: [{ description: due, quantity: 1, unit_price: price }],
    }, clock);
    book = invoice.ledger;
  }
  const report = aging(book, null, '2026-12-12');
  const amounts = Object.fromEntries(report.buckets.map((bucket) => [bucket.key, bucket.amount]));
  assert.equal(amounts.current, 90);
  assert.equal(amounts.d1_30, 15);
  assert.equal(amounts.d31_60, 90);
  assert.equal(amounts.d90_plus, 220);
});

test('keeps history when a customer is archived', () => {
  const customer = saveCustomer(emptyLedger(), { fullName: 'Ana Berisha', phone: '044111222' }, clock);
  const invoice = createInvoice(customer.ledger, {
    customerId: customer.result.id,
    purchaseDate: '2026-12-01',
    items: [{ description: 'A', quantity: 1, unit_price: 40 }],
  }, clock);
  const archived = archiveCustomer(invoice.ledger, customer.result.id, true, clock);
  const active = searchCustomers(archived.ledger, '', 'active', 'name', 25, 0, clock.today);
  const stored = searchCustomers(archived.ledger, '', 'archived', 'debt', 25, 0, clock.today);
  assert.equal(active.total, 0);
  assert.equal(stored.total, 1);
  assert.equal(stored.rows[0].outstanding, 40);
});

test('keeps a long purchase note and an optional invoice number', () => {
  const customer = saveCustomer(emptyLedger(), { fullName: 'Ana Berisha', phone: '044111222' }, clock);
  const note = 'Filtra '.repeat(80);
  const invoice = createInvoice(customer.ledger, {
    customerId: customer.result.id,
    invoiceNumber: 'F-44',
    purchaseDate: '2026-12-12',
    items: [{ description: note, quantity: 1, unit_price: 12 }],
  }, clock);
  assert.equal(invoice.result.invoice_number, 'F-44');
  assert.equal(invoice.result.items[0].description, note.trim());
  const blank = createInvoice(invoice.ledger, {
    customerId: customer.result.id,
    purchaseDate: '2026-12-12',
    items: [{ description: 'Pa numer', quantity: 1, unit_price: 5 }],
  }, clock);
  assert.match(blank.result.invoice_number, /^INV-2026-/);
});

test('a blank or broken copy does not hide customers saved earlier', () => {
  const good = JSON.stringify({
    customerSeq: 1,
    invoiceSeq: 0,
    customers: [{ id: 'c', full_name: 'Ana Berisha' }],
    invoices: [],
  });
  const blank = JSON.stringify({ customerSeq: 1, invoiceSeq: 0, customers: [], invoices: [] });
  const chosen = bestStoredLedger([
    { revision: 3, text: '{not json' },
    { revision: 2, text: blank },
    { revision: 1, text: good },
  ]);
  assert.equal(chosen?.customers[0].full_name, 'Ana Berisha');
  const latest = bestStoredLedger([
    { revision: 4, text: good },
    { revision: 1, text: blank },
  ]);
  assert.equal(latest?.customers.length, 1);
});
