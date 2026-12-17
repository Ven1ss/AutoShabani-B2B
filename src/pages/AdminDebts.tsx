import { Link, Navigate, useParams } from 'react-router-dom';
import Header from '@/components/Header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { debtCopy } from '@/lib/debtCopy';
import { CustomerProfile } from '@/components/admin/debts/CustomerProfile';
import { DebtCustomerList } from '@/components/admin/debts/DebtSections';
import { Wallet } from 'lucide-react';

const AdminDebts = () => {
  const { user, isAdmin, loading, profileLoading } = useAuth();
  const { language } = useLanguage();
  const copy = debtCopy(language);
  const { customerId } = useParams();

  if (loading || profileLoading) {
    return (
      <div className="min-h-screen bg-secondary">
        <Header />
        <p className="container mx-auto px-4 py-16 text-center text-sm text-muted-foreground">{copy.loading}</p>
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;

  return (
    <div className="min-h-screen bg-secondary">
      <Header />
      <main className="container mx-auto max-w-3xl space-y-6 px-4 py-6">
        <div>
          <Link to="/admin" className="text-sm text-primary underline-offset-4 hover:underline">{copy.back}</Link>
          <h1 className="mt-2 flex items-center gap-2 text-2xl font-semibold md:text-3xl">
            <Wallet className="h-6 w-6 text-primary" />
            {copy.title}
          </h1>
          {customerId ? null : <p className="mt-1 text-sm text-muted-foreground">{copy.subtitle}</p>}
        </div>

        {!isAdmin ? (
          <Card className="shadow-elevated">
            <CardHeader><CardTitle>{copy.forbiddenTitle}</CardTitle></CardHeader>
            <CardContent className="text-sm text-muted-foreground">{copy.forbiddenBody}</CardContent>
          </Card>
        ) : customerId ? (
          <CustomerProfile copy={copy} customerId={customerId} />
        ) : (
          <DebtCustomerList copy={copy} />
        )}
      </main>
    </div>
  );
};

export default AdminDebts;
