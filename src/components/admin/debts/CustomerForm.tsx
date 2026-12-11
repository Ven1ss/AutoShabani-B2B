import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { debtErrorText, duplicateMatches, isDuplicateCustomer, saveCustomer, type CustomerInput, type DebtCustomer, type DebtMatch } from '@/lib/debt';
import type { DebtCopy } from '@/lib/debtCopy';

const empty = {
  fullName: '',
  companyName: '',
  phone: '',
  address: '',
  username: '',
  email: '',
  notes: '',
};

export function CustomerForm({
  copy,
  open,
  onOpenChange,
  customer,
}: {
  copy: DebtCopy;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: DebtCustomer | null;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [matches, setMatches] = useState<DebtMatch[]>([]);
  const [pending, setPending] = useState<CustomerInput | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(customer ? {
      fullName: customer.full_name,
      companyName: customer.company_name || '',
      phone: customer.phone,
      address: customer.address || '',
      username: customer.username || '',
      email: customer.email || '',
      notes: customer.notes || '',
    } : empty);
    setMatches([]);
    setPending(null);
  }, [open, customer]);

  const submit = async (acknowledge: boolean) => {
    const input: CustomerInput = {
      id: customer?.id ?? null,
      ...form,
      acknowledge,
    };
    setSaving(true);
    try {
      await saveCustomer(input);
      await queryClient.invalidateQueries({ queryKey: ['debt'] });
      toast({ title: copy.saved });
      onOpenChange(false);
    } catch (error) {
      const details = error as { message?: string; details?: string | null };
      if (isDuplicateCustomer(details)) {
        setPending(input);
        setMatches(duplicateMatches(details));
      } else {
        toast({ variant: 'destructive', title: copy.error, description: debtErrorText(details, copy.notAuthorized) });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{customer ? copy.editCustomer : copy.addCustomer}</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submit(false);
            }}
          >
            <Field label={copy.fullName} value={form.fullName} onChange={(fullName) => setForm({ ...form, fullName })} required />
            <Field label={`${copy.company} (${copy.optional})`} value={form.companyName} onChange={(companyName) => setForm({ ...form, companyName })} />
            <Field label={copy.phone} value={form.phone} onChange={(phone) => setForm({ ...form, phone })} required />
            <Field label={`${copy.address} (${copy.optional})`} value={form.address} onChange={(address) => setForm({ ...form, address })} />
            <Field label={`${copy.username} (${copy.optional})`} value={form.username} onChange={(username) => setForm({ ...form, username })} />
            <Field label={`${copy.email} (${copy.optional})`} value={form.email} onChange={(email) => setForm({ ...form, email })} type="email" />
            <div className="space-y-1">
              <Label>{copy.notes}</Label>
              <Textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{copy.cancel}</Button>
              <Button type="submit" disabled={saving}>{saving ? copy.saving : copy.save}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={matches.length > 0} onOpenChange={(next) => { if (!next) setMatches([]); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.duplicateTitle}</AlertDialogTitle>
            <AlertDialogDescription>{copy.duplicateBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="space-y-1 text-sm">
            {matches.map((match) => (
              <li key={match.id}>{match.customer_code} · {match.full_name} · {match.phone}</li>
            ))}
          </ul>
          <AlertDialogFooter>
            <AlertDialogCancel>{copy.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pending) void submit(true);
              }}
            >
              {copy.saveAnyway}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Field({
  label,
  value,
  onChange,
  required = false,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: string;
}) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Input type={type} value={value} required={required} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
