import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { CustomerForm } from '@/components/admin/debts/CustomerForm';
import { methodLabel, type DebtCopy } from '@/lib/debtCopy';
import {
  createInvoice,
  debtErrorText,
  formatEur,
  isoDate,
  loadCustomer,
  recordPayment,
  reversePayment,
  roundMoney,
  voidInvoice,
  type DebtInvoice,
  type DebtMethod,
  type DebtPayment,
} from '@/lib/debt';

export function CustomerProfile({ copy, customerId }: { copy: DebtCopy; customerId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const detail = useQuery({
    queryKey: ['debt', 'customer', customerId],
    queryFn: () => loadCustomer(customerId),
  });
  const [editOpen, setEditOpen] = useState(false);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<{ body: string; run: () => Promise<unknown>; title: string } | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['debt'] });

  const run = async (action: () => Promise<unknown>, title: string) => {
    setBusy(true);
    try {
      await action();
      await refresh();
      toast({ title });
      return true;
    } catch (error) {
      const details = error as { message?: string };
      toast({ variant: 'destructive', title: copy.error, description: debtErrorText(details, copy.notAuthorized) });
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (detail.isLoading) return <p className="text-sm text-muted-foreground">{copy.loading}</p>;
  if (detail.isError || !detail.data) return <p className="text-sm text-destructive">{copy.error}</p>;

  const data = detail.data;
  const customer = data.customer;
  const byDate = (left: { date: string }, right: { date: string }) => right.date.localeCompare(left.date);
  const purchases = data.invoices.map((invoice) => ({
    id: `invoice-${invoice.id}`,
    date: invoice.purchase_date,
    kind: 'purchase' as const,
    title: invoice.items[0]?.description || invoice.description,
    invoiceNumber: invoice.invoice_number,
    amount: Number(invoice.total_amount),
    remove: invoice.amount_paid <= 0 ? invoice.id : null,
  })).sort(byDate);
  const payments = data.payments.filter((payment) => !payment.reversed_at).map((payment) => ({
    id: `payment-${payment.id}`,
    date: payment.payment_date,
    kind: 'payment' as const,
    title: methodLabel(copy, payment.payment_method),
    amount: Number(payment.amount),
    undo: payment.id,
  })).sort(byDate);

  return (
    <div className="space-y-4">
      <div>
        <Link to="/admin/debts" className="text-sm text-primary underline-offset-4 hover:underline">{copy.customers}</Link>
        <div className="mt-2 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold">{customer.full_name}</h2>
            <p className="text-sm text-muted-foreground">{customer.phone}</p>
            {customer.company_name ? <p className="text-sm text-muted-foreground">{customer.company_name}</p> : null}
            {customer.address ? <p className="text-sm text-muted-foreground">{customer.address}</p> : null}
            {customer.notes ? <p className="mt-1 text-sm text-muted-foreground">{customer.notes}</p> : null}
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => setEditOpen(true)}>{copy.editCustomer}</Button>
        </div>
      </div>

      <Card className="shadow-card">
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">{copy.stillOwes}</p>
          <p className={`mt-1 text-3xl font-semibold ${data.summary.outstanding > 0 ? 'text-destructive' : ''}`}>
            {formatEur(data.summary.outstanding)}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {copy.totalPurchases} {formatEur(data.summary.total_purchases)} · {copy.totalPaid} {formatEur(data.summary.total_paid)}
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-2">
        <Button type="button" onClick={() => setPurchaseOpen(true)}>{copy.addPurchase}</Button>
        <Button type="button" variant="outline" onClick={() => setPaymentOpen(true)} disabled={data.invoices.length === 0}>{copy.recordPayment}</Button>
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-medium">{copy.history}</h3>
        <div className="grid grid-cols-2 gap-3">
          {([
            { label: copy.historyPurchase, entries: purchases, empty: copy.noInvoices },
            { label: copy.historyPayment, entries: payments, empty: copy.noPayments },
          ] as const).map((column) => (
            <div key={column.label} className="space-y-2">
              <h4 className="text-sm text-muted-foreground">{column.label}</h4>
              {column.entries.length === 0 ? <p className="text-sm text-muted-foreground">{column.empty}</p> : null}
              {column.entries.map((entry) => (
                <div key={entry.id} className="rounded-lg border bg-card px-3 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 whitespace-pre-wrap break-words font-medium">{entry.title}</p>
                    <p className={entry.kind === 'payment' ? 'shrink-0 font-semibold text-green-700' : 'shrink-0 font-semibold'}>
                      {entry.kind === 'payment' ? '−' : '+'}{formatEur(entry.amount)}
                    </p>
                  </div>
                  <div className="mt-1 flex items-start justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                      {entry.date}
                      {entry.kind === 'purchase' && entry.invoiceNumber ? ` · ${entry.invoiceNumber}` : ''}
                    </p>
                    {entry.kind === 'purchase' && entry.remove ? (
                      <button
                        type="button"
                        className="shrink-0 text-xs text-muted-foreground underline-offset-2 hover:underline"
                        onClick={() => setConfirm({
                          body: copy.confirmRemove,
                          title: copy.remove,
                          run: () => voidInvoice(entry.remove, 'Removed'),
                        })}
                      >
                        {copy.remove}
                      </button>
                    ) : null}
                    {entry.kind === 'payment' ? (
                      <button
                        type="button"
                        className="shrink-0 text-xs text-muted-foreground underline-offset-2 hover:underline"
                        onClick={() => setConfirm({
                          body: copy.confirmUndo,
                          title: copy.undo,
                          run: () => reversePayment(entry.undo, 'Undone'),
                        })}
                      >
                        {copy.undo}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <CustomerForm copy={copy} open={editOpen} onOpenChange={setEditOpen} customer={customer} />
      <PurchaseDialog
        copy={copy}
        open={purchaseOpen}
        busy={busy}
        onOpenChange={setPurchaseOpen}
        onSubmit={(input) => run(async () => {
          await createInvoice({ customerId, ...input });
          setPurchaseOpen(false);
        }, copy.saved)}
      />
      <PaymentDialog
        copy={copy}
        open={paymentOpen}
        invoices={data.invoices}
        payments={data.payments}
        outstanding={Number(data.summary.outstanding)}
        busy={busy}
        onOpenChange={setPaymentOpen}
        onSubmit={(input) => run(async () => {
          await recordPayment({ customerId, ...input });
          setPaymentOpen(false);
        }, copy.paymentSaved)}
      />
      <AlertDialog open={Boolean(confirm)} onOpenChange={(open) => { if (!open) setConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{copy.cancel}</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={() => {
                if (!confirm) return;
                void run(confirm.run, copy.saved).then((ok) => { if (ok) setConfirm(null); });
              }}
            >
              {confirm?.title}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function PurchaseDialog({
  copy,
  open,
  busy,
  onOpenChange,
  onSubmit,
}: {
  copy: DebtCopy;
  open: boolean;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: {
    invoiceNumber: string;
    purchaseDate: string;
    dueDate: string;
    description: string;
    notes: string;
    items: { description: string; sku: string; quantity: number; unit_price: number }[];
  }) => void;
}) {
  const [date, setDate] = useState(isoDate(new Date()));
  const [what, setWhat] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [amount, setAmount] = useState('');

  useEffect(() => {
    if (!open) return;
    setDate(isoDate(new Date()));
    setWhat('');
    setInvoiceNumber('');
    setAmount('');
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader><DialogTitle>{copy.addPurchase}</DialogTitle></DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const price = roundMoney(Number(amount));
            if (!(price > 0)) return;
            onSubmit({
              invoiceNumber: invoiceNumber.trim(),
              purchaseDate: date,
              dueDate: '',
              description: what.trim(),
              notes: '',
              items: [{ description: what.trim(), sku: '', quantity: 1, unit_price: price }],
            });
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="debt-what">{copy.whatBought}</Label>
            <Textarea id="debt-what" value={what} required rows={4} className="min-h-24 resize-y" onChange={(event) => setWhat(event.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="debt-invoice-number">{copy.invoiceNumber} ({copy.optional})</Label>
            <Input id="debt-invoice-number" value={invoiceNumber} onChange={(event) => setInvoiceNumber(event.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="debt-purchase-date">{copy.date}</Label>
              <Input id="debt-purchase-date" type="date" value={date} required onChange={(event) => setDate(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="debt-purchase-amount">{copy.amount}</Label>
              <Input id="debt-purchase-amount" type="number" min="0.01" step="0.01" value={amount} required onChange={(event) => setAmount(event.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{copy.cancel}</Button>
            <Button type="submit" disabled={busy}>{busy ? copy.saving : copy.save}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PaymentDialog({
  copy,
  open,
  invoices,
  payments,
  outstanding,
  busy,
  onOpenChange,
  onSubmit,
}: {
  copy: DebtCopy;
  open: boolean;
  invoices: DebtInvoice[];
  payments: DebtPayment[];
  outstanding: number;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: {
    paymentDate: string;
    amount: number;
    method: DebtMethod;
    reference: string;
    notes: string;
    allocations: { invoice_id: string; amount: number }[];
  }) => void;
}) {
  const [date, setDate] = useState(isoDate(new Date()));
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<DebtMethod>('cash');
  const [selected, setSelected] = useState<string[]>([]);
  const [warning, setWarning] = useState('');
  const [info, setInfo] = useState<DebtInvoice | null>(null);
  const ready = useRef(false);
  const payable = invoices
    .filter((invoice) => !invoice.voided_at && roundMoney(Number(invoice.remaining)) > 0)
    .sort((a, b) => b.purchase_date.localeCompare(a.purchase_date) || b.invoice_number.localeCompare(a.invoice_number));
  const allSelected = payable.length > 0 && selected.length === payable.length;

  const applySelection = (ids: string[]) => {
    setSelected(ids);
    const sum = roundMoney(payable.filter((invoice) => ids.includes(invoice.id)).reduce((total, invoice) => total + Number(invoice.remaining), 0));
    setAmount(sum > 0 ? sum.toFixed(2) : '');
    setWarning('');
  };

  useEffect(() => {
    if (!open) {
      ready.current = false;
      return;
    }
    if (ready.current) return;
    ready.current = true;
    setDate(isoDate(new Date()));
    setAmount('');
    setMethod('cash');
    setSelected([]);
    setWarning('');
    setInfo(null);
  }, [open]);

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader><DialogTitle>{copy.recordPayment}</DialogTitle></DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const payment = roundMoney(Number(amount) || 0);
            if (!(payment > 0)) return;
            let targets: DebtInvoice[];
            if (payable.length > 0) {
              const chosen = payable.filter((invoice) => selected.includes(invoice.id));
              if (chosen.length === 0) {
                setWarning(copy.choosePurchase);
                return;
              }
              targets = [...chosen].sort((a, b) => a.purchase_date.localeCompare(b.purchase_date) || a.invoice_number.localeCompare(b.invoice_number));
            } else {
              targets = [...invoices]
                .filter((invoice) => !invoice.voided_at)
                .sort((a, b) => a.purchase_date.localeCompare(b.purchase_date) || a.invoice_number.localeCompare(b.invoice_number))
                .slice(-1);
            }
            if (targets.length === 0) {
              setWarning(copy.noInvoices);
              return;
            }
            let left = payment;
            const allocations: { invoice_id: string; amount: number }[] = [];
            targets.forEach((invoice, index) => {
              const last = index === targets.length - 1;
              const cap = Math.max(roundMoney(Number(invoice.remaining)), 0);
              const take = last ? left : Math.min(left, cap);
              if (take > 0) allocations.push({ invoice_id: invoice.id, amount: take });
              left = roundMoney(left - take);
            });
            if (allocations.length === 0) {
              setWarning(copy.noInvoices);
              return;
            }
            setWarning('');
            onSubmit({ paymentDate: date, amount: payment, method, reference: '', notes: '', allocations });
          }}
        >
          <p className="text-sm text-muted-foreground">{copy.stillOwes}: {formatEur(outstanding)}</p>
          {payable.length > 0 ? (
            <div className="space-y-2">
              <label className="flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={allSelected}
                  onChange={() => applySelection(allSelected ? [] : payable.map((invoice) => invoice.id))}
                />
                <span className="text-sm font-medium">{copy.selectAll}</span>
              </label>
              <div className="max-h-52 space-y-1 overflow-y-auto">
                {payable.map((invoice) => {
                  const on = selected.includes(invoice.id);
                  const title = invoice.items[0]?.description || invoice.description;
                  return (
                    <div key={invoice.id} className={`flex items-start gap-3 rounded-md border px-3 py-2 ${on ? 'border-primary bg-accent' : ''}`}>
                      <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                        <input
                          type="checkbox"
                          className="mt-0.5 h-4 w-4 accent-primary"
                          checked={on}
                          onChange={() => applySelection(on ? selected.filter((id) => id !== invoice.id) : [...selected, invoice.id])}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block whitespace-pre-wrap break-words text-sm font-medium">{title}</span>
                          <span className="block text-xs text-muted-foreground">
                            {invoice.purchase_date}{invoice.invoice_number ? ` · ${invoice.invoice_number}` : ''}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm font-medium">{formatEur(invoice.remaining)}</span>
                      </label>
                      <button
                        type="button"
                        className="shrink-0 text-xs text-primary underline-offset-2 hover:underline"
                        onClick={() => setInfo(invoice)}
                      >
                        {copy.details}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="debt-payment-date">{copy.date}</Label>
              <Input id="debt-payment-date" type="date" value={date} required onChange={(event) => setDate(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="debt-payment-amount">{copy.amount}</Label>
              <Input id="debt-payment-amount" type="number" min="0.01" step="0.01" value={amount} required onChange={(event) => setAmount(event.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant={method === 'cash' ? 'default' : 'outline'} onClick={() => setMethod('cash')}>{copy.cash}</Button>
            <Button type="button" variant={method === 'bank_transfer' ? 'default' : 'outline'} onClick={() => setMethod('bank_transfer')}>{copy.bankTransfer}</Button>
          </div>
          {warning ? <p className="text-sm text-destructive">{warning}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{copy.cancel}</Button>
            <Button type="submit" disabled={busy}>{busy ? copy.saving : copy.save}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <Dialog open={info !== null} onOpenChange={(next) => { if (!next) setInfo(null); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        {info ? <InvoiceDetails copy={copy} invoice={info} payments={payments} /> : null}
      </DialogContent>
    </Dialog>
    </>
  );
}

function InvoiceDetails({ copy, invoice, payments }: { copy: DebtCopy; invoice: DebtInvoice; payments: DebtPayment[] }) {
  const title = invoice.items[0]?.description || invoice.description;
  const applied = payments
    .filter((payment) => !payment.reversed_at)
    .flatMap((payment) => (payment.allocations ?? [])
      .filter((allocation) => allocation.invoice_id === invoice.id)
      .map((allocation) => ({ id: `${payment.id}-${allocation.invoice_id}`, date: payment.payment_date, method: payment.payment_method, amount: Number(allocation.allocated_amount) })));
  return (
    <>
      <DialogHeader>
        <DialogTitle>{invoice.invoice_number || copy.details}</DialogTitle>
      </DialogHeader>
      <div className="space-y-3 text-sm">
        <p className="whitespace-pre-wrap break-words">{title}</p>
        <p className="text-muted-foreground">{copy.date}: {invoice.purchase_date}</p>
        <p>{copy.total}: {formatEur(invoice.total_amount)}</p>
        <p>{copy.paid}: {formatEur(invoice.amount_paid)}</p>
        <p>{copy.remaining}: {formatEur(invoice.remaining)}</p>
        {applied.map((payment) => (
          <p key={payment.id} className="text-muted-foreground">
            {payment.date} · {methodLabel(copy, payment.method)} · {formatEur(payment.amount)}
          </p>
        ))}
      </div>
    </>
  );
}
