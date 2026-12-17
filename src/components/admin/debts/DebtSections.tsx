import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { CustomerForm } from '@/components/admin/debts/CustomerForm';
import type { DebtCopy } from '@/lib/debtCopy';
import { formatEur, loadDashboard, searchCustomers } from '@/lib/debt';

const PAGE_SIZE = 50;

export function DebtCustomerList({ copy }: { copy: DebtCopy }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const totals = useQuery({
    queryKey: ['debt', 'dashboard', 'simple'],
    queryFn: () => loadDashboard('2000-01-01', '2099-12-31'),
  });
  const result = useQuery({
    queryKey: ['debt', 'customers', query, page],
    queryFn: () => searchCustomers(query, 'active', 'debt', PAGE_SIZE, page * PAGE_SIZE),
  });
  const total = result.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <Card className="shadow-card">
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">{copy.totalStillOwed}</p>
          <p className="mt-1 text-3xl font-semibold">
            {totals.data ? formatEur(totals.data.outstanding) : copy.loading}
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          value={query}
          aria-label={copy.searchPlaceholder}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(0);
          }}
          placeholder={copy.searchPlaceholder}
        />
        <Button type="button" onClick={() => setFormOpen(true)}>{copy.addCustomer}</Button>
      </div>

      {result.isLoading ? <p className="text-sm text-muted-foreground">{copy.loading}</p> : null}
      {result.isError || totals.isError ? <p className="text-sm text-destructive">{copy.error}</p> : null}
      {result.data && result.data.rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{query === '' ? copy.noCustomers : copy.noResults}</p>
      ) : null}

      <div className="space-y-2">
        {result.data?.rows.map((row) => (
          <Link
            key={row.id}
            to={`/admin/debts/customers/${row.id}`}
            className="flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 shadow-card transition-colors hover:bg-accent"
          >
            <span>
              <span className="block font-medium">{row.full_name}</span>
              {row.company_name ? <span className="block text-sm text-muted-foreground">{row.company_name}</span> : null}
              <span className="block text-sm text-muted-foreground">{row.phone}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className={row.outstanding > 0 ? 'block font-semibold text-destructive' : row.outstanding < 0 ? 'block font-semibold text-green-700' : 'block text-muted-foreground'}>
                {formatEur(row.outstanding)}
              </span>
              {row.outstanding < 0 ? <span className="block text-xs text-muted-foreground">{copy.advance}</span> : null}
            </span>
          </Link>
        ))}
      </div>

      {pages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{copy.page} {page + 1} {copy.of} {pages}</span>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>{copy.previous}</Button>
            <Button type="button" size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage((value) => value + 1)}>{copy.next}</Button>
          </div>
        </div>
      ) : null}

      <CustomerForm copy={copy} open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}
