import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function useCartProductMap(userId?: string) {
  return useQuery({
    queryKey: ['cartProductMap', userId],
    queryFn: async () => {
      if (!userId) return new Map<string, number>();

      const { data, error } = await supabase
        .from('cart_items')
        .select('product_id, quantity')
        .eq('user_id', userId);

      if (error) throw error;

      return new Map(
        (data || []).map((item) => [item.product_id, item.quantity])
      );
    },
    enabled: !!userId,
    staleTime: 60 * 1000,
  });
}
