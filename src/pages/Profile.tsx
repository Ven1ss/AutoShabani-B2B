import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { PhoneInput } from '@/components/PhoneInput';
import { User, Save, Loader2, KeyRound } from 'lucide-react';
import { emailFormatError, normalizeEmail } from '@/lib/email';
import { normalizePersonName, personNameError, splitFullName } from '@/lib/account';
import { z } from 'zod';

const emailValidation = z.string()
  .email({ message: 'Please enter a valid email address' })
  .max(255, { message: 'Email address is too long' });

const phoneValidation = z.string()
  .min(1, { message: 'Phone number is required' })
  .max(20, { message: 'Phone number is too long' });

const profileSchema = z.object({
  company_name: z.string().min(1, { message: 'Company name is required' }),
  first_name: z.string().superRefine((value, ctx) => {
    const message = personNameError(value);
    if (message) ctx.addIssue({ code: z.ZodIssueCode.custom, message });
  }),
  last_name: z.string().superRefine((value, ctx) => {
    const message = personNameError(value);
    if (message) ctx.addIssue({ code: z.ZodIssueCode.custom, message });
  }),
  email: emailValidation,
  phone: phoneValidation,
  address: z.string().min(1, { message: 'Address is required' }),
  fiscal_number: z.string().optional(),
  is_vat_registered: z.boolean().default(false),
  vat_number: z.string().optional(),
  comment: z.string().optional(),
}).refine((data) => {
  if (data.is_vat_registered && (!data.vat_number || data.vat_number.trim() === '')) {
    return false;
  }
  return true;
}, {
  message: "VAT number is required when registered for VAT",
  path: ["vat_number"],
});

