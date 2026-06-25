import { supabase } from '@/integrations/supabase/client';

const PRODUCT_COLUMNS =
  'id, name, code, oem_number, brand, cross_reference_1, cross_reference_2, category, price, purchase_price, stock_quantity, image_url, created_at, updated_at';

function sanitizeSearchTerm(term: string): string {
  return term.replace(/[,()%]/g, '').trim();
}

/** Admins/viewers read via RLS on products; approved users use secure RPCs. */
export async function fetchCatalogProducts(options: {
  searchTerm: string;
  isAdmin: boolean;
  isViewer: boolean;
  isApproved: boolean;
}) {
  const { searchTerm, isAdmin, isViewer, isApproved } = options;
  const term = sanitizeSearchTerm(searchTerm);

  if (isAdmin || isViewer) {
    let query = supabase.from('products').select(PRODUCT_COLUMNS).order('price', { ascending: true });

    if (term) {
      const pattern = `%${term}%`;
      query = query.or(
        `name.ilike.${pattern},code.ilike.${pattern},brand.ilike.${pattern},oem_number.ilike.${pattern},cross_reference_1.ilike.${pattern},cross_reference_2.ilike.${pattern},category.ilike.${pattern}`
      );
    }

    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  }

  if (!isApproved) {
    return [];
  }

  if (term) {
    const { data, error } = await supabase.rpc('search_products_secure', { search_term: term });
    if (error) throw error;
    return data ?? [];
  }

  const { data, error } = await supabase.rpc('get_all_products_secure');
  if (error) throw error;
  return data ?? [];
}

export function canBrowseCatalog(isApproved: boolean, isAdmin: boolean, isViewer: boolean): boolean {
  return isApproved || isAdmin || isViewer;
}
