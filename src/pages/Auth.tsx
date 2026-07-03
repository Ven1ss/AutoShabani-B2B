import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { z } from 'zod';
import Header from '@/components/Header';
import { PhoneInput } from '@/components/PhoneInput';

// Email validation - reject common fake/disposable email patterns
const emailValidation = z.string()
  .email({ message: 'Please enter a valid email address' })
  .max(255, { message: 'Email address is too long' })
  .refine((email) => {
    // Reject disposable email domains
    const disposableDomains = [
      'tempmail.com', '10minutemail.com', 'guerrillamail.com', 'mailinator.com',
      'throwaway.email', 'temp-mail.org', 'yopmail.com', 'getnada.com',
      'maildrop.cc', 'mohmal.com', 'fakeinbox.com', 'trashmail.com'
    ];
    const domain = email.split('@')[1]?.toLowerCase();
    return !disposableDomains.some(d => domain?.includes(d));
  }, { message: 'Please use a real email address (disposable emails are not allowed)' })
  .refine((email) => {
    // Reject common fake patterns
    const fakePatterns = ['test@test', 'example@example', 'fake@fake', 'admin@admin'];
    return !fakePatterns.some(pattern => email.toLowerCase().includes(pattern));
  }, { message: 'Please use a real email address' })
  .refine((email) => {
    // Ensure email has proper domain structure
    const parts = email.split('@');
    if (parts.length !== 2) return false;
    const [local, domain] = parts;
    return local.length > 0 && domain.length > 0 && domain.includes('.');
  }, { message: 'Please enter a valid email address with a proper domain' });

// Phone validation - E.164 international format
const phoneValidation = z.string()
  .min(1, { message: 'Phone number is required' })
  .max(20, { message: 'Phone number is too long' })
  .refine((phone) => {
    // Remove all spaces, dashes, and parentheses for validation
    const cleaned = phone.replace(/[\s\-\(\)]/g, '');
    // Must start with + followed by country code (1-3 digits) and then 7-15 digits
    const e164Pattern = /^\+[1-9]\d{1,3}\d{7,14}$/;
    return e164Pattern.test(cleaned);
  }, { 
    message: 'Please enter a valid phone number in international format (e.g., +355123456789 or +1234567890)' 
  })
  .refine((phone) => {
    // Reject common fake/test numbers
    const cleaned = phone.replace(/[\s\-\(\)]/g, '');
    const fakeNumbers = ['+1234567890', '+0000000000', '+1111111111', '+9999999999'];
    return !fakeNumbers.includes(cleaned);
  }, { message: 'Please use a real phone number' });

