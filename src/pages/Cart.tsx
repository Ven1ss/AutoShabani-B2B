import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Trash2, ShoppingBag, Minus, Plus, Package } from 'lucide-react';
import { getImageUrlWithFilename } from '@/lib/utils';
import { fetchCartItems } from '@/lib/cart';
import { canBrowseCatalog } from '@/lib/products';

const Cart = () => {
  const { user, isApproved, loading: authLoading, profileLoading, isAdmin, isViewer } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank'>('cash');
  const [orderComment, setOrderComment] = useState('');

  const { data: cartItemsRaw = [], isLoading, error: queryError } = useQuery({
    queryKey: ['cart', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      return fetchCartItems(user.id);
    },
    enabled: !!user?.id,
    staleTime: 30 * 1000,
    retry: 1,
  });

  const cartItems = cartItemsRaw.map((item: any) => ({
    id: item.id,
    quantity: item.quantity,
    product_id: item.product_id,
    products: item.products,
  }));

  const updateQuantity = useMutation({
    mutationFn: async ({ id, quantity, maxStock }: { id: string; quantity: number; maxStock: number }) => {
      const validQuantity = Math.max(1, Math.min(maxStock, quantity));
      const { error } = await supabase
        .from('cart_items')
        .update({ quantity: validQuantity })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      queryClient.invalidateQueries({ queryKey: ['cartData'] });
      queryClient.invalidateQueries({ queryKey: ['cartProductMap'] });
    },
  });

  const removeItem = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('cart_items').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      queryClient.invalidateQueries({ queryKey: ['cartData'] });
      queryClient.invalidateQueries({ queryKey: ['cartProductMap'] });
      toast({ title: t('cart.itemRemoved') });
    },
  });

  const placeOrder = useMutation({
    mutationFn: async () => {
      if (!user || cartItems.length === 0) return;

      const validItems = cartItems.filter((item: any) => item.products);
      if (validItems.length === 0) {
        throw new Error('No valid items in cart');
      }

      const { data: orderId, error: orderError } = await supabase.rpc('place_order_secure', {
        p_payment_method: paymentMethod,
        p_comment: orderComment || null,
      });

      if (orderError) throw orderError;
      if (!orderId) throw new Error('Failed to place order');

      const { error: confirmationError } = await supabase.functions.invoke('send-order-confirmation', {
        body: { orderId },
      });
      if (confirmationError) {
        console.error('Failed to send order confirmation:', confirmationError);
      }

      const { error: notificationError } = await supabase.functions.invoke('send-order-notification', {
        body: { orderId },
      });
      if (notificationError) {
        console.error('Failed to send order notification:', notificationError);
      }

      return { id: orderId, confirmationFailed: Boolean(confirmationError) };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      queryClient.invalidateQueries({ queryKey: ['cartData'] });
      queryClient.invalidateQueries({ queryKey: ['cartProductMap'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast({
        title: t('message.orderPlaced'),
        description: result?.confirmationFailed ? t('message.orderEmailFailed') : undefined,
      });
      navigate('/orders');
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    },
  });

  const catalogAccess = canBrowseCatalog(isApproved, isAdmin, isViewer);

  useEffect(() => {
    if (!authLoading && !profileLoading && !user) {
      navigate('/auth');
    } else if (!authLoading && !profileLoading && user && !catalogAccess) {
      navigate('/pending');
    }
  }, [authLoading, profileLoading, user, catalogAccess, navigate]);

  if (authLoading || (user && profileLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        {t('common.loading')}
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const total = cartItems.reduce((sum, item: any) => {
    return sum + (item.products?.price || 0) * item.quantity;
  }, 0);

  return (
    <div className="min-h-screen bg-secondary">
      <Header />
      <div className="container mx-auto px-3 py-4">
        <h1 className="text-xl sm:text-2xl font-bold mb-4">{t('cart.title')}</h1>

        {isLoading ? (
          <Card className="shadow-card">
            <CardContent className="py-12 text-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto mb-4" />
              <p className="text-muted-foreground">{t('common.loading')}</p>
            </CardContent>
          </Card>
        ) : queryError ? (
          <Card className="shadow-card">
            <CardContent className="py-12 text-center">
              <p className="text-lg text-destructive mb-4">{t('common.error')}</p>
              <p className="text-sm text-muted-foreground mb-4">
                {queryError instanceof Error ? queryError.message : 'An error occurred while loading your cart'}
              </p>
              <Button onClick={() => queryClient.invalidateQueries({ queryKey: ['cart'] })}>
                Try Again
              </Button>
            </CardContent>
          </Card>
        ) : cartItems.length === 0 ? (
          <Card className="shadow-card">
            <CardContent className="py-12 text-center">
              <ShoppingBag className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <p className="text-lg text-muted-foreground">{t('cart.empty')}</p>
              <Button className="mt-4" onClick={() => navigate('/search')}>
                {t('cart.continueShopping')}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="space-y-3">
              {cartItems.map((item: any) => {
                if (!item.products) {
                  return (
                    <Card key={item.id} className="shadow-card overflow-hidden">
                      <div className="flex items-center p-3">
                        <Package className="h-8 w-8 text-muted-foreground/30 mr-3" />
                        <div className="flex-1">
                          <p className="text-sm text-muted-foreground">{t('cart.productUnavailable')}</p>
                        </div>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => removeItem.mutate(item.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </Card>
                  );
                }

                return (
                  <Card key={item.id} className="shadow-card overflow-hidden">
                    <div className="flex">
                      <div className="w-20 h-20 sm:w-24 sm:h-24 flex-shrink-0 bg-muted flex items-center justify-center">
                        {item.products.image_url ? (
                          <img
                            src={getImageUrlWithFilename(item.products.image_url, item.products.code, item.products.brand)}
                            alt={item.products.name}
                            data-filename={`autoshabani+${item.products.code}+${item.products.brand}`}
                            className="w-full h-full object-contain"
                            loading="lazy"
                          />
                        ) : (
                          <Package className="h-8 w-8 text-muted-foreground/30" />
                        )}
                      </div>

                      <div className="flex-1 p-3 flex flex-col">
                        <h3 className="font-semibold text-sm line-clamp-1">{item.products.name}</h3>
                        <p className="text-xs text-muted-foreground font-bold">
                          {item.products.code} • {item.products.brand}
                        </p>
                        <p className="text-sm font-bold text-primary mt-auto">
                          €{(item.products.price || 0).toFixed(2)}
                        </p>
                      </div>

                      <div className="flex flex-col items-center justify-center p-2 border-l bg-muted/30 gap-2">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-9 w-9"
                            onClick={() => updateQuantity.mutate({
                              id: item.id,
                              quantity: item.quantity - 1,
                              maxStock: item.products.stock_quantity || 0,
                            })}
                            disabled={item.quantity <= 1}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <Input
                            type="number"
                            min="1"
                            max={item.products.stock_quantity || 0}
                            value={item.quantity}
                            onChange={(e) =>
                              updateQuantity.mutate({
                                id: item.id,
                                quantity: parseInt(e.target.value) || 1,
                                maxStock: item.products.stock_quantity || 0,
                              })
                            }
                            className="w-11 text-center h-9 text-sm p-0"
                          />
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-9 w-9"
                            onClick={() => updateQuantity.mutate({
                              id: item.id,
                              quantity: item.quantity + 1,
                              maxStock: item.products.stock_quantity || 0,
                            })}
                            disabled={item.quantity >= (item.products.stock_quantity || 0)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                        <Button
                          variant="destructive"
                          size="sm"
                          className="h-9 w-full"
                          onClick={() => removeItem.mutate(item.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>

            <Card className="shadow-elevated">
              <CardContent className="p-4 space-y-4">
                <div>
                  <Label className="text-sm font-semibold mb-2 block">{t('cart.paymentMethod')}</Label>
                  <RadioGroup
                    value={paymentMethod}
                    onValueChange={(value: 'cash' | 'bank') => setPaymentMethod(value)}
                    className="flex gap-4"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="cash" id="cash" />
                      <Label htmlFor="cash" className="cursor-pointer text-sm">{t('cart.cash')}</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="bank" id="bank" />
                      <Label htmlFor="bank" className="cursor-pointer text-sm">{t('cart.bank')}</Label>
                    </div>
                  </RadioGroup>
                </div>

                <div>
                  <Label htmlFor="comment" className="text-sm font-semibold mb-2 block">{t('cart.commentOptional')}</Label>
                  <Textarea
                    id="comment"
                    placeholder={t('cart.addNotes')}
                    value={orderComment}
                    onChange={(e) => setOrderComment(e.target.value)}
                    rows={2}
                  />
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-4 border-t">
                  <div>
                    <p className="text-sm text-muted-foreground">{t('cart.total')}</p>
                    <p className="text-2xl font-bold text-primary">€{total.toFixed(2)}</p>
                  </div>
                  <Button
                    size="lg"
                    onClick={() => placeOrder.mutate()}
                    disabled={placeOrder.isPending}
                    className="h-12 w-full sm:w-auto px-6"
                  >
                    {t('cart.placeOrder')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default Cart;
