import { supabase } from '@/integrations/supabase/client';
import { normalizePartSearch } from '@/lib/cart';

const PRODUCT_COLUMNS =
  'id, name, code, oem_number, brand, cross_reference_1, cross_reference_2, category, price, purchase_price, stock_quantity, image_url, created_at, updated_at';

const ADMIN_BROWSE_LIMIT = 80;
const SEARCH_RESULT_LIMIT = 100;

function sanitizePostgrestTerm(term: string): string {
  return term.replace(/[,()%]/g, '').trim();
}

/** Fast admin/viewer search using indexed search_* columns */
async function fetchAdminProducts(term: string, browseOnly: boolean) {
  let query = supabase
    .from('products')
    .select(PRODUCT_COLUMNS)
    .order('price', { ascending: true })
    .limit(browseOnly ? ADMIN_BROWSE_LIMIT : SEARCH_RESULT_LIMIT);

  if (!browseOnly && term) {
    const normalized = normalizePartSearch(term);
    query = query.or(
      `search_code.ilike.%${normalized}%,search_name.ilike.%${normalized}%,search_brand.ilike.%${normalized}%,search_oem.ilike.%${normalized}%,search_cross_ref.ilike.%${normalized}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    // Fallback if search_* columns not migrated yet
    if (error.message?.includes('search_code') || error.code === '42703') {
      return fetchAdminProductsLegacy(term, browseOnly);
    }
    throw error;
  }
  return data ?? [];
}

/** Legacy fallback before search index migration is applied */
async function fetchAdminProductsLegacy(term: string, browseOnly: boolean) {
  let query = supabase
    .from('products')
    .select(PRODUCT_COLUMNS)
    .order('price', { ascending: true })
    .limit(browseOnly ? ADMIN_BROWSE_LIMIT : SEARCH_RESULT_LIMIT);

  if (!browseOnly && term) {
    const pattern = `%${sanitizePostgrestTerm(term)}%`;
    query = query.or(
      `code.ilike.${pattern},name.ilike.${pattern},brand.ilike.${pattern}`
    );
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function fetchCatalogProducts(options: {
  searchTerm: string;
  isAdmin: boolean;
  isViewer: boolean;
  isApproved: boolean;
}) {
  const { searchTerm, isAdmin, isViewer, isApproved } = options;
  const term = sanitizePostgrestTerm(searchTerm);
  const browseOnly = !term;

  if (isAdmin || isViewer) {
    return fetchAdminProducts(term, browseOnly);
  }

  if (!isApproved || browseOnly) {
    return [];
  }

  const { data, error } = await supabase.rpc('search_products_secure', { search_term: term });
  if (error) throw error;
  return data ?? [];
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
