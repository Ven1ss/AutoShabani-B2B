import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { accountDetailsComplete } from "@/lib/account";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CookieConsentProvider } from "@/contexts/CookieConsentContext";
import ErrorBoundary from "@/components/ErrorBoundary";
import CookieConsentBanner from "@/components/CookieConsentBanner";
import BottomNav from "@/components/BottomNav";
import AppShell from "@/components/AppShell";

const Auth = lazy(() => import("./pages/Auth"));
const SearchPage = lazy(() => import("./pages/SearchPage"));
const Cart = lazy(() => import("./pages/Cart"));
const Orders = lazy(() => import("./pages/Orders"));
const Profile = lazy(() => import("./pages/Profile"));
const Favorites = lazy(() => import("./pages/Favorites"));
const Admin = lazy(() => import("./pages/Admin"));
const AdminDebts = lazy(() => import("./pages/AdminDebts"));
const PendingApproval = lazy(() => import("./pages/PendingApproval"));
const AccountDetails = lazy(() => import("./pages/AccountDetails"));
const LegalDocumentPage = lazy(() => import("./pages/LegalDocument"));
const Install = lazy(() => import("./pages/Install"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      refetchOnWindowFocus: false,
    },
  },
});

const PUBLIC_WHILE_INCOMPLETE = ["/auth", "/terms", "/privacy", "/account-details", "/install"];

function AccountDetailsGate() {
  const { user, profile, loading, profileLoading, passwordRecovery } = useAuth();
  const location = useLocation();
  if (loading || profileLoading || passwordRecovery || !user) return null;
  if (PUBLIC_WHILE_INCOMPLETE.includes(location.pathname)) return null;
  if (!accountDetailsComplete(profile, user?.user_metadata)) {
    return <Navigate to="/account-details" replace />;
  }
  return null;
}

function PasswordRecoveryRedirect() {
  const { passwordRecovery } = useAuth();
  const location = useLocation();
  if (passwordRecovery && location.pathname !== "/auth") {
    return <Navigate to="/auth" replace />;
  }
  return null;
}

const PageLoader = () => (
  <div className="flex min-h-[50vh] items-center justify-center">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
  </div>
);

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <CookieConsentProvider>
          <AuthProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <BrowserRouter>
              <PasswordRecoveryRedirect />
              <AccountDetailsGate />
              <AppShell>
                <Suspense fallback={<PageLoader />}>
                  <Routes>
                    <Route path="/" element={<Navigate to="/search" replace />} />
                    <Route path="/auth" element={<Auth />} />
                    <Route path="/search" element={<SearchPage />} />
                    <Route path="/cart" element={<Cart />} />
                    <Route path="/orders" element={<Orders />} />
                    <Route path="/profile" element={<Profile />} />
                    <Route path="/favorites" element={<Favorites />} />
                    <Route path="/admin" element={<Admin />} />
                    <Route path="/admin/debts" element={<AdminDebts />} />
                    <Route path="/admin/debts/customers/:customerId" element={<AdminDebts />} />
                    <Route path="/pending" element={<PendingApproval />} />
                    <Route path="/account-details" element={<AccountDetails />} />
                    <Route path="/terms" element={<LegalDocumentPage kind="terms" />} />
                    <Route path="/privacy" element={<LegalDocumentPage kind="privacy" />} />
                    <Route path="/install" element={<Install />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </AppShell>
              <BottomNav />
            </BrowserRouter>
              <CookieConsentBanner />
            </TooltipProvider>
          </AuthProvider>
        </CookieConsentProvider>
      </LanguageProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
