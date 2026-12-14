import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Archive,
  ArrowLeftRight,
  ArrowUpDown,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Copy,
  Edit3,
  FileEdit,
  Globe2,
  Layers,
  MoreHorizontal,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  Tag,
  XCircle,
} from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { MiniBarChart } from '@/components/common/MiniBarChart';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { OfferPerformanceDialog } from '@/features/offers/OfferPerformanceDialog';
import {
  OfferWizardDialog,
  type WizardCategoryOption,
  type WizardOutletOption,
  type WizardProductOption,
} from '@/features/offers/OfferWizardDialog';
import {
  mapBackendOfferToUi,
  mapDraftToBackendPayload,
} from '@/features/offers/offerApiMapper';
import { useGlobalOfferMutations } from '@/hooks/useAdminMutations';
import {
  useGlobalOffersQuery,
  useOfferRedemptionsSummaryQuery,
} from '@/hooks/useAdminQueries';
import { apiClient, isCentralApiConfigured } from '@/lib/apiClient';
import { BRAND_LIST } from '@/lib/brands';
import { useQuery } from '@tanstack/react-query';
import {
  DISCOUNT_KIND_LABELS,
  formatDiscountSummary,
  isOfferEffectivelyValid,
  OFFER_STATUS_META,
  OFFER_TYPE_LABELS,
} from '@/services/offers/offerRules';
import { useAuthStore } from '@/stores/authStore';
import { useGlobalOffersStore } from '@/stores/globalOffersStore';
import { useOutletContextStore } from '@/stores/outletContextStore';
import { usePwaStore } from '@/stores/pwaStore';
import { toast } from '@/stores/toastStore';
import type { BrandId } from '@/types/brand';
import type {
  DiscountKind,
  GlobalOffer,
  GlobalOfferDraft,
  OfferStatus,
} from '@/types/offers';

