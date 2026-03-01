import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { X, Package } from 'lucide-react';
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

interface ProductComparisonProps {
  products: Product[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRemove: (productId: string) => void;
}

const ProductComparison = ({ products, open, onOpenChange, onRemove }: ProductComparisonProps) => {
  const { t } = useLanguage();

  if (products.length === 0) return null;

  const comparisonFields = [
    { key: 'name', label: t('products.name') || 'Product Name' },
    { key: 'code', label: t('products.code') || 'Code' },
    { key: 'brand', label: t('products.brand') || 'Brand' },
    { key: 'category', label: t('products.category') || 'Category' },
    { key: 'oem_number', label: 'OEM Number' },
    { key: 'cross_reference_1', label: 'Cross-Reference 1' },
    { key: 'price', label: t('products.price') || 'Price' },
    { key: 'stock_quantity', label: t('products.stock') || 'Stock' },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-7xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>{t('comparison.title') || 'Product Comparison'}</span>
            <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)}>
              <X className="h-4 w-4" />
            </Button>
          </DialogTitle>
        </DialogHeader>
        
        <ScrollArea className="flex-1">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="border p-2 text-left bg-muted sticky left-0 z-10 min-w-[200px]">
                    {t('comparison.feature') || 'Feature'}
                  </th>
                  {products.map((product) => (
                    <th key={product.id} className="border p-2 text-center min-w-[200px] relative">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute top-1 right-1 h-6 w-6"
                        onClick={() => onRemove(product.id)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                      <div className="mt-6">
                        {product.image_url ? (
                          <img
                            src={getImageUrlWithFilename(product.image_url, product.code, product.brand)}
                            alt={product.name}
                            className="w-24 h-24 mx-auto object-contain mb-2"
                            loading="lazy"
                          />
                        ) : (
                          <Package className="w-24 h-24 mx-auto text-muted-foreground/30 mb-2" />
                        )}
                        <p className="text-xs font-medium line-clamp-2">{product.name}</p>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparisonFields.map((field) => (
                  <tr key={field.key}>
                    <td className="border p-2 bg-muted font-medium sticky left-0 z-10">
                      {field.label}
                    </td>
                    {products.map((product) => (
                      <td key={`${product.id}-${field.key}`} className="border p-2 text-center">
                        {field.key === 'price' ? (
                          <span className="font-bold text-primary">€{product[field.key as keyof Product]?.toFixed(2)}</span>
                        ) : field.key === 'stock_quantity' ? (
                          <Badge
                            variant={product.stock_quantity > 0 ? 'default' : 'destructive'}
                            className="text-xs"
                          >
                            {product.stock_quantity > 0
                              ? `${t('products.inStock')} (${product.stock_quantity})`
                              : t('products.outOfStock')}
                          </Badge>
                        ) : (
                          <span className="text-sm">
                            {product[field.key as keyof Product] || '-'}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default ProductComparison;
