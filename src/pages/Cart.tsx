import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Trash2, ShoppingBag, Minus, Plus, Package } from 'lucide-react';
import { getImageUrlWithFilename } from '@/lib/utils';

const Cart = () => {
  const { user, loading: authLoading } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank'>('cash');
  const [orderComment, setOrderComment] = useState('');

  const { data: cartItemsRaw = [], isLoading, error: queryError } = useQuery({
    queryKey: ['cart', user?.id],
    queryFn: async () => {
      if (!user?.id) {
        throw new Error('User not authenticated');
      }
      
      // Try using secure function first (bypasses RLS)
      const { data: rpcData, error: rpcError } = await supabase
        .rpc('get_cart_items_secure');
      
      // If RPC function exists and works, use it
      if (!rpcError && rpcData !== null) {
        return rpcData;
      }
      
      // If RPC function doesn't exist (function not found error), fallback to direct query
      // Check if error is about function not existing
      const isFunctionNotFound = rpcError?.code === '42883' || 
                                 rpcError?.message?.includes('function') ||
                                 rpcError?.message?.includes('does not exist');
      
      if (isFunctionNotFound) {
        // Fallback to direct query (should work with RLS policy if migration was applied)
        const { data, error } = await supabase
          .from('cart_items')
          .select(`
            id,
            quantity,
            product_id,
            products (*)
          `)
          .eq('user_id', user.id);
        
        if (error) {
          // Create a proper error with message
          const errorMessage = error.message || (typeof error === 'string' ? error : 'Failed to load cart items. Please ensure the database migration has been applied.');
          throw new Error(errorMessage);
        }
        
        return data || [];
      }
      
      // If RPC error is something else, throw it
      if (rpcError) {
        const errorMessage = rpcError.message || (typeof rpcError === 'string' ? rpcError : 'Failed to load cart items');
        throw new Error(errorMessage);
      }
      
      return rpcData || [];
    },
    enabled: !!user && !!user.id,
    retry: 1,
  });

  // Transform the data to match the expected structure
  const cartItems = cartItemsRaw.map((item: any) => {
    // Handle both RPC function format (product as jsonb) and direct query format (products as object)
    const product = item.product || item.products;
    
    return {
      id: item.id,
      quantity: item.quantity,
      product_id: item.product_id,
      products: product,
    };
  });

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
    },
  });

  const removeItem = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('cart_items')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      queryClient.invalidateQueries({ queryKey: ['cartData'] });
      toast({ title: t('cart.itemRemoved') });
    },
  });

  const placeOrder = useMutation({
    mutationFn: async () => {
      if (!user || cartItems.length === 0) return;

      // Filter out items with missing products
      const validItems = cartItems.filter((item: any) => item.products);
      if (validItems.length === 0) {
        throw new Error('No valid items in cart');
      }

      const total = validItems.reduce((sum, item: any) => {
        return sum + ((item.products?.price || 0) * item.quantity);
      }, 0);

      const { data: profile } = await supabase
        .from('profiles')
        .select('company_name, email, phone, address')
        .eq('id', user.id)
        .single();

      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert({
          user_id: user.id,
          total_amount: total,
          status: 'pending',
          payment_method: paymentMethod,
          comment: orderComment || null,
        })
        .select()
        .single();

      if (orderError) throw orderError;

      const orderItems = validItems.map((item: any) => ({
        order_id: order.id,
        product_id: item.product_id,
        quantity: item.quantity,
        price: item.products?.price || 0,
      }));

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(orderItems);

      if (itemsError) throw itemsError;

      // Send order notification to admin
      try {
        await supabase.functions.invoke('send-order-notification', {
          body: {
            orderDetails: {
              orderId: order.id,
              customerEmail: profile?.email,
              companyName: profile?.company_name,
              phone: profile?.phone,
              address: profile?.address,
              totalAmount: total,
              paymentMethod,
              comment: orderComment,
              items: validItems.map((item: any) => ({
                name: item.products?.name || 'Unknown',
                code: item.products?.code || 'N/A',
                brand: item.products?.brand || 'N/A',
                crossReference: item.products?.cross_reference_1 || '',
                quantity: item.quantity,
                price: item.products?.price || 0,
              })),
            },
          },
        });
      } catch (emailError) {
        console.error('Failed to send order notification:', emailError);
        // Don't fail the order if email fails
      }

      const { error: clearError } = await supabase
        .from('cart_items')
        .delete()
        .eq('user_id', user.id);

      if (clearError) throw clearError;

      return order;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      queryClient.invalidateQueries({ queryKey: ['cartData'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast({ title: t('message.orderPlaced') });
      navigate('/orders');
    },
    onError: (error: any) => {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    },
  });

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [authLoading, user, navigate]);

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

  if (!user) {
    // Wait for navigation to complete
    return (
      <div className="min-h-screen bg-secondary">
        <Header />
        <div className="container mx-auto px-3 py-4">
          <div className="text-center py-8">{t('common.loading')}</div>
        </div>
      </div>
    );
  }

  const total = cartItems.reduce((sum, item: any) => {
    return sum + (item.products?.price || 0) * item.quantity;
  }, 0);

  return (
    <div className="min-h-screen bg-secondary">
      <Header />
      <div className="container mx-auto px-3 py-4">
        <h1 className="text-xl sm:text-2xl font-bold mb-4">{t('cart.title')}</h1>
        
        {queryError ? (
          <Card className="shadow-card">
            <CardContent className="py-12 text-center">
              <p className="text-lg text-destructive mb-4">{t('common.error')}</p>
              <p className="text-sm text-muted-foreground mb-4">
                {queryError instanceof Error 
                  ? queryError.message 
                  : (queryError as any)?.message 
                    ? (queryError as any).message 
                    : typeof queryError === 'string' 
                      ? queryError 
                      : 'An error occurred while loading your cart'}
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
            {/* Cart Items - Card Style for Mobile */}
            <div className="space-y-3">
              {cartItems.map((item: any) => {
                if (!item.products) {
                  // Product was deleted, show placeholder
                  return (
                    <Card key={item.id} className="shadow-card overflow-hidden">
                      <div className="flex items-center p-3">
                        <Package className="h-8 w-8 text-muted-foreground/30 mr-3" />
                        <div className="flex-1">
                          <p className="text-sm text-muted-foreground">{t('cart.productUnavailable') || 'Product no longer available'}</p>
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
                      {/* Product Image */}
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

                      {/* Product Info */}
                      <div className="flex-1 p-3 flex flex-col">
                        <h3 className="font-semibold text-sm line-clamp-1">{item.products.name}</h3>
                        <p className="text-xs text-muted-foreground font-bold">
                          {item.products.code} • {item.products.brand}
                        </p>
                        <p className="text-sm font-bold text-primary mt-auto">
                          €{(item.products.price || 0).toFixed(2)}
                        </p>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-col items-center justify-center p-2 border-l bg-muted/30 gap-2">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => updateQuantity.mutate({
                              id: item.id,
                              quantity: item.quantity - 1,
                              maxStock: item.products.stock_quantity || 0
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
                                maxStock: item.products.stock_quantity || 0
                              })
                            }
                            className="w-10 text-center h-7 text-xs p-0"
                          />
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => updateQuantity.mutate({
                              id: item.id,
                              quantity: item.quantity + 1,
                              maxStock: item.products.stock_quantity || 0
                            })}
                            disabled={item.quantity >= (item.products.stock_quantity || 0)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                        <Button
                          variant="destructive"
                          size="sm"
                          className="h-7 w-full"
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

            {/* Checkout Section */}
            <Card className="shadow-elevated">
              <CardContent className="p-4 space-y-4">
                {/* Payment Method */}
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

                {/* Comment */}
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

                {/* Total & Submit */}
                <div className="flex items-center justify-between pt-4 border-t">
                  <div>
                    <p className="text-sm text-muted-foreground">{t('cart.total')}</p>
                    <p className="text-2xl font-bold text-primary">€{total.toFixed(2)}</p>
                  </div>
                  <Button
                    size="lg"
                    onClick={() => placeOrder.mutate()}
                    disabled={placeOrder.isPending}
                    className="h-12 px-6"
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
