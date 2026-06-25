import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/Header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Package, Heart, ShoppingCart, Plus, Minus } from 'lucide-react';
import { useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { getImageUrlWithFilename } from '@/lib/utils';
import { addProductToCart } from '@/lib/cart';
import { useCartProductMap } from '@/hooks/useCartProductMap';

const Favorites = () => {
  const { user, loading: authLoading, isApproved } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const { data: cartProductMap = new Map<string, number>() } = useCartProductMap(user?.id);

  const { data: favorites = [], isLoading } = useQuery({
    queryKey: ['favorites', user?.id],
    queryFn: async () => {
      if (!user?.id) throw new Error('Not authenticated');
      const { data, error } = await supabase
        .from('favorites')
        .select(`
          product_id,
          products (*)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
  });

  const removeFavorite = useMutation({
    mutationFn: async (productId: string) => {
      if (!user?.id) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('favorites')
        .delete()
        .eq('user_id', user.id)
        .eq('product_id', productId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
      toast({ title: t('favorites.removed') });
    },
  });

  const addToCart = useMutation({
    mutationFn: async (params: { productId: string; quantity: number; stockQuantity: number }) => {
      const { productId, quantity, stockQuantity } = params;
      if (!user || !isApproved) throw new Error('Unauthorized');

      return addProductToCart({
        userId: user.id,
        productId,
        quantityToAdd: quantity,
        stockQuantity,
        currentCartQuantity: cartProductMap.get(productId) ?? 0,
      });
    },
    onSuccess: (newQuantity, { productId }) => {
      queryClient.setQueryData<Map<string, number>>(
        ['cartProductMap', user?.id],
        (old) => {
          const map = new Map(old ?? []);
          map.set(productId, newQuantity);
          return map;
        }
      );
      queryClient.invalidateQueries({ queryKey: ['cartData'] });
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      toast({ title: t('message.addedToCart') });
    },
  });

  const getQuantity = (productId: string) => quantities[productId] || 1;
  
  const updateQuantity = (productId: string, delta: number, maxStock: number) => {
    setQuantities(prev => ({
      ...prev,
      [productId]: Math.max(1, Math.min(maxStock, (prev[productId] || 1) + delta))
    }));
  };

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    } else if (!authLoading && user && !isApproved) {
      navigate('/pending');
    }
  }, [user, isApproved, authLoading, navigate]);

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

  if (!user || !isApproved) {
    return null;
  }

  return (
    <div className="min-h-screen bg-secondary">
      <Header />
      <div className="container mx-auto px-3 py-4">
        <div className="flex items-center gap-2 mb-6">
          <Heart className="h-6 w-6 text-red-500" />
          <h1 className="text-2xl font-bold">{t('favorites.title')}</h1>
        </div>

        {favorites.length === 0 ? (
          <Card className="shadow-card">
            <CardContent className="py-12 text-center">
              <Heart className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <p className="text-lg text-muted-foreground mb-4">{t('favorites.empty')}</p>
              <Button onClick={() => navigate('/search')}>
                {t('favorites.startShopping')}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {favorites.map((fav: any) => {
              const product = fav.products;
              if (!product) return null;

              return (
                <Card key={fav.product_id} className="shadow-card hover:shadow-elevated transition-shadow">
                  <div className="flex flex-col">
                    {/* Image */}
                    <div className="w-full aspect-square bg-muted flex items-center justify-center">
                      {product.image_url ? (
                        <img 
                          src={getImageUrlWithFilename(product.image_url, product.code, product.brand)} 
                          alt={product.name}
                          className="w-full h-full object-contain"
                          loading="lazy"
                        />
                      ) : (
                        <Package className="h-12 w-12 text-muted-foreground/30" />
                      )}
                    </div>

                    <CardContent className="p-3">
                      <h3 className="font-bold text-sm line-clamp-2 mb-1">{product.name}</h3>
                      <p className="text-xs text-muted-foreground mb-2 font-bold">
                        <span>{product.code}</span> • {product.brand}
                      </p>

                      <Badge 
                        className={`text-xs mb-2 ${
                          product.stock_quantity > 1 
                            ? 'bg-green-500 hover:bg-green-600' 
                            : product.stock_quantity === 1 
                            ? 'bg-yellow-500 hover:bg-yellow-600' 
                            : 'bg-red-500 hover:bg-red-600'
                        }`}
                      >
                        {product.stock_quantity > 0 ? t('products.inStock') : t('products.outOfStock')}
                      </Badge>

                      <p className="text-lg font-bold text-primary mb-3">€{product.price.toFixed(2)}</p>

                      {/* Quantity Controls */}
                      <div className="flex items-center gap-1 mb-2">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => updateQuantity(product.id, -1, product.stock_quantity)}
                          disabled={getQuantity(product.id) <= 1}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <Input
                          type="number"
                          min="1"
                          max={product.stock_quantity}
                          value={getQuantity(product.id)}
                          onChange={(e) => {
                            const value = Math.max(1, Math.min(product.stock_quantity, parseInt(e.target.value) || 1));
                            setQuantities(prev => ({ ...prev, [product.id]: value }));
                          }}
                          className="w-12 text-center h-7 text-xs p-0"
                        />
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => updateQuantity(product.id, 1, product.stock_quantity)}
                          disabled={getQuantity(product.id) >= product.stock_quantity}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>

                      {/* Actions */}
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          className="flex-1 h-8 text-xs"
                          onClick={() => {
                            addToCart.mutate({ 
                              productId: product.id, 
                              quantity: getQuantity(product.id), 
                              stockQuantity: product.stock_quantity 
                            });
                            setQuantities(prev => ({ ...prev, [product.id]: 1 }));
                          }}
                          disabled={product.stock_quantity === 0 || addToCart.isPending}
                        >
                          <ShoppingCart className="h-3 w-3 mr-1" />
                          {t('products.addToCart')}
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8 text-red-500 hover:text-red-600"
                          onClick={() => removeFavorite.mutate(product.id)}
                          title={t('favorites.remove')}
                        >
                          <Heart className="h-4 w-4 fill-current" />
                        </Button>
                      </div>
                    </CardContent>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Favorites;
