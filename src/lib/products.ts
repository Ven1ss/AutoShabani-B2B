import { supabase } from '@/integrations/supabase/client';

const PRODUCT_COLUMNS =
  'id, name, code, oem_number, brand, cross_reference_1, cross_reference_2, category, price, purchase_price, stock_quantity, image_url, created_at, updated_at';

const ADMIN_BROWSE_LIMIT = 80;
const FILTERED_RESULT_LIMIT = 5000;

function sanitizePostgrestTerm(term: string): string {
  return term.replace(/[,()%]/g, '').trim();
}

function normalizeFilterValue(value?: string | null): string | null {
  if (!value || value === 'all') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Admin/viewer browse without a search term or filters */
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
  return data ?? [];
}

/**
 * Server-side brand/category/search filter — returns ALL matching products.
 * Falls back to direct admin query or browse+client filter if RPC is missing.
 */
async function fetchFilteredProducts(options: {
  searchTerm: string;
  brand: string | null;
  category: string | null;
  isAdmin: boolean;
  isViewer: boolean;
}) {
  const { searchTerm, brand, category, isAdmin, isViewer } = options;

  const { data, error } = await supabase.rpc('filter_products_secure', {
    p_search_term: searchTerm || null,
    p_brand: brand,
    p_category: category,
  });

  if (!error) {
    return data ?? [];
  }

  // Fallback if migration not applied yet
  console.warn('filter_products_secure unavailable, using fallback:', error.message);

  if (isAdmin || isViewer) {
    let query = supabase.from('products').select(PRODUCT_COLUMNS);
    if (brand) query = query.eq('brand', brand);
    if (category) query = query.eq('category', category);
    if (searchTerm) {
      // Approximate: fetch by search RPC then exact-filter brand/category
      const searched = await fetchProductsBySearch(searchTerm);
      return searched.filter((p) => {
        if (brand && p.brand !== brand) return false;
        if (category && p.category !== category) return false;
        return true;
      });
    }
    const { data: rows, error: qError } = await query
      .order('price', { ascending: true })
      .limit(FILTERED_RESULT_LIMIT);
    if (qError) throw qError;
    return rows ?? [];
  }

  // Approved user fallback
  if (searchTerm) {
    const searched = await fetchProductsBySearch(searchTerm);
    return searched.filter((p) => {
      if (brand && p.brand !== brand) return false;
      if (category && p.category !== category) return false;
      return true;
    });
  }

  const all = await fetchApprovedBrowse();
  return all.filter((p) => {
    if (brand && p.brand !== brand) return false;
    if (category && p.category !== category) return false;
    return true;
  });
}

export async function fetchCatalogProducts(options: {
  searchTerm: string;
  brand?: string;
  category?: string;
  isAdmin: boolean;
  isViewer: boolean;
  isApproved: boolean;
}) {
  const { searchTerm, isAdmin, isViewer, isApproved } = options;
  const term = sanitizePostgrestTerm(searchTerm);
  const brand = normalizeFilterValue(options.brand);
  const category = normalizeFilterValue(options.category);
  const hasFilters = !!brand || !!category;

  if (!isApproved && !isAdmin && !isViewer) {
    return [];
  }

  // Any brand/category filter (with or without search) must hit the server
  if (hasFilters) {
    return fetchFilteredProducts({
      searchTerm: term,
      brand,
      category,
      isAdmin,
      isViewer,
    });
  }

  if (!term) {
    if (isAdmin || isViewer) {
      return fetchAdminBrowse();
    }
    return fetchApprovedBrowse();
  }

  return fetchProductsBySearch(term);
}

export async function fetchCatalogFilterOptions(options: {
  isAdmin: boolean;
  isViewer: boolean;
  isApproved: boolean;
}): Promise<{ brands: string[]; categories: string[] }> {
  const { isAdmin, isViewer, isApproved } = options;
  if (!isApproved && !isAdmin && !isViewer) {
    return { brands: [], categories: [] };
  }

  const { data, error } = await supabase.rpc('get_catalog_filter_options_secure');
  if (!error && data && typeof data === 'object') {
    const payload = data as { brands?: unknown; categories?: unknown };
    return {
      brands: Array.isArray(payload.brands) ? payload.brands.filter((b): b is string => typeof b === 'string') : [],
      categories: Array.isArray(payload.categories)
        ? payload.categories.filter((c): c is string => typeof c === 'string')
        : [],
    };
  }

  // Fallback if migration not applied
  if (isAdmin || isViewer) {
    const { data: rows, error: qError } = await supabase
      .from('products')
      .select('brand, category')
      .limit(FILTERED_RESULT_LIMIT);
    if (qError) throw qError;
    const brands = [...new Set((rows ?? []).map((r) => r.brand).filter(Boolean))].sort() as string[];
    const categories = [...new Set((rows ?? []).map((r) => r.category).filter(Boolean))].sort() as string[];
    return { brands, categories };
  }

  const all = await fetchApprovedBrowse();
  const brands = [...new Set(all.map((p) => p.brand).filter(Boolean))].sort() as string[];
  const categories = [...new Set(all.map((p) => p.category).filter(Boolean))].sort() as string[];
  return { brands, categories };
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
