import { useState, useMemo, useEffect } from 'react';
import * as React from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/Header';
import CartTotal from '@/components/CartTotal';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Search as SearchIcon, Package, X, Filter, List, Grid, Plus, Minus, ShoppingCart, Eye, EyeOff, Maximize2, Copy, Check, ChevronsUpDown, Heart, GitCompare, ArrowUp } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { ProductSkeletonList, ProductSkeletonGrid } from '@/components/ui/skeleton-card';
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious, PaginationEllipsis } from '@/components/ui/pagination';
import { ProductQuickView } from '@/components/ProductQuickView';
import { InCartBadge, ProductCartButton, inCartCardClass } from '@/components/InCartIndicator';
import { useCartProductMap } from '@/hooks/useCartProductMap';
import ProductComparison from '@/components/ProductComparison';
import { getImageUrlWithFilename, cn } from '@/lib/utils';
import { fetchCatalogProducts, fetchCatalogFilterOptions, canBrowseCatalog, shouldFetchCatalog } from '@/lib/products';
import { addProductToCart } from '@/lib/cart';
import { getConsent, getStoredPreferences, setStoredPreferences } from '@/lib/cookies';
import { useCookieConsent } from '@/contexts/CookieConsentContext';

const HERO_IMAGE_URL = '/hero-auto-parts.jpg';
const HERO_SEEN_SESSION_KEY = 'autoshabani_hero_seen';

/** PerformanceNavigationTiming.type stays "reload" for the whole SPA lifetime — only honor it once. */
let reloadHeroResetDone = false;
/** Reuse the first-entry decision across React Strict Mode's immediate remount. */
let heroDecisionAt = 0;
let heroDecisionValue = false;

function readShouldShowHero(): boolean {
  // Strict Mode remounts within the same tick — keep the same answer
  if (Date.now() - heroDecisionAt < 100) {
    return heroDecisionValue;
  }

  try {
    if (!reloadHeroResetDone) {
      reloadHeroResetDone = true;
      const navigationEntry = performance.getEntriesByType('navigation')[0] as
        | PerformanceNavigationTiming
        | undefined;
      if (navigationEntry?.type === 'reload') {
        sessionStorage.removeItem(HERO_SEEN_SESSION_KEY);
      }
    }
  } catch {
    // ignore
  }

  const show = sessionStorage.getItem(HERO_SEEN_SESSION_KEY) !== '1';
  if (show) {
    // Mark immediately so leaving to Cart/Orders and coming back never resurfaces it
    try {
      sessionStorage.setItem(HERO_SEEN_SESSION_KEY, '1');
    } catch {
      // ignore
    }
  }

  heroDecisionAt = Date.now();
  heroDecisionValue = show;
  return show;
}

function markHeroSeen() {
  try {
    sessionStorage.setItem(HERO_SEEN_SESSION_KEY, '1');
  } catch {
    // ignore
  }
}

function uniqueSortedLabels(values: (string | null | undefined)[]) {
  const map = new Map<string, string>();
  for (const value of values) {
    const trimmed = value?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!map.has(key)) map.set(key, trimmed);
  }
  return [...map.values()].sort((a, b) => a.localeCompare(b));
}

