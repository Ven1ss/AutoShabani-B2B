import { CheckCircle2, ShoppingCart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

interface InCartBadgeProps {
  quantity: number;
  className?: string;
}

/** Floating pill on product image when item is already in cart */
export function InCartBadge({ quantity, className }: InCartBadgeProps) {
  const { t } = useLanguage();

  return (
    <div
      className={cn(
        'absolute top-1.5 left-1.5 z-10 flex items-center gap-1 rounded-full',
        'bg-primary px-2 py-0.5 text-[10px] sm:text-xs font-semibold text-primary-foreground',
        'shadow-md ring-2 ring-background/80',
        className
      )}
      aria-label={`${t('products.inCart')}: ${quantity}`}
    >
      <CheckCircle2 className="h-3 w-3 shrink-0" />
      <span>{t('products.inCart')} · {quantity}</span>
    </div>
  );
}

interface ProductCartButtonProps {
  cartQuantity: number;
  onClick: () => void;
  disabled?: boolean;
  isPending?: boolean;
  addLabel: string;
  className?: string;
}

/** Add-to-cart button that reflects in-cart state */
export function ProductCartButton({
  cartQuantity,
  onClick,
  disabled,
  isPending,
  addLabel,
  className,
}: ProductCartButtonProps) {
  const { t } = useLanguage();
  const inCart = cartQuantity > 0;

  return (
    <div className={cn('w-full', className)}>
      {inCart && (
        <p className="text-[10px] sm:text-xs text-primary font-medium text-center mb-1 flex items-center justify-center gap-1">
          <ShoppingCart className="h-3 w-3" />
          {t('products.alreadyInCart')}
        </p>
      )}
      <Button
        size="sm"
        variant={inCart ? 'secondary' : 'default'}
        className={cn(
          'w-full h-10 text-sm touch-manipulation',
          inCart && 'border-2 border-primary/35 bg-primary/10 text-primary hover:bg-primary/15'
        )}
        onClick={onClick}
        disabled={disabled || isPending}
      >
        {inCart ? (
          <>
            <CheckCircle2 className="h-3 w-3 mr-1 shrink-0" />
            {t('products.inCart')} · {cartQuantity}
          </>
        ) : (
          <>
            <ShoppingCart className="h-3 w-3 mr-1 shrink-0" />
            {addLabel}
          </>
        )}
      </Button>
    </div>
  );
}

export function inCartCardClass(inCart: boolean) {
  return inCart ? 'ring-2 ring-primary/30 shadow-md' : '';
}
