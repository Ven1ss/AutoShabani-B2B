import { supabase } from '@/integrations/supabase/client';

const CART_PRODUCT_COLUMNS =
  'id, name, code, brand, price, stock_quantity, image_url';

/** Match DB normalize_search_text: uppercase, remove spaces */
export function normalizePartSearch(term: string): string {
  return term.replace(/\s+/g, '').toUpperCase();
}

export async function fetchCartItems(userId: string) {
  const { data, error } = await supabase
    .from('cart_items')
    .select(`
      id,
      quantity,
      product_id,
      products (${CART_PRODUCT_COLUMNS})
    `)
    .eq('user_id', userId);

  if (error) throw error;
  return data ?? [];
}

/** Add to existing cart quantity (does not replace). */
export async function addProductToCart(options: {
  userId: string;
  productId: string;
  quantityToAdd: number;
  stockQuantity: number;
  currentCartQuantity?: number;
}): Promise<number> {
  const { userId, productId, quantityToAdd, stockQuantity } = options;

  if (quantityToAdd < 1) {
    throw new Error('Invalid quantity');
  }

  const { data: existing, error: fetchError } = await supabase
    .from('cart_items')
    .select('quantity')
    .eq('user_id', userId)
    .eq('product_id', productId)
    .maybeSingle();

  if (fetchError) throw fetchError;

  const currentCartQuantity = existing?.quantity ?? 0;
  const newQuantity = currentCartQuantity + quantityToAdd;

  if (newQuantity > stockQuantity) {
    const remaining = Math.max(0, stockQuantity - currentCartQuantity);
    throw new Error(
      remaining > 0
        ? `Only ${remaining} more can be added (${currentCartQuantity} already in cart, ${stockQuantity} in stock)`
        : `Only ${stockQuantity} items available in stock`
    );
  }

  const { error } = await supabase.from('cart_items').upsert(
    { user_id: userId, product_id: productId, quantity: newQuantity },
    { onConflict: 'user_id,product_id' }
  );

  if (error) throw error;
  return newQuantity;
}
