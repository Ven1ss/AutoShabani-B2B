import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/Header';
import CartTotal from '@/components/CartTotal';
import { FavoriteProductRow } from '@/components/FavoriteProductRow';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Heart } from 'lucide-react';
import { useState, useEffect } from 'react';
import { ProductSkeletonList } from '@/components/ui/skeleton-card';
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

  const validFavorites = favorites.filter((fav: { products?: unknown }) => fav.products);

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
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: t('common.error'), description: error.message });
    },
  });

  const getQuantity = (productId: string) => quantities[productId] || 1;

  const updateQuantity = (productId: string, delta: number, maxStock: number) => {
    setQuantities((prev) => ({
      ...prev,
      [productId]: Math.max(1, Math.min(maxStock, (prev[productId] || 1) + delta)),
    }));
  };

  const setQuantity = (productId: string, value: number, maxStock: number) => {
    setQuantities((prev) => ({
      ...prev,
      [productId]: Math.max(1, Math.min(maxStock, value)),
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
      <div className="min-h-screen bg-secondary pb-16 lg:pb-0">
        <Header />
        <div className="container mx-auto px-3 py-4 max-w-4xl">
          <div className="flex items-center gap-2 mb-2">
            <Heart className="h-6 w-6 text-red-500" />
            <h1 className="text-xl sm:text-2xl font-bold">{t('favorites.title')}</h1>
          </div>
          <ProductSkeletonList count={5} />
        </div>
      </div>
    );
  }

  if (!user || !isApproved) {
    return null;
  }

  return (
    <div className="min-h-screen bg-secondary pb-16 lg:pb-0">
      <Header />
      <div className="container mx-auto px-3 py-4 max-w-4xl">
        <div className="mb-6">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Heart className="h-6 w-6 text-red-500" />
            <h1 className="text-xl sm:text-2xl font-bold">{t('favorites.title')}</h1>
            {validFavorites.length > 0 && (
              <Badge variant="secondary" className="text-xs font-medium">
                {t('favorites.count').replace('{n}', String(validFavorites.length))}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground ml-8">{t('favorites.subtitle')}</p>
        </div>

        {validFavorites.length === 0 ? (
          <Card className="shadow-card">
            <CardContent className="py-16 text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-4">
                <Heart className="h-8 w-8 text-muted-foreground" />
              </div>
              <p className="text-lg font-medium text-foreground mb-2">{t('favorites.empty')}</p>
              <p className="text-sm text-muted-foreground mb-6 max-w-sm mx-auto">
                {t('favorites.subtitle')}
              </p>
              <Button onClick={() => navigate('/search')} className="h-11 px-6">
                {t('favorites.startShopping')}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {validFavorites.map((fav: { product_id: string; products: any }) => {
              const product = fav.products;
              const cartQty = cartProductMap.get(product.id) ?? 0;

              return (
                <FavoriteProductRow
                  key={fav.product_id}
                  product={product}
                  cartQuantity={cartQty}
                  quantity={getQuantity(product.id)}
                  isAddPending={addToCart.isPending}
                  isRemovePending={removeFavorite.isPending}
                  onQuantityChange={(value) => setQuantity(product.id, value, product.stock_quantity)}
                  onQuantityDelta={(delta) => updateQuantity(product.id, delta, product.stock_quantity)}
                  onAddToCart={() => {
                    addToCart.mutate({
                      productId: product.id,
                      quantity: getQuantity(product.id),
                      stockQuantity: product.stock_quantity,
                    });
                    setQuantities((prev) => ({ ...prev, [product.id]: 1 }));
                  }}
                  onRemoveFavorite={() => removeFavorite.mutate(product.id)}
                />
              );
            })}
          </div>
        )}

        <CartTotal />
      </div>
    </div>
  );
};

export default Favorites;
