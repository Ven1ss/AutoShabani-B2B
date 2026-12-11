import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { PhoneInput } from '@/components/PhoneInput';
import {
  accountDetailsComplete,
  normalizeAccountPhone,
  normalizePersonName,
  personNameError,
  phoneAccountError,
  splitFullName,
} from '@/lib/account';

const AccountDetails = () => {
  const { user, profile, profileLoading, loading, refreshProfile, signOut } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    const split = splitFullName(profile.full_name);
    setFirstName(profile.first_name || split.first);
    setLastName(profile.last_name || split.last);
    setPhone(profile.phone || '');
  }, [profile]);

  useEffect(() => {
    if (loading || profileLoading) return;
    if (!user) {
      navigate('/auth');
      return;
    }
    if (accountDetailsComplete(profile)) {
      navigate(profile?.status === 'approved' ? '/search' : '/pending');
    }
  }, [loading, profileLoading, user, profile, navigate]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const firstError = personNameError(firstName);
    const lastError = personNameError(lastName);
    const phoneError = phoneAccountError(phone);
    if (firstError || lastError || phoneError) {
      toast({
        variant: 'destructive',
        title: t('message.validationError'),
        description: firstError || lastError || phoneError || '',
      });
      return;
    }
    if (!acceptTerms || !acceptPrivacy) {
      toast({
        variant: 'destructive',
        title: t('message.validationError'),
        description: t('account.mustAccept'),
      });
      return;
    }

    setSaving(true);
    const { error } = await supabase.rpc('complete_account_details', {
      p_first_name: normalizePersonName(firstName),
      p_last_name: normalizePersonName(lastName),
      p_phone: normalizeAccountPhone(phone),
      p_accept_terms: true,
      p_accept_privacy: true,
      p_marketing: marketing,
    });
    setSaving(false);

    if (error) {
      toast({
        variant: 'destructive',
        title: t('common.error'),
        description: error.message,
      });
      return;
    }

    await refreshProfile();
    toast({ title: t('account.saved') });
    navigate(profile?.status === 'approved' ? '/search' : '/pending');
  };

  if (loading || profileLoading) {
    return (
      <div className="min-h-screen bg-secondary">
        <Header />
        <div className="container mx-auto px-4 py-16 text-center">{t('common.loading')}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-secondary">
      <Header />
      <div className="container mx-auto max-w-lg px-4 py-8">
        <Card className="shadow-elevated">
          <CardHeader>
            <CardTitle>{t('account.title')}</CardTitle>
            <CardDescription>{t('account.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="account-email">{t('auth.email')}</Label>
                <Input id="account-email" value={user?.email || ''} disabled className="bg-muted" />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="firstName">{t('auth.firstName')}</Label>
                  <Input
                    id="firstName"
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                    autoComplete="given-name"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">{t('auth.lastName')}</Label>
                  <Input
                    id="lastName"
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                    autoComplete="family-name"
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="account-phone">{t('auth.phone')}</Label>
                <PhoneInput id="account-phone" value={phone} onChange={setPhone} required />
              </div>

              <div className="space-y-3 rounded-md border bg-muted/40 p-3">
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="acceptTerms"
                    checked={acceptTerms}
                    onCheckedChange={(checked) => setAcceptTerms(checked === true)}
                  />
                  <Label htmlFor="acceptTerms" className="cursor-pointer text-sm font-normal leading-5">
                    {t('account.acceptTermsPrefix')}{' '}
                    <Link to="/terms" className="underline underline-offset-4" target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>
                      {t('account.termsLink')}
                    </Link>
                    .
                  </Label>
                </div>
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="acceptPrivacy"
                    checked={acceptPrivacy}
                    onCheckedChange={(checked) => setAcceptPrivacy(checked === true)}
                  />
                  <Label htmlFor="acceptPrivacy" className="cursor-pointer text-sm font-normal leading-5">
                    {t('account.acceptPrivacyPrefix')}{' '}
                    <Link to="/privacy" className="underline underline-offset-4" target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>
                      {t('account.privacyLink')}
                    </Link>
                    . {t('account.acceptPrivacySuffix')}
                  </Label>
                </div>
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="marketing"
                    checked={marketing}
                    onCheckedChange={(checked) => setMarketing(checked === true)}
                  />
                  <Label htmlFor="marketing" className="cursor-pointer text-sm font-normal leading-5">
                    {t('account.marketing')}
                  </Label>
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? t('common.saving') : t('account.continue')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={async () => {
                  await signOut();
                  navigate('/auth');
                }}
              >
                {t('nav.logout')}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AccountDetails;
