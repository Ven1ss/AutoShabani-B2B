import { supabase } from '@/integrations/supabase/client';

const PRODUCT_COLUMNS =
  'id, name, code, oem_number, brand, cross_reference_1, cross_reference_2, category, price, purchase_price, stock_quantity, image_url, created_at, updated_at';

const ADMIN_BROWSE_LIMIT = 80;
const PAGE_SIZE = 1000;

function sanitizePostgrestTerm(term: string): string {
  return term.replace(/[,()%]/g, '').trim();
}

function normalizeFilterValue(value?: string | null): string | null {
  if (!value || value === 'all') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeBrandList(brands?: string[] | string | null): string[] {
  if (!brands) return [];
  const list = Array.isArray(brands) ? brands : [brands];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const brand of list) {
    const trimmed = brand?.trim();
    if (!trimmed || trimmed === 'all') continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

function brandsMatch(productBrand: string | null | undefined, filterBrand: string): boolean {
  return (productBrand ?? '').trim().toLowerCase() === filterBrand.trim().toLowerCase();
}

function brandInList(productBrand: string | null | undefined, filterBrands: string[]): boolean {
  if (filterBrands.length === 0) return true;
  return filterBrands.some((b) => brandsMatch(productBrand, b));
}

function categoriesMatch(productCategory: string | null | undefined, filterCategory: string): boolean {
  return (productCategory ?? '').trim().toLowerCase() === filterCategory.trim().toLowerCase();
}

/** Fetch all pages from a Supabase query builder (avoids silent 1000-row truncation). */
async function fetchAllPages(
  buildQuery: (from: number, to: number) => PromiseLike<{ data: any[] | null; error: any }>
): Promise<any[]> {
  const all: any[] = [];
  let from = 0;

  for (;;) {
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await buildQuery(from, to);
    if (error) throw error;
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return all;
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

/** Direct table fetch by brands/category for admins/viewers (paginated, trim/case-insensitive). */
async function fetchAdminFiltered(options: {
  brands: string[];
  category: string | null;
}) {
  const { brands, category } = options;

  const all = await fetchAllPages(async (from, to) =>
    supabase
      .from('products')
      .select(PRODUCT_COLUMNS)
      .order('id', { ascending: true })
      .range(from, to)
  );

  return all.filter((p) => {
    if (!brandInList(p.brand, brands)) return false;
    if (category && !categoriesMatch(p.category, category)) return false;
    return true;
  });
}

/**
 * Server-side brand/category/search filter — returns ALL matching products.
 * Falls back to paginated admin query if RPC is missing.
 */
async function fetchFilteredProducts(options: {
  searchTerm: string;
  brands: string[];
  category: string | null;
  isAdmin: boolean;
  isViewer: boolean;
}) {
  const { searchTerm, brands, category, isAdmin, isViewer } = options;

  const { data, error } = await supabase.rpc('filter_products_secure', {
    p_search_term: searchTerm || null,
    p_brands: brands.length > 0 ? brands : null,
    p_category: category,
  });

  if (!error) {
    return data ?? [];
  }

  console.warn('filter_products_secure unavailable, using fallback:', error.message);

  if ((isAdmin || isViewer) && !searchTerm) {
    return fetchAdminFiltered({ brands, category });
  }

  if ((isAdmin || isViewer) && searchTerm) {
    const searched = await fetchProductsBySearch(searchTerm);
    return searched.filter((p) => {
      if (!brandInList(p.brand, brands)) return false;
      if (category && !categoriesMatch(p.category, category)) return false;
      return true;
    });
  }

  if (brands.length === 1 && !searchTerm && !category) {
    const searched = await fetchProductsBySearch(brands[0]);
    const matched = searched.filter((p) => brandsMatch(p.brand, brands[0]));
    if (matched.length > 0) return matched;
  }

  if (searchTerm) {
    const searched = await fetchProductsBySearch(searchTerm);
    return searched.filter((p) => {
      if (!brandInList(p.brand, brands)) return false;
      if (category && !categoriesMatch(p.category, category)) return false;
      return true;
    });
  }

  const all = await fetchApprovedBrowse();
  return all.filter((p) => {
    if (!brandInList(p.brand, brands)) return false;
    if (category && !categoriesMatch(p.category, category)) return false;
    return true;
  });
}

export async function fetchCatalogProducts(options: {
  searchTerm: string;
  brand?: string;
  brands?: string[];
  category?: string;
  isAdmin: boolean;
  isViewer: boolean;
  isApproved: boolean;
}) {
  const { searchTerm, isAdmin, isViewer, isApproved } = options;
  const term = sanitizePostgrestTerm(searchTerm);
  const brands = normalizeBrandList(options.brands?.length ? options.brands : options.brand);
  const category = normalizeFilterValue(options.category);
  const hasFilters = brands.length > 0 || !!category;

  if (!isApproved && !isAdmin && !isViewer) {
    return [];
  }

  if (hasFilters) {
    return fetchFilteredProducts({
      searchTerm: term,
      brands,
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

  if (isAdmin || isViewer) {
    const rows = await fetchAllPages(async (from, to) =>
      supabase.from('products').select('brand, category').range(from, to)
    );
    const brandMap = new Map<string, string>();
    const categoryMap = new Map<string, string>();
    for (const r of rows) {
      if (r.brand?.trim()) {
        const key = r.brand.trim().toLowerCase();
        if (!brandMap.has(key)) brandMap.set(key, r.brand.trim());
      }
      if (r.category?.trim()) {
        const key = r.category.trim().toLowerCase();
        if (!categoryMap.has(key)) categoryMap.set(key, r.category.trim());
      }
    }
    return {
      brands: [...brandMap.values()].sort((a, b) => a.localeCompare(b)),
      categories: [...categoryMap.values()].sort((a, b) => a.localeCompare(b)),
    };
  }

  const all = await fetchApprovedBrowse();
  const brandMap = new Map<string, string>();
  const categoryMap = new Map<string, string>();
  for (const p of all) {
    if (p.brand?.trim()) {
      const key = p.brand.trim().toLowerCase();
      if (!brandMap.has(key)) brandMap.set(key, p.brand.trim());
    }
    if (p.category?.trim()) {
      const key = p.category.trim().toLowerCase();
      if (!categoryMap.has(key)) categoryMap.set(key, p.category.trim());
    }
  }
  return {
    brands: [...brandMap.values()].sort((a, b) => a.localeCompare(b)),
    categories: [...categoryMap.values()].sort((a, b) => a.localeCompare(b)),
  };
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
