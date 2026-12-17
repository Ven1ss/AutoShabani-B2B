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
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [matches, setMatches] = useState<DebtMatch[]>([]);
  const [pending, setPending] = useState<CustomerInput | null>(null);

  useEffect(() => {
    if (!open) return;
    setFullName(customer?.full_name || '');
    setPhone(customer?.phone || '');
    setCompanyName(customer?.company_name || '');
    setAddress(customer?.address || '');
    setNotes(customer?.notes || '');
    setMatches([]);
    setPending(null);
  }, [open, customer]);

  const submit = async (acknowledge: boolean) => {
    const input: CustomerInput = {
      id: customer?.id ?? null,
      fullName,
      phone,
      notes,
      companyName,
      address,
      username: customer?.username || '',
      email: customer?.email || '',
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
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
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
            <div className="space-y-1">
              <Label htmlFor="debt-name">{copy.fullName}</Label>
              <Input id="debt-name" value={fullName} required onChange={(event) => setFullName(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="debt-phone">{copy.phone}</Label>
              <Input id="debt-phone" value={phone} required onChange={(event) => setPhone(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="debt-business">{copy.company} ({copy.optional})</Label>
              <Input id="debt-business" value={companyName} onChange={(event) => setCompanyName(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="debt-address">{copy.address} ({copy.optional})</Label>
              <Input id="debt-address" value={address} onChange={(event) => setAddress(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="debt-notes">{copy.notes} ({copy.optional})</Label>
              <Textarea id="debt-notes" value={notes} onChange={(event) => setNotes(event.target.value)} />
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
            <AlertDialogDescription>
              {matches.map((match) => match.full_name).join(', ')}. {copy.duplicateBody}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{copy.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (pending) void submit(true); }}>{copy.saveAnyway}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
