import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Ban,
  CheckCircle2,
  ClipboardList,
  Clock,
  Flame,
  IndianRupee,
  Receipt,
  ShoppingBag,
  Tag,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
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
import { StatCardSkeleton } from '@/components/ui/skeleton';
import { useWorkspaceDirectory } from '@/hooks/useWorkspaceDirectory';
import {
  useAdminOrdersQuery,
  useAdminProductsQuery,
  useOutletAvailabilityQuery,
} from '@/hooks/useAdminQueries';
import { isCentralApiConfigured } from '@/lib/apiClient';
import { hasPermissions } from '@/lib/permissions';
import { ORDER_STATUS_META } from '@/services/orders/orderTransitions';
import { useAuthStore } from '@/stores/authStore';
import { useMockOrdersStore } from '@/stores/mockOrdersStore';
import { useOutletAvailabilityStore } from '@/stores/outletAvailabilityStore';
import { useOutletContextStore } from '@/stores/outletContextStore';

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function DashboardOverviewPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.session?.user);
  const { outlets, isLoading } = useWorkspaceDirectory();

  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedOutletId = useOutletContextStore((s) => s.selectedOutletId);
  const selectedBrandName = useOutletContextStore((s) => s.selectedBrandName);
  const selectedOutletName = useOutletContextStore((s) => s.selectedOutletName);
  const isLiveBackend = isCentralApiConfigured() && !isMock;

  const { data: liveOrders = [] } = useAdminOrdersQuery(selectedBrandId, selectedOutletId);
  const { data: liveProducts = [] } = useAdminProductsQuery(selectedBrandId);
  const { data: liveAvailabilityData } = useOutletAvailabilityQuery(selectedOutletId);

  const orders = useMockOrdersStore((s) => s.orders);
  const recordsByOutletItem = useOutletAvailabilityStore(
    (s) => s.recordsByOutletItem
  );
  const countActiveItemsForOutlet = useOutletAvailabilityStore(
    (s) => s.countActiveItemsForOutlet
  );

  const outletOrders = useMemo(() => {
    if (isLiveBackend) {
      return liveOrders.map((o) => ({
        id: o.order_number,
        brandId: selectedBrandId!,
        outletId: o.outlet_id,
        orderStatus: o.status,
        totalAmount: Math.round(Number(o.total_paise || 0) / 100),
      }));
    }
    if (selectedOutletId) {
      return orders.filter((order) => order.outletId === selectedOutletId);
    }
    if (selectedBrandId) {
      return orders.filter((order) => order.brandId === selectedBrandId);
    }
    return [];
  }, [isLiveBackend, liveOrders, orders, selectedOutletId, selectedBrandId]);

  const kpis = useMemo(() => {
    const totalOrders = outletOrders.length;
    const pendingOrders = outletOrders.filter(
      (o) => o.orderStatus === 'pending'
    ).length;
    const preparingOrders = outletOrders.filter(
      (o) => o.orderStatus === 'preparing'
    ).length;
    const completedOrders = outletOrders.filter(
      (o) => o.orderStatus === 'delivered'
    ).length;
    const cancelledOrders = outletOrders.filter(
      (o) => o.orderStatus === 'cancelled'
    ).length;

    const nonCancelledOrders = outletOrders.filter(
      (o) => o.orderStatus !== 'cancelled'
    );
    const todaysRevenue = nonCancelledOrders.reduce(
      (sum, o) => sum + o.totalAmount,
      0
    );
    const averageOrderValue =
      nonCancelledOrders.length > 0
        ? Math.round(todaysRevenue / nonCancelledOrders.length)
        : 0;

    const scopeKey = selectedOutletId ?? selectedBrandId;
    const itemCounts = isLiveBackend
      ? (() => {
          const activeProducts = liveProducts.filter((p) => !p.is_archived);
          const avMap = new Map(
            (liveAvailabilityData?.availability ?? []).map((a) => [a.product_id, a])
          );
          const availableCount = activeProducts.filter((p) => {
            const av = avMap.get(p.id);
            return av ? av.is_available && av.manual_status !== 'sold_out' : true;
          }).length;
          return { activeCount: availableCount, totalCount: activeProducts.length };
        })()
      : scopeKey && selectedBrandId && recordsByOutletItem
      ? countActiveItemsForOutlet(scopeKey, selectedBrandId)
      : { activeCount: 0, totalCount: 0 };

    return {
      totalOrders,
      pendingOrders,
      preparingOrders,
      completedOrders,
      cancelledOrders,
      todaysRevenue,
      averageOrderValue,
      activeMenuItems: itemCounts.activeCount,
      totalMenuItems: itemCounts.totalCount,
    };
  }, [
    outletOrders,
    selectedOutletId,
    selectedBrandId,
    countActiveItemsForOutlet,
    recordsByOutletItem,
    isLiveBackend,
    liveProducts,
    liveAvailabilityData,
  ]);

  const statusChartData = useMemo(() => {
    const counts = {
      pending: kpis.pendingOrders,
      confirmed: outletOrders.filter((o) => o.orderStatus === 'confirmed').length,
      preparing: kpis.preparingOrders,
      ready: outletOrders.filter((o) => o.orderStatus === 'ready').length,
      out_for_delivery: outletOrders.filter(
        (o) => o.orderStatus === 'out_for_delivery'
      ).length,
      delivered: kpis.completedOrders,
      cancelled: kpis.cancelledOrders,
    };

    return (Object.keys(counts) as Array<keyof typeof counts>).map((status) => ({
      id: status,
      label: ORDER_STATUS_META[status].label,
      value: counts[status],
    }));
  }, [outletOrders, kpis]);

  const activeOutletMeta = useMemo(
    () => outlets.find((item) => item.outlet.id === selectedOutletId) ?? null,
    [outlets, selectedOutletId]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={selectedOutletName ?? `${selectedBrandName ?? 'Brand'} Dashboard`}
        description={
          selectedBrandName
            ? `${selectedBrandName}${selectedOutletId ? ` • ${selectedOutletId}` : ''} (${isLiveBackend ? 'Central Backend Live' : 'Mock Operational Preview'})`
            : 'Brand management workspace overview'
        }
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/select-workspace')}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Switch Brand
            </Button>
            {hasPermissions(user, ['availability:manage']) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => navigate('/sold-out')}
              >
                <Ban className="h-3.5 w-3.5" />
                Sold Out Controls
              </Button>
            )}
            {hasPermissions(user, ['orders:manage']) && (
              <Button
                type="button"
                size="sm"
                onClick={() => navigate('/orders')}
              >
                <ClipboardList className="h-3.5 w-3.5" />
                Manage Orders
              </Button>
            )}
          </>
        }
      />

      {/* Outlet Identity Banner */}
      <Card className="bg-subtle/40">
        <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            {selectedBrandId && <BrandBadge brandId={selectedBrandId} />}
            <span className="font-mono text-muted-foreground">
              {selectedOutletId}
            </span>
            {activeOutletMeta && (
              <Badge variant="outline">
                {activeOutletMeta.outlet.zone}, {activeOutletMeta.outlet.city}
              </Badge>
            )}
            <Badge variant={isLiveBackend ? 'success' : 'info'} dot>
              {isLiveBackend ? 'Central Backend Live' : 'Mock Preview Only'}
            </Badge>
          </div>
          {hasPermissions(user, ['offers:manage']) && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => navigate('/offers')}
            >
              <Tag className="h-3.5 w-3.5" />
              Open Independent Global Offers
            </Button>
          )}
        </CardContent>
      </Card>

      {/* 8 Required KPI Cards */}
      {isLoading ? (
        <section
          aria-label="Loading KPI cards"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {Array.from({ length: 8 }).map((_, idx) => (
            <StatCardSkeleton key={idx} />
          ))}
        </section>
      ) : (
        <section
          aria-label="Outlet overview KPIs"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <StatCard
            title="Total Orders"
            value={String(kpis.totalOrders)}
            helper="Mock outlet orders logged today"
            icon={ShoppingBag}
            delta="Mock Data"
          />
          <StatCard
            title="Pending Orders"
            value={String(kpis.pendingOrders)}
            helper="Awaiting outlet confirmation"
            icon={Clock}
            delta={kpis.pendingOrders > 0 ? 'Action Needed' : 'Clear'}
            deltaTone={kpis.pendingOrders > 0 ? 'neutral' : 'positive'}
          />
          <StatCard
            title="Preparing Orders"
            value={String(kpis.preparingOrders)}
            helper="Active kitchen preparation tickets"
            icon={Flame}
            delta="In Kitchen"
          />
          <StatCard
            title="Completed Orders"
            value={String(kpis.completedOrders)}
            helper="Marked delivered in mock stream"
            icon={CheckCircle2}
            delta="Delivered"
            deltaTone="positive"
          />
          <StatCard
            title="Cancelled Orders"
            value={String(kpis.cancelledOrders)}
            helper="Mock cancelled / voided orders"
            icon={XCircle}
            delta={kpis.cancelledOrders > 0 ? 'Monitor' : 'Zero'}
            deltaTone={kpis.cancelledOrders > 0 ? 'negative' : 'positive'}
          />
          <StatCard
            title="Today's Revenue"
            value={formatInr(kpis.todaysRevenue)}
            helper="Non-cancelled mock order total"
            icon={IndianRupee}
            delta="Preview Only"
            deltaTone="positive"
          />
          <StatCard
            title="Average Order Value"
            value={formatInr(kpis.averageOrderValue)}
            helper="Mean basket across mock orders"
            icon={Receipt}
            delta="Outlet Scoped"
          />
          <StatCard
            title="Active Menu Items"
            value={`${kpis.activeMenuItems} / ${kpis.totalMenuItems}`}
            helper="Available items at this outlet only"
            icon={UtensilsCrossed}
            delta={
              kpis.activeMenuItems === kpis.totalMenuItems
                ? '100% In Stock'
                : `${kpis.totalMenuItems - kpis.activeMenuItems} Sold Out`
            }
            deltaTone={
              kpis.activeMenuItems === kpis.totalMenuItems
                ? 'positive'
                : 'neutral'
            }
          />
        </section>
      )}

      {/* Order Status Distribution + Quick Module Launch */}
      <section className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Order Pipeline Breakdown</CardTitle>
            <CardDescription>
              Mock orders by lifecycle stage for{' '}
              {selectedOutletName ?? selectedBrandName ?? 'active workspace'}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MiniBarChart
              data={statusChartData}
              formatValue={(value) => `${value} orders`}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Outlet Quick Actions</CardTitle>
            <CardDescription>
              Jump directly to live mock workflows for this outlet.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {hasPermissions(user, ['orders:manage']) && (
              <Button
                type="button"
                variant="outline"
                className="w-full justify-between"
                onClick={() => navigate('/orders')}
              >
                <span>Open Order Management & Timelines</span>
                <ClipboardList className="h-4 w-4 text-muted-foreground" />
              </Button>
            )}
            {hasPermissions(user, ['availability:manage']) && (
              <Button
                type="button"
                variant="outline"
                className="w-full justify-between"
                onClick={() => navigate('/sold-out')}
              >
                <span>Manage Outlet Sold Out Status</span>
                <Ban className="h-4 w-4 text-muted-foreground" />
              </Button>
            )}
            {hasPermissions(user, ['offers:manage']) && (
              <Button
                type="button"
                variant="outline"
                className="w-full justify-between"
                onClick={() => navigate('/offers')}
              >
                <span>Open Global Offers (Independent)</span>
                <Tag className="h-4 w-4 text-muted-foreground" />
              </Button>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
