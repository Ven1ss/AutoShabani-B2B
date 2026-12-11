import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Header from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { debtCopy } from '@/lib/debtCopy';
import { dateRange } from '@/lib/debt';
import { CustomerProfile } from '@/components/admin/debts/CustomerProfile';
import { DateFilters, DebtAging, DebtAudit, DebtCustomerList, DebtOverview, DebtReports } from '@/components/admin/debts/DebtSections';
import { Wallet } from 'lucide-react';

type Section = 'overview' | 'customers' | 'aging' | 'reports' | 'audit';

const AdminDebts = () => {
  const { user, isAdmin, loading, profileLoading } = useAuth();
  const { language } = useLanguage();
  const copy = debtCopy(language);
  const { customerId } = useParams();
  const [section, setSection] = useState<Section>('overview');
  const initial = dateRange('month');
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);

  if (loading || profileLoading) {
    return (
      <div className="min-h-screen bg-secondary">
        <Header />
        <p className="container mx-auto px-4 py-16 text-center text-sm text-muted-foreground">{copy.loading}</p>
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;

  const sections: [Section, string][] = [
    ['overview', copy.overview],
    ['customers', copy.customers],
    ['aging', copy.aging],
    ['reports', copy.reports],
    ['audit', copy.audit],
  ];

  return (
    <div className="min-h-screen bg-secondary">
      <Header />
      <main className="container mx-auto space-y-6 px-4 py-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link to="/admin" className="text-sm text-primary underline-offset-4 hover:underline">{copy.back}</Link>
            <h1 className="mt-2 flex items-center gap-2 text-2xl font-semibold md:text-3xl">
              <Wallet className="h-6 w-6 text-primary" />
              {copy.title}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{copy.subtitle}</p>
          </div>
        </div>

        {!isAdmin ? (
          <Card className="shadow-elevated">
            <CardHeader><CardTitle>{copy.forbiddenTitle}</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>{copy.forbiddenBody}</p>
              <p>{copy.setupHint}</p>
            </CardContent>
          </Card>
        ) : customerId ? (
          <CustomerProfile copy={copy} customerId={customerId} />
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {sections.map(([key, label]) => (
                <Button key={key} type="button" size="sm" variant={section === key ? 'default' : 'outline'} onClick={() => setSection(key)}>
                  {label}
                </Button>
              ))}
            </div>
            {(section === 'overview' || section === 'reports') ? (
              <DateFilters copy={copy} from={from} to={to} onChange={({ from: nextFrom, to: nextTo }) => { setFrom(nextFrom); setTo(nextTo); }} />
            ) : null}
            {section === 'overview' ? <DebtOverview copy={copy} from={from} to={to} /> : null}
            {section === 'customers' ? <DebtCustomerList copy={copy} /> : null}
            {section === 'aging' ? <DebtAging copy={copy} /> : null}
            {section === 'reports' ? <DebtReports copy={copy} from={from} to={to} /> : null}
            {section === 'audit' ? <DebtAudit copy={copy} /> : null}
          </>
        )}
      </main>
    </div>
  );
};

export default AdminDebts;
