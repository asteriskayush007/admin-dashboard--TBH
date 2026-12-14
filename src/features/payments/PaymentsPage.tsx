import { useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, RotateCcw, ShieldCheck, XCircle } from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAdminPaymentsQuery } from '@/hooks/useAdminQueries';
import { useOutletContextStore } from '@/stores/outletContextStore';

function formatInrPaise(paise: number): string {
  return `₹${Math.round(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
}

export function PaymentsPage() {
  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedOutletId = useOutletContextStore((s) => s.selectedOutletId);

  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'failed' | 'pending'>('all');
  const { data, isLoading, error } = useAdminPaymentsQuery(selectedBrandId, selectedOutletId);

  const transactions = useMemo(() => {
    const list = data?.transactions ?? [];
    if (statusFilter === 'all') return list;
    return list.filter((tx) => tx.status === statusFilter);
  }, [data, statusFilter]);

  const paidCount = (data?.transactions ?? []).filter((t) => t.status === 'paid').length;
  const failedCount = (data?.transactions ?? []).filter((t) => t.status === 'failed').length;
  const paidVolumePaise = (data?.transactions ?? [])
    .filter((t) => t.status === 'paid')
    .reduce((sum, t) => sum + Number(t.amount_paise || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Overview"
        description="Server-verified payment transactions, failed attempts, refunds, and public gateway metadata (zero secret exposure)."
        actions={selectedBrandId ? <BrandBadge brandId={selectedBrandId} /> : undefined}
      />

      {error && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {error instanceof Error ? error.message : 'Unable to load payment records.'}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Verified Volume" value={formatInrPaise(paidVolumePaise)} helper="Total paid volume" icon={CreditCard} />
        <StatCard title="Successful" value={String(paidCount)} helper="Signature-verified payments" icon={CheckCircle2} />
        <StatCard title="Failed" value={String(failedCount)} helper="Declined or signature errors" icon={XCircle} />
        <StatCard
          title="Refund Records"
          value={String((data?.refunds ?? []).length)}
          helper="Processed & queued refunds"
          icon={RotateCcw}
        />
      </section>

      {/* Safe Public Gateway Configuration Metadata */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle>Brand Gateway Configurations</CardTitle>
              <CardDescription>
                Displays public Razorpay Key IDs & accepted rails only. Webhook secrets & key secrets stay strictly server-side.
              </CardDescription>
            </div>
            <Badge variant="success" dot>
              <ShieldCheck className="mr-1 h-3 w-3" />
              Secrets Redacted
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {(data?.configs ?? []).length === 0 ? (
            <p className="text-xs text-muted-foreground">No gateway configs loaded yet.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {data?.configs.map((cfg) => (
                <div key={cfg.id} className="rounded-xl border border-border bg-subtle/40 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold uppercase">{cfg.provider}</span>
                    <Badge variant={cfg.is_live_mode ? 'success' : 'warning'}>
                      {cfg.is_live_mode ? 'Live Mode' : 'Test Mode'}
                    </Badge>
                  </div>
                  <p className="mt-1 font-mono text-muted-foreground">
                    Public Key: {cfg.public_key_id || 'env default'}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    UPI: {cfg.upi_enabled ? 'On' : 'Off'} • Card: {cfg.card_enabled ? 'On' : 'Off'} • COD:{' '}
                    {cfg.cod_enabled ? 'On' : 'Off'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Transactions Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Transactions</CardTitle>
            <CardDescription>Payment gateway verifications and failure logs.</CardDescription>
          </div>
          <div className="w-44">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            >
              <option value="all">All Statuses</option>
              <option value="paid">Successful</option>
              <option value="failed">Failed</option>
              <option value="pending">Pending</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-6">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : transactions.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={CreditCard}
                title="No transactions found"
                description="Successful and failed checkout attempts appear here after processing."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Provider Order / Payment</TableHead>
                  <TableHead>Rail</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Signature</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="font-mono text-xs">
                      <p>{tx.provider_payment_id || tx.id}</p>
                      <p className="text-[11px] text-muted-foreground">{tx.provider_order_id || '—'}</p>
                    </TableCell>
                    <TableCell className="uppercase text-xs">{tx.provider}</TableCell>
                    <TableCell className="text-right font-mono font-semibold">
                      {formatInrPaise(tx.amount_paise)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={tx.signature_verified ? 'success' : 'secondary'}>
                        {tx.signature_verified ? 'Verified' : 'Unverified'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          tx.status === 'paid'
                            ? 'success'
                            : tx.status === 'failed'
                            ? 'destructive'
                            : 'warning'
                        }
                        dot
                      >
                        {tx.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">
                      {new Date(tx.created_at).toLocaleString('en-IN')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Refund Statuses */}
      {(data?.refunds ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Refunds</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order ID</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.refunds.map((ref) => (
                  <TableRow key={ref.id}>
                    <TableCell className="font-mono text-xs">{ref.order_id}</TableCell>
                    <TableCell className="text-xs">{ref.reason}</TableCell>
                    <TableCell className="text-right font-mono">{formatInrPaise(ref.amount_paise)}</TableCell>
                    <TableCell>
                      <Badge variant={ref.status === 'succeeded' ? 'success' : 'warning'}>{ref.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
