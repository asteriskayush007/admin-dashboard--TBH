import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Ban,
  Building2,
  CheckCircle2,
  Cpu,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import { Select } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/cn';
import {
  useAdminCategoriesQuery,
  useAdminProductsQuery,
  useOutletAvailabilityQuery,
  useSoldOutHistoryQuery,
} from '@/hooks/useAdminQueries';
import { useInventoryMutations } from '@/hooks/useAdminMutations';
import { useWorkspaceDirectory } from '@/hooks/useWorkspaceDirectory';
import { isCentralApiConfigured } from '@/lib/apiClient';
import { MOCK_CATALOG_ITEMS } from '@/services/inventory/mockCatalogAvailability';
import { useAuthStore } from '@/stores/authStore';
import { useOutletAvailabilityStore } from '@/stores/outletAvailabilityStore';
import { useOutletContextStore } from '@/stores/outletContextStore';
import { usePwaStore } from '@/stores/pwaStore';
import { toast } from '@/stores/toastStore';
import type {
  AutoStockPlaceholderStatus,
  CatalogAvailabilityItem,
  ManualStockStatus,
} from '@/types/inventory';

const AUTO_PLACEHOLDER_META: Record<
  AutoStockPlaceholderStatus,
  { label: string; variant: 'outline' | 'info' | 'warning' }
> = {
  threshold_healthy: { label: 'Auto Placeholder: Healthy', variant: 'info' },
  threshold_warning: { label: 'Auto Placeholder: Watch', variant: 'warning' },
  auto_sync_pending: { label: 'POS Auto-Sync Pending', variant: 'outline' },
};

