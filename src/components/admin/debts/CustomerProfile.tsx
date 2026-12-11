import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { CustomerForm } from '@/components/admin/debts/CustomerForm';
import { StatusBadge } from '@/components/admin/debts/DebtSections';
import { methodLabel, type DebtCopy } from '@/lib/debtCopy';
import {
  archiveCustomer,
  createInvoice,
  debtErrorText,
  formatEur,
  isoDate,
  loadCustomer,
  recordPayment,
  reversePayment,
  roundMoney,
  updateInvoice,
  voidInvoice,
  type DebtInvoice,
  type DebtMethod,
} from '@/lib/debt';

interface Line {
  description: string;
  sku: string;
  quantity: string;
  unitPrice: string;
}

const blankLine = (): Line => ({ description: '', sku: '', quantity: '1', unitPrice: '' });

export function CustomerProfile({ copy, customerId }: { copy: DebtCopy; customerId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const detail = useQuery({
    queryKey: ['debt', 'customer', customerId],
    queryFn: () => loadCustomer(customerId),
  });
  const [editOpen, setEditOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<DebtInvoice | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [voidTarget, setVoidTarget] = useState<DebtInvoice | null>(null);
  const [reverseTarget, setReverseTarget] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['debt'] });
  };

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
  const summary = [
    [copy.totalPurchases, formatEur(data.summary.total_purchases)],
    [copy.totalPaid, formatEur(data.summary.total_paid)],
    [copy.outstandingDebt, formatEur(data.summary.outstanding)],
    [copy.unpaidPurchases, String(data.summary.unpaid_count)],
    [copy.overduePurchases, String(data.summary.overdue_count)],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link to="/admin/debts" className="text-sm text-primary underline-offset-4 hover:underline">{copy.customers}</Link>
          <h2 className="mt-2 text-2xl font-semibold">{customer.full_name}</h2>
          <p className="text-sm text-muted-foreground">
            {customer.customer_code}
            {customer.company_name ? ` · ${customer.company_name}` : ''}
            {customer.archived_at ? ` · ${copy.archived}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setEditOpen(true)}>{copy.editCustomer}</Button>
          <Button type="button" variant="outline" onClick={() => setConfirmArchive(true)}>
            {customer.archived_at ? copy.restore : copy.archive}
          </Button>
          <Button type="button" onClick={() => { setEditingInvoice(null); setInvoiceOpen(true); }}>{copy.addPurchase}</Button>
          <Button type="button" onClick={() => setPaymentOpen(true)} disabled={data.summary.outstanding <= 0}>{copy.recordPayment}</Button>
        </div>
      </div>

      <Card className="shadow-card">
        <CardContent className="grid gap-2 pt-6 text-sm sm:grid-cols-2">
          <Info label={copy.phone} value={customer.phone} />
          <Info label={copy.email} value={customer.email || '—'} />
          <Info label={copy.address} value={customer.address || '—'} />
          <Info label={copy.username} value={customer.username || '—'} />
          <Info label={copy.notes} value={customer.notes || '—'} />
          <Info label={copy.date} value={customer.created_at.slice(0, 10)} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {summary.map(([label, value]) => (
          <Card key={label} className="shadow-card">
            <CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">{label}</CardTitle></CardHeader>
            <CardContent className="text-lg font-semibold">{value}</CardContent>
          </Card>
        ))}
      </div>

      <Card className="shadow-card">
        <CardHeader><CardTitle className="text-base">{copy.invoices}</CardTitle></CardHeader>
        <CardContent>
          {data.invoices.length === 0 ? <p className="text-sm text-muted-foreground">{copy.noInvoices}</p> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{copy.date}</TableHead>
                  <TableHead>{copy.description}</TableHead>
                  <TableHead>{copy.reference}</TableHead>
                  <TableHead className="text-right">{copy.total}</TableHead>
                  <TableHead className="text-right">{copy.paid}</TableHead>
                  <TableHead className="text-right">{copy.remaining}</TableHead>
                  <TableHead>{copy.status}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.invoices.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell>
                      <div>{invoice.purchase_date}</div>
                      <div className="text-xs text-muted-foreground">{invoice.due_date || '—'}</div>
                    </TableCell>
                    <TableCell>
                      <div>{invoice.description}</div>
                      <div className="text-xs text-muted-foreground">{invoice.items.map((item) => item.description).join(', ')}</div>
                    </TableCell>
                    <TableCell>{invoice.invoice_number}</TableCell>
                    <TableCell className="text-right">{formatEur(invoice.total_amount)}</TableCell>
                    <TableCell className="text-right">{formatEur(invoice.amount_paid)}</TableCell>
                    <TableCell className="text-right">{formatEur(invoice.remaining)}</TableCell>
                    <TableCell><StatusBadge copy={copy} status={invoice.status} /></TableCell>
                    <TableCell className="space-x-2">
                      <Button type="button" size="sm" variant="ghost" onClick={() => { setEditingInvoice(invoice); setInvoiceOpen(true); }}>{copy.editPurchase}</Button>
                      {invoice.amount_paid <= 0 ? (
                        <Button type="button" size="sm" variant="ghost" onClick={() => { setReason(''); setVoidTarget(invoice); }}>{copy.voidInvoice}</Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-card">
        <CardHeader><CardTitle className="text-base">{copy.paymentsTitle}</CardTitle></CardHeader>
        <CardContent>
          {data.payments.length === 0 ? <p className="text-sm text-muted-foreground">{copy.noPayments}</p> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{copy.date}</TableHead>
                  <TableHead>{copy.method}</TableHead>
                  <TableHead>{copy.reference}</TableHead>
                  <TableHead>{copy.allocate}</TableHead>
                  <TableHead className="text-right">{copy.amount}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.payments.map((payment) => (
                  <TableRow key={payment.id} className={payment.reversed_at ? 'text-muted-foreground line-through' : ''}>
                    <TableCell>{payment.payment_date}</TableCell>
                    <TableCell>{methodLabel(copy, payment.payment_method)}</TableCell>
                    <TableCell>{payment.reference_number || '—'}</TableCell>
                    <TableCell className="text-xs">
                      {payment.allocations.map((allocation) => (
                        <div key={allocation.invoice_id}>{allocation.invoice_number}: {formatEur(allocation.allocated_amount)}</div>
                      ))}
                      {payment.reversal_reason ? <div>{payment.reversal_reason}</div> : null}
                    </TableCell>
                    <TableCell className="text-right">{formatEur(payment.amount)}</TableCell>
                    <TableCell>
                      {!payment.reversed_at ? (
                        <Button type="button" size="sm" variant="ghost" onClick={() => { setReason(''); setReverseTarget(payment.id); }}>{copy.reversePayment}</Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CustomerForm copy={copy} open={editOpen} onOpenChange={setEditOpen} customer={customer} />
      <InvoiceDialog
        copy={copy}
        open={invoiceOpen}
        invoice={editingInvoice}
        busy={busy}
        onOpenChange={setInvoiceOpen}
        onSubmit={(input) => run(async () => {
          if (editingInvoice) {
            await updateInvoice({ invoiceId: editingInvoice.id, ...input, items: editingInvoice.amount_paid > 0 ? null : input.items });
          } else {
            await createInvoice({ customerId, ...input });
          }
          setInvoiceOpen(false);
        }, copy.saved)}
      />
      <PaymentDialog
        copy={copy}
        open={paymentOpen}
        invoices={data.invoices.filter((invoice) => invoice.remaining > 0)}
        busy={busy}
        onOpenChange={setPaymentOpen}
        onSubmit={(input) => run(async () => {
          await recordPayment({ customerId, ...input });
          setPaymentOpen(false);
        }, copy.paymentSaved)}
      />

      <AlertDialog open={confirmArchive} onOpenChange={setConfirmArchive}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{customer.archived_at ? copy.restore : copy.archive}</AlertDialogTitle>
            <AlertDialogDescription>{copy.confirmArchive}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{copy.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void run(() => archiveCustomer(customer.id, !customer.archived_at), copy.saved)}>{copy.save}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ReasonDialog
        copy={copy}
        open={Boolean(voidTarget)}
        title={copy.voidInvoice}
        body={copy.confirmVoid}
        reason={reason}
        onReason={setReason}
        onOpenChange={(open) => { if (!open) setVoidTarget(null); }}
        onConfirm={() => {
          if (!voidTarget) return;
          void run(async () => {
            await voidInvoice(voidTarget.id, reason);
            setVoidTarget(null);
          }, copy.voided);
        }}
      />
      <ReasonDialog
        copy={copy}
        open={Boolean(reverseTarget)}
        title={copy.reversePayment}
        body={copy.confirmReverse}
        reason={reason}
        onReason={setReason}
        onOpenChange={(open) => { if (!open) setReverseTarget(null); }}
        onConfirm={() => {
          if (!reverseTarget) return;
          void run(async () => {
            await reversePayment(reverseTarget, reason);
            setReverseTarget(null);
          }, copy.reversed);
        }}
      />
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div><span className="text-muted-foreground">{label}: </span>{value}</div>;
}

function InvoiceDialog({
  copy,
  open,
  invoice,
  busy,
  onOpenChange,
  onSubmit,
}: {
  copy: DebtCopy;
  open: boolean;
  invoice: DebtInvoice | null;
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
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(isoDate(new Date()));
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Line[]>([blankLine()]);
  const locked = Boolean(invoice && invoice.amount_paid > 0);

  useEffect(() => {
    if (!open) return;
    setInvoiceNumber(invoice?.invoice_number || '');
    setPurchaseDate(invoice?.purchase_date || isoDate(new Date()));
    setDueDate(invoice?.due_date || '');
    setDescription(invoice?.description || '');
    setNotes(invoice?.notes || '');
    setLines(invoice ? invoice.items.map((item) => ({
      description: item.description,
      sku: item.sku || '',
      quantity: String(item.quantity),
      unitPrice: String(item.unit_price),
    })) : [blankLine()]);
  }, [open, invoice]);

  const items = lines.map((line) => ({
    description: line.description.trim(),
    sku: line.sku.trim(),
    quantity: Number(line.quantity),
    unit_price: Number(line.unitPrice),
  }));
  const total = items.reduce((sum, line) => sum + roundMoney((Number.isFinite(line.quantity) ? line.quantity : 0) * (Number.isFinite(line.unit_price) ? line.unit_price : 0)), 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>{invoice ? copy.editPurchase : copy.addPurchase}</DialogTitle></DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit({ invoiceNumber, purchaseDate, dueDate, description, notes, items });
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={`${copy.invoiceNumber} (${copy.optional})`} value={invoiceNumber} onChange={setInvoiceNumber} />
            <Field label={copy.purchaseDate} type="date" value={purchaseDate} onChange={setPurchaseDate} required />
            <Field label={`${copy.dueDate} (${copy.optional})`} type="date" value={dueDate} onChange={setDueDate} />
            <Field label={copy.description} value={description} onChange={setDescription} />
          </div>
          {locked ? <p className="text-sm text-muted-foreground">{copy.paidLinesLocked}</p> : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>{copy.lines}</Label>
                <Button type="button" size="sm" variant="outline" onClick={() => setLines([...lines, blankLine()])}>{copy.addLine}</Button>
              </div>
              {lines.map((line, index) => (
                <div key={index} className="grid grid-cols-2 gap-2 md:grid-cols-6">
                  <Input className="md:col-span-2" placeholder={copy.product} value={line.description} onChange={(event) => updateLine(setLines, index, { description: event.target.value })} required />
                  <Input placeholder={copy.sku} value={line.sku} onChange={(event) => updateLine(setLines, index, { sku: event.target.value })} />
                  <Input type="number" min="0.001" step="0.001" placeholder={copy.quantity} value={line.quantity} onChange={(event) => updateLine(setLines, index, { quantity: event.target.value })} required />
                  <Input type="number" min="0" step="0.01" placeholder={copy.unitPrice} value={line.unitPrice} onChange={(event) => updateLine(setLines, index, { unitPrice: event.target.value })} required />
                  <Button type="button" variant="ghost" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, lineIndex) => lineIndex !== index))}>{copy.removeLine}</Button>
                </div>
              ))}
            </div>
          )}
          <p className="text-sm font-medium">{copy.invoiceTotal}: {formatEur(locked && invoice ? invoice.total_amount : total)}</p>
          <Textarea placeholder={copy.notes} value={notes} onChange={(event) => setNotes(event.target.value)} />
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
  busy,
  onOpenChange,
  onSubmit,
}: {
  copy: DebtCopy;
  open: boolean;
  invoices: DebtInvoice[];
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
  const [paymentDate, setPaymentDate] = useState(isoDate(new Date()));
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<DebtMethod>('cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [warning, setWarning] = useState('');

  useEffect(() => {
    if (!open) return;
    setPaymentDate(isoDate(new Date()));
    setAmount('');
    setMethod('cash');
    setReference('');
    setNotes('');
    setAllocations({});
    setWarning('');
  }, [open]);

  const fillOldest = () => {
    let left = roundMoney(Number(amount) || 0);
    const next: Record<string, string> = {};
    const ordered = [...invoices].sort((a, b) => (a.due_date || a.purchase_date).localeCompare(b.due_date || b.purchase_date));
    for (const invoice of ordered) {
      if (left <= 0) break;
      const take = Math.min(left, Number(invoice.remaining));
      if (take > 0) next[invoice.id] = take.toFixed(2);
      left = roundMoney(left - take);
    }
    setAllocations(next);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>{copy.recordPayment}</DialogTitle></DialogHeader>
        {invoices.length === 0 ? <p className="text-sm text-muted-foreground">{copy.nothingToAllocate}</p> : (
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              const parsed = Object.entries(allocations)
                .map(([invoice_id, value]) => ({ invoice_id, amount: roundMoney(Number(value) || 0) }))
                .filter((row) => row.amount > 0);
              const payment = roundMoney(Number(amount) || 0);
              const allocated = roundMoney(parsed.reduce((sum, row) => sum + row.amount, 0));
              if (payment <= 0 || allocated !== payment) {
                setWarning(copy.allocationMismatch);
                return;
              }
              setWarning('');
              onSubmit({ paymentDate, amount: payment, method, reference, notes, allocations: parsed });
            }}
          >
            <p className="text-sm text-muted-foreground">{copy.allocationHint}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={copy.paymentDate} type="date" value={paymentDate} onChange={setPaymentDate} required />
              <Field label={copy.amount} type="number" value={amount} onChange={setAmount} required />
            </div>
            <div className="space-y-1">
              <Label>{copy.method}</Label>
              <Select value={method} onValueChange={(value) => setMethod(value as DebtMethod)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">{copy.cash}</SelectItem>
                  <SelectItem value="bank_transfer">{copy.bankTransfer}</SelectItem>
                  <SelectItem value="other">{copy.other}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Field label={`${copy.reference} (${copy.optional})`} value={reference} onChange={setReference} />
            <div className="flex items-center justify-between">
              <Label>{copy.allocate}</Label>
              <Button type="button" size="sm" variant="outline" onClick={fillOldest}>{copy.fillOldest}</Button>
            </div>
            <p className="text-xs text-muted-foreground">{copy.openOnly}</p>
            <div className="space-y-2">
              {invoices.map((invoice) => (
                <div key={invoice.id} className="grid grid-cols-[1fr_8rem] items-center gap-2 text-sm">
                  <div>
                    <div className="font-medium">{invoice.invoice_number}</div>
                    <div className="text-xs text-muted-foreground">{invoice.purchase_date} · {copy.remaining} {formatEur(invoice.remaining)}</div>
                  </div>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    max={invoice.remaining}
                    value={allocations[invoice.id] || ''}
                    onChange={(event) => setAllocations({ ...allocations, [invoice.id]: event.target.value })}
                  />
                </div>
              ))}
            </div>
            <Textarea placeholder={copy.notes} value={notes} onChange={(event) => setNotes(event.target.value)} />
            {warning ? <p className="text-sm text-destructive">{warning}</p> : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{copy.cancel}</Button>
              <Button type="submit" disabled={busy}>{busy ? copy.saving : copy.save}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReasonDialog({
  copy,
  open,
  title,
  body,
  reason,
  onReason,
  onOpenChange,
  onConfirm,
}: {
  copy: DebtCopy;
  open: boolean;
  title: string;
  body: string;
  reason: string;
  onReason: (value: string) => void;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <Input value={reason} placeholder={copy.reason} onChange={(event) => onReason(event.target.value)} />
        <AlertDialogFooter>
          <AlertDialogCancel>{copy.cancel}</AlertDialogCancel>
          <AlertDialogAction disabled={reason.trim().length < 3} onClick={onConfirm}>{copy.save}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Field({ label, value, onChange, type = 'text', required = false }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean }) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Input type={type} value={value} required={required} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function updateLine(setLines: (value: Line[] | ((current: Line[]) => Line[])) => void, index: number, patch: Partial<Line>) {
  setLines((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, ...patch } : line));
}
