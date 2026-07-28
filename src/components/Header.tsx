import { ShoppingCart, Package, Search, LogOut, Globe, Menu, X, User, Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetClose,
} from '@/components/ui/sheet';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useState } from 'react';

const LOGO_URL = '/logo.png?v=2';

const Header = () => {
  const navigate = useNavigate();
  const { user, isAdmin, signOut } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
    staleTime: 30 * 1000,
  });

  const cartCount = cartData?.count || 0;
  const cartTotal = cartData?.total || 0;

  const handleLogout = async () => {
    await signOut();
    navigate('/auth');
  };

  const handleLogoClick = () => {
    // Keep hero hidden for the rest of this browser session
    try {
      sessionStorage.setItem('autoshabani_hero_seen', '1');
    } catch {
      // ignore
    }
    if (window.location.pathname === '/search') {
      navigate('/search?reset=' + Date.now(), { replace: true });
    } else {
      navigate('/search');
    }
  };

  const goToSearch = () => {
    try {
      sessionStorage.setItem('autoshabani_hero_seen', '1');
    } catch {
      // ignore
    }
    navigate('/search');
  };

  const NavItems = ({ mobile = false, onItemClick = () => {} }) => (
    <>
      <Button 
        variant="ghost" 
        onClick={() => { goToSearch(); onItemClick(); }}
        className={mobile ? 'w-full justify-start' : ''}
      >
        <Search className="h-5 w-5 mr-2" />
        {t('nav.search')}
      </Button>
      <Button 
        variant="ghost" 
        onClick={() => { navigate('/cart'); onItemClick(); }} 
        className={`relative ${mobile ? 'w-full justify-start' : ''}`}
      >
        <ShoppingCart className="h-5 w-5 mr-2" />
        {t('nav.cart')}
        {cartCount > 0 && (
          <div className="flex items-center gap-1 ml-2">
            <Badge className="bg-accent text-xs">{cartCount}</Badge>
            <Badge className="bg-primary text-xs">€{cartTotal.toFixed(2)}</Badge>
          </div>
        )}
      </Button>
      <Button 
        variant="ghost" 
        onClick={() => { navigate('/orders'); onItemClick(); }}
        className={mobile ? 'w-full justify-start' : ''}
      >
        <Package className="h-5 w-5 mr-2" />
        {t('nav.orders')}
      </Button>
      <Button 
        variant="ghost" 
        onClick={() => { navigate('/favorites'); onItemClick(); }}
        className={mobile ? 'w-full justify-start' : ''}
      >
        <Heart className="h-5 w-5 mr-2" />
        {t('nav.favorites') || 'Favorites'}
      </Button>
      <Button 
        variant="ghost" 
        onClick={() => { navigate('/profile'); onItemClick(); }}
        className={mobile ? 'w-full justify-start' : ''}
      >
        <User className="h-5 w-5 mr-2" />
        {t('nav.profile') || 'Profile'}
      </Button>
      {isAdmin && (
        <Button 
          variant="ghost" 
          onClick={() => { navigate('/admin'); onItemClick(); }}
          className={mobile ? 'w-full justify-start' : ''}
        >
          {t('nav.admin')}
        </Button>
      )}
      <Button 
        variant="ghost" 
        onClick={() => { handleLogout(); onItemClick(); }}
        className={mobile ? 'w-full justify-start' : ''}
      >
        <LogOut className="h-5 w-5 mr-2" />
        {t('nav.logout')}
      </Button>
    </>
  );

  return (
    <header className="border-b bg-card sticky top-0 z-50 shadow-sm">
      <div className="container mx-auto px-3 sm:px-4 py-3 md:py-4">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div 
            className="flex items-center gap-2 md:gap-3 cursor-pointer hover:opacity-80 transition-opacity min-w-0 shrink" 
            onClick={handleLogoClick}
          >
            <img src={LOGO_URL} alt="Auto Shabani Logo" className="h-8 w-8 md:h-12 md:w-12 flex-shrink-0" />
            <h1 className="hidden sm:block text-lg md:text-2xl font-ethnocentric font-bold text-foreground tracking-wider truncate" style={{ fontFamily: "'Ethnocentric Rg', 'Arial Black', 'Arial Bold', 'Impact', sans-serif" }}>AUTO SHABANI</h1>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <Globe className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setLanguage('sq')}>
                  Shqip {language === 'sq' && '✓'}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setLanguage('en')}>
                  English {language === 'en' && '✓'}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {user && <NavItems />}
            {!user && (
              <Button onClick={() => navigate('/auth')}>{t('nav.login')}</Button>
            )}
          </nav>

          {/* Mobile Navigation */}
          <div className="flex lg:hidden items-center gap-1 flex-shrink-0">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-10 w-10">
                  <Globe className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setLanguage('sq')}>
                  Shqip {language === 'sq' && '✓'}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setLanguage('en')}>
                  English {language === 'en' && '✓'}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Cart shortcut on mobile */}
            {user && (
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => navigate('/cart')}
                className="relative h-10 w-10"
              >
                <ShoppingCart className="h-5 w-5" />
                {cartCount > 0 && (
                  <Badge className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs bg-accent">
                    {cartCount}
                  </Badge>
                )}
              </Button>
            )}

            {user ? (
              <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-10 w-10">
                    <Menu className="h-6 w-6" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-[280px] sm:w-[350px]">
                  <div className="flex flex-col gap-2 mt-8">
                    <NavItems mobile onItemClick={() => setMobileMenuOpen(false)} />
                  </div>
                </SheetContent>
              </Sheet>
            ) : (
              <Button onClick={() => navigate('/auth')} size="sm">
                {t('nav.login')}
              </Button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;