import { supabase } from '@/integrations/supabase/client';

const PRODUCT_COLUMNS =
  'id, name, code, oem_number, brand, cross_reference_1, cross_reference_2, category, price, purchase_price, stock_quantity, image_url, created_at, updated_at';

const ADMIN_BROWSE_LIMIT = 80;
const SEARCH_RESULT_LIMIT = 250;

function sanitizePostgrestTerm(term: string): string {
  return term.replace(/[,()%]/g, '').trim();
}

/** Admin/viewer browse without a search term */
async function fetchAdminBrowse() {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_COLUMNS)
    .order('price', { ascending: true })
    .limit(ADMIN_BROWSE_LIMIT);

  if (error) throw error;
  return data ?? [];
}

/** Approved customer browse without a search term */
async function fetchApprovedBrowse() {
  const { data, error } = await supabase.rpc('get_all_products_secure');
  if (error) throw error;
  return data ?? [];
}

/** Search with a term — uses DB RPC (includes hidden_references) */
async function fetchProductsBySearch(term: string) {
  const { data, error } = await supabase.rpc('search_products_secure', { search_term: term });
  if (error) throw error;
  return (data ?? []).slice(0, SEARCH_RESULT_LIMIT);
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

  if (browseOnly) {
    if (isAdmin || isViewer) {
      return fetchAdminBrowse();
    }
    if (isApproved) {
      return fetchApprovedBrowse();
    }
    return [];
  }

  if (!isApproved && !isAdmin && !isViewer) {
    return [];
  }

  return fetchProductsBySearch(term);
}

export function canBrowseCatalog(isApproved: boolean, isAdmin: boolean, isViewer: boolean): boolean {
  return isApproved || isAdmin || isViewer;
}

export function shouldFetchCatalog(options: {
  isAdmin: boolean;
  isViewer: boolean;
  isApproved: boolean;
}): boolean {
  return options.isApproved || options.isAdmin || options.isViewer;
}