/** Matches Tailwind `lg` so mobile sheet and desktop sidebar never mount together. */
function useIsLgUp() {
  const [isLgUp, setIsLgUp] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : false
  );

  useEffect(() => {
    const mql = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsLgUp(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return isLgUp;
}

const Search = () => {
  const { user, isApproved, loading: authLoading, profileLoading, isAdmin, isViewer } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [priceSort, setPriceSort] = useState<'lowest' | 'highest'>(() => {
    const prefs = getStoredPreferences();
    return getConsent() === 'all' && (prefs?.priceSort === 'lowest' || prefs?.priceSort === 'highest') ? prefs.priceSort : 'lowest';
  });
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(() => {
    const prefs = getStoredPreferences();
    return getConsent() === 'all' && (prefs?.viewMode === 'list' || prefs?.viewMode === 'grid') ? prefs.viewMode : 'list';
  });
  const [showOutOfStock, setShowOutOfStock] = useState(() => {
    const prefs = getStoredPreferences();
    if (getConsent() === 'all' && prefs && typeof prefs.showOutOfStock === 'boolean') return prefs.showOutOfStock;
    return true;
  });
  const [listSort, setListSort] = useState<'none' | 'brand-az' | 'brand-za' | 'name-az' | 'name-za'>('none');
  const [listSortOpen, setListSortOpen] = useState(false);
  const { allowPreferences } = useCookieConsent();
  const isLgUp = useIsLgUp();
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [brandOpen, setBrandOpen] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  const [categoryQuery, setCategoryQuery] = useState('');
  const [brandQuery, setBrandQuery] = useState('');
  const [showHero, setShowHero] = useState(() => readShouldShowHero());

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [copiedOem, setCopiedOem] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const [hidePrices, setHidePrices] = useState(() => {
    return localStorage.getItem('admin_hide_prices') === 'true';
  });
  const [quickViewProduct, setQuickViewProduct] = useState<any>(null);
  const [comparisonProducts, setComparisonProducts] = useState<any[]>([]);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(20);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const queryClient = useQueryClient();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goToPage = (page: number) => {
    setCurrentPage(page);
    scrollToTop();
  };

  useEffect(() => {
    const handleScroll = () => setShowScrollTop(window.scrollY > 300);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Persist price visibility state
  useEffect(() => {
    localStorage.setItem('admin_hide_prices', hidePrices.toString());
  }, [hidePrices]);

  // Persist UI preferences to cookies when user has accepted non-essential cookies
  useEffect(() => {
    if (allowPreferences) {
      setStoredPreferences({
        ...getStoredPreferences(),
        viewMode,
        showOutOfStock,
        priceSort,
      });
    }
  }, [allowPreferences, viewMode, showOutOfStock, priceSort]);

  const getQuantity = (productId: string) => quantities[productId] || 1;
  
  const updateQuantity = (productId: string, delta: number, maxStock: number) => {
    setQuantities(prev => ({
      ...prev,
      [productId]: Math.max(1, Math.min(maxStock, (prev[productId] || 1) + delta))
    }));
  };

  const setQuantity = (productId: string, value: number, maxStock: number) => {
    setQuantities(prev => ({
      ...prev,
      [productId]: Math.max(1, Math.min(maxStock, value))
    }));
  };

  const catalogAccess = canBrowseCatalog(isApproved, isAdmin, isViewer);
  const { data: cartProductMap = new Map<string, number>() } = useCartProductMap(user?.id);

  const getCartQuantity = (productId: string) => cartProductMap.get(productId) ?? 0;

  // While searching, fetch the full hit set (no brand/category) so facet dropdowns
  // only list brands/categories that appear in those results. Refine client-side.
  // Without a search term, brand/category still filter server-side.
  const isSearchActive = searchTerm.trim().length > 0;
  const hasCategoryFilter = selectedCategory !== 'all';
  const hasBrandFilter = selectedBrands.length > 0;
  const catalogQueryEnabled = !!user && shouldFetchCatalog({ isAdmin, isViewer, isApproved });

  const { data: products = [], isLoading, isFetching, isError, error } = useQuery({
    queryKey: [
      'products',
      searchTerm,
      isSearchActive ? null : selectedBrands,
      isSearchActive ? null : selectedCategory,
      user?.id,
      isAdmin,
      isViewer,
      isApproved,
    ],
    queryFn: () =>
      fetchCatalogProducts({
        searchTerm,
        brands: isSearchActive ? [] : selectedBrands,
        category: isSearchActive ? 'all' : selectedCategory,
        isAdmin,
        isViewer,
        isApproved,
      }),
    enabled: catalogQueryEnabled,
    staleTime: 5 * 60 * 1000,
  });

  // Browse mode: brands available within the selected category (ignore brand selection
  // so the dropdown does not collapse to only the chosen brands).
  const { data: brandsInCategory = [] } = useQuery({
    queryKey: ['facetBrandsByCategory', selectedCategory, user?.id, isAdmin, isViewer, isApproved],
    queryFn: () =>
      fetchCatalogProducts({
        searchTerm: '',
        brands: [],
        category: selectedCategory,
        isAdmin,
        isViewer,
        isApproved,
      }),
    enabled: catalogQueryEnabled && !isSearchActive && hasCategoryFilter,
    staleTime: 5 * 60 * 1000,
  });

  // Browse mode: categories available for the selected brands (ignore category selection).
  const { data: categoriesInBrands = [] } = useQuery({
    queryKey: ['facetCategoriesByBrands', selectedBrands, user?.id, isAdmin, isViewer, isApproved],
    queryFn: () =>
      fetchCatalogProducts({
        searchTerm: '',
        brands: selectedBrands,
        category: 'all',
        isAdmin,
        isViewer,
        isApproved,
      }),
    enabled: catalogQueryEnabled && !isSearchActive && hasBrandFilter,
    staleTime: 5 * 60 * 1000,
  });

  const { data: filterOptions } = useQuery({
    queryKey: ['catalogFilterOptions', user?.id, isAdmin, isViewer, isApproved],
    queryFn: () =>
      fetchCatalogFilterOptions({
        isAdmin,
        isViewer,
        isApproved,
      }),
    enabled: catalogQueryEnabled,
    staleTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    if (isError && error) {
      toast({
        variant: 'destructive',
        title: t('common.error') || 'Error',
        description: error instanceof Error ? error.message : 'Failed to load products',
      });
    }
  }, [isError, error, toast, t]);

  // Fetch user's favorites (any logged-in user can have favorites, not gated on isApproved)
  const { data: favorites = [] } = useQuery({
    queryKey: ['favorites', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from('favorites')
        .select('product_id')
        .eq('user_id', user.id);
      if (error) throw error;
      return data.map((f: any) => f.product_id);
    },
    enabled: !!user,
    staleTime: 2 * 60 * 1000,
  });

  const favoriteSet = new Set(favorites);

  // Toggle favorite mutation
  const toggleFavorite = useMutation({
    mutationFn: async (productId: string) => {
      if (!user?.id) throw new Error('Not authenticated');
      const isFavorite = favoriteSet.has(productId);
      
      if (isFavorite) {
        const { error } = await supabase
          .from('favorites')
          .delete()
          .eq('user_id', user.id)
          .eq('product_id', productId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('favorites')
          .insert({ user_id: user.id, product_id: productId });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
      toast({ 
        title: favoriteSet.has(quickViewProduct?.id || '') 
          ? (t('favorites.removed') || 'Removed from favorites')
          : (t('favorites.added') || 'Added to favorites')
      });
    },
    onError: (error: any) => {
      toast({ 
        variant: 'destructive',
        title: t('common.error') || 'Error',
        description: error.message 
      });
    },
  });

  // Facets always reflect the current context:
  // - Search with hits: brands/categories from hits, further narrowed by the other facet
  // - Search with no hits: keep full catalog options so the filter sidebar stays visible
  // - Browse + category: only brands that sell in that category
  // - Browse + brands: only categories those brands appear in
  // - Browse (no facet): full catalog options
  const catalogCategories = useMemo(() => {
    if (filterOptions?.categories?.length) return filterOptions.categories;
    return uniqueSortedLabels(products.map((p) => p.category));
  }, [filterOptions, products]);

  const catalogBrands = useMemo(() => {
    if (filterOptions?.brands?.length) return filterOptions.brands;
    return uniqueSortedLabels(products.map((p) => p.brand));
  }, [filterOptions, products]);

  const availableCategories = useMemo(() => {
    if (isSearchActive) {
      if (products.length === 0) return catalogCategories;
      const source =
        selectedBrands.length > 0
          ? products.filter((p) =>
              selectedBrands.some(
                (b) => (p.brand ?? '').trim().toLowerCase() === b.trim().toLowerCase()
              )
            )
          : products;
      const fromHits = uniqueSortedLabels(source.map((p) => p.category));
      return fromHits.length > 0 ? fromHits : catalogCategories;
    }
    if (hasBrandFilter) {
      const fromBrands = uniqueSortedLabels(categoriesInBrands.map((p) => p.category));
      return fromBrands.length > 0 ? fromBrands : catalogCategories;
    }
    return catalogCategories;
  }, [isSearchActive, hasBrandFilter, selectedBrands, categoriesInBrands, catalogCategories, products]);

  const availableBrands = useMemo(() => {
    if (isSearchActive) {
      if (products.length === 0) return catalogBrands;
      const source =
        selectedCategory !== 'all'
          ? products.filter(
              (p) =>
                (p.category ?? '').trim().toLowerCase() === selectedCategory.trim().toLowerCase()
            )
          : products;
      const fromHits = uniqueSortedLabels(source.map((p) => p.brand));
      return fromHits.length > 0 ? fromHits : catalogBrands;
    }
    if (hasCategoryFilter) {
      const fromCategory = uniqueSortedLabels(brandsInCategory.map((p) => p.brand));
      return fromCategory.length > 0 ? fromCategory : catalogBrands;
    }
    return catalogBrands;
  }, [isSearchActive, hasCategoryFilter, selectedCategory, brandsInCategory, catalogBrands, products]);

  // Drop brand selections that are not available in the current category/search context
  useEffect(() => {
    if (selectedBrands.length === 0) return;
    if (!isSearchActive && !hasCategoryFilter) return;
    if (availableBrands.length === 0) return;

    const allowed = new Set(availableBrands.map((b) => b.trim().toLowerCase()));
    setSelectedBrands((prev) => {
      const next = prev.filter((b) => allowed.has(b.trim().toLowerCase()));
      return next.length === prev.length ? prev : next;
    });
  }, [availableBrands, isSearchActive, hasCategoryFilter, selectedBrands.length]);

  // Drop category if it is not available for the currently selected brands
  useEffect(() => {
    if (selectedCategory === 'all') return;
    if (!isSearchActive && !hasBrandFilter) return;
    if (availableCategories.length === 0) return;

    const allowed = new Set(availableCategories.map((c) => c.trim().toLowerCase()));
    if (!allowed.has(selectedCategory.trim().toLowerCase())) {
      setSelectedCategory('all');
    }
  }, [availableCategories, isSearchActive, hasBrandFilter, selectedCategory]);

  // Search refinements are client-side; browse brand/category stay server-side.
  // Stock visibility, brand A–Z, and price sort are always client-side.
  const filteredProducts = useMemo(() => {
    let result = [...products];

    if (isSearchActive) {
      if (selectedBrands.length > 0) {
        const brandKeys = new Set(selectedBrands.map((b) => b.trim().toLowerCase()));
        result = result.filter((p) => brandKeys.has((p.brand ?? '').trim().toLowerCase()));
      }
      if (selectedCategory !== 'all') {
        const categoryKey = selectedCategory.trim().toLowerCase();
        result = result.filter((p) => (p.category ?? '').trim().toLowerCase() === categoryKey);
      }
    }

    if (!showOutOfStock) {
      result = result.filter((p) => (p.stock_quantity ?? 0) > 0);
    }
    return result.sort((a, b) => {
      if (listSort === 'brand-az' || listSort === 'brand-za') {
        const brandCmp = (a.brand ?? '').localeCompare(b.brand ?? '', undefined, {
          sensitivity: 'base',
          numeric: true,
        });
        if (brandCmp !== 0) {
          return listSort === 'brand-az' ? brandCmp : -brandCmp;
        }
      }
      if (listSort === 'name-az' || listSort === 'name-za') {
        const nameCmp = (a.name ?? '').localeCompare(b.name ?? '', undefined, {
          sensitivity: 'base',
          numeric: true,
        });
        if (nameCmp !== 0) {
          return listSort === 'name-az' ? nameCmp : -nameCmp;
        }
      }
      if (priceSort === 'lowest') {
        return a.price - b.price;
      }
      return b.price - a.price;
    });
  }, [products, isSearchActive, selectedBrands, selectedCategory, listSort, priceSort, showOutOfStock]);

  const filteredCategories = useMemo(() => {
    const q = categoryQuery.trim().toLowerCase();
    if (!q) return availableCategories;
    return availableCategories.filter((c: string) => c.toLowerCase().includes(q));
  }, [availableCategories, categoryQuery]);

  const filteredBrands = useMemo(() => {
    const q = brandQuery.trim().toLowerCase();
    if (!q) return availableBrands;
    return availableBrands.filter((b: string) => b.toLowerCase().includes(q));
  }, [availableBrands, brandQuery]);

  // Pagination
  const totalPages = Math.ceil((filteredProducts?.length || 0) / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedProducts = (filteredProducts || []).slice(startIndex, endIndex);

  // Reset to page 1 when filters change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, selectedBrands, listSort, priceSort, showOutOfStock, searchTerm]);

  const addToCart = useMutation({
    mutationFn: async (params: { productId: string; quantity: number; stockQuantity: number }) => {
      const { productId, quantity, stockQuantity } = params;
      if (!user || !catalogAccess) throw new Error('Unauthorized');

      const currentCartQuantity = cartProductMap.get(productId) ?? 0;

      return addProductToCart({
        userId: user.id,
        productId,
        quantityToAdd: quantity,
        stockQuantity,
        currentCartQuantity,
      });
    },
    onSuccess: (newQuantity, { productId, quantity }) => {
      queryClient.setQueryData<Map<string, number>>(
        ['cartProductMap', user?.id],
        (old) => {
          const map = new Map(old ?? []);
          map.set(productId, newQuantity);
          return map;
        }
      );
      queryClient.invalidateQueries({ queryKey: ['cartData'] });
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      toast({ title: t('message.addedToCart') });
    },
    onError: (error) => {
      toast({ 
        title: 'Error', 
        description: error.message,
        variant: 'destructive' 
      });
    },
  });

  const resetFilters = () => {
    setSelectedCategory('all');
    setSelectedBrands([]);
    setPriceSort('lowest');
    setListSort('none');
    setShowOutOfStock(true);
    setSearchInput('');
    setSearchTerm('');
    setHasSearched(false);
    setShowHero(false); // Hide hero when resetting filters
    markHeroSeen();
    setFiltersOpen(false);
  };

  const copyToClipboard = async (text: string, type: 'code' | 'oem' | 'ref') => {
    // Try modern Clipboard API first
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        if (type === 'code') setCopiedCode(text);
        else if (type === 'oem') setCopiedOem(text);
        else if (type === 'ref') setCopiedRef(text);
        
        toast({
          title: t('common.copied'),
          description: type === 'code' ? `${t('products.code')}: ${text}` : 
                       type === 'oem' ? `OEM: ${text}` : 
                       `Ref: ${text}`,
        });
        
        setTimeout(() => {
          if (type === 'code') setCopiedCode(null);
          else if (type === 'oem') setCopiedOem(null);
          else if (type === 'ref') setCopiedRef(null);
        }, 2000);
        return;
      } catch (error) {
        console.warn('Clipboard API failed, trying fallback:', error);
      }
    }

    // Fallback for iOS and older browsers
    try {
      // Create a temporary textarea element
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.left = '-999999px';
      textarea.style.top = '-999999px';
      document.body.appendChild(textarea);
      
      // Select and copy
      textarea.focus();
      textarea.select();
      
      // For iOS
      if (navigator.userAgent.match(/ipad|iphone/i)) {
        const range = document.createRange();
        range.selectNodeContents(textarea);
        const selection = window.getSelection();
        if (selection) {
          selection.removeAllRanges();
          selection.addRange(range);
        }
        textarea.setSelectionRange(0, 999999);
      }
      
      const successful = document.execCommand('copy');
      document.body.removeChild(textarea);
      
      if (successful) {
        if (type === 'code') setCopiedCode(text);
        else if (type === 'oem') setCopiedOem(text);
        else if (type === 'ref') setCopiedRef(text);
        
        toast({
          title: t('common.copied'),
          description: type === 'code' ? `${t('products.code')}: ${text}` : 
                       type === 'oem' ? `OEM: ${text}` : 
                       `Ref: ${text}`,
        });
        
        setTimeout(() => {
          if (type === 'code') setCopiedCode(null);
          else if (type === 'oem') setCopiedOem(null);
          else if (type === 'ref') setCopiedRef(null);
        }, 2000);
      } else {
        throw new Error('execCommand failed');
      }
    } catch (error) {
      console.error('Failed to copy:', error);
      toast({
        variant: 'destructive',
        title: t('common.error'),
        description: t('common.copyFailed'),
      });
    }
  };

  const copyProductCode = async (code: string) => {
    await copyToClipboard(code, 'code');
  };

  const copyOemNumber = async (oem: string) => {
    await copyToClipboard(oem, 'oem');
  };

  const copyCrossReference = async (ref: string) => {
    await copyToClipboard(ref, 'ref');
  };

  const toggleComparison = (product: any) => {
    setComparisonProducts(prev => {
      const exists = prev.find(p => p.id === product.id);
      if (exists) {
        return prev.filter(p => p.id !== product.id);
      } else if (prev.length < 4) {
        return [...prev, product];
      } else {
        toast({
          variant: 'destructive',
          title: t('comparison.maxReached') || 'Maximum reached',
          description: t('comparison.maxProducts') || 'You can compare up to 4 products at once',
        });
        return prev;
      }
    });
  };

  const [searchParams, setSearchParams] = useSearchParams();

  React.useEffect(() => {
    if (!authLoading && !profileLoading && !user) {
      navigate('/auth');
    } else if (!authLoading && !profileLoading && user && !catalogAccess) {
      navigate('/pending');
    }
  }, [user, catalogAccess, authLoading, profileLoading, navigate]);

  // Handle logo click reset (when reset param is present)
  React.useEffect(() => {
    if (searchParams.get('reset')) {
      // Reset all search state without showing hero
      setSearchInput('');
      setSearchTerm('');
      setSelectedCategory('all');
      setSelectedBrands([]);
      setPriceSort('lowest');
      setListSort('none');
      setShowOutOfStock(true);
      setHasSearched(false);
      setShowHero(false);
      markHeroSeen();
      // Remove the reset param from URL
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Close filter dropdowns when clicking outside
  useEffect(() => {
    if (!categoryOpen && !brandOpen && !priceOpen && !listSortOpen) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-filter-dropdown]')) return;
      setCategoryOpen(false);
      setBrandOpen(false);
      setPriceOpen(false);
      setListSortOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [categoryOpen, brandOpen, priceOpen, listSortOpen]);

  if (authLoading || (user && profileLoading)) {
    return <div className="min-h-screen flex items-center justify-center">{t('common.loading')}</div>;
  }

  if (!user || !catalogAccess) {
    return null;
  }

  const handleSearch = () => {
    setSearchTerm(searchInput);
    setHasSearched(true);
    setShowHero(false); // Hide hero when user searches
    markHeroSeen();
    // Reset filters when doing a new search (but keep price sort)
    setSelectedCategory('all');
    setSelectedBrands([]);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const showCategoryFilter = availableCategories.length > 0;
  const showBrandFilter = availableBrands.length > 0;
  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedBrands.length > 0 ||
    priceSort !== 'lowest' ||
    listSort !== 'none' ||
    !showOutOfStock;
  // Keep filters visible during an empty search so users can reset or browse
  const showFilters = showCategoryFilter || showBrandFilter || isSearchActive || hasActiveFilters;

  const listSortLabel = () => {
    switch (listSort) {
      case 'brand-az':
        return t('filters.sortBrandAZ');
      case 'brand-za':
        return t('filters.sortBrandZA');
      case 'name-az':
        return t('filters.sortNameAZ');
      case 'name-za':
        return t('filters.sortNameZA');
      default:
        return t('filters.sort');
    }
  };

  const listSortOptions: Array<{
    value: 'none' | 'brand-az' | 'brand-za' | 'name-az' | 'name-za';
    label: string;
  }> = [
    { value: 'none', label: t('filters.sortDefault') },
    { value: 'brand-az', label: t('filters.sortBrandAZ') },
    { value: 'brand-za', label: t('filters.sortBrandZA') },
    { value: 'name-az', label: t('filters.sortNameAZ') },
    { value: 'name-za', label: t('filters.sortNameZA') },
  ];

  const isBrandSelected = (brand: string) =>
    selectedBrands.some((b) => b.trim().toLowerCase() === brand.trim().toLowerCase());

  const isCategorySelected = (category: string) =>
    selectedCategory !== 'all' &&
    selectedCategory.trim().toLowerCase() === category.trim().toLowerCase();

  const toggleBrand = (brand: string) => {
    setSelectedBrands((prev) => {
      const exists = prev.some((b) => b.trim().toLowerCase() === brand.trim().toLowerCase());
      if (exists) {
        return prev.filter((b) => b.trim().toLowerCase() !== brand.trim().toLowerCase());
      }
      return [...prev, brand];
    });
    // Keep an active search; only clear search when browsing by brand alone
    if (!isSearchActive) {
      setSearchInput('');
      setSearchTerm('');
      setHasSearched(false);
    }
  };

  const selectCategory = (category: string) => {
    setSelectedCategory(category);
    setCategoryOpen(false);
    setCategoryQuery('');
    // Keep an active search; only clear search when browsing by category alone
    if (!isSearchActive && category !== 'all') {
      setSearchInput('');
      setSearchTerm('');
      setHasSearched(false);
    }
  };

  const brandFilterLabel = () => {
    if (selectedBrands.length === 0) {
      return `${t('filters.allBrands')} (${availableBrands.length})`;
    }
    if (selectedBrands.length === 1) {
      return selectedBrands[0];
    }
    if (selectedBrands.length === 2) {
      return `${selectedBrands[0]}, ${selectedBrands[1]}`;
    }
    return (t('filters.brandsSelected') || '{n} brands selected').replace('{n}', String(selectedBrands.length));
  };

  const filterOptionClass = (active: boolean) =>
    cn(
      'flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm touch-manipulation rounded-sm',
      'hover:bg-muted',
      active && 'bg-muted font-medium'
    );

  // Dropdowns render inline (no portal) so they work inside the mobile Sheet
  const filterContent = (
    <div className="space-y-4">
      {showCategoryFilter && (
        <div className="relative" data-filter-dropdown>
          <h3 className="font-bold mb-2 text-sm">{t('filters.byCategory')}</h3>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={categoryOpen}
            className="w-full justify-between h-10 font-normal"
            onClick={() => {
              setCategoryOpen((open) => !open);
              setBrandOpen(false);
              setPriceOpen(false);
              setListSortOpen(false);
              if (categoryOpen) setCategoryQuery('');
            }}
          >
            <span className="truncate">
              {selectedCategory === 'all'
                ? `${t('filters.allCategories')} (${availableCategories.length})`
                : selectedCategory}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
          {categoryOpen && (
            <div className="absolute left-0 right-0 z-30 mt-1 rounded-md border bg-popover text-popover-foreground shadow-md">
              <div className="p-2 border-b">
                <Input
                  value={categoryQuery}
                  onChange={(e) => setCategoryQuery(e.target.value)}
                  placeholder={t('filters.searchCategory') || 'Search category...'}
                  className="h-9 text-base"
                  autoFocus
                />
              </div>
              <div className="max-h-48 overflow-y-auto overscroll-contain p-1">
                <button
                  type="button"
                  className={filterOptionClass(selectedCategory === 'all')}
                  onClick={() => selectCategory('all')}
                >
                  <Check className={cn('h-4 w-4 shrink-0', selectedCategory === 'all' ? 'opacity-100' : 'opacity-0')} />
                  {t('filters.allCategories')} ({availableCategories.length})
                </button>
                {filteredCategories.map((category: string) => {
                  const active = isCategorySelected(category);
                  return (
                    <button
                      type="button"
                      key={category}
                      className={filterOptionClass(active)}
                      onClick={() => selectCategory(category)}
                    >
                      <Check className={cn('h-4 w-4 shrink-0', active ? 'opacity-100' : 'opacity-0')} />
                      {category}
                    </button>
                  );
                })}
                {filteredCategories.length === 0 && (
                  <p className="px-3 py-2 text-sm text-muted-foreground">{t('filters.noCategoryFound') || 'No category found.'}</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {showBrandFilter && (
        <div className="relative" data-filter-dropdown>
          <h3 className="font-bold mb-2 text-sm">{t('filters.byBrand')}</h3>
          <p className="text-xs text-muted-foreground mb-2">
            {t('filters.multiBrandHint') || 'Select one or more brands'}
          </p>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={brandOpen}
            className="w-full justify-between h-10 font-normal"
            onClick={() => {
              setBrandOpen((open) => !open);
              setCategoryOpen(false);
              setPriceOpen(false);
              setListSortOpen(false);
              if (brandOpen) setBrandQuery('');
            }}
          >
            <span className="truncate">{brandFilterLabel()}</span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
          {brandOpen && (
            <div className="absolute left-0 right-0 z-30 mt-1 rounded-md border bg-popover text-popover-foreground shadow-md">
              <div className="p-2 border-b">
                <Input
                  value={brandQuery}
                  onChange={(e) => setBrandQuery(e.target.value)}
                  placeholder={t('filters.searchBrand') || 'Search brand...'}
                  className="h-9 text-base"
                  autoFocus
                />
              </div>
              <div className="max-h-48 overflow-y-auto overscroll-contain p-1">
                <button
                  type="button"
                  className={filterOptionClass(selectedBrands.length === 0)}
                  onClick={() => {
                    setSelectedBrands([]);
                    setBrandQuery('');
                  }}
                >
                  <Check className={cn('h-4 w-4 shrink-0', selectedBrands.length === 0 ? 'opacity-100' : 'opacity-0')} />
                  {t('filters.allBrands')} ({availableBrands.length})
                </button>
                {filteredBrands.map((brand: string) => {
                  const active = isBrandSelected(brand);
                  return (
                    <button
                      type="button"
                      key={brand}
                      className={filterOptionClass(active)}
                      onClick={() => toggleBrand(brand)}
                    >
                      <Check className={cn('h-4 w-4 shrink-0', active ? 'opacity-100' : 'opacity-0')} />
                      {brand}
                    </button>
                  );
                })}
                {filteredBrands.length === 0 && (
                  <p className="px-3 py-2 text-sm text-muted-foreground">{t('filters.noBrandFound') || 'No brand found.'}</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="relative" data-filter-dropdown>
        <h3 className="font-bold mb-2 text-sm">{t('filters.sortByPrice')}</h3>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={priceOpen}
          className="w-full justify-between h-10 font-normal"
          onClick={() => {
            setPriceOpen((open) => !open);
            setCategoryOpen(false);
            setBrandOpen(false);
            setListSortOpen(false);
          }}
        >
          <span className="truncate">
            {priceSort === 'lowest'
              ? t('filters.priceLowestToHighest')
              : t('filters.priceHighestToLowest')}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
        {priceOpen && (
          <div className="absolute left-0 right-0 z-30 mt-1 rounded-md border bg-popover text-popover-foreground shadow-md p-1">
            <button
              type="button"
              className={filterOptionClass(priceSort === 'lowest')}
              onClick={() => {
                setPriceSort('lowest');
                setPriceOpen(false);
              }}
            >
              <Check className={cn('h-4 w-4 shrink-0', priceSort === 'lowest' ? 'opacity-100' : 'opacity-0')} />
              {t('filters.priceLowestToHighest')}
            </button>
            <button
              type="button"
              className={filterOptionClass(priceSort === 'highest')}
              onClick={() => {
                setPriceSort('highest');
                setPriceOpen(false);
              }}
            >
              <Check className={cn('h-4 w-4 shrink-0', priceSort === 'highest' ? 'opacity-100' : 'opacity-0')} />
              {t('filters.priceHighestToLowest')}
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2.5">
        <Label htmlFor="filter-show-out-of-stock" className="text-sm cursor-pointer">
          {t('filters.showOutOfStock')}
        </Label>
        <Switch
          id="filter-show-out-of-stock"
          checked={showOutOfStock}
          onCheckedChange={setShowOutOfStock}
        />
      </div>

      <Button
        variant="outline"
        className="w-full"
        onClick={() => {
          resetFilters();
          setCategoryQuery('');
          setBrandQuery('');
          setCategoryOpen(false);
          setBrandOpen(false);
          setPriceOpen(false);
          setFiltersOpen(false);
        }}
      >
        <X className="h-4 w-4 mr-2" />
        {t('filters.reset')}
      </Button>
    </div>
  );

  return (
    <div className="min-h-screen bg-secondary">
      <Header />
      
      {showHero && (
        <div className="relative h-40 sm:h-56 md:h-80 overflow-hidden">
          <div 
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${HERO_IMAGE_URL})` }}
          />
          <div className="absolute inset-0 bg-gradient-hero" />
          <div className="relative container mx-auto px-4 h-full flex flex-col justify-center items-center text-center">
            <h1 className="text-xl sm:text-3xl md:text-5xl font-bold text-white mb-2">{t('hero.title')}</h1>
            <p className="text-sm sm:text-base md:text-xl text-white/90">{t('hero.subtitle')}</p>
          </div>
        </div>
      )}

      <div className="w-full max-w-[1640px] mx-auto py-4 pl-2 pr-3 sm:pl-3 sm:pr-4">
        {/* Search Bar - Mobile Optimized */}
        <div className="max-w-4xl mx-auto mb-4">
          <div className="flex gap-2">
            <Input
              placeholder={t('products.searchPlaceholder')}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyPress={handleKeyPress}
              className="h-12 text-base flex-1"
            />
            <Button onClick={handleSearch} className="h-12 px-4 sm:px-6">
              <SearchIcon className="h-5 w-5" />
              <span className="hidden sm:inline ml-2">{t('nav.search')}</span>
            </Button>
          </div>

          {/* View Toggle & Filter Controls */}
          <div className="flex flex-col gap-2 mt-3 sm:flex-row sm:justify-between sm:items-center">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <p className="text-sm text-muted-foreground shrink-0">
                {filteredProducts.length} {t('products.products')}
              </p>
              {isFetching && products.length > 0 && (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent shrink-0" aria-label={t('common.loading')} />
              )}
              <ToggleGroup type="single" value={viewMode} onValueChange={(v) => v && setViewMode(v as 'list' | 'grid')}>
                <ToggleGroupItem value="list" aria-label="List view" className="h-10 w-10 p-0">
                  <List className="h-4 w-4" />
                </ToggleGroupItem>
                <ToggleGroupItem value="grid" aria-label="Grid view" className="h-10 w-10 p-0">
                  <Grid className="h-4 w-4" />
                </ToggleGroupItem>
              </ToggleGroup>
              
              {/* Admin Price Visibility Toggle */}
              {isAdmin && (
                <Button
                  variant="outline"
                  size="icon"
                  className="h-10 w-10 shrink-0"
                  onClick={() => setHidePrices(!hidePrices)}
                  title={hidePrices ? 'Show prices' : 'Hide prices'}
                >
                  {hidePrices ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 min-w-0 sm:ml-auto">
              {/* Stock Status Toggle */}
              <div className="flex items-center gap-2 px-1">
                <Switch
                  id="show-out-of-stock"
                  checked={showOutOfStock}
                  onCheckedChange={setShowOutOfStock}
                />
                <Label 
                  htmlFor="show-out-of-stock" 
                  className="text-xs sm:text-sm text-muted-foreground cursor-pointer"
                >
                  {t('filters.showOutOfStock')}
                </Label>
              </div>

              {/* Sort dropdown — inline (no portal) so opening never shifts the page */}
              <div className="relative shrink-0" data-filter-dropdown>
                <Button
                  type="button"
                  variant="outline"
                  role="combobox"
                  aria-expanded={listSortOpen}
                  className="h-10 w-[9.5rem] sm:w-[11rem] justify-between font-normal text-xs sm:text-sm px-3"
                  onClick={() => {
                    setListSortOpen((open) => !open);
                    setCategoryOpen(false);
                    setBrandOpen(false);
                    setPriceOpen(false);
                  }}
                >
                  <span className="truncate">{listSortLabel()}</span>
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
                {listSortOpen && (
                  <div className="absolute right-0 z-30 mt-1 w-[11rem] rounded-md border bg-popover text-popover-foreground shadow-md p-1">
                    {listSortOptions.map((option) => (
                      <button
                        type="button"
                        key={option.value}
                        className={filterOptionClass(listSort === option.value)}
                        onClick={() => {
                          setListSort(option.value);
                          setListSortOpen(false);
                        }}
                      >
                        <Check
                          className={cn(
                            'h-4 w-4 shrink-0',
                            listSort === option.value ? 'opacity-100' : 'opacity-0'
                          )}
                        />
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Mobile Filter Button */}
              {showFilters && !isLgUp && (
              <Sheet
                open={filtersOpen}
                onOpenChange={(open) => {
                  setFiltersOpen(open);
                  if (!open) {
                    setCategoryQuery('');
                    setBrandQuery('');
                    setCategoryOpen(false);
                    setBrandOpen(false);
                    setPriceOpen(false);
                  }
                }}
              >
                <SheetTrigger asChild>
                  <Button variant="outline" size="sm" className="relative h-10 w-full sm:w-auto shrink-0">
                    <Filter className="h-4 w-4 mr-2" />
                    {t('filters.title')}
                    {hasActiveFilters && (
                      <span className="absolute -top-1 -right-1 h-3 w-3 bg-primary rounded-full" />
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="bottom"
                  className="h-auto max-h-[85vh] overflow-y-auto pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
                  onOpenAutoFocus={(e) => e.preventDefault()}
                >
                  <SheetHeader>
                    <SheetTitle>{t('filters.title')}</SheetTitle>
                  </SheetHeader>
                  <div className="mt-4">{filterContent}</div>
                </SheetContent>
              </Sheet>
            )}
            </div>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-4">
          {/* Desktop Filters Sidebar */}
          {showFilters && isLgUp && (
            <aside className="w-64 flex-shrink-0">
              <Card className="shadow-card sticky top-20 overflow-visible">
                <CardContent className="pt-6 overflow-visible">
                  {filterContent}
                </CardContent>
              </Card>
            </aside>
          )}

          {/* Products */}
          <div className="flex-1">
            {isLoading && !products.length ? (
              viewMode === 'list' ? <ProductSkeletonList count={6} /> : <ProductSkeletonGrid count={8} />
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-12 px-4">
                <Package className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                <p className="text-xl text-muted-foreground">{t('products.noProducts')}</p>
              </div>
            ) : viewMode === 'list' ? (
              /* List View - Larger cards with better text wrapping */
              <div className="space-y-3">
                {paginatedProducts.map((product) => {
                  const cartQty = getCartQuantity(product.id);
                  return (
                  <Card key={product.id} className={cn('shadow-card hover:shadow-elevated transition-shadow group', inCartCardClass(cartQty > 0))}>
                    <div className="flex flex-col sm:flex-row items-stretch">
                      <div className="flex flex-row flex-1 min-w-0">
                      {/* Image - wider frame, full product visible */}
                      <div 
                        className="w-36 sm:w-48 self-stretch flex-shrink-0 bg-muted flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity relative touch-manipulation overflow-hidden"
                        onClick={() => setQuickViewProduct(product)}
                      >
                        {product.image_url ? (
                          <img 
                            src={getImageUrlWithFilename(product.image_url, product.code, product.brand)} 
                            alt={product.name}
                            data-filename={`autoshabani+${product.code}+${product.brand}`}
                            className="absolute inset-0 w-full h-full object-contain p-1" 
                            loading="lazy"
                          />
                        ) : (
                          <Package className="h-10 w-10 text-muted-foreground/30" />
                        )}
                        {cartQty > 0 && <InCartBadge quantity={cartQty} />}
                        {/* Quick View Overlay */}
                        <div className="absolute inset-0 bg-foreground/60 opacity-0 group-hover:opacity-100 group-active:opacity-100 sm:group-active:opacity-0 transition-opacity flex items-center justify-center pointer-events-none">
                          <Maximize2 className="h-6 w-6 text-white" />
                        </div>
                      </div>

                      {/* Product Info */}
                      <div className="flex-1 px-3 py-2.5 sm:px-4 sm:py-3 min-w-0 overflow-hidden">
                        <div className="flex items-start justify-between gap-1">
                          <h3 className="font-bold text-sm sm:text-base break-words whitespace-normal flex-1 leading-snug">{product.name}</h3>
                          <div className="flex items-center gap-0 flex-shrink-0 -mt-0.5">
                            <Button
                              variant="ghost"
                              size="icon"
                              className={`h-8 w-8 ${favoriteSet.has(product.id) ? 'text-red-500 hover:text-red-600' : 'text-muted-foreground hover:text-foreground'}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFavorite.mutate(product.id);
                              }}
                              title={favoriteSet.has(product.id) ? (t('favorites.remove') || 'Remove from favorites') : (t('favorites.add') || 'Add to favorites')}
                            >
                              <Heart className={`h-3.5 w-3.5 ${favoriteSet.has(product.id) ? 'fill-current' : ''}`} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className={`h-8 w-8 ${comparisonProducts.find(p => p.id === product.id) ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleComparison(product);
                              }}
                              title={comparisonProducts.find(p => p.id === product.id) ? (t('comparison.remove') || 'Remove from comparison') : (t('comparison.add') || 'Add to comparison')}
                            >
                              <GitCompare className={`h-3.5 w-3.5 ${comparisonProducts.find(p => p.id === product.id) ? 'fill-current' : ''}`} />
                            </Button>
                          </div>
                        </div>
                        <div className="mt-0.5 space-y-0.5">
                          <div className="flex items-center gap-1 leading-none min-h-[1.25rem]">
                            <p className="text-xs sm:text-sm text-muted-foreground font-bold leading-snug rounded bg-blue-50 px-1.5 py-0.5">
                              <span className="text-blue-900">{product.code}</span> • <span className="text-blue-900">{product.brand}</span>
                            </p>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-muted-foreground hover:text-foreground"
                              onClick={(e) => {
                                e.stopPropagation();
                                copyProductCode(product.code);
                              }}
                              title={t('products.copyCode')}
                            >
                              {copiedCode === product.code ? (
                                <Check className="h-3 w-3 text-green-500" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </Button>
                          </div>
                          {product.oem_number && (
                            <div className="flex items-center gap-1 leading-none min-h-[1.25rem]">
                              <p className="text-xs text-muted-foreground break-words font-semibold leading-snug rounded bg-blue-50 px-1.5 py-0.5">OEM: <span className="text-blue-900">{product.oem_number}</span></p>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 text-muted-foreground hover:text-foreground flex-shrink-0"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  copyOemNumber(product.oem_number);
                                }}
                                title="Copy OEM"
                              >
                                {copiedOem === product.oem_number ? (
                                  <Check className="h-3 w-3 text-green-500" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </Button>
                            </div>
                          )}
                          {product.cross_reference_1 && (
                            <div className="flex items-center gap-1 leading-none min-h-[1.25rem]">
                              <p className="text-xs text-muted-foreground break-words font-semibold leading-snug rounded bg-blue-50 px-1.5 py-0.5">Ref: <span className="text-blue-900">{product.cross_reference_1}</span></p>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 text-muted-foreground hover:text-foreground flex-shrink-0"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  copyCrossReference(product.cross_reference_1);
                                }}
                                title="Copy Reference"
                              >
                                {copiedRef === product.cross_reference_1 ? (
                                  <Check className="h-3 w-3 text-green-500" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </Button>
                            </div>
                          )}
                        </div>
                        {/* Stock Badge */}
                        {isAdmin ? (
                          <Badge variant={product.stock_quantity > 0 ? 'default' : 'destructive'} className="text-xs mt-1.5">
                            {product.stock_quantity > 0 ? `${t('products.inStock')} (${product.stock_quantity})` : t('products.outOfStock')}
                          </Badge>
                        ) : (
                          <Badge 
                            className={`text-xs mt-1.5 ${
                              product.stock_quantity > 1 ? 'bg-green-500 hover:bg-green-600' : 
                              product.stock_quantity === 1 ? 'bg-yellow-500 hover:bg-yellow-600' : 
                              'bg-red-500 hover:bg-red-600'
                            }`}
                          >
                            {product.stock_quantity > 0 ? t('products.inStock') : t('products.outOfStock')}
                          </Badge>
                        )}
                      </div>
                      </div>

                      {/* Price & Actions */}
                      <div className="flex flex-row sm:flex-col items-center justify-between sm:justify-center gap-3 p-3 sm:p-4 border-t sm:border-t-0 sm:border-l bg-muted/30 sm:min-w-[120px]">
                        {/* Prices */}
                        {!hidePrices && (
                          <div className="text-left sm:text-center">
                            <p className="text-lg sm:text-xl font-bold text-primary">€{product.price.toFixed(2)}</p>
                            {isAdmin && product.purchase_price && (
                              <p className="text-xs text-muted-foreground">Buy: €{product.purchase_price.toFixed(2)}</p>
                            )}
                          </div>
                        )}
                        {hidePrices && isAdmin && (
                          <p className="text-sm text-muted-foreground mb-2">{t('common.pricesHidden')}</p>
                        )}
                        
                        {/* Quantity Controls */}
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-9 w-9"
                            onClick={() => updateQuantity(product.id, -1, product.stock_quantity)}
                            disabled={getQuantity(product.id) <= 1}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <Input
                            type="number"
                            min="1"
                            max={product.stock_quantity}
                            value={getQuantity(product.id)}
                            onChange={(e) => setQuantity(product.id, parseInt(e.target.value) || 1, product.stock_quantity)}
                            className="w-11 text-center h-9 text-sm p-0"
                          />
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-9 w-9"
                            onClick={() => updateQuantity(product.id, 1, product.stock_quantity)}
                            disabled={getQuantity(product.id) >= product.stock_quantity}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>

                        {/* Add to Cart */}
                        <ProductCartButton
                          cartQuantity={cartQty}
                          addLabel={t('common.add')}
                          isPending={addToCart.isPending}
                          disabled={product.stock_quantity === 0}
                          className="w-auto sm:w-full min-w-[120px]"
                          onClick={() => {
                            addToCart.mutate({ productId: product.id, quantity: getQuantity(product.id), stockQuantity: product.stock_quantity });
                            setQuantity(product.id, 1, product.stock_quantity);
                          }}
                        />
                      </div>
                    </div>
                  </Card>
                  );
                })}
              </div>
            ) : (
              /* Grid View */
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {paginatedProducts.map((product) => {
                  const cartQty = getCartQuantity(product.id);
                  return (
                  <Card key={product.id} className={cn('shadow-card hover:shadow-elevated transition-shadow overflow-hidden group', inCartCardClass(cartQty > 0))}>
                    {/* Image */}
                    <div 
                      className="aspect-square bg-muted flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity relative"
                      onClick={() => setQuickViewProduct(product)}
                    >
                      {product.image_url ? (
                        <img 
                          src={getImageUrlWithFilename(product.image_url, product.code, product.brand)} 
                          alt={product.name}
                          data-filename={`autoshabani+${product.code}+${product.brand}`}
                          className="w-full h-full object-contain" 
                          loading="lazy"
                        />
                      ) : (
                        <Package className="h-12 w-12 text-muted-foreground/30" />
                      )}
                      {cartQty > 0 && <InCartBadge quantity={cartQty} />}
                      {/* Quick View Overlay */}
                      <div className="absolute inset-0 bg-foreground/60 opacity-0 group-hover:opacity-100 group-active:opacity-100 sm:group-active:opacity-0 transition-opacity flex items-center justify-center pointer-events-none">
                        <Maximize2 className="h-8 w-8 text-white" />
                      </div>
                    </div>

                    <CardContent className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-sm line-clamp-2 flex-1 leading-snug">{product.name}</h3>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className={`h-8 w-8 ${favoriteSet.has(product.id) ? 'text-red-500 hover:text-red-600' : 'text-muted-foreground hover:text-foreground'}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite.mutate(product.id);
                            }}
                            title={favoriteSet.has(product.id) ? (t('favorites.remove') || 'Remove from favorites') : (t('favorites.add') || 'Add to favorites')}
                          >
                            <Heart className={`h-3 w-3 ${favoriteSet.has(product.id) ? 'fill-current' : ''}`} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className={`h-8 w-8 ${comparisonProducts.find(p => p.id === product.id) ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleComparison(product);
                            }}
                            title={comparisonProducts.find(p => p.id === product.id) ? (t('comparison.remove') || 'Remove from comparison') : (t('comparison.add') || 'Add to comparison')}
                          >
                            <GitCompare className={`h-3 w-3 ${comparisonProducts.find(p => p.id === product.id) ? 'fill-current' : ''}`} />
                          </Button>
                        </div>
                      </div>
                      <div className="mt-1 space-y-0.5">
                        <div className="flex items-center gap-2 leading-tight">
                          <p className="text-xs text-muted-foreground flex-1 font-bold leading-tight rounded bg-blue-50 px-1.5 py-0.5">
                            <span className="text-blue-900">{product.code}</span> • <span className="text-blue-900">{product.brand}</span>
                          </p>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-foreground flex-shrink-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              copyProductCode(product.code);
                            }}
                            title={t('products.copyCode')}
                          >
                            {copiedCode === product.code ? (
                              <Check className="h-3 w-3 text-green-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </Button>
                        </div>
                        {product.oem_number && (
                          <div className="flex items-center gap-1 leading-tight">
                            <p className="text-xs text-muted-foreground truncate flex-1 font-semibold leading-tight rounded bg-blue-50 px-1.5 py-0.5">OEM: <span className="text-blue-900">{product.oem_number}</span></p>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-foreground flex-shrink-0"
                              onClick={(e) => {
                                e.stopPropagation();
                                copyOemNumber(product.oem_number);
                              }}
                              title="Copy OEM"
                            >
                              {copiedOem === product.oem_number ? (
                                <Check className="h-3 w-3 text-green-500" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </Button>
                          </div>
                        )}
                        {product.cross_reference_1 && (
                          <div className="flex items-center gap-1 leading-tight">
                            <p className="text-xs text-muted-foreground truncate flex-1 font-semibold leading-tight rounded bg-blue-50 px-1.5 py-0.5">Ref: <span className="text-blue-900">{product.cross_reference_1}</span></p>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-foreground flex-shrink-0"
                              onClick={(e) => {
                                e.stopPropagation();
                                copyCrossReference(product.cross_reference_1);
                              }}
                              title="Copy Reference"
                            >
                              {copiedRef === product.cross_reference_1 ? (
                                <Check className="h-3 w-3 text-green-500" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </Button>
                          </div>
                        )}
                      </div>                      
                      {/* Stock Badge */}
                      {isAdmin ? (
                        <Badge variant={product.stock_quantity > 0 ? 'default' : 'destructive'} className="text-xs mb-2">
                          {product.stock_quantity > 0 ? `${t('products.inStock')} (${product.stock_quantity})` : t('products.outOfStock')}
                        </Badge>
                      ) : (
                        <Badge 
                          className={`text-xs mb-2 ${
                            product.stock_quantity > 1 ? 'bg-green-500 hover:bg-green-600' : 
                            product.stock_quantity === 1 ? 'bg-yellow-500 hover:bg-yellow-600' : 
                            'bg-red-500 hover:bg-red-600'
                          }`}
                        >
                          {product.stock_quantity > 0 ? t('products.inStock') : t('products.outOfStock')}
                        </Badge>
                      )}

                      {/* Prices */}
                      {!hidePrices && (
                        <div className="mb-2">
                          <p className="text-lg font-bold text-primary">€{product.price.toFixed(2)}</p>
                          {isAdmin && product.purchase_price && (
                            <p className="text-xs text-muted-foreground">Buy: €{product.purchase_price.toFixed(2)}</p>
                          )}
                        </div>
                      )}
                      {hidePrices && isAdmin && (
                        <p className="text-sm text-muted-foreground mb-2">{t('common.pricesHidden')}</p>
                      )}
                      
                      {/* Quantity Controls */}
                      <div className="flex items-center gap-1 mb-2">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-9 w-9"
                          onClick={() => updateQuantity(product.id, -1, product.stock_quantity)}
                          disabled={getQuantity(product.id) <= 1}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <Input
                          type="number"
                          min="1"
                          max={product.stock_quantity}
                          value={getQuantity(product.id)}
                          onChange={(e) => setQuantity(product.id, parseInt(e.target.value) || 1, product.stock_quantity)}
                          className="flex-1 text-center h-9 text-sm"
                        />
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-9 w-9"
                          onClick={() => updateQuantity(product.id, 1, product.stock_quantity)}
                          disabled={getQuantity(product.id) >= product.stock_quantity}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>

                      {/* Add to Cart */}
                      <ProductCartButton
                        cartQuantity={cartQty}
                        addLabel={t('products.addToCart')}
                        isPending={addToCart.isPending}
                        disabled={product.stock_quantity === 0}
                        onClick={() => {
                          addToCart.mutate({ productId: product.id, quantity: getQuantity(product.id), stockQuantity: product.stock_quantity });
                          setQuantity(product.id, 1, product.stock_quantity);
                        }}
                      />
                    </CardContent>
                  </Card>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-6 flex justify-center">
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious 
                        onClick={() => goToPage(Math.max(1, currentPage - 1))}
                        className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                      />
                    </PaginationItem>
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum: number;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (currentPage <= 3) {
                        pageNum = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = currentPage - 2 + i;
                      }
                      return (
                        <PaginationItem key={pageNum}>
                          <PaginationLink
                            onClick={() => goToPage(pageNum)}
                            isActive={currentPage === pageNum}
                            className="cursor-pointer"
                          >
                            {pageNum}
                          </PaginationLink>
                        </PaginationItem>
                      );
                    })}
                    <PaginationItem>
                      <PaginationNext 
                        onClick={() => goToPage(Math.min(totalPages, currentPage + 1))}
                        className={currentPage === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            )}

            <CartTotal />
          </div>
        </div>
      </div>

      {/* Quick View Modal */}
      <ProductQuickView
        product={quickViewProduct}
        open={!!quickViewProduct}
        onOpenChange={(open) => !open && setQuickViewProduct(null)}
        onAddToCart={(productId, quantity, stockQuantity) => {
          addToCart.mutate({ productId, quantity, stockQuantity });
        }}
        cartQuantity={quickViewProduct ? getCartQuantity(quickViewProduct.id) : 0}
        isAdmin={isAdmin}
        hidePrices={hidePrices}
      />

      {/* Image Preview Dialog */}
      <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
        <DialogContent className="max-w-4xl">
          {selectedImage && selectedImage !== 'no-image' ? (
            <img 
              src={selectedImage} 
              alt="Product full size"
              className="w-full h-auto rounded-lg"
            />
          ) : (
            <div className="flex flex-col items-center justify-center w-full h-64 bg-muted rounded-lg">
              <Package className="h-24 w-24 text-muted-foreground/30 mb-3" />
              <span className="text-muted-foreground/50">{t('common.noImageAvailable')}</span>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Product Comparison Modal */}
      <ProductComparison
        products={comparisonProducts}
        open={comparisonOpen}
        onOpenChange={setComparisonOpen}
        onRemove={(productId) => {
          setComparisonProducts(prev => prev.filter(p => p.id !== productId));
        }}
      />

      {/* Scroll to Top Button */}
      {showScrollTop && (
        <div className={`fixed right-4 z-50 lg:bottom-4 ${comparisonProducts.length > 0 ? 'fab-offset-compare lg:bottom-20' : 'fab-offset'}`}>
          <Button
            size="lg"
            variant="secondary"
            className="rounded-full shadow-lg h-12 w-12"
            onClick={scrollToTop}
            title={t('products.scrollToTop')}
            aria-label={t('products.scrollToTop')}
          >
            <ArrowUp className="h-5 w-5" />
          </Button>
        </div>
      )}

      {/* Comparison Floating Button */}
      {comparisonProducts.length > 0 && (
        <div className="fixed fab-offset right-4 z-50 lg:bottom-4">
          <Button
            size="lg"
            className="rounded-full shadow-lg h-14 w-14 relative"
            onClick={() => setComparisonOpen(true)}
          >
            <GitCompare className="h-5 w-5" />
            <Badge className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs">
              {comparisonProducts.length}
            </Badge>
          </Button>
        </div>
      )}
    </div>
  );
};

export default Search;
