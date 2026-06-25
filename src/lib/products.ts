import { supabase } from '@/integrations/supabase/client';

const PRODUCT_COLUMNS =
  'id, name, code, oem_number, brand, cross_reference_1, cross_reference_2, category, price, purchase_price, stock_quantity, image_url, created_at, updated_at';

/** Cap rows returned so the catalog stays fast on large inventories */
const ADMIN_BROWSE_LIMIT = 80;
const SEARCH_RESULT_LIMIT = 250;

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
    let query = supabase
      .from('products')
      .select(PRODUCT_COLUMNS)
      .order('price', { ascending: true })
      .limit(term ? SEARCH_RESULT_LIMIT : ADMIN_BROWSE_LIMIT);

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

  if (!isApproved || !term) {
    return [];
  }

  const { data, error } = await supabase.rpc('search_products_secure', { search_term: term });
  if (error) throw error;
  return (data ?? []).slice(0, SEARCH_RESULT_LIMIT);
}

export function canBrowseCatalog(isApproved: boolean, isAdmin: boolean, isViewer: boolean): boolean {
  return isApproved || isAdmin || isViewer;
}

export function shouldFetchCatalog(options: {
  searchTerm: string;
  isAdmin: boolean;
  isViewer: boolean;
  isApproved: boolean;
}): boolean {
  const term = options.searchTerm.trim();
  if (options.isAdmin || options.isViewer) {
    return true;
  }
  return options.isApproved && term.length > 0;
}