const Profile = () => {
  const { user, loading: authLoading, profile, refreshProfile } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    company_name: '',
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    address: '',
    fiscal_number: '',
    is_vat_registered: false,
    vat_number: '',
    comment: '',
  });

  const [isEditing, setIsEditing] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sendingPasswordLink, setSendingPasswordLink] = useState(false);

  // Fetch profile data
  const { data: profileData, isLoading } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      if (!user?.id) throw new Error('Not authenticated');
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Update form when profile data loads
  useEffect(() => {
    if (profileData) {
      const split = splitFullName(profileData.full_name);
      setFormData({
        company_name: profileData.company_name || '',
        first_name: profileData.first_name || split.first,
        last_name: profileData.last_name || split.last,
        email: profileData.email || '',
        phone: profileData.phone || '',
        address: profileData.address || '',
        fiscal_number: profileData.fiscal_number || '',
        is_vat_registered: profileData.is_vat_registered || false,
        vat_number: profileData.vat_number || '',
        comment: profileData.comment || '',
      });
    }
  }, [profileData]);

  const updateProfile = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!user?.id) throw new Error('Not authenticated');
      
      // Validate
      const validated = profileSchema.parse(data);
      
      // Normalize phone
      const normalizedPhone = validated.phone.replace(/[\s\-\(\)]/g, '');
      
      const given = normalizePersonName(validated.first_name);
      const family = normalizePersonName(validated.last_name);
      const { error } = await supabase
        .from('profiles')
        .update({
          company_name: validated.company_name,
          first_name: given,
          last_name: family,
          full_name: `${given} ${family}`,
          phone: normalizedPhone,
          address: validated.address,
          fiscal_number: validated.fiscal_number || null,
          is_vat_registered: validated.is_vat_registered,
          vat_number: validated.is_vat_registered ? validated.vat_number || null : null,
          comment: validated.comment || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (error) throw error;
    },
    onSuccess: async () => {
      await refreshProfile();
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      setIsEditing(false);
      setErrors({});
      toast({ title: t('profile.updated') || 'Profile updated successfully' });
    },
    onError: (error: any) => {
      if (error instanceof z.ZodError) {
        const fieldErrors: Record<string, string> = {};
        error.errors.forEach((err) => {
          if (err.path[0]) {
            fieldErrors[err.path[0].toString()] = err.message;
          }
        });
        setErrors(fieldErrors);
      } else {
        toast({
          variant: 'destructive',
          title: t('common.error') || 'Error',
          description: error.message || 'Failed to update profile',
        });
      }
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile.mutate(formData);
  };

  const sendPasswordLink = async () => {
    const address = user?.email || formData.email;
    const formatError = emailFormatError(address || '');
    if (!address || formatError) {
      toast({
        variant: 'destructive',
        title: t('common.error') || 'Error',
        description: formatError || 'Email is missing',
      });
      return;
    }

    setSendingPasswordLink(true);
    const { error } = await supabase.auth.resetPasswordForEmail(normalizeEmail(address), {
      redirectTo: `${window.location.origin}/auth`,
    });
    setSendingPasswordLink(false);

    if (error) {
      toast({
        variant: 'destructive',
        title: t('common.error') || 'Error',
        description: error.message,
      });
      return;
    }

    toast({
      title: t('auth.resetLinkSent'),
      description: t('auth.resetLinkSentHint'),
    });
  };

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [authLoading, user, navigate]);

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-secondary">
        <Header />
        <div className="container mx-auto px-3 py-4">
          <div className="text-center py-8">{t('common.loading')}</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-secondary">
      <Header />
      <div className="container mx-auto px-3 py-4 max-w-4xl">
        <div className="flex items-center gap-2 mb-6">
          <User className="h-6 w-6" />
          <h1 className="text-2xl font-bold">{t('profile.title') || 'My Profile'}</h1>
        </div>

        <Card className="shadow-card">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>{t('profile.information') || 'Profile Information'}</CardTitle>
                <CardDescription>
                  {t('profile.description') || 'Manage your account information and preferences'}
                </CardDescription>
              </div>
              {!isEditing && (
                <Button onClick={() => setIsEditing(true)} variant="outline">
                  {t('profile.edit') || 'Edit Profile'}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <Label htmlFor="company_name">
                    {t('auth.companyName') || 'Company Name'} *
                  </Label>
                  <Input
                    id="company_name"
                    value={formData.company_name}
                    onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                    disabled={!isEditing}
                    className={errors.company_name ? 'border-destructive' : ''}
                  />
                  {errors.company_name && (
                    <p className="text-sm text-destructive mt-1">{errors.company_name}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="first_name">{t('auth.firstName')}</Label>
                  <Input
                    id="first_name"
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                    disabled={!isEditing}
                    autoComplete="given-name"
                    className={errors.first_name ? 'border-destructive' : ''}
                  />
                  {errors.first_name && (
                    <p className="text-sm text-destructive mt-1">{errors.first_name}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="last_name">{t('auth.lastName')}</Label>
                  <Input
                    id="last_name"
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    disabled={!isEditing}
                    autoComplete="family-name"
                    className={errors.last_name ? 'border-destructive' : ''}
                  />
                  {errors.last_name && (
                    <p className="text-sm text-destructive mt-1">{errors.last_name}</p>
                  )}
                  {profileData?.terms_accepted_at && (
                    <p className="text-xs text-muted-foreground mt-1">{t('profile.consentNote')}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="email">
                    {t('auth.email') || 'Email'} *
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    disabled
                    className="bg-muted"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('profile.emailNote') || 'Email cannot be changed. Contact admin if needed.'}
                  </p>
                </div>

                <div>
                  <Label htmlFor="phone">
                    {t('auth.phone') || 'Phone'} *
                  </Label>
                  <PhoneInput
                    value={formData.phone}
                    onChange={(value) => setFormData({ ...formData, phone: value })}
                    disabled={!isEditing}
                  />
                  {errors.phone && (
                    <p className="text-sm text-destructive mt-1">{errors.phone}</p>
                  )}
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="address">
                    {t('auth.address') || 'Address'} *
                  </Label>
                  <Textarea
                    id="address"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    disabled={!isEditing}
                    rows={3}
                    className={errors.address ? 'border-destructive' : ''}
                  />
                  {errors.address && (
                    <p className="text-sm text-destructive mt-1">{errors.address}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="fiscal_number">
                    {t('auth.fiscalNumber') || 'Fiscal Number'}
                  </Label>
                  <Input
                    id="fiscal_number"
                    value={formData.fiscal_number}
                    onChange={(e) => setFormData({ ...formData, fiscal_number: e.target.value })}
                    disabled={!isEditing}
                  />
                </div>

                <div className="md:col-span-2">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="is_vat_registered"
                      checked={formData.is_vat_registered}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, is_vat_registered: checked as boolean })
                      }
                      disabled={!isEditing}
                    />
                    <Label htmlFor="is_vat_registered" className="cursor-pointer">
                      {t('auth.vatRegistered') || 'I am registered for VAT'}
                    </Label>
                  </div>
                </div>

                {formData.is_vat_registered && (
                  <div className="md:col-span-2">
                    <Label htmlFor="vat_number">
                      {t('auth.vatNumber') || 'VAT Number'} *
                    </Label>
                    <Input
                      id="vat_number"
                      value={formData.vat_number}
                      onChange={(e) => setFormData({ ...formData, vat_number: e.target.value })}
                      disabled={!isEditing}
                      className={errors.vat_number ? 'border-destructive' : ''}
                    />
                    {errors.vat_number && (
                      <p className="text-sm text-destructive mt-1">{errors.vat_number}</p>
                    )}
                  </div>
                )}

                <div className="md:col-span-2">
                  <Label htmlFor="comment">
                    {t('auth.comment') || 'Comments'}
                  </Label>
                  <Textarea
                    id="comment"
                    value={formData.comment}
                    onChange={(e) => setFormData({ ...formData, comment: e.target.value })}
                    disabled={!isEditing}
                    rows={3}
                    placeholder={t('auth.optionalComments') || 'Optional comments...'}
                  />
                </div>
              </div>

              {isEditing && (
                <div className="flex gap-2 pt-4">
                  <Button
                    type="submit"
                    disabled={updateProfile.isPending}
                  >
                    {updateProfile.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        {t('common.saving') || 'Saving...'}
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4 mr-2" />
                        {t('common.save') || 'Save Changes'}
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsEditing(false);
                      setErrors({});
                      if (profileData) {
                        const split = splitFullName(profileData.full_name);
                        setFormData({
                          company_name: profileData.company_name || '',
                          first_name: profileData.first_name || split.first,
                          last_name: profileData.last_name || split.last,
                          email: profileData.email || '',
                          phone: profileData.phone || '',
                          address: profileData.address || '',
                          fiscal_number: profileData.fiscal_number || '',
                          is_vat_registered: profileData.is_vat_registered || false,
                          vat_number: profileData.vat_number || '',
                          comment: profileData.comment || '',
                        });
                      }
                    }}
                    disabled={updateProfile.isPending}
                  >
                    {t('common.cancel') || 'Cancel'}
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>

        <Card className="shadow-card mt-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5" />
              {t('profile.passwordTitle')}
            </CardTitle>
            <CardDescription>{t('profile.passwordDescription')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground break-all">{user.email}</p>
            <Button type="button" onClick={sendPasswordLink} disabled={sendingPasswordLink}>
              {sendingPasswordLink ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {t('common.loading')}
                </>
              ) : (
                t('profile.emailPasswordLink')
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Profile;
