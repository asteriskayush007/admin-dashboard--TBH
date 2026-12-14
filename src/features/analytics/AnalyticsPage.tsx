import { useState } from 'react';
import { BarChart3, Building2, IndianRupee, Receipt, ShoppingBag } from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { MiniBarChart } from '@/components/common/MiniBarChart';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useSalesReportQuery } from '@/hooks/useAdminQueries';
import { useOutletContextStore } from '@/stores/outletContextStore';

function formatInrPaise(paise: number): string {
  return `₹${Math.round(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
}

export function AnalyticsPage() {
  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedOutletId = useOutletContextStore((s) => s.selectedOutletId);

  const [scopeAllBrands, setScopeAllBrands] = useState(false);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const effectiveBrand = scopeAllBrands ? null : selectedBrandId;
  const effectiveOutlet = scopeAllBrands ? null : selectedOutletId;

  const { data, isLoading, error } = useSalesReportQuery(effectiveBrand, effectiveOutlet, {
    from: fromDate || undefined,
    to: toDate || undefined,
  });

  const summary = data?.summary;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Sales by brand, sales by outlet, and date-wise revenue reports computed directly from backend orders."
        actions={
          <div className="flex items-center gap-2">
            {selectedBrandId && !scopeAllBrands && <BrandBadge brandId={selectedBrandId} />}
            <Button
              type="button"
              size="sm"
              variant={scopeAllBrands ? 'default' : 'outline'}
              onClick={() => setScopeAllBrands((v) => !v)}
            >
              {scopeAllBrands ? 'Viewing All Authorized Brands' : 'Compare All Authorized Brands'}
            </Button>
          </div>
        }
      />

      {error && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {error instanceof Error ? error.message : 'Unable to generate sales report.'}
        </div>
      )}

      <Card>
        <CardContent className="grid gap-3 pt-6 sm:grid-cols-2">
          <FormField label="From Date" htmlFor="rep-from">
            <Input
              id="rep-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </FormField>
          <FormField label="To Date" htmlFor="rep-to">
            <Input
              id="rep-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </FormField>
        </CardContent>
      </Card>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Gross Revenue"
          value={formatInrPaise(summary?.totalRevenuePaise ?? 0)}
          helper="Non-cancelled orders total"
          icon={IndianRupee}
        />
        <StatCard
          title="Total Orders"
          value={String(summary?.totalOrders ?? 0)}
          helper="Matching selected scope & dates"
          icon={ShoppingBag}
        />
        <StatCard
          title="Paid Orders"
          value={String(summary?.paidOrders ?? 0)}
          helper="Verified online or paid COD"
          icon={BarChart3}
        />
        <StatCard
          title="Average Order Value"
          value={formatInrPaise(summary?.averageOrderValuePaise ?? 0)}
          helper="Revenue / active order count"
          icon={Receipt}
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Sales by Brand</CardTitle>
            <CardDescription>Revenue grouped by permitted brand.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {(data?.byBrand ?? []).length === 0 && !isLoading ? (
              <div className="p-6">
                <EmptyState icon={BarChart3} title="No brand sales yet" description="Orders in this date range will appear here." />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Brand</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.byBrand ?? []).map((row) => (
                    <TableRow key={row.brandId}>
                      <TableCell className="font-medium">{row.brandName}</TableCell>
                      <TableCell className="text-right">{row.ordersCount}</TableCell>
                      <TableCell className="text-right font-mono font-semibold">
                        {formatInrPaise(row.revenuePaise)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sales by Outlet</CardTitle>
            <CardDescription>Outlet-isolated revenue breakdown.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {(data?.byOutlet ?? []).length === 0 && !isLoading ? (
              <div className="p-6">
                <EmptyState icon={Building2} title="No outlet sales yet" description="Orders placed against active outlets appear here." />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Outlet</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.byOutlet ?? []).map((row) => (
                    <TableRow key={row.outletId}>
                      <TableCell className="font-medium">{row.outletName}</TableCell>
                      <TableCell className="text-right">{row.ordersCount}</TableCell>
                      <TableCell className="text-right font-mono font-semibold">
                        {formatInrPaise(row.revenuePaise)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Date-Wise Revenue Trend</CardTitle>
        </CardHeader>
        <CardContent>
          {(data?.byDate ?? []).length === 0 ? (
            <p className="text-xs text-muted-foreground">No dated order records in range.</p>
          ) : (
            <MiniBarChart
              data={(data?.byDate ?? []).map((d) => ({
                id: d.date,
                label: d.date,
                secondaryLabel: `${d.ordersCount} order(s)`,
                value: Math.round(d.revenuePaise / 100),
              }))}
              formatValue={(v: number) => `₹${v.toLocaleString('en-IN')}`}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
