import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Boxes, Plus, RefreshCw, Search } from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useInventoryMutations } from '@/hooks/useAdminMutations';
import { type AdminInventoryItem, useOutletInventoryQuery } from '@/hooks/useAdminQueries';
import { inventoryItemFormSchema } from '@/schemas/adminSchemas';
import { useAuthStore } from '@/stores/authStore';
import { useOutletContextStore } from '@/stores/outletContextStore';

export function InventoryPage() {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedOutletId = useOutletContextStore((s) => s.selectedOutletId);
  const selectedOutletName = useOutletContextStore((s) => s.selectedOutletName);

  const {
    data: items = [],
    isLoading,
    error,
    refetch,
  } = useOutletInventoryQuery(selectedOutletId);
  const { createInventoryItem, updateStock, createReorder } =
    useInventoryMutations(selectedOutletId);

  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('kg');
  const [currentQty, setCurrentQty] = useState('25');
  const [reorderThreshold, setReorderThreshold] = useState('5');
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (i) => !q || i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q)
    );
  }, [items, search]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = inventoryItemFormSchema.safeParse({
      sku,
      name,
      unit,
      currentQty,
      reorderThreshold,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid stock record.');
      return;
    }
    setFormError(null);
    await createInventoryItem.mutateAsync(parsed.data);
    setAddOpen(false);
    setSku('');
    setName('');
  };

  const handleAdjustStock = (item: AdminInventoryItem, delta: number) => {
    const nextQty = Math.max(0, Number(item.current_qty) + delta);
    void updateStock.mutateAsync({
      itemId: item.id,
      currentQty: nextQty,
      restocked: delta > 0,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory Management"
        description={`Outlet-isolated kitchen stock tracking for ${selectedOutletName ?? 'active outlet'}.`}
        actions={
          <div className="flex items-center gap-2">
            {selectedBrandId && <BrandBadge brandId={selectedBrandId} />}
            <Button
              type="button"
              size="sm"
              onClick={() => setAddOpen(true)}
              disabled={isMock || !selectedOutletId}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Ingredient
            </Button>
          </div>
        }
      />

      {!selectedOutletId && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs text-muted-foreground">
          Select an outlet workspace from Brand Selection or Topbar to manage outlet-specific inventory.
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          <span>{error instanceof Error ? error.message : 'Unable to load outlet inventory.'}</span>
          <Button type="button" size="xs" variant="outline" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      )}

      <Card>
        <CardContent className="pt-6">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ingredients by SKU or name..."
            leadingIcon={<Search className="h-4 w-4" />}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-6">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Boxes}
                title="No inventory items recorded"
                description="Stock records added here apply exclusively to this outlet and never alter sibling outlets."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ingredient</TableHead>
                  <TableHead>In Stock</TableHead>
                  <TableHead>Reorder Threshold</TableHead>
                  <TableHead>Health</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((item) => {
                  const isLow = Number(item.current_qty) <= Number(item.reorder_threshold);
                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <p className="font-medium text-foreground">{item.name}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">{item.sku}</p>
                      </TableCell>
                      <TableCell className="font-semibold">
                        {item.current_qty} {item.unit}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {item.reorder_threshold} {item.unit}
                      </TableCell>
                      <TableCell>
                        <Badge variant={isLow ? 'warning' : 'success'} dot>
                          {isLow ? 'Low Stock' : 'Healthy'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() => handleAdjustStock(item, -1)}
                          >
                            -1
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() => handleAdjustStock(item, 5)}
                          >
                            +5 Restock
                          </Button>
                          {isLow && (
                            <Button
                              type="button"
                              size="xs"
                              variant="secondary"
                              onClick={() =>
                                void createReorder.mutateAsync({
                                  inventoryItemId: item.id,
                                  requestedQty: Math.max(10, Number(item.reorder_threshold) * 2),
                                  notes: 'Triggered from low-stock alert',
                                })
                              }
                            >
                              <RefreshCw className="h-3 w-3" />
                              Reorder
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {filtered.some((i) => Number(i.current_qty) <= Number(i.reorder_threshold)) && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          Low stock alerts detected at this outlet. Reorders are tracked in Reorder Management.
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Outlet Inventory Item</DialogTitle>
            <DialogDescription>Scoped strictly to {selectedOutletName ?? 'active outlet'}.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleAdd(e)} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Ingredient Name" htmlFor="inv-name" required>
                <Input id="inv-name" value={name} onChange={(e) => setName(e.target.value)} />
              </FormField>
              <FormField label="SKU" htmlFor="inv-sku" required>
                <Input id="inv-sku" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="ING-BASMATI" />
              </FormField>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <FormField label="Current Qty" htmlFor="inv-qty">
                <Input id="inv-qty" type="number" min={0} value={currentQty} onChange={(e) => setCurrentQty(e.target.value)} />
              </FormField>
              <FormField label="Unit" htmlFor="inv-unit">
                <Input id="inv-unit" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="kg" />
              </FormField>
              <FormField label="Alert Threshold" htmlFor="inv-thresh">
                <Input id="inv-thresh" type="number" min={0} value={reorderThreshold} onChange={(e) => setReorderThreshold(e.target.value)} />
              </FormField>
            </div>
            {formError && <p className="text-xs text-destructive">{formError}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={createInventoryItem.isPending}>
                Save Item
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
