import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { bucketLabel, methodLabel, statusLabel, type DebtCopy } from '@/lib/debtCopy';
import {
  dateRange,
  formatEur,
  loadAging,
  loadAudit,
  loadDashboard,
  loadReport,
  searchCustomers,
  type DebtFilter,
  type DebtSort,
} from '@/lib/debt';
import { exportDebtExcel, exportDebtPdf } from '@/lib/debtExport';
import { CustomerForm } from '@/components/admin/debts/CustomerForm';

const PAGE_SIZE = 25;

function Money({ value, emphasize = false }: { value: number; emphasize?: boolean }) {
  return <span className={emphasize && value > 0 ? 'font-semibold text-destructive' : 'font-medium'}>{formatEur(value)}</span>;
}

export function DateFilters({
  copy,
  from,
  to,
  onChange,
}: {
  copy: DebtCopy;
  from: string;
  to: string;
  onChange: (next: { from: string; to: string }) => void;
}) {
  const presets = [
    ['today', copy.today],
    ['7', copy.last7],
    ['30', copy.last30],
    ['month', copy.thisMonth],
    ['year', copy.thisYear],
  ] as const;
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div className="flex flex-wrap gap-2">
        {presets.map(([key, label]) => (
          <Button key={key} type="button" size="sm" variant="outline" onClick={() => onChange(dateRange(key))}>
            {label}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-muted-foreground">
          {copy.from}
          <Input type="date" value={from} onChange={(event) => onChange({ from: event.target.value, to })} className="mt-1" />
        </label>
        <label className="text-xs text-muted-foreground">
          {copy.to}
          <Input type="date" value={to} onChange={(event) => onChange({ from, to: event.target.value })} className="mt-1" />
        </label>
      </div>
    </div>
  );
}

export function DebtOverview({ copy, from, to }: { copy: DebtCopy; from: string; to: string }) {
  const dashboard = useQuery({
    queryKey: ['debt', 'dashboard', from, to],
    queryFn: () => loadDashboard(from, to),
  });
  if (dashboard.isLoading) return <p className="text-sm text-muted-foreground">{copy.loading}</p>;
  if (dashboard.isError || !dashboard.data) return <p className="text-sm text-destructive">{copy.error}</p>;
  const data = dashboard.data;
  const cards = [
    [copy.outstanding, formatEur(data.outstanding)],
    [copy.customersWithDebt, String(data.customers_with_debt)],
    [copy.openInvoices, String(data.open_invoices)],
    [copy.paymentsReceived, formatEur(data.payments_received)],
    [copy.overdueDebt, formatEur(data.overdue)],
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map(([label, value]) => (
          <Card key={label} className="shadow-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">{label}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-semibold md:text-2xl">{value}</div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="text-base">{copy.recentActivity}</CardTitle>
        </CardHeader>
        <CardContent>
          {data.recent_audit.length === 0 ? (
            <p className="text-sm text-muted-foreground">{copy.emptyAudit}</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {data.recent_audit.map((row) => (
                <li key={row.id} className="flex flex-col gap-1 border-b pb-2 last:border-0 sm:flex-row sm:justify-between">
                  <span>{row.action.replace(/_/g, ' ')}</span>
                  <span className="text-muted-foreground">{new Date(row.created_at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function DebtCustomerList({ copy }: { copy: DebtCopy }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<DebtFilter>('active');
  const [sort, setSort] = useState<DebtSort>('debt');
  const [page, setPage] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const result = useQuery({
    queryKey: ['debt', 'customers', query, filter, sort, page],
    queryFn: () => searchCustomers(query, filter, sort, PAGE_SIZE, page * PAGE_SIZE),
  });
  const total = result.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filters: [DebtFilter, string][] = [
    ['active', copy.filterActive],
    ['debt', copy.filterDebt],
    ['overdue', copy.filterOverdue],
    ['settled', copy.filterSettled],
    ['archived', copy.filterArchived],
    ['all', copy.filterAll],
  ];
  const sorts: [DebtSort, string][] = [
    ['debt', copy.sortDebt],
    ['oldest', copy.sortOldest],
    ['name', copy.sortName],
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(0);
          }}
          placeholder={copy.searchPlaceholder}
          className="lg:max-w-md"
        />
        <Button type="button" onClick={() => setFormOpen(true)}>{copy.addCustomer}</Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {filters.map(([key, label]) => (
          <Button key={key} type="button" size="sm" variant={filter === key ? 'default' : 'outline'} onClick={() => { setFilter(key); setPage(0); }}>
            {label}
          </Button>
        ))}
        {sorts.map(([key, label]) => (
          <Button key={key} type="button" size="sm" variant={sort === key ? 'secondary' : 'ghost'} onClick={() => setSort(key)}>
            {label}
          </Button>
        ))}
      </div>
      {result.isLoading ? <p className="text-sm text-muted-foreground">{copy.loading}</p> : null}
      {result.isError ? <p className="text-sm text-destructive">{copy.error}</p> : null}
      {result.data && result.data.rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{total === 0 && query === '' && filter === 'active' ? copy.noCustomers : copy.noResults}</p>
      ) : null}
      {result.data && result.data.rows.length > 0 ? (
        <Card className="shadow-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{copy.customer}</TableHead>
                <TableHead>{copy.phoneColumn}</TableHead>
                <TableHead className="text-right">{copy.totalPurchases}</TableHead>
                <TableHead className="text-right">{copy.totalPaid}</TableHead>
                <TableHead className="text-right">{copy.outstandingDebt}</TableHead>
                <TableHead>{copy.oldestOverdue}</TableHead>
                <TableHead>{copy.actions}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.data.rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <div className="font-medium">{row.full_name}</div>
                    <div className="text-xs text-muted-foreground">
                      {row.customer_code}
                      {row.company_name ? ` · ${row.company_name}` : ''}
                      {row.archived_at ? ` · ${copy.archived}` : ''}
                    </div>
                  </TableCell>
                  <TableCell>{row.phone}</TableCell>
                  <TableCell className="text-right">{formatEur(row.total_purchases)}</TableCell>
                  <TableCell className="text-right">{formatEur(row.total_paid)}</TableCell>
                  <TableCell className="text-right"><Money value={row.outstanding} emphasize /></TableCell>
                  <TableCell>{row.oldest_overdue || '—'}</TableCell>
                  <TableCell>
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/admin/debts/customers/${row.id}`}>{copy.view}</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : null}
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{copy.page} {page + 1} {copy.of} {pages}</span>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>{copy.previous}</Button>
          <Button type="button" size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage((value) => value + 1)}>{copy.next}</Button>
        </div>
      </div>
      <CustomerForm copy={copy} open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}

export function DebtAging({ copy }: { copy: DebtCopy }) {
  const [bucket, setBucket] = useState<string | null>(null);
  const aging = useQuery({
    queryKey: ['debt', 'aging', bucket],
    queryFn: () => loadAging(bucket),
  });
  if (aging.isLoading) return <p className="text-sm text-muted-foreground">{copy.loading}</p>;
  if (aging.isError || !aging.data) return <p className="text-sm text-destructive">{copy.error}</p>;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{copy.asOf} {aging.data.as_of}</p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
        <button type="button" onClick={() => setBucket(null)} className="text-left">
          <Card className={bucket === null ? 'border-primary shadow-card' : 'shadow-card'}>
            <CardHeader className="pb-2"><CardTitle className="text-sm">{copy.filterAll}</CardTitle></CardHeader>
            <CardContent className="text-xs text-muted-foreground">{copy.customers}</CardContent>
          </Card>
        </button>
        {aging.data.buckets.map((item) => (
          <button key={item.key} type="button" onClick={() => setBucket(item.key)} className="text-left">
            <Card className={bucket === item.key ? 'border-primary shadow-card' : 'shadow-card'}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{bucketLabel(copy, item.key)}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-lg font-semibold">{formatEur(item.amount)}</div>
                <p className="text-xs text-muted-foreground">{item.customers} {copy.customersAffected} · {item.invoices} {copy.invoicesAffected}</p>
              </CardContent>
            </Card>
          </button>
        ))}
      </div>
      {aging.data.customers.length === 0 ? <p className="text-sm text-muted-foreground">{copy.noResults}</p> : (
        <Card className="shadow-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{copy.customer}</TableHead>
                <TableHead>{copy.phoneColumn}</TableHead>
                <TableHead>{copy.status}</TableHead>
                <TableHead>{copy.oldestOverdue}</TableHead>
                <TableHead className="text-right">{copy.outstandingDebt}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {aging.data.customers.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <div className="font-medium">{row.full_name}</div>
                    <div className="text-xs text-muted-foreground">{row.customer_code}{row.company_name ? ` · ${row.company_name}` : ''}</div>
                  </TableCell>
                  <TableCell>{row.phone}</TableCell>
                  <TableCell><Badge variant={row.bucket === 'current' ? 'secondary' : 'destructive'}>{bucketLabel(copy, row.bucket)}</Badge></TableCell>
                  <TableCell>{row.oldest_overdue || '—'}</TableCell>
                  <TableCell className="text-right"><Money value={row.outstanding} emphasize /></TableCell>
                  <TableCell>
                    <Button asChild size="sm" variant="outline"><Link to={`/admin/debts/customers/${row.id}`}>{copy.view}</Link></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}

export function DebtReports({ copy, from, to }: { copy: DebtCopy; from: string; to: string }) {
  const report = useQuery({
    queryKey: ['debt', 'report', from, to],
    queryFn: () => loadReport(from, to),
  });
  if (report.isLoading) return <p className="text-sm text-muted-foreground">{copy.loading}</p>;
  if (report.isError || !report.data) return <p className="text-sm text-destructive">{copy.error}</p>;
  const data = report.data;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => exportDebtExcel(data, copy)}>{copy.exportExcel}</Button>
        <Button type="button" variant="outline" onClick={() => exportDebtPdf(data, copy)}>{copy.exportPdf}</Button>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          [copy.outstanding, formatEur(data.total_outstanding)],
          [copy.paymentsReceived, formatEur(data.payments_received)],
          [copy.purchasesInRange, formatEur(data.purchases_on_credit)],
          [copy.openInvoices, String(data.open_invoices)],
          [copy.overdueDebt, formatEur(data.overdue)],
        ].map(([label, value]) => (
          <Card key={label} className="shadow-card">
            <CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">{label}</CardTitle></CardHeader>
            <CardContent className="text-lg font-semibold">{value}</CardContent>
          </Card>
        ))}
      </div>
      <ReportTable title={copy.highestDebts} headers={[copy.customer, copy.phone, copy.outstandingDebt]} rows={data.highest_debts.map((row) => [row.full_name, row.phone, formatEur(row.outstanding)])} empty={copy.noResults} />
      <ReportTable title={copy.settledCustomers} headers={[copy.customer, copy.phone, copy.totalPaid]} rows={data.settled_customers.map((row) => [row.full_name, row.phone, formatEur(row.total_paid)])} empty={copy.noResults} />
      <ReportTable title={copy.paymentHistory} headers={[copy.date, copy.customer, copy.amount, copy.method]} rows={data.payments.map((row) => [row.payment_date, row.full_name, formatEur(row.amount), methodLabel(copy, row.payment_method)])} empty={copy.noPayments} />
      <ReportTable title={copy.monthly} headers={[copy.month, copy.purchases, copy.payments, copy.balanceAfter]} rows={data.monthly.map((row) => [row.month, formatEur(row.purchases), formatEur(row.payments), formatEur(row.outstanding_after)])} empty={copy.noResults} />
    </div>
  );
}

function ReportTable({ title, headers, rows, empty }: { title: string; headers: string[]; rows: string[][]; empty: string }) {
  return (
    <Card className="shadow-card">
      <CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader>
      <CardContent>
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : (
          <Table>
            <TableHeader>
              <TableRow>{headers.map((header) => <TableHead key={header}>{header}</TableHead>)}</TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={`${title}-${index}`}>
                  {row.map((cell, cellIndex) => <TableCell key={cellIndex}>{cell}</TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export function DebtAudit({ copy }: { copy: DebtCopy }) {
  const [page, setPage] = useState(0);
  const audit = useQuery({
    queryKey: ['debt', 'audit', page],
    queryFn: () => loadAudit(50, page * 50),
  });
  if (audit.isLoading) return <p className="text-sm text-muted-foreground">{copy.loading}</p>;
  if (audit.isError || !audit.data) return <p className="text-sm text-destructive">{copy.error}</p>;
  const pages = Math.max(1, Math.ceil(audit.data.total / 50));
  return (
    <div className="space-y-4">
      {audit.data.rows.length === 0 ? <p className="text-sm text-muted-foreground">{copy.emptyAudit}</p> : (
        <Card className="shadow-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{copy.date}</TableHead>
                <TableHead>{copy.actions}</TableHead>
                <TableHead>{copy.description}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {audit.data.rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{new Date(row.created_at).toLocaleString()}</TableCell>
                  <TableCell>{row.action.replace(/_/g, ' ')}</TableCell>
                  <TableCell className="max-w-md truncate text-muted-foreground">{JSON.stringify(row.details)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{copy.page} {page + 1} {copy.of} {pages}</span>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>{copy.previous}</Button>
          <Button type="button" size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage((value) => value + 1)}>{copy.next}</Button>
        </div>
      </div>
    </div>
  );
}

export function StatusBadge({ copy, status }: { copy: DebtCopy; status: string }) {
  const variant = status === 'overdue' ? 'destructive' : status === 'paid' ? 'secondary' : 'outline';
  return <Badge variant={variant}>{statusLabel(copy, status)}</Badge>;
}
