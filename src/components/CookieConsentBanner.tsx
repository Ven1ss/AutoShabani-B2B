import { useCookieConsent } from '@/contexts/CookieConsentContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';

export default function CookieConsentBanner() {
  const { consent, acceptAll, rejectNonEssential } = useCookieConsent();
  const { t } = useLanguage();

  if (consent !== null) return null;

  return (
    <div
      role="dialog"
      aria-label={t('cookie.message')}
      className="fixed bottom-nav-offset left-0 right-0 z-[100] border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 p-4 shadow-lg lg:bottom-0"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {t('cookie.message')}
        </p>
        <div className="flex shrink-0 gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={rejectNonEssential}
            className="whitespace-nowrap"
          >
            {t('cookie.essentialOnly')}
          </Button>
          <Button
            size="sm"
            onClick={acceptAll}
            className="whitespace-nowrap"
          >
            {t('cookie.accept')}
          </Button>
        </div>
      </div>
    </div>
  );
}