const signupSchema = z.object({
  email: emailValidation,
  password: z.string().min(6, { message: 'Password must be at least 6 characters' }),
  confirmPassword: z.string().min(6, { message: 'Please confirm your password' }),
  companyName: z.string().min(1, { message: 'Company name is required' }).max(200),
  fullName: z.string().max(200).optional(),
  phone: phoneValidation,
  address: z.string().min(1, { message: 'Address is required' }).max(500),
  fiscalNumber: z.string().max(50).optional(),
  isVatRegistered: z.boolean(),
  vatNumber: z.string().max(50).optional(),
  comment: z.string().max(1000).optional(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
}).refine((data) => {
  if (data.isVatRegistered && (!data.vatNumber || data.vatNumber.trim() === '')) {
    return false;
  }
  return true;
}, {
  message: "VAT number is required when registered for VAT",
  path: ["vatNumber"],
});

// Login schema with email validation
const loginSchema = z.object({
  email: emailValidation,
  password: z.string().min(1, { message: 'Password is required' }),
});

const recoveryPasswordSchema = z.object({
  password: z.string().min(6, { message: 'Password must be at least 6 characters' }),
  confirmPassword: z.string().min(6, { message: 'Please confirm your password' }),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
});

const isRecoveryUrl = () => {
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  if (hashParams.get('type') === 'recovery') return true;
  const searchParams = new URLSearchParams(window.location.search);
  return searchParams.get('type') === 'recovery';
};

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [isReset, setIsReset] = useState(false);
  const [isRecovery, setIsRecovery] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [fiscalNumber, setFiscalNumber] = useState('');
  const [isVatRegistered, setIsVatRegistered] = useState(false);
  const [vatNumber, setVatNumber] = useState('');
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useLanguage();

  useEffect(() => {
    if (isRecoveryUrl()) {
      setIsRecovery(true);
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovery(true);
        setIsReset(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Validate email format before attempting login
      loginSchema.parse({ email, password });
    } catch (err) {
      if (err instanceof z.ZodError) {
        toast({
          variant: 'destructive',
          title: t('message.validationError'),
          description: err.errors[0].message,
        });
        setLoading(false);
        return;
      }
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message,
      });
    } else {
      toast({ title: t('message.loginSuccess') });
      navigate('/search');
    }
    setLoading(false);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const validatedData = signupSchema.parse({
        email,
        password,
        confirmPassword,
        companyName,
        fullName,
        phone,
        address,
        fiscalNumber,
        isVatRegistered,
        vatNumber: isVatRegistered ? vatNumber : '',
        comment,
      });

      // Normalize email and phone before saving
      const normalizedEmail = validatedData.email.trim().toLowerCase();
      const normalizedPhone = validatedData.phone.replace(/[\s\-\(\)]/g, ''); // Remove formatting for storage

      const { data: signUpData, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password: validatedData.password,
        options: {
          data: {
            company_name: validatedData.companyName,
            full_name: validatedData.fullName ?? '',
            phone: normalizedPhone,
            address: validatedData.address,
            fiscal_number: validatedData.fiscalNumber ?? '',
            is_vat_registered: validatedData.isVatRegistered,
            vat_number: validatedData.vatNumber || '',
            comment: validatedData.comment || '',
          },
          emailRedirectTo: `${window.location.origin}/pending`,
        },
      });

      if (error) {
        toast({
          variant: 'destructive',
          title: 'Error',
          description: error.message,
        });
      } else {
        const notificationBody = {
          email: normalizedEmail,
          companyName: validatedData.companyName,
          fullName: validatedData.fullName ?? '',
          phone: normalizedPhone,
          address: validatedData.address,
          fiscalNumber: validatedData.fiscalNumber ?? '',
          isVatRegistered: validatedData.isVatRegistered,
          vatNumber: validatedData.vatNumber || '',
          comment: validatedData.comment || '',
        };

        if (signUpData.session) {
          try {
            await supabase.functions.invoke('send-registration-notification', {
              body: notificationBody,
            });
          } catch (notifyError) {
            console.error('Failed to send registration notification:', notifyError);
          }
        }

        toast({
          title: t('message.registrationSuccess'),
          description: 'Please check your email to verify your account (if email confirmation is enabled)',
        });
        navigate('/pending');
      }
    } catch (err) {
      if (err instanceof z.ZodError) {
        toast({
          variant: 'destructive',
          title: t('message.validationError'),
          description: err.errors[0].message,
        });
      }
    }
    setLoading(false);
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth`,
    });

    if (error) {
      toast({
        variant: 'destructive',
        title: t('common.error'),
        description: error.message,
      });
    } else {
      toast({ title: t('auth.resetLinkSent') });
      setIsReset(false);
    }
    setLoading(false);
  };

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      recoveryPasswordSchema.parse({ password: newPassword, confirmPassword: confirmNewPassword });
    } catch (err) {
      if (err instanceof z.ZodError) {
        toast({
          variant: 'destructive',
          title: t('message.validationError'),
          description: err.errors[0].message,
        });
        setLoading(false);
        return;
      }
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast({
        variant: 'destructive',
        title: t('common.error'),
        description: t('auth.invalidResetLink'),
      });
      setIsRecovery(false);
      setIsReset(true);
      setLoading(false);
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });

    if (error) {
      toast({
        variant: 'destructive',
        title: t('common.error'),
        description: error.message || t('auth.invalidResetLink'),
      });
    } else {
      toast({ title: t('auth.passwordUpdated') });
      setIsRecovery(false);
      setNewPassword('');
      setConfirmNewPassword('');
      window.history.replaceState({}, '', '/auth');
      navigate('/search');
    }
    setLoading(false);
  };

  if (isRecovery) {
    return (
      <>
        <Header />
        <div className="min-h-[calc(100dvh-4rem)] flex items-start sm:items-center justify-center bg-secondary p-4 py-8 sm:py-4">
          <Card className="w-full max-w-md shadow-elevated">
            <CardHeader>
              <CardTitle>{t('auth.setNewPassword')}</CardTitle>
              <CardDescription>{t('auth.enterNewPassword')}</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSetNewPassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="newPassword">{t('auth.password')}</Label>
                  <Input
                    id="newPassword"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmNewPassword">{t('auth.confirmPassword')}</Label>
                  <Input
                    id="confirmNewPassword"
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {t('auth.setNewPassword')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    setIsRecovery(false);
                    setIsReset(true);
                  }}
                >
                  {t('auth.sendResetLink')}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </>
    );
  }

  if (isReset) {
    return (
      <>
        <Header />
        <div className="min-h-[calc(100dvh-4rem)] flex items-start sm:items-center justify-center bg-secondary p-4 py-8 sm:py-4">
          <Card className="w-full max-w-md shadow-elevated">
            <CardHeader>
              <CardTitle>{t('auth.resetPassword')}</CardTitle>
              <CardDescription>{t('auth.enterEmailReset')}</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordReset} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">{t('auth.email')}</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {t('auth.sendResetLink')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => setIsReset(false)}
                >
                  {t('auth.backToLogin')}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </>
    );
  }

  return (
    <>
      <Header />
      <div className="min-h-[calc(100dvh-4rem)] flex items-start sm:items-center justify-center bg-secondary p-4 py-8 sm:py-4">
        <Card className="w-full max-w-md shadow-elevated">
          <CardHeader>
            <CardTitle>{isLogin ? t('auth.login') : t('auth.register')}</CardTitle>
            <CardDescription>
              {isLogin ? t('auth.signInToAccount') : t('auth.createNewAccount')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={isLogin ? handleLogin : handleSignup} className="space-y-4">
              {!isLogin && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="companyName">{t('auth.companyName')}</Label>
                    <Input
                      id="companyName"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="fullName">{t('auth.fullName')} (optional)</Label>
                    <Input
                      id="fullName"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={t('auth.fullName')}
                    />
                  </div>
                </>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">{t('auth.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value.trim())}
                  placeholder="yourname@company.com"
                  required
                />
                {!isLogin && (
                  <p className="text-xs text-muted-foreground">
                    Please use a real business email address
                  </p>
                )}
              </div>
              {!isLogin && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="phone">{t('auth.phone')}</Label>
                    <PhoneInput
                      id="phone"
                      value={phone}
                      onChange={setPhone}
                      placeholder="123456789"
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Select your country and enter your phone number
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="address">{t('auth.address')}</Label>
                    <Input
                      id="address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="comment">{t('auth.comment')}</Label>
                    <Textarea
                      id="comment"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder={t('auth.optionalComments')}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="fiscalNumber">{t('auth.fiscalNumber')} (optional)</Label>
                    <Input
                      id="fiscalNumber"
                      value={fiscalNumber}
                      onChange={(e) => setFiscalNumber(e.target.value)}
                      placeholder={t('auth.fiscalNumber')}
                    />
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="isVatRegistered"
                      checked={isVatRegistered}
                      onCheckedChange={(checked) => setIsVatRegistered(checked === true)}
                    />
                    <Label htmlFor="isVatRegistered" className="cursor-pointer">
                      {t('auth.vatRegistered')}
                    </Label>
                  </div>
                  {isVatRegistered && (
                    <div className="space-y-2">
                      <Label htmlFor="vatNumber">{t('auth.vatNumber')}</Label>
                      <Input
                        id="vatNumber"
                        value={vatNumber}
                        onChange={(e) => setVatNumber(e.target.value)}
                        required={isVatRegistered}
                      />
                    </div>
                  )}
                </>
              )}
              <div className="space-y-2">
                <Label htmlFor="password">{t('auth.password')}</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              {!isLogin && (
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">{t('auth.confirmPassword')}</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
              )}
              <Button type="submit" className="w-full" disabled={loading}>
                {isLogin ? t('auth.login') : t('auth.register')}
              </Button>
              {isLogin && (
                <Button
                  type="button"
                  variant="link"
                  className="w-full"
                  onClick={() => setIsReset(true)}
                >
                  {t('auth.forgotPassword')}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => setIsLogin(!isLogin)}
              >
                {isLogin ? t('nav.register') : t('nav.login')}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  );
};

export default Auth;