export function OffersPage() {
  const navigate = useNavigate();
  const isOnline = usePwaStore((s) => s.isOnline);
  const user = useAuthStore((s) => s.session?.user);
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  const selectedOutletName = useOutletContextStore((s) => s.selectedOutletName);
  const isLiveBackend = isCentralApiConfigured() && !isMock;

  const { data: liveOfferRows = [] } = useGlobalOffersQuery();
  const { data: redemptionsSummary } = useOfferRedemptionsSummaryQuery();
  const {
    createOffer: createBackendOffer,
    updateOffer: updateBackendOffer,
    updateOfferStatus: updateBackendOfferStatus,
  } = useGlobalOfferMutations();

  const { data: backendBrands = [] } = useQuery({
    queryKey: ['admin', 'brands-lookup'],
    enabled: isLiveBackend,
    queryFn: () => apiClient.get<Array<{ id: string; slug: BrandId }>>('/api/v1/brands'),
  });
  const { data: backendOutlets = [] } = useQuery({
    queryKey: ['admin', 'outlets-lookup'],
    enabled: isLiveBackend,
    queryFn: () =>
      apiClient.get<
        Array<{
          id: string;
          brand_id: string;
          code: string;
          name: string;
          city?: string | null;
        }>
      >('/api/v1/outlets'),
  });

  const { data: backendMenusByBrand = [] } = useQuery({
    queryKey: ['admin', 'offers-catalog-lookup', backendBrands.map((b) => b.slug).join(',')],
    enabled: isLiveBackend && backendBrands.length > 0,
    queryFn: async () => {
      return Promise.all(
        backendBrands.map(async (brand) => {
          const menu = await apiClient.get<{
            categories?: Array<{ id: string; name: string }>;
            products?: Array<{
              id: string;
              category_id: string;
              name: string;
              price_paise?: number | null;
              variants?: Array<{ price_paise?: number | null }>;
            }>;
          }>(`/api/v1/brands/${encodeURIComponent(brand.slug)}/menu`);
          return { brand, menu };
        })
      );
    },
  });

  const storeOffers = useGlobalOffersStore((s) => s.offers);
  const createOffer = useGlobalOffersStore((s) => s.createOffer);
  const updateOffer = useGlobalOffersStore((s) => s.updateOffer);
  const duplicateOffer = useGlobalOffersStore((s) => s.duplicateOffer);
  const pauseOffer = useGlobalOffersStore((s) => s.pauseOffer);
  const resumeOffer = useGlobalOffersStore((s) => s.resumeOffer);
  const archiveOffer = useGlobalOffersStore((s) => s.archiveOffer);

  const brandSlugById = useMemo(
    () => new Map(backendBrands.map((b) => [b.id, b.slug])),
    [backendBrands]
  );
  const outletBrandById = useMemo(
    () => new Map(backendOutlets.map((o) => [o.id, o.brand_id])),
    [backendOutlets]
  );

  const liveWizardCatalog = useMemo(() => {
    const liveOutlets: WizardOutletOption[] = backendOutlets
      .map((o): WizardOutletOption | null => {
        const brandSlug = brandSlugById.get(o.brand_id);
        if (!brandSlug) return null;
        return {
          id: o.id,
          code: o.code || o.id,
          name: o.name,
          brandId: brandSlug,
          city: o.city ?? null,
        };
      })
      .filter((o): o is WizardOutletOption => Boolean(o));

    const liveCategories: WizardCategoryOption[] = [];
    const liveProducts: WizardProductOption[] = [];
    const categoryBrandById = new Map<string, string>();
    const productBrandById = new Map<string, string>();

    for (const entry of backendMenusByBrand) {
      const cats = entry.menu?.categories ?? [];
      const catNameById = new Map(cats.map((c) => [c.id, c.name]));
      for (const c of cats) {
        liveCategories.push({
          id: c.id,
          name: c.name,
          brandId: entry.brand.slug,
        });
        categoryBrandById.set(c.id, entry.brand.id);
      }

      for (const p of entry.menu?.products ?? []) {
        const variantPaise = p.variants?.[0]?.price_paise ?? p.price_paise ?? 0;
        liveProducts.push({
          id: p.id,
          name: p.name,
          categoryId: p.category_id,
          categoryName: catNameById.get(p.category_id) || 'Menu',
          price: Math.round(Number(variantPaise || 0) / 100),
          brandId: entry.brand.slug,
        });
        productBrandById.set(p.id, entry.brand.id);
      }
    }

    return {
      liveOutlets,
      liveCategories,
      liveProducts,
      categoryBrandById,
      productBrandById,
    };
  }, [backendOutlets, brandSlugById, backendMenusByBrand]);

  const offers = useMemo<GlobalOffer[]>(() => {
    if (!isLiveBackend) return storeOffers;
    const statsById = new Map(
      (redemptionsSummary?.byOffer ?? []).map((b) => [b.offerId, b])
    );
    return liveOfferRows.map((row) =>
      mapBackendOfferToUi(
        row as unknown as Record<string, unknown>,
        brandSlugById,
        statsById.get(String((row as { id: string }).id))
      )
    );
  }, [isLiveBackend, liveOfferRows, redemptionsSummary, brandSlugById, storeOffers]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OfferStatus>('all');
  const [brandFilter, setBrandFilter] = useState<'all' | BrandId>('all');
  const [discountFilter, setDiscountFilter] = useState<'all' | DiscountKind>('all');
  const [sortBy, setSortBy] = useState<'name' | 'endDate' | 'status'>('endDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const toggleSort = (field: 'name' | 'endDate' | 'status') => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardMode, setWizardMode] = useState<'create' | 'edit'>('create');
  const [editingOffer, setEditingOffer] = useState<GlobalOffer | null>(null);
  const [performanceOffer, setPerformanceOffer] = useState<GlobalOffer | null>(
    null
  );

  const actor = user?.fullName ?? 'Admin Operator';

  const stats = useMemo(() => {
    const total = offers.length;
    const active = offers.filter((o) => o.status === 'active').length;
    const scheduled = offers.filter((o) => o.status === 'scheduled').length;
    const expired = offers.filter((o) => o.status === 'expired').length;
    const draft = offers.filter((o) => o.status === 'draft').length;
    const totalRedemptions = offers.reduce(
      (sum, o) => sum + o.performance.redemptions,
      0
    );
    const totalRevenue = offers.reduce(
      (sum, o) => sum + o.performance.attributedRevenue,
      0
    );
    const totalDiscount = offers.reduce(
      (sum, o) => sum + o.performance.totalDiscountGiven,
      0
    );

    return {
      total,
      active,
      scheduled,
      expired,
      draft,
      totalRedemptions,
      totalRevenue,
      totalDiscount,
    };
  }, [offers]);

  const performanceChartData = useMemo(() => {
    return offers
      .filter((o) => o.performance.redemptions > 0)
      .slice(0, 5)
      .map((o) => ({
        id: o.id,
        label: o.internalCode,
        secondaryLabel: o.name,
        value: o.performance.redemptions,
      }));
  }, [offers]);

  const filteredOffers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return offers.filter((offer) => {
      if (statusFilter !== 'all' && offer.status !== statusFilter) return false;
      if (
        brandFilter !== 'all' &&
        !offer.brandTargeting.brandIds.includes(brandFilter)
      ) {
        return false;
      }
      if (
        discountFilter !== 'all' &&
        offer.discountConfig.kind !== discountFilter
      ) {
        return false;
      }
      if (!q) return true;

      return (
        offer.name.toLowerCase().includes(q) ||
        offer.internalCode.toLowerCase().includes(q) ||
        offer.description.toLowerCase().includes(q)
      );
    }).sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'name') return a.name.localeCompare(b.name) * mul;
      if (sortBy === 'status') return a.status.localeCompare(b.status) * mul;
      return a.validity.endDate.localeCompare(b.validity.endDate) * mul;
    });
  }, [offers, searchQuery, statusFilter, brandFilter, discountFilter, sortBy, sortDir]);

  const handleOpenCreate = () => {
    if (!isOnline || !navigator.onLine) {
      toast.error(
        'Offline Security Guard',
        'Creating or editing global offers requires an active connection.'
      );
      return;
    }
    setWizardMode('create');
    setEditingOffer(null);
    setWizardOpen(true);
  };

  const handleOpenEdit = (offer: GlobalOffer) => {
    if (!isOnline || !navigator.onLine) {
      toast.error(
        'Offline Security Guard',
        'Editing global offers requires an active connection.'
      );
      return;
    }
    setWizardMode('edit');
    setEditingOffer(offer);
    setWizardOpen(true);
  };

  const handleWizardComplete = async (
    draft: GlobalOfferDraft,
    action: 'draft' | 'save'
  ) => {
    if (!isOnline || !navigator.onLine) {
      toast.error(
        'Offline Security Guard',
        'Offer mutations are disabled while offline.'
      );
      return;
    }

    if (isLiveBackend) {
      const payload = mapDraftToBackendPayload(
        draft,
        action,
        backendBrands,
        outletBrandById,
        liveWizardCatalog.categoryBrandById,
        liveWizardCatalog.productBrandById
      );
      if (wizardMode === 'edit' && editingOffer) {
        await updateBackendOffer.mutateAsync({ offerId: editingOffer.id, payload });
      } else {
        await createBackendOffer.mutateAsync(payload);
      }
      return;
    }

    if (wizardMode === 'edit' && editingOffer) {
      const res = updateOffer(editingOffer.id, draft, actor);
      if (res.ok) {
        toast.success('Offer Updated (Mock)', res.message);
      } else {
        toast.error('Update Failed', res.message);
      }
      return;
    }

    const created = createOffer(draft, actor);
    toast.success(
      action === 'draft' ? 'Saved as Draft (Mock)' : 'Global Offer Created (Mock)',
      `${created.name} (${created.internalCode}) added.`
    );
  };

  const handleDuplicate = async (offer: GlobalOffer) => {
    if (!isOnline || !navigator.onLine) {
      toast.error('Offline Security Guard', 'Offer mutations are disabled while offline.');
      return;
    }
    if (isLiveBackend) {
      const copyDraft: GlobalOfferDraft = {
        internalCode: `${offer.internalCode}_COPY`,
        name: `${offer.name} (Copy)`,
        description: offer.description,
        offerType: offer.offerType,
        status: 'draft',
        brandTargeting: offer.brandTargeting,
        outletTargeting: offer.outletTargeting,
        productTargeting: offer.productTargeting,
        discountConfig: offer.discountConfig,
        validity: offer.validity,
      };
      await createBackendOffer.mutateAsync(
        mapDraftToBackendPayload(
          copyDraft,
          'draft',
          backendBrands,
          outletBrandById,
          liveWizardCatalog.categoryBrandById,
          liveWizardCatalog.productBrandById
        )
      );
      return;
    }
    const copy = duplicateOffer(offer.id, actor);
    if (copy) {
      toast.info('Offer Duplicated as Draft', `${copy.name} (${copy.internalCode})`);
    }
  };

  const handlePause = async (offer: GlobalOffer) => {
    if (!isOnline || !navigator.onLine) {
      toast.error('Offline Security Guard', 'Offer mutations are disabled while offline.');
      return;
    }
    if (isLiveBackend) {
      await updateBackendOfferStatus.mutateAsync({ offerId: offer.id, status: 'paused' });
      return;
    }
    const res = pauseOffer(offer.id, actor);
    if (res.ok) toast.warning('Offer Paused', res.message);
    else toast.error('Cannot Pause', res.message);
  };

  const handleResume = async (offer: GlobalOffer) => {
    if (!isOnline || !navigator.onLine) {
      toast.error('Offline Security Guard', 'Offer mutations are disabled while offline.');
      return;
    }
    if (isLiveBackend) {
      await updateBackendOfferStatus.mutateAsync({ offerId: offer.id, status: 'active' });
      return;
    }
    const res = resumeOffer(offer.id, actor);
    if (res.ok) {
      toast.success('Offer Resumed', res.message);
    } else {
      toast.error('Validation Blocked', res.message);
    }
  };

  const handleArchive = async (offer: GlobalOffer) => {
    if (!isOnline || !navigator.onLine) {
      toast.error('Offline Security Guard', 'Offer mutations are disabled while offline.');
      return;
    }
    if (isLiveBackend) {
      await updateBackendOfferStatus.mutateAsync({ offerId: offer.id, status: 'archived' });
      return;
    }
    const res = archiveOffer(offer.id, actor);
    if (res.ok) toast.info('Offer Archived', res.message);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Global Offers Management"
        description="Shared promotions & loyalty rules across TBH, The Bawaal Food, and Crave It. Independent of selected outlet."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/select-workspace')}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Brand & Outlet Picker
            </Button>
            <Button type="button" size="sm" disabled={!isOnline} onClick={handleOpenCreate}>
              <Plus className="h-3.5 w-3.5" />
              Create Global Offer
            </Button>
          </>
        }
      />

      {/* Outlet-Independence + Server-Side Validation Banner */}
      <Card className="border-sky-500/30 bg-subtle/40">
        <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground">
              <Globe2 className="h-4 w-4" />
            </div>
            <div className="space-y-0.5 text-xs">
              <p className="font-semibold text-foreground">
                {isLiveBackend
                  ? 'Independent Cross-Brand Offers Engine (Central Backend Live)'
                  : 'Independent Cross-Brand Destination (Mock Preview)'}
              </p>
              <p className="text-muted-foreground">
                Access is controlled by permissions (`offers:manage`), not by{' '}
                {selectedOutletName
                  ? `your background outlet (${selectedOutletName})`
                  : 'any outlet selection'}
                .
              </p>
            </div>
          </div>
          <Badge variant={isLiveBackend ? 'success' : 'info'} dot className="shrink-0">
            {isLiveBackend ? 'Central Backend Connected' : 'Mock Calculations Only'}
          </Badge>
        </CardContent>
      </Card>

      {/* Dashboard KPI Cards */}
      <section
        aria-label="Global offer statistics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <StatCard
          title="Total Offers"
          value={String(stats.total)}
          helper="All campaigns across 3 brands"
          icon={Tag}
        />
        <StatCard
          title="Active Offers"
          value={String(stats.active)}
          helper="Currently eligible in window"
          icon={CheckCircle2}
          delta="Live Preview"
          deltaTone="positive"
        />
        <StatCard
          title="Scheduled Offers"
          value={String(stats.scheduled)}
          helper="Queued for future start dates"
          icon={CalendarClock}
        />
        <StatCard
          title="Expired Offers"
          value={String(stats.expired)}
          helper="Past end date (invalid)"
          icon={XCircle}
          deltaTone="negative"
        />
        <StatCard
          title="Draft Offers"
          value={String(stats.draft)}
          helper="Pending review & publish"
          icon={FileEdit}
        />
      </section>

      {/* Offer Performance Overview */}
      <section className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Offer Performance Overview</CardTitle>
              <CardDescription className="mt-1">
                Mock redemptions across active and historical campaigns.
              </CardDescription>
            </div>
            <Badge variant="outline">Mock Telemetry</Badge>
          </CardHeader>
          <CardContent>
            {performanceChartData.length > 0 ? (
              <MiniBarChart
                data={performanceChartData}
                formatValue={(v) => `${v} uses`}
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                No mock redemption data recorded yet.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Aggregate Impact (Mock)</CardTitle>
            <CardDescription>
              Simulated cross-brand totals before server-side engine integration.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-border bg-subtle/50 p-3">
              <span className="text-muted-foreground">Total Mock Redemptions</span>
              <span className="font-mono text-sm font-semibold tabular-nums">
                {stats.totalRedemptions.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-subtle/50 p-3">
              <span className="text-muted-foreground">Attributed Revenue (Mock)</span>
              <span className="font-mono text-sm font-semibold tabular-nums">
                ₹{stats.totalRevenue.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-subtle/50 p-3">
              <span className="text-muted-foreground">Mock Discounts Granted</span>
              <span className="font-mono text-sm font-semibold tabular-nums">
                ₹{stats.totalDiscount.toLocaleString('en-IN')}
              </span>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Offer Management Directory */}
      <Card>
        <CardHeader className="gap-4 border-b border-border pb-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <CardTitle>All Global Offers</CardTitle>
            <CardDescription className="mt-1">
              Create, edit, duplicate, pause/resume, archive, and inspect performance.
            </CardDescription>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="w-full sm:w-52">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name or code..."
                leadingIcon={<Search className="h-3.5 w-3.5" />}
                aria-label="Search global offers"
              />
            </div>

            <div className="w-full sm:w-36">
              <Select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | OfferStatus)
                }
                aria-label="Filter by status"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="scheduled">Scheduled</option>
                <option value="paused">Paused</option>
                <option value="expired">Expired</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </Select>
            </div>

            <div className="w-full sm:w-40">
              <Select
                value={brandFilter}
                onChange={(e) =>
                  setBrandFilter(e.target.value as 'all' | BrandId)
                }
                aria-label="Filter by targeted brand"
              >
                <option value="all">All Brands</option>
                {BRAND_LIST.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.shortName}
                  </option>
                ))}
              </Select>
            </div>

            <div className="w-full sm:w-44">
              <Select
                value={discountFilter}
                onChange={(e) =>
                  setDiscountFilter(e.target.value as 'all' | DiscountKind)
                }
                aria-label="Filter by discount type"
              >
                <option value="all">All Discount Types</option>
                {(Object.keys(DISCOUNT_KIND_LABELS) as DiscountKind[]).map(
                  (k) => (
                    <option key={k} value={k}>
                      {DISCOUNT_KIND_LABELS[k]}
                    </option>
                  )
                )}
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {filteredOffers.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Tag}
                badgeText="No Matching Offers"
                title="No offers match your current filters"
                description="Reset filters or launch the 7-step Offer Creation Wizard to add a new cross-brand promotion."
                actionLabel="Reset Filters"
                onAction={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                  setBrandFilter('all');
                  setDiscountFilter('all');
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
                      Offer & Code
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead>Brand Targeting</TableHead>
                  <TableHead>Outlets & Products</TableHead>
                  <TableHead>Discount & Rules</TableHead>
                  <TableHead>
                    <button
                      type="button"
                      onClick={() => toggleSort('endDate')}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Validity
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      onClick={() => toggleSort('status')}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Status
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead className="w-12 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOffers.map((offer) => {
                  const statusMeta = OFFER_STATUS_META[offer.status];
                  const canResume =
                    offer.status === 'paused' || offer.status === 'draft';
                  const validNow = isOfferEffectivelyValid(offer);

                  return (
                    <TableRow key={offer.id}>
                      <TableCell>
                        <div className="min-w-[200px]">
                          <p className="font-medium text-foreground">
                            {offer.name}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span className="font-mono font-semibold text-foreground">
                              {offer.internalCode}
                            </span>
                            <span>•</span>
                            <span>{OFFER_TYPE_LABELS[offer.offerType]}</span>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex max-w-[190px] flex-wrap gap-1">
                          {offer.brandTargeting.brandIds.map((bId) => (
                            <BrandBadge key={bId} brandId={bId} />
                          ))}
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="min-w-[165px] space-y-0.5 text-xs text-muted-foreground">
                          <p>
                            {offer.outletTargeting.mode ===
                            'all_of_selected_brands'
                              ? `All outlets${
                                  offer.outletTargeting.excludedOutletIds.length >
                                  0
                                    ? ` (${offer.outletTargeting.excludedOutletIds.length} excl.)`
                                    : ''
                                }`
                              : `${offer.outletTargeting.outletIds.length} selected outlet(s)`}
                          </p>
                          <p>
                            {offer.productTargeting.mode === 'all'
                              ? 'All products'
                              : offer.productTargeting.mode === 'categories'
                              ? `${offer.productTargeting.categories.length} category(s)`
                              : `${offer.productTargeting.dishIds.length} dish(es)`}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="min-w-[165px] space-y-0.5 text-xs">
                          <p className="font-medium text-foreground">
                            {formatDiscountSummary(offer.discountConfig)}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Min ₹{offer.discountConfig.minOrderValue} •{' '}
                            <span className="inline-flex items-center gap-0.5">
                              <Layers className="h-3 w-3" />
                              {offer.discountConfig.allowStacking
                                ? 'Stackable'
                                : 'No stack'}
                            </span>
                          </p>
                        </div>
                      </TableCell>

                      <TableCell className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                        <p>
                          {offer.validity.startDate} → {offer.validity.endDate}
                        </p>
                        <p>
                          {offer.validity.startTime}–{offer.validity.endTime}
                        </p>
                      </TableCell>

                      <TableCell className="whitespace-nowrap">
                        <div className="space-y-1">
                          <Badge variant={statusMeta.variant} dot>
                            {statusMeta.label}
                          </Badge>
                          {!validNow && offer.status === 'active' && (
                            <p className="text-[10px] text-destructive">
                              Date expired
                            </p>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-subtle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            aria-label={`Actions for ${offer.name}`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="right" className="w-48">
                            <DropdownMenuLabel>Manage Offer</DropdownMenuLabel>
                            <DropdownMenuItem
                              onClick={() => setPerformanceOffer(offer)}
                            >
                              <BarChart3 className="h-3.5 w-3.5 text-muted-foreground" />
                              View Performance
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleOpenEdit(offer)}
                            >
                              <Edit3 className="h-3.5 w-3.5 text-muted-foreground" />
                              Edit Offer
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleDuplicate(offer)}
                            >
                              <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                              Duplicate Offer
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {offer.status === 'active' ||
                            offer.status === 'scheduled' ? (
                              <DropdownMenuItem
                                onClick={() => handlePause(offer)}
                              >
                                <PauseCircle className="h-3.5 w-3.5 text-amber-500" />
                                Pause Offer
                              </DropdownMenuItem>
                            ) : canResume ? (
                              <DropdownMenuItem
                                onClick={() => handleResume(offer)}
                              >
                                <PlayCircle className="h-3.5 w-3.5 text-emerald-500" />
                                Resume Offer
                              </DropdownMenuItem>
                            ) : null}
                            {offer.status !== 'archived' && (
                              <DropdownMenuItem
                                destructive
                                onClick={() => handleArchive(offer)}
                              >
                                <Archive className="h-3.5 w-3.5" />
                                Archive Offer
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Reusable 7-Step Offer Creation / Edit Wizard */}
      <OfferWizardDialog
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        mode={wizardMode}
        initialOffer={editingOffer}
        onComplete={handleWizardComplete}
        isLiveBackend={isLiveBackend}
        liveOutlets={liveWizardCatalog.liveOutlets}
        liveCategories={liveWizardCatalog.liveCategories}
        liveProducts={liveWizardCatalog.liveProducts}
      />

      {/* Per-Offer Performance Modal */}
      <OfferPerformanceDialog
        offer={performanceOffer}
        onClose={() => setPerformanceOffer(null)}
      />
    </div>
  );
}
