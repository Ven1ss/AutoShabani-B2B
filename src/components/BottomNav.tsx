import { Home, ShoppingCart, Package, Settings, Heart } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

const BottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAdmin } = useAuth();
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
  });

  const { data: pendingCount } = useQuery({
    queryKey: ['pendingCount'],
    queryFn: async () => {
      const { count } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');
      return count || 0;
    },
    enabled: !!user && isAdmin,
  });

  const cartCount = cartData?.count || 0;

  if (!user) return null;

  const navItems = [
    {
      icon: Home,
      label: t('nav.home'),
      path: '/search',
      active: location.pathname === '/search' || location.pathname === '/',
    },
    {
      icon: Heart,
      label: t('nav.favorites'),
      path: '/favorites',
      active: location.pathname === '/favorites',
    },
    {
      icon: ShoppingCart,
      label: t('nav.cart'),
      path: '/cart',
      active: location.pathname === '/cart',
      badge: cartCount > 0 ? cartCount : undefined,
    },
    {
      icon: Package,
      label: t('nav.orders'),
      path: '/orders',
      active: location.pathname === '/orders',
    },
  ];

  if (isAdmin) {
    navItems.push({
      icon: Settings,
      label: t('nav.admin'),
      path: '/admin',
      active: location.pathname === '/admin',
      badge: (pendingCount || 0) > 0 ? pendingCount : undefined,
    });
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card border-t shadow-elevated lg:hidden pb-[env(safe-area-inset-bottom)]">
      <div className="flex items-center justify-around h-16 max-w-lg mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              onClick={() => {
                if (item.path === '/search') {
                  try {
                    sessionStorage.setItem('autoshabani_hero_seen', '1');
                  } catch {
                    // ignore
                  }
                }
                navigate(item.path);
              }}
              className={`flex flex-col items-center justify-center flex-1 h-full min-h-[44px] relative transition-colors touch-manipulation ${
                item.active 
                  ? 'text-primary' 
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <div className="relative">
                <Icon className="h-6 w-6" />
                {item.badge && (
                  <Badge className="absolute -top-2 -right-3 h-5 min-w-[20px] p-0 flex items-center justify-center text-xs bg-accent">
                    {item.badge}
                  </Badge>
                )}
              </div>
              <span className="text-[10px] sm:text-xs mt-1 font-medium truncate max-w-[4.5rem] text-center leading-tight">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