const PRESET_SOLDOUT_REASONS = [
  'Ingredient batch depleted at this outlet',
  'Prep station temporarily held',
  'Evening demand cap reached',
  'Manual outlet operator override',
];

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function SoldOutPage() {
  const isOnline = usePwaStore((s) => s.isOnline);
  const user = useAuthStore((s) => s.session?.user);
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedOutletId = useOutletContextStore((s) => s.selectedOutletId);
  const selectedBrandName = useOutletContextStore((s) => s.selectedBrandName);
  const selectedOutletName = useOutletContextStore((s) => s.selectedOutletName);
  const switchOutlet = useOutletContextStore((s) => s.switchOutlet);

  const isLiveServer = isCentralApiConfigured() && !isMock;
  const isLiveBackend = isLiveServer && Boolean(selectedOutletId);

  const { outlets: directoryOutlets } = useWorkspaceDirectory();
  const brandOutlets = useMemo(
    () =>
      directoryOutlets.filter(
        (entry) => entry.brand.id === selectedBrandId && entry.hasAccess
      ),
    [directoryOutlets, selectedBrandId]
  );

  const {
    data: liveCategories = [],
    error: categoriesError,
    refetch: refetchCategories,
  } = useAdminCategoriesQuery(selectedBrandId);
  const {
    data: liveProducts = [],
    isLoading: productsLoading,
    error: productsError,
    refetch: refetchProducts,
  } = useAdminProductsQuery(selectedBrandId);
  const {
    data: liveAvailabilityData,
    error: availabilityError,
    refetch: refetchAvailability,
  } = useOutletAvailabilityQuery(selectedOutletId);
  const { data: soldOutHistory = [] } = useSoldOutHistoryQuery(selectedOutletId);
  const { toggleSoldOut } = useInventoryMutations(selectedOutletId);

  const recordsByOutletItem = useOutletAvailabilityStore(
    (s) => s.recordsByOutletItem
  );
  const getItemState = useOutletAvailabilityStore((s) => s.getItemState);
  const toggleAvailability = useOutletAvailabilityStore(
    (s) => s.toggleAvailability
  );
  const setManualStockStatus = useOutletAvailabilityStore(
    (s) => s.setManualStockStatus
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<
    'all' | 'available' | 'sold_out' | 'low_stock'
  >('all');

  const [pendingSoldOutItem, setPendingSoldOutItem] =
    useState<CatalogAvailabilityItem | null>(null);
  const [soldOutReason, setSoldOutReason] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'availability'>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const actorName = user?.fullName ?? 'Admin Operator';

  useEffect(() => {
    setPendingSoldOutItem(null);
    setSoldOutReason('');
    setSearchQuery('');
    setCategoryFilter('all');
    setStockFilter('all');
  }, [selectedBrandId, selectedOutletId]);

  useEffect(() => {
    if (isLiveServer && !selectedOutletId && brandOutlets.length > 0) {
      const first = brandOutlets[0];
      switchOutlet({
        brandId: first.brand.id,
        brandName: first.brand.name,
        outletId: first.outlet.id,
        outletName: first.outlet.name,
      });
    }
  }, [isLiveServer, selectedOutletId, brandOutlets, switchOutlet]);

  const toggleSort = (field: 'name' | 'availability') => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const brandItems = useMemo<CatalogAvailabilityItem[]>(() => {
    if (!selectedBrandId) return [];
    if (isLiveServer) {
      const catNames = new Map(liveCategories.map((c) => [c.id, c.name]));
      return liveProducts
        .filter((p) => !p.is_archived)
        .map((p) => {
          const defaultVariant =
            p.variants.find((v) => v.is_default) ?? p.variants[0];
          return {
            id: p.id,
            sku: p.sku,
            name: p.name,
            category: catNames.get(p.category_id) ?? 'Menu',
            price: Math.round((defaultVariant?.price_paise ?? 0) / 100),
            isVeg: p.is_veg,
            supportedBrands: [selectedBrandId],
            autoStockPlaceholder: 'threshold_healthy' as AutoStockPlaceholderStatus,
            autoStockThresholdHint: 'Live Outlet Availability',
            isMockData: false,
          };
        });
    }
    return MOCK_CATALOG_ITEMS.filter((item) =>
      item.supportedBrands.includes(selectedBrandId)
    );
  }, [selectedBrandId, isLiveServer, liveProducts, liveCategories]);

  const categories = useMemo(
    () => Array.from(new Set(brandItems.map((i) => i.category))),
    [brandItems]
  );

  const scopeKey = selectedOutletId ?? selectedBrandId ?? 'default';

  const enrichedRows = useMemo(() => {
    void recordsByOutletItem;
    const liveMap = new Map(
      (liveAvailabilityData?.availability ?? []).map((a) => [a.product_id, a])
    );
    return brandItems.map((item) => {
      if (isLiveServer) {
        const av = isLiveBackend ? liveMap.get(item.id) : undefined;
        return {
          item,
          state: {
            outletId: selectedOutletId ?? scopeKey,
            itemId: item.id,
            isAvailable: av ? av.is_available && av.manual_status !== 'sold_out' : true,
            manualStatus: av ? av.manual_status : ('in_stock' as ManualStockStatus),
            autoPlaceholder: 'threshold_healthy' as AutoStockPlaceholderStatus,
            reason:
              av?.reason ||
              (selectedOutletId
                ? 'Available at selected outlet'
                : 'Select an outlet above to manage Sold Out state'),
            updatedAt: av?.updated_at ?? new Date().toISOString(),
            updatedBy: selectedOutletId ? 'Server' : 'Menu Catalog',
          },
        };
      }
      return {
        item,
        state: getItemState(scopeKey, item.id),
      };
    });
  }, [
    brandItems,
    scopeKey,
    recordsByOutletItem,
    getItemState,
    isLiveServer,
    isLiveBackend,
    liveAvailabilityData,
    selectedOutletId,
  ]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedRows.filter(({ item, state }) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (stockFilter === 'available' && !state.isAvailable) return false;
      if (stockFilter === 'sold_out' && state.isAvailable) return false;
      if (stockFilter === 'low_stock' && state.manualStatus !== 'low_stock') {
        return false;
      }
      if (!q) return true;

      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        state.reason.toLowerCase().includes(q)
      );
    }).sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'availability') {
        return (Number(a.state.isAvailable) - Number(b.state.isAvailable)) * mul;
      }
      return a.item.name.localeCompare(b.item.name) * mul;
    });
  }, [enrichedRows, searchQuery, categoryFilter, stockFilter, sortBy, sortDir]);

  const counts = useMemo(() => {
    const total = enrichedRows.length;
    const soldOut = enrichedRows.filter((r) => !r.state.isAvailable).length;
    const lowStock = enrichedRows.filter(
      (r) => r.state.manualStatus === 'low_stock'
    ).length;
    return {
      total,
      available: total - soldOut,
      soldOut,
      lowStock,
    };
  }, [enrichedRows]);

  const handleToggleClick = async (
    item: CatalogAvailabilityItem,
    currentlyAvailable: boolean
  ) => {
    if (!isOnline || !navigator.onLine) {
      toast.error(
        'Offline Security Guard',
        'Sold-out mutations require an active internet connection.'
      );
      return;
    }

    if (currentlyAvailable) {
      setPendingSoldOutItem(item);
      setSoldOutReason(PRESET_SOLDOUT_REASONS[0]);
      return;
    }

    if (isLiveBackend) {
      await toggleSoldOut.mutateAsync({
        productId: item.id,
        isAvailable: true,
        manualStatus: 'in_stock',
        reason: 'Marked back in stock for this outlet',
      });
      return;
    }

    toggleAvailability({
      outletId: scopeKey,
      itemId: item.id,
      reason: 'Marked back in stock for this scope',
      actor: actorName,
    });
    toast.success(
      'Marked Available',
      `${item.name} is now available for ${selectedOutletName ?? selectedBrandName ?? scopeKey}.`
    );
  };

  const handleConfirmSoldOut = async () => {
    if (!isOnline || !navigator.onLine) {
      toast.error(
        'Offline Security Guard',
        'Sold-out mutations require an active internet connection.'
      );
      return;
    }

    if (!pendingSoldOutItem) return;
    const reasonText = soldOutReason.trim() || PRESET_SOLDOUT_REASONS[0];

    if (isLiveBackend) {
      await toggleSoldOut.mutateAsync({
        productId: pendingSoldOutItem.id,
        isAvailable: false,
        manualStatus: 'sold_out',
        reason: reasonText,
      });
      setPendingSoldOutItem(null);
      setSoldOutReason('');
      return;
    }

    toggleAvailability({
      outletId: scopeKey,
      itemId: pendingSoldOutItem.id,
      reason: reasonText,
      actor: actorName,
    });

    toast.warning(
      'Marked Sold Out (Scoped)',
      `${pendingSoldOutItem.name} is sold out ONLY for ${selectedOutletName ?? selectedBrandName ?? scopeKey}. Other scopes remain unaffected.`
    );
    setPendingSoldOutItem(null);
    setSoldOutReason('');
  };

  const handleManualStatusChange = async (
    item: CatalogAvailabilityItem,
    manualStatus: ManualStockStatus
  ) => {
    if (!isOnline || !navigator.onLine) {
      toast.error(
        'Offline Security Guard',
        'Stock status updates are disabled while offline.'
      );
      return;
    }

    if (isLiveBackend) {
      await toggleSoldOut.mutateAsync({
        productId: item.id,
        isAvailable: manualStatus !== 'sold_out',
        manualStatus,
        reason: `Manual status changed to ${manualStatus.replace(/_/g, ' ')}`,
      });
      return;
    }

    setManualStockStatus({
      outletId: scopeKey,
      itemId: item.id,
      manualStatus,
      actor: actorName,
    });
    toast.info(
      'Manual Stock Status Updated',
      `${item.name} set to ${manualStatus.replace(/_/g, ' ')} for ${scopeKey}.`
    );
  };

  const activeError = productsError || categoriesError || availabilityError;

  const canMutateScope = isOnline && (!isLiveServer || Boolean(selectedOutletId));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sold Out Management"
        description={`Scoped availability controls for ${selectedOutletName ?? selectedBrandName ?? 'active brand'}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {selectedBrandId && <BrandBadge brandId={selectedBrandId} />}
            {isLiveServer && (
              <div className="flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                <Select
                  value={selectedOutletId ?? ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const match = brandOutlets.find((o) => o.outlet.id === nextId);
                    if (match) {
                      switchOutlet({
                        brandId: match.brand.id,
                        brandName: match.brand.name,
                        outletId: match.outlet.id,
                        outletName: match.outlet.name,
                      });
                    }
                  }}
                  aria-label="Select outlet for Sold Out management"
                  className="h-8 w-52 text-xs"
                >
                  <option value="">
                    {brandOutlets.length > 0
                      ? 'Select an outlet...'
                      : 'No outlets created yet'}
                  </option>
                  {brandOutlets.map((entry) => (
                    <option key={entry.outlet.id} value={entry.outlet.id}>
                      {entry.outlet.name} ({entry.outlet.code})
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <Badge variant="outline" className="font-mono">
              {scopeKey}
            </Badge>
          </div>
        }
      />

      {activeError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          <span>
            {activeError instanceof Error
              ? activeError.message
              : 'Failed to load menu availability from server.'}
          </span>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => {
              void refetchCategories();
              void refetchProducts();
              if (selectedOutletId) void refetchAvailability();
            }}
          >
            Retry
          </Button>
        </div>
      )}

      {isLiveServer && !selectedOutletId && !activeError && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs text-muted-foreground">
          Showing all menu dishes for{' '}
          <span className="font-semibold text-foreground">{selectedBrandName}</span>. Select a
          specific outlet from the dropdown above (or header Outlet Switcher) to toggle per-outlet
          Sold Out status.
        </div>
      )}

      {/* Outlet Isolation Callout */}
      <Card className="border-emerald-500/30 bg-subtle/40">
        <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="space-y-0.5 text-xs">
              <p className="font-semibold text-foreground">
                Strictly Scoped Availability Keying
              </p>
              <p className="text-muted-foreground">
                Changes made here apply strictly to{' '}
                <span className="font-semibold text-foreground">
                  {selectedOutletName
                    ? `${selectedBrandName} — ${selectedOutletName}`
                    : selectedBrandName ?? 'Active Scope'}
                </span>
                . Marking e.g. <strong>Paneer Tikka</strong> Sold Out here never
                marks it Sold Out at sibling outlets or other brands.
              </p>
            </div>
          </div>
          <Badge variant="success" dot className="shrink-0">
            Isolated Store
          </Badge>
        </CardContent>
      </Card>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Catalog Items
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {counts.total}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Available Here
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {counts.available}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Sold Out Here
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-destructive">
              {counts.soldOut}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Manual Low Stock
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
              {counts.lowStock}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Product Availability Table */}
      <Card>
        <CardHeader className="gap-4 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle>Product Availability Table</CardTitle>
            <CardDescription className="mt-1">
              Toggle availability, assign manual stock status, and inspect automatic inventory placeholders.
            </CardDescription>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="w-full sm:w-52">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search item, SKU, reason..."
                leadingIcon={<Search className="h-3.5 w-3.5" />}
                aria-label="Search product availability"
              />
            </div>

            <div className="w-full sm:w-44">
              <Select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </Select>
            </div>

            <div className="w-full sm:w-40">
              <Select
                value={stockFilter}
                onChange={(e) =>
                  setStockFilter(
                    e.target.value as
                      | 'all'
                      | 'available'
                      | 'sold_out'
                      | 'low_stock'
                  )
                }
                aria-label="Filter by availability state"
              >
                <option value="all">All Stock States</option>
                <option value="available">Available</option>
                <option value="sold_out">Sold Out</option>
                <option value="low_stock">Manual Low Stock</option>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {productsLoading && isLiveServer ? (
            <div className="p-6 text-xs text-muted-foreground">
              Loading menu items from Central Express API...
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Ban}
                badgeText={brandItems.length === 0 ? 'No Menu Items' : 'No Items Found'}
                title={
                  brandItems.length === 0
                    ? `No menu dishes found for ${selectedBrandName ?? 'this brand'}`
                    : 'No catalog items match your current filter'
                }
                description={
                  brandItems.length === 0
                    ? 'Menu items from Menu Management appear here automatically so you can toggle Sold Out per outlet.'
                    : 'Reset search or category filters to view all items for this outlet.'
                }
                actionLabel={brandItems.length === 0 ? 'Refresh Menu' : 'Reset Filters'}
                onAction={() => {
                  if (brandItems.length === 0) {
                    void refetchProducts();
                  } else {
                    setSearchQuery('');
                    setCategoryFilter('all');
                    setStockFilter('all');
                  }
                }}
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Product & SKU
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      onClick={() => toggleSort('availability')}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Available / Sold Out
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead>Manual Stock Status</TableHead>
                  <TableHead>Auto Stock Placeholder</TableHead>
                  <TableHead>Reason & Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRows.map(({ item, state }) => {
                  const autoMeta =
                    AUTO_PLACEHOLDER_META[item.autoStockPlaceholder];

                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="min-w-[180px]">
                          <p className="font-medium text-foreground">
                            {item.name}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span className="font-mono">{item.sku}</span>
                            <span>•</span>
                            <span>{item.category}</span>
                            <span>•</span>
                            <span className="font-mono">₹{item.price}</span>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="whitespace-nowrap">
                        <button
                          type="button"
                          role="switch"
                          disabled={!canMutateScope}
                          aria-checked={state.isAvailable}
                          aria-label={`Toggle availability for ${item.name}`}
                          onClick={() =>
                            handleToggleClick(item, state.isAvailable)
                          }
                          className={cn(
                            'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
                            state.isAvailable
                              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'
                              : 'border-destructive/35 bg-destructive/10 text-destructive hover:bg-destructive/20'
                          )}
                        >
                          {state.isAvailable ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Available
                            </>
                          ) : (
                            <>
                              <Ban className="h-3.5 w-3.5" />
                              Sold Out
                            </>
                          )}
                        </button>
                      </TableCell>

                      <TableCell>
                        <div className="w-36">
                          <Select
                            disabled={!canMutateScope}
                            value={state.manualStatus}
                            onChange={(e) =>
                              handleManualStatusChange(
                                item,
                                e.target.value as ManualStockStatus
                              )
                            }
                            aria-label={`Manual stock status for ${item.name}`}
                            className="h-8 text-xs"
                          >
                            <option value="in_stock">In Stock</option>
                            <option value="low_stock">Low Stock</option>
                            <option value="sold_out">Sold Out</option>
                          </Select>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="min-w-[190px] space-y-1">
                          <Badge variant={autoMeta.variant} className="text-[11px]">
                            <Cpu className="h-3 w-3" />
                            {autoMeta.label}
                          </Badge>
                          <p className="text-[11px] text-muted-foreground">
                            {item.autoStockThresholdHint}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="min-w-[200px] space-y-0.5 text-xs">
                          <p className="font-medium text-foreground">
                            {state.reason}
                          </p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {formatTimestamp(state.updatedAt)} • {state.updatedBy}
                          </p>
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

      {/* Mark Sold Out Reason Dialog */}
      <Dialog
        open={pendingSoldOutItem !== null}
        onOpenChange={(open) => {
          if (!open) setPendingSoldOutItem(null);
        }}
      >
        {pendingSoldOutItem && (
          <DialogContent onClose={() => setPendingSoldOutItem(null)}>
            <DialogHeader>
              <DialogTitle>Mark "{pendingSoldOutItem.name}" Sold Out</DialogTitle>
              <DialogDescription>
                Applies ONLY to{' '}
                <span className="font-semibold">
                  {selectedOutletName ?? selectedBrandName ?? scopeKey}
                </span>
                {selectedOutletId ? (
                  <>
                    {' '}
                    (<span className="font-mono">{selectedOutletId}</span>)
                  </>
                ) : null}
                .
              </DialogDescription>
            </DialogHeader>

            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {PRESET_SOLDOUT_REASONS.map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    size="xs"
                    variant={soldOutReason === preset ? 'default' : 'outline'}
                    onClick={() => setSoldOutReason(preset)}
                  >
                    {preset}
                  </Button>
                ))}
              </div>

              <FormField label="Reason for Sold Out" htmlFor="soldout-reason">
                <Input
                  id="soldout-reason"
                  value={soldOutReason}
                  onChange={(e) => setSoldOutReason(e.target.value)}
                  placeholder="Enter reason shown in audit log..."
                />
              </FormField>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPendingSoldOutItem(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={!isOnline}
                onClick={handleConfirmSoldOut}
              >
                Confirm Sold Out
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* Outlet-Isolated Availability History Log */}
      {isLiveBackend && (
        <Card>
          <CardHeader>
            <CardTitle>Availability History</CardTitle>
            <CardDescription>
              Audit trail of Sold Out / Back-In-Stock changes for {selectedOutletName ?? scopeKey}.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {soldOutHistory.length === 0 ? (
              <p className="p-6 text-xs text-muted-foreground">
                No availability transitions recorded for this outlet yet.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Dish</TableHead>
                    <TableHead>Transition</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead className="text-right">Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {soldOutHistory.slice(0, 20).map((row) => {
                    const product = brandItems.find((p) => p.id === row.product_id);
                    return (
                      <TableRow key={row.id}>
                        <TableCell className="font-medium text-foreground">
                          {product?.name ?? row.product_id}
                        </TableCell>
                        <TableCell className="text-xs">
                          {row.previous_available === null
                            ? 'Initial'
                            : row.previous_available
                            ? 'Available'
                            : 'Sold Out'}{' '}
                          → {row.new_available ? 'Available' : 'Sold Out'}
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.new_available ? 'success' : 'destructive'}>
                            {row.manual_status.replace(/_/g, ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {row.reason || '—'}
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {formatTimestamp(row.changed_at)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
