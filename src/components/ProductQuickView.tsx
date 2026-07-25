import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Package, Plus, Minus, X, Download } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useState } from 'react';
import { getImageUrlWithFilename } from '@/lib/utils';
import { InCartBadge, ProductCartButton } from '@/components/InCartIndicator';

interface Product {
  id: string;
  name: string;
  code: string;
  brand: string;
  oem_number?: string | null;
  cross_reference_1?: string | null;
  cross_reference_2?: string | null;
  category?: string | null;
  image_url?: string | null;
  price: number;
  purchase_price?: number | null;
  stock_quantity: number;
}

interface ProductQuickViewProps {
  product: Product | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddToCart: (productId: string, quantity: number, stockQuantity: number) => void;
  cartQuantity?: number;
  isAdmin?: boolean;
  hidePrices?: boolean;
}

export function ProductQuickView({
  product,
  open,
  onOpenChange,
  onAddToCart,
  cartQuantity = 0,
  isAdmin = false,
  hidePrices = false,
}: ProductQuickViewProps) {
  const { t } = useLanguage();
  const [quantity, setQuantity] = useState(1);

  if (!product) return null;

  const handleAddToCart = () => {
    onAddToCart(product.id, quantity, product.stock_quantity);
    setQuantity(1);
    onOpenChange(false);
  };

  const updateQuantity = (delta: number) => {
    setQuantity(prev => Math.max(1, Math.min(product.stock_quantity, prev + delta)));
  };

  const getStockBadge = () => {
    if (isAdmin) {
      return (
        <Badge variant={product.stock_quantity > 0 ? 'default' : 'destructive'}>
          {product.stock_quantity > 0 ? `${t('products.inStock')} (${product.stock_quantity})` : t('products.outOfStock')}
        </Badge>
      );
    }
    return (
      <Badge 
        className={`${
          product.stock_quantity > 1 ? 'bg-green-500 hover:bg-green-600' : 
          product.stock_quantity === 1 ? 'bg-yellow-500 hover:bg-yellow-600' : 
          'bg-red-500 hover:bg-red-600'
        }`}
      >
        {product.stock_quantity > 0 ? t('products.inStock') : t('products.outOfStock')}
      </Badge>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-0 overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[90vh] w-[95vw] sm:w-full">
        <DialogHeader className="sr-only">
          <DialogTitle>{product.name}</DialogTitle>
        </DialogHeader>
        
        {/* Close Button - Fixed at top right */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-2 right-2 bg-background/80 hover:bg-background z-10"
          onClick={() => onOpenChange(false)}
        >
          <X className="h-4 w-4" />
        </Button>

        {/* Scrollable Content - Image and Details */}
        <div className="overflow-y-auto flex-1 min-h-0">
          {/* Product Image */}
          <div className="relative aspect-square bg-muted flex items-center justify-center">
            {product.image_url ? (
              <img 
                src={getImageUrlWithFilename(product.image_url, product.code, product.brand)} 
                alt={product.name}
                data-filename={`autoshabani+${product.code}+${product.brand}`}
                className="w-full h-full object-contain"
                loading="lazy"
              />
            ) : (
              <Package className="h-24 w-24 text-muted-foreground/30" />
            )}
            {cartQuantity > 0 && <InCartBadge quantity={cartQuantity} className="top-3 left-3 text-xs" />}
          </div>

          {/* Product Details */}
          <div className="p-4 space-y-4">
          <div>
            <h2 className="text-xl font-bold mb-1">{product.name}</h2>
            <p className="text-sm text-muted-foreground font-bold rounded bg-blue-50 px-1.5 py-0.5 w-fit">
              <span className="text-blue-900">{product.code}</span> • <span className="text-blue-900">{product.brand}</span>
            </p>
          </div>

          {/* Additional Info */}
          <div className="space-y-1 text-sm">
            {product.oem_number && (
              <p className="text-muted-foreground rounded bg-blue-50 px-1.5 py-0.5 w-fit">
                <span className="font-medium">OEM:</span>{' '}
                <span className="text-blue-900">{product.oem_number}</span>
              </p>
            )}
            {product.cross_reference_1 && (
              <p className="text-muted-foreground rounded bg-blue-50 px-1.5 py-0.5 w-fit">
                <span className="font-medium">Ref:</span>{' '}
                <span className="text-blue-900">{product.cross_reference_1}</span>
              </p>
            )}
            {product.cross_reference_2 && (
              <p className="text-muted-foreground break-words whitespace-normal rounded bg-blue-50 px-1.5 py-0.5 w-fit">
                <span className="font-medium">Ref2:</span>{' '}
                <span className="text-blue-900">{product.cross_reference_2}</span>
              </p>
            )}
            {product.category && (
              <p className="text-muted-foreground">
                <span className="font-medium">{t('products.category')}:</span> {product.category}
              </p>
            )}
          </div>

          {/* Stock & Price */}
          <div className="flex items-center justify-between">
            {getStockBadge()}
            
            {!hidePrices && (
              <div className="text-right">
                <p className="text-2xl font-bold text-primary">€{product.price.toFixed(2)}</p>
                {isAdmin && product.purchase_price && (
                  <p className="text-xs text-muted-foreground">
                    Buy: €{product.purchase_price.toFixed(2)}
                  </p>
                )}
              </div>
            )}
            {hidePrices && isAdmin && (
              <p className="text-sm text-muted-foreground">{t('common.pricesHidden')}</p>
            )}
          </div>

          {/* Quantity & Add to Cart */}
          {product.stock_quantity > 0 && (
            <div className="flex items-center gap-3 pt-2">
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-10 w-10"
                  onClick={() => updateQuantity(-1)}
                  disabled={quantity <= 1}
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <Input
                  type="number"
                  min="1"
                  max={product.stock_quantity}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Math.min(product.stock_quantity, parseInt(e.target.value) || 1)))}
                  className="w-16 text-center h-10"
                />
                <Button
                  variant="outline"
                  size="icon"
                  className="h-10 w-10"
                  onClick={() => updateQuantity(1)}
                  disabled={quantity >= product.stock_quantity}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>

              <ProductCartButton
                cartQuantity={cartQuantity}
                addLabel={t('products.addToCart')}
                className="flex-1"
                onClick={handleAddToCart}
              />
            </div>
          )}

          {product.stock_quantity === 0 && (
            <Button disabled className="w-full">
              {t('products.outOfStock')}
            </Button>
          )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
