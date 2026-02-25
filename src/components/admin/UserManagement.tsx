import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Edit, Trash2, CheckCircle, XCircle, Ban, CheckCheck, ChevronDown, ChevronUp, KeyRound } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

interface UserManagementProps {
  user: any;
  onUpdate?: () => void;
}

export const UserManagement = ({ user: profileUser, onUpdate }: UserManagementProps) => {
  const { toast } = useToast();
  const { t } = useLanguage();
  const { isAdmin } = useAuth();
  const canEdit = isAdmin; // Only admins can edit
  const queryClient = useQueryClient();
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [editData, setEditData] = useState({
    company_name: profileUser.company_name || '',
    full_name: profileUser.full_name || '',
    email: profileUser.email || '',
    phone: profileUser.phone || '',
    address: profileUser.address || '',
    fiscal_number: profileUser.fiscal_number || '',
    is_vat_registered: profileUser.is_vat_registered || false,
    vat_number: profileUser.vat_number || '',
  });

  const updateUser = useMutation({
    mutationFn: async (data: typeof editData) => {
      const { error } = await supabase
        .from('profiles')
        .update(data)
        .eq('id', profileUser.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvedUsers'] });
      queryClient.invalidateQueries({ queryKey: ['pendingUsers'] });
      toast({ title: t('admin.userUpdated') });
      setEditDialogOpen(false);
      onUpdate?.();
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: t('common.error'), description: error.message });
    },
  });

  const changeStatus = useMutation({
    mutationFn: async (status: 'approved' | 'pending' | 'rejected') => {
      const { error } = await supabase
        .from('profiles')
        .update({ status })
        .eq('id', profileUser.id);
      if (error) throw error;

      // If approving, ensure user role exists
      if (status === 'approved') {
        const { error: roleError } = await supabase
          .from('user_roles')
          .upsert({ user_id: profileUser.id, role: 'user' }, { onConflict: 'user_id,role' });
        if (roleError && !roleError.message.includes('duplicate')) throw roleError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvedUsers'] });
      queryClient.invalidateQueries({ queryKey: ['pendingUsers'] });
      queryClient.invalidateQueries({ queryKey: ['adminStats'] });
      toast({ title: t('admin.statusUpdated') });
      onUpdate?.();
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: t('common.error'), description: error.message });
    },
  });

  const deleteUser = useMutation({
    mutationFn: async () => {
      // First delete related data
      await supabase.from('cart_items').delete().eq('user_id', profileUser.id);
      await supabase.from('user_roles').delete().eq('user_id', profileUser.id);
      
      // Then delete profile
      const { error } = await supabase
        .from('profiles')
        .delete()
        .eq('id', profileUser.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvedUsers'] });
      queryClient.invalidateQueries({ queryKey: ['pendingUsers'] });
      queryClient.invalidateQueries({ queryKey: ['adminStats'] });
      toast({ title: t('admin.userDeleted') });
      onUpdate?.();
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: t('common.error'), description: error.message });
    },
  });

  const resetPassword = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('admin-reset-password', {
        body: {
          userId: profileUser.id,
          userEmail: profileUser.email,
        },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast({ title: t('admin.passwordResetSent') || 'Password reset email sent' });
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: t('common.error'), description: error.message });
    },
  });

  return (
    <div className="space-y-2">
      {/* User Details Collapsible */}
      <Collapsible open={detailsOpen} onOpenChange={setDetailsOpen}>
        <div className="flex items-center gap-2 flex-wrap">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="p-1">
              {detailsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>
          </CollapsibleTrigger>
          
          <span className="font-medium">{profileUser.company_name}</span>
          
          <Badge variant={profileUser.status === 'approved' ? 'default' : profileUser.status === 'pending' ? 'secondary' : 'destructive'}>
            {profileUser.status === 'approved' ? t('admin.approved') : 
             profileUser.status === 'pending' ? t('admin.pending') : t('admin.rejected')}
          </Badge>
          
          {canEdit && profileUser.status === 'approved' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => changeStatus.mutate('pending')}
              title={t('admin.deactivate')}
            >
              <Ban className="h-4 w-4" />
            </Button>
          )}
          
          {canEdit && profileUser.status === 'pending' && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => changeStatus.mutate('approved')}
                title={t('admin.approve')}
              >
                <CheckCircle className="h-4 w-4 text-green-600" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => changeStatus.mutate('rejected')}
                title={t('admin.reject')}
              >
                <XCircle className="h-4 w-4 text-red-600" />
              </Button>
            </>
          )}
          
          {canEdit && profileUser.status === 'rejected' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => changeStatus.mutate('approved')}
              title={t('admin.approve')}
            >
              <CheckCheck className="h-4 w-4 text-green-600" />
            </Button>
          )}
          
          {canEdit && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditDialogOpen(true)}
                title={t('admin.edit')}
              >
                <Edit className="h-4 w-4" />
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (confirm(t('admin.confirmResetPassword') || `Send password reset email to ${profileUser.email}?`)) {
                    resetPassword.mutate();
                  }
                }}
                disabled={resetPassword.isPending}
                title={t('admin.resetPassword') || 'Reset Password'}
              >
                <KeyRound className="h-4 w-4" />
              </Button>
              
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  if (confirm(t('admin.confirmDelete'))) {
                    deleteUser.mutate();
                  }
                }}
                title={t('admin.delete')}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>

        <CollapsibleContent className="mt-2 p-3 bg-muted rounded-md text-sm space-y-1">
          <div><strong>{t('auth.fullName')}:</strong> {profileUser.full_name || '-'}</div>
          <div><strong>{t('auth.email')}:</strong> {profileUser.email}</div>
          <div><strong>{t('auth.phone')}:</strong> {profileUser.phone}</div>
          <div><strong>{t('auth.address')}:</strong> {profileUser.address}</div>
          <div><strong>{t('auth.fiscalNumber')}:</strong> {profileUser.fiscal_number || '-'}</div>
          <div><strong>{t('auth.vatRegistered')}:</strong> {profileUser.is_vat_registered ? t('common.yes') : t('common.no')}</div>
          {profileUser.is_vat_registered && (
            <div><strong>{t('auth.vatNumber')}:</strong> {profileUser.vat_number || '-'}</div>
          )}
          {profileUser.comment && (
            <div><strong>{t('auth.comment')}:</strong> {profileUser.comment}</div>
          )}
        </CollapsibleContent>
      </Collapsible>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('admin.editUser')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{t('auth.companyName')}</Label>
              <Input
                value={editData.company_name}
                onChange={(e) => setEditData({ ...editData, company_name: e.target.value })}
              />
            </div>
            <div>
              <Label>{t('auth.fullName')}</Label>
              <Input
                value={editData.full_name}
                onChange={(e) => setEditData({ ...editData, full_name: e.target.value })}
              />
            </div>
            <div>
              <Label>{t('auth.email')}</Label>
              <Input
                type="email"
                value={editData.email}
                onChange={(e) => setEditData({ ...editData, email: e.target.value })}
              />
            </div>
            <div>
              <Label>{t('auth.phone')}</Label>
              <Input
                value={editData.phone}
                onChange={(e) => setEditData({ ...editData, phone: e.target.value })}
              />
            </div>
            <div>
              <Label>{t('auth.address')}</Label>
              <Input
                value={editData.address}
                onChange={(e) => setEditData({ ...editData, address: e.target.value })}
              />
            </div>
            <div>
              <Label>{t('auth.fiscalNumber')}</Label>
              <Input
                value={editData.fiscal_number}
                onChange={(e) => setEditData({ ...editData, fiscal_number: e.target.value })}
              />
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="editIsVatRegistered"
                checked={editData.is_vat_registered}
                onCheckedChange={(checked) => setEditData({ ...editData, is_vat_registered: checked === true })}
              />
              <Label htmlFor="editIsVatRegistered" className="cursor-pointer">
                {t('auth.vatRegistered')}
              </Label>
            </div>
            {editData.is_vat_registered && (
              <div>
                <Label>{t('auth.vatNumber')}</Label>
                <Input
                  value={editData.vat_number}
                  onChange={(e) => setEditData({ ...editData, vat_number: e.target.value })}
                />
              </div>
            )}
            <Button 
              onClick={() => updateUser.mutate(editData)}
              disabled={updateUser.isPending}
              className="w-full"
            >
              {t('product.save')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};