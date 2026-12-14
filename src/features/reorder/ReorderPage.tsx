import { RefreshCw } from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useOutletInventoryQuery, useOutletReordersQuery } from '@/hooks/useAdminQueries';
import { useOutletContextStore } from '@/stores/outletContextStore';

export function ReorderPage() {
  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedOutletId = useOutletContextStore((s) => s.selectedOutletId);
  const selectedOutletName = useOutletContextStore((s) => s.selectedOutletName);

  const { data: reorders = [], isLoading } = useOutletReordersQuery(selectedOutletId);
  const { data: inventory = [] } = useOutletInventoryQuery(selectedOutletId);

  const itemById = new Map(inventory.map((i) => [i.id, i]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reorder Management"
        description={`Replenishment requests triggered from low-stock inventory at ${selectedOutletName ?? 'active outlet'}.`}
        actions={selectedBrandId ? <BrandBadge brandId={selectedBrandId} /> : undefined}
      />

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-6">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : reorders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={RefreshCw}
                title="No pending reorder requests"
                description="Trigger stock reorders directly from low-stock warnings inside Inventory Management."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ingredient</TableHead>
                  <TableHead>Requested Qty</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead className="text-right">Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reorders.map((row) => {
                  const inv = itemById.get(row.inventory_item_id);
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium">
                        {inv?.name ?? row.inventory_item_id}
                      </TableCell>
                      <TableCell>
                        {row.requested_qty} {inv?.unit ?? ''}
                      </TableCell>
                      <TableCell>
                        <Badge variant={row.status === 'received' ? 'success' : 'warning'} dot>
                          {row.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {row.notes || '—'}
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">
                        {new Date(row.created_at).toLocaleString('en-IN')}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
