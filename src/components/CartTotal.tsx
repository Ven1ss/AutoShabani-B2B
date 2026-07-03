import { ShoppingCart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';

const CartTotal = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();

  const { data: cartData } = useQuery({
    queryKey: ['cartData', user?.id],
    queryFn: async () => {
      if (!user) return { count: 0, total: 0 };
      
      const { data: cartItems, error } = await supabase
        .from('cart_items')
        .select('quantity, products(price)')
        .eq('user_id', user.id);
      
      if (error || !cartItems) return { count: 0, total: 0 };
      
      const count = cartItems.length;
      const total = cartItems.reduce((sum, item) => {
        const price = (item.products as any)?.price || 0;
        return sum + (price * item.quantity);
      }, 0);
      
      return { count, total };
    },
    enabled: !!user,
    staleTime: 30 * 1000,
  });

  const cartCount = cartData?.count || 0;
  const cartTotal = cartData?.total || 0;

  if (!user || cartCount === 0) return null;

  return (
    <div className="bg-card border-t shadow-elevated p-3 mt-6">
      <div className="container mx-auto max-w-4xl flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <ShoppingCart className="h-5 w-5 text-primary shrink-0" />
          <div>
            <p className="text-sm text-muted-foreground">{cartCount} {t('cart.items')}</p>
            <p className="text-lg font-bold text-primary">€{cartTotal.toFixed(2)}</p>
          </div>
        </div>
        <Button onClick={() => navigate('/cart')} className="h-11 w-full sm:w-auto">
          {t('cart.viewCart')}
        </Button>
      </div>
    </div>
  );
};

export default CartTotal;
