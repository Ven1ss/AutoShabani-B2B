import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Package, Heart, Plus, Minus, Copy, Check } from 'lucide-react';
import { getImageUrlWithFilename, cn } from '@/lib/utils';
import { InCartBadge, ProductCartButton, inCartCardClass } from '@/components/InCartIndicator';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';

export interface FavoriteProduct {
  id: string;
  name: string;
  code: string;
  brand: string;
  oem_number?: string | null;
  cross_reference_1?: string | null;
  price: number;
  stock_quantity: number;
  image_url?: string | null;
}

interface FavoriteProductRowProps {
  product: FavoriteProduct;
  cartQuantity: number;
  quantity: number;
  isAddPending?: boolean;
  isRemovePending?: boolean;
  onQuantityChange: (value: number) => void;
  onQuantityDelta: (delta: number) => void;
  onAddToCart: () => void;
  onRemoveFavorite: () => void;
}

export function FavoriteProductRow({
  product,
  cartQuantity,
  quantity,
  isAddPending,
  isRemovePending,
  onQuantityChange,
  onQuantityDelta,
  onAddToCart,
  onRemoveFavorite,
}: FavoriteProductRowProps) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [copiedCode, setCopiedCode] = useState(false);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(product.code);
      setCopiedCode(true);
      toast({
        title: t('common.copied'),
        description: `${t('products.code')}: ${product.code}`,
      });
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      toast({ variant: 'destructive', title: t('common.error') });
    }
  };

  return (
    <Card className={cn('shadow-card hover:shadow-elevated transition-shadow overflow-hidden', inCartCardClass(cartQuantity > 0))}>
      <div className="flex flex-col sm:flex-row items-stretch">
        <div className="flex flex-row flex-1 min-w-0">
        <div className="w-36 sm:w-48 self-stretch flex-shrink-0 bg-muted flex items-center justify-center relative overflow-hidden">
          {product.image_url ? (
            <img
              src={getImageUrlWithFilename(product.image_url, product.code, product.brand)}
              alt={product.name}
              data-filename={`autoshabani+${product.code}+${product.brand}`}
              className="absolute inset-0 w-full h-full object-contain p-1"
              loading="lazy"
            />
          ) : (
            <Package className="h-10 w-10 text-muted-foreground/30" />
          )}
          {cartQuantity > 0 && <InCartBadge quantity={cartQuantity} />}
        </div>

        <div className="flex-1 px-3 py-2.5 sm:px-4 sm:py-3 min-w-0 overflow-hidden">
          <div className="flex items-start justify-between gap-1">
            <h3 className="font-bold text-sm sm:text-base break-words whitespace-normal flex-1 line-clamp-2 leading-snug">
              {product.name}
            </h3>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-red-500 hover:text-red-600 flex-shrink-0 -mt-0.5"
              onClick={onRemoveFavorite}
              disabled={isRemovePending}
              title={t('favorites.remove')}
            >
              <Heart className="h-3.5 w-3.5 fill-current" />
            </Button>
          </div>

          <div className="mt-0.5 space-y-0.5">
            <div className="flex items-center gap-1 leading-none min-h-[1.25rem]">
              <p className="text-xs sm:text-sm text-muted-foreground font-bold leading-snug rounded bg-blue-50 px-1.5 py-0.5">
                <span className="text-blue-900">{product.code}</span>
                {' • '}
                <span className="text-blue-900">{product.brand}</span>
              </p>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 text-muted-foreground hover:text-foreground flex-shrink-0"
                onClick={copyCode}
                title={t('products.copyCode')}
              >
                {copiedCode ? (
                  <Check className="h-3 w-3 text-green-500" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </Button>
            </div>

            {product.oem_number && (
              <p className="text-xs text-muted-foreground font-semibold break-words leading-snug min-h-[1.25rem] rounded bg-blue-50 px-1.5 py-0.5 w-fit">
                OEM: <span className="text-blue-900">{product.oem_number}</span>
              </p>
            )}

            {product.cross_reference_1 && (
              <p className="text-xs text-muted-foreground font-semibold break-words leading-snug min-h-[1.25rem] rounded bg-blue-50 px-1.5 py-0.5 w-fit">
                Ref: <span className="text-blue-900">{product.cross_reference_1}</span>
              </p>
            )}
          </div>

          <Badge
            className={cn(
              'text-xs mt-1.5',
              product.stock_quantity > 1
                ? 'bg-green-500 hover:bg-green-600'
                : product.stock_quantity === 1
                  ? 'bg-yellow-500 hover:bg-yellow-600'
                  : 'bg-red-500 hover:bg-red-600'
            )}
          >
            {product.stock_quantity > 0 ? t('products.inStock') : t('products.outOfStock')}
          </Badge>
        </div>
        </div>

        <div className="flex flex-row sm:flex-col items-center justify-between sm:justify-center gap-3 p-3 sm:p-4 border-t sm:border-t-0 sm:border-l bg-muted/30 sm:min-w-[120px]">
          <p className="text-lg sm:text-xl font-bold text-primary">
            €{product.price.toFixed(2)}
          </p>

          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9"
              onClick={() => onQuantityDelta(-1)}
              disabled={quantity <= 1}
            >
              <Minus className="h-3 w-3" />
            </Button>
            <Input
              type="number"
              min="1"
              max={product.stock_quantity}
              value={quantity}
              onChange={(e) => onQuantityChange(parseInt(e.target.value) || 1)}
              className="w-11 text-center h-9 text-sm p-0"
            />
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9"
              onClick={() => onQuantityDelta(1)}
              disabled={quantity >= product.stock_quantity}
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>

          <ProductCartButton
            cartQuantity={cartQuantity}
            onClick={onAddToCart}
            disabled={product.stock_quantity === 0}
            isPending={isAddPending}
            addLabel={t('products.addToCart')}
            className="w-auto sm:w-full min-w-[120px]"
          />
        </div>
      </div>
    </Card>
  );
}
