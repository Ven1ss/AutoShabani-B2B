import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Package, Plus, Minus, ShoppingCart } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { getImageUrlWithFilename } from '@/lib/utils';

interface Product {
  id: string;
  name: string;
  code: string;
  brand: string;
  category?: string | null;
  oem_number?: string | null;
  cross_reference_1?: string | null;
  cross_reference_2?: string | null;
  price: number;
  stock_quantity: number;
  image_url?: string | null;
}

interface ProductCardProps {
  product: Product;
  isAdmin: boolean;
  onAddToCart: (productId: string, quantity: number, stockQuantity: number) => void;
  onImageClick: (imageUrl: string | null) => void;
  isAddingToCart: boolean;
}

const ProductCard = ({ product, isAdmin, onAddToCart, onImageClick, isAddingToCart }: ProductCardProps) => {
  const { t } = useLanguage();
  const [quantity, setQuantity] = useState(1);

  const updateQuantity = (delta: number) => {
    setQuantity(prev => Math.max(1, Math.min(product.stock_quantity, prev + delta)));
  };

  const handleAddToCart = () => {
    onAddToCart(product.id, quantity, product.stock_quantity);
    setQuantity(1);
  };

  return (
    <Card className="shadow-card hover:shadow-elevated transition-shadow overflow-hidden">
      {/* Mobile-first card layout */}
      <div className="flex flex-row">
        {/* Image */}
        <div 
          className="w-24 h-24 sm:w-32 sm:h-32 flex-shrink-0 bg-muted flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity"
          onClick={() => onImageClick(product.image_url || null)}
        >
          {product.image_url ? (
            <img 
              src={getImageUrlWithFilename(product.image_url, product.code, product.brand)} 
              alt={product.name}
              data-filename={`autoshabani+${product.code}+${product.brand}`}
              className="w-full h-full object-contain"
              loading="lazy"
            />
          ) : (
            <div className="flex flex-col items-center justify-center">
              <Package className="h-8 w-8 text-muted-foreground/30" />
            </div>
          )}
        </div>

        {/* Content */}
        <CardContent className="flex-1 p-3 flex flex-col">
          <div className="flex-1">
            <h3 className="font-bold text-sm sm:text-base line-clamp-2">{product.name}</h3>
            <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
              <p className="font-bold rounded bg-blue-50 px-1.5 py-0.5 w-fit"><span className="text-blue-900">{product.code}</span> • <span className="text-blue-900">{product.brand}</span></p>
              {product.cross_reference_1 && (
                <p className="truncate rounded bg-blue-50 px-1.5 py-0.5 w-fit">Ref: <span className="text-blue-900">{product.cross_reference_1}</span></p>
              )}
              {isAdmin && product.cross_reference_2 && (
                <p className="truncate text-accent rounded bg-blue-50 px-1.5 py-0.5 w-fit">Ref2: {product.cross_reference_2}</p>
              )}
            </div>
          </div>

          {/* Stock Badge */}
          <div className="mt-2">
            {isAdmin ? (
              <Badge variant={product.stock_quantity > 0 ? 'default' : 'destructive'} className="text-xs">
                {product.stock_quantity > 0 ? `${t('products.inStock')} (${product.stock_quantity})` : t('products.outOfStock')}
              </Badge>
            ) : (
              <Badge 
                className={`text-xs ${
                  product.stock_quantity > 1 
                    ? 'bg-green-500 hover:bg-green-600' 
                    : product.stock_quantity === 1 
                    ? 'bg-yellow-500 hover:bg-yellow-600' 
                    : 'bg-red-500 hover:bg-red-600'
                }`}
              >
                {product.stock_quantity > 0 ? t('products.inStock') : t('products.outOfStock')}
              </Badge>
            )}
          </div>
        </CardContent>

        {/* Price & Actions - Right side */}
        <div className="flex flex-col items-center justify-center p-3 border-l bg-muted/30 min-w-[100px]">
          <p className="text-lg sm:text-xl font-bold text-primary mb-2">€{product.price.toFixed(2)}</p>
          
          {/* Quantity Controls */}
          <div className="flex items-center gap-1 mb-2">
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={() => updateQuantity(-1)}
              disabled={quantity <= 1}
            >
              <Minus className="h-3 w-3" />
            </Button>
            <Input
              type="number"
              min="1"
              max={product.stock_quantity}
              value={quantity}
              onChange={(e) => {
                const value = Math.max(1, Math.min(product.stock_quantity, parseInt(e.target.value) || 1));
                setQuantity(value);
              }}
              className="w-10 text-center h-7 text-xs p-0"
            />
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={() => updateQuantity(1)}
              disabled={quantity >= product.stock_quantity}
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>

          {/* Add to Cart */}
          <Button
            size="sm"
            className="w-full h-8 text-xs"
            onClick={handleAddToCart}
            disabled={product.stock_quantity === 0 || isAddingToCart}
          >
            <ShoppingCart className="h-3 w-3 mr-1" />
            {t('products.addToCart')}
          </Button>
        </div>
      </div>
    </Card>
  );
};

export default ProductCard;
