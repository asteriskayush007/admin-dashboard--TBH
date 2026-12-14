import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  MoreHorizontal,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { Textarea } from '@/components/ui/textarea';
import { useOrderMutations } from '@/hooks/useAdminMutations';
import { type AdminBackendOrder, useAdminOrdersQuery } from '@/hooks/useAdminQueries';
import { isCentralApiConfigured } from '@/lib/apiClient';
import { hasPermissions } from '@/lib/permissions';
import { Printer } from 'lucide-react';
import {
  getAllowedNextStatuses,
  ORDER_STATUS_META,
  ORDER_STATUS_ORDER,
} from '@/services/orders/orderTransitions';
import { useAuthStore } from '@/stores/authStore';
import { useMockOrdersStore } from '@/stores/mockOrdersStore';
import { useOutletContextStore } from '@/stores/outletContextStore';
import { usePwaStore } from '@/stores/pwaStore';
import { toast } from '@/stores/toastStore';
import type { OrderStatus, PaymentStatus } from '@/types/orders';

const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; variant: 'success' | 'warning' | 'info' | 'destructive' }
> = {
  paid: { label: 'Paid', variant: 'success' },
  pending: { label: 'Pending', variant: 'warning' },
  refunded: { label: 'Refunded', variant: 'info' },
  failed: { label: 'Failed', variant: 'destructive' },
};

function formatDateTime(iso: string): string {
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

export function OrdersPage() {
  const isOnline = usePwaStore((s) => s.isOnline);
  const user = useAuthStore((s) => s.session?.user);
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedBrandName = useOutletContextStore((s) => s.selectedBrandName);
  const selectedOutletId = useOutletContextStore((s) => s.selectedOutletId);
  const selectedOutletName = useOutletContextStore((s) => s.selectedOutletName);
  const isLiveBackend = isCentralApiConfigured() && !isMock;

  const { data: liveOrders = [], isLoading: liveOrdersLoading, error: liveOrdersError } = useAdminOrdersQuery(
    selectedBrandId,
    selectedOutletId
  );
  const { transitionStatus, reprintReceipt } = useOrderMutations(selectedBrandId, selectedOutletId);

  const orders = useMockOrdersStore((s) => s.orders);
  const transitionOrderStatus = useMockOrdersStore(
    (s) => s.transitionOrderStatus
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    'all' | OrderStatus
  >('all');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<
    'all' | PaymentStatus
  >('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [transitionNote, setTransitionNote] = useState('');
  const [sortBy, setSortBy] = useState<'orderDate' | 'totalAmount' | 'id'>(
    'orderDate'
  );
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Clear transient filters/modals on brand or outlet workspace switch to prevent leakage
  useEffect(() => {
    setSelectedOrderId(null);
    setTransitionNote('');
    setSearchQuery('');
    setOrderStatusFilter('all');
    setPaymentStatusFilter('all');
  }, [selectedBrandId, selectedOutletId]);

  const toggleSort = (field: 'orderDate' | 'totalAmount' | 'id') => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
  };

  const outletOrders = useMemo(() => {
    if (isLiveBackend) {
      return liveOrders.map((o: AdminBackendOrder) => ({
        id: o.order_number,
        backendUuid: o.id,
        brandId: selectedBrandId!,
        outletId: o.outlet_id,
        customerLabel: o.address_snapshot?.recipientName || 'Customer',
        customerContactMask: o.address_snapshot?.piiMasked
          ? `${o.address_snapshot.recipientPhone || 'Masked'} (PII Hidden)`
          : o.address_snapshot?.recipientPhone || '—',
        items: (o.order_items ?? []).map((it) => ({
          id: it.id,
          sku: it.portion_snapshot || 'std',
          name: it.product_name_snapshot,
          quantity: it.quantity,
          unitPrice: Math.round(Number(it.unit_price_paise || 0) / 100),
        })),
        totalAmount: Math.round(Number(o.total_paise || 0) / 100),
        paymentMethod: o.payment_method,
        paymentStatus: (o.payment_status === 'authorized'
          ? 'pending'
          : o.payment_status === 'partially_refunded'
          ? 'refunded'
          : o.payment_status) as PaymentStatus,
        orderStatus: o.status as OrderStatus,
        orderDate: o.placed_at,
        printerStatus: o.printer_job?.status ?? 'not_queued',
        timeline: (o.order_status_history ?? []).map((h, i) => ({
          id: h.id ?? `hist-${i}`,
          status: h.to_status as OrderStatus,
          timestamp: h.created_at ?? o.placed_at,
          actor: 'Server',
          note: h.note ?? '',
        })),
        notes: o.delivery_instruction ?? undefined,
      }));
    }
    if (selectedOutletId) {
      return orders
        .filter((order) => order.outletId === selectedOutletId)
        .map((o) => ({ ...o, backendUuid: o.id, printerStatus: 'mock' }));
    }
    if (selectedBrandId) {
      return orders
        .filter((order) => order.brandId === selectedBrandId)
        .map((o) => ({ ...o, backendUuid: o.id, printerStatus: 'mock' }));
    }
    return [];
  }, [isLiveBackend, liveOrders, orders, selectedOutletId, selectedBrandId]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return outletOrders.filter((order) => {
      if (
        orderStatusFilter !== 'all' &&
        order.orderStatus !== orderStatusFilter
      ) {
        return false;
      }
      if (
        paymentStatusFilter !== 'all' &&
        order.paymentStatus !== paymentStatusFilter
      ) {
        return false;
      }
      if (!q) return true;

      const itemsMatch = order.items.some(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q)
      );

      return (
        order.id.toLowerCase().includes(q) ||
        order.customerLabel.toLowerCase().includes(q) ||
        itemsMatch
      );
    }).sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'totalAmount') {
        return (a.totalAmount - b.totalAmount) * mul;
      }
      if (sortBy === 'id') {
        return a.id.localeCompare(b.id) * mul;
      }
      return a.orderDate.localeCompare(b.orderDate) * mul;
    });
  }, [
    outletOrders,
    searchQuery,
    orderStatusFilter,
    paymentStatusFilter,
    sortBy,
    sortDir,
  ]);

  const selectedOrder = useMemo(
    () => outletOrders.find((order) => order.id === selectedOrderId) ?? null,
    [outletOrders, selectedOrderId]
  );

  const handleTransition = async (orderId: string, nextStatus: OrderStatus) => {
    if (!isOnline || !navigator.onLine) {
      toast.error(
        'Offline Security Guard',
        'Order status transitions and payment-linked actions are disabled while offline.'
      );
      return;
    }

    if (isLiveBackend) {
      const target = outletOrders.find((o) => o.id === orderId || o.backendUuid === orderId);
      await transitionStatus.mutateAsync({
        orderId: target?.backendUuid ?? orderId,
        nextStatus,
        note: transitionNote,
      });
      setTransitionNote('');
      return;
    }

    const actor = user?.fullName ?? 'Admin Preview';
    const result = transitionOrderStatus({
      orderId,
      nextStatus,
      actor,
      note: transitionNote,
    });

    if (result.ok) {
      toast.success(
        'Mock Status Updated',
        `${orderId}: ${result.message} (No backend processing occurred)`
      );
      setTransitionNote('');
    } else {
      toast.error('Transition Blocked', result.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Order Management"
        description={`${isLiveBackend ? 'Live order queue' : 'Mock order queue'} for ${selectedOutletName ?? selectedBrandName ?? 'active brand'}${selectedOutletId ? ` (${selectedOutletId})` : ''}.`}
        actions={
          <div className="flex items-center gap-2">
            {selectedBrandId && <BrandBadge brandId={selectedBrandId} />}
            <Badge variant={isLiveBackend ? 'success' : 'outline'} dot>
              {isLiveBackend ? 'Central Backend Live' : 'Mock Preview'}
            </Badge>
          </div>
        }
      />

      {liveOrdersError && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {liveOrdersError instanceof Error ? liveOrdersError.message : 'Unable to fetch live orders.'}
        </div>
      )}

      {liveOrdersLoading && isLiveBackend && (
        <div className="rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
          Loading live outlet orders...
        </div>
      )}

      {/* Search & Filter Bar */}
      <Card>
        <CardHeader className="gap-4 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle>Outlet Order Queue</CardTitle>
            <CardDescription className="mt-1">
              Click any order to inspect itemized details, lifecycle timeline, and allowed status transitions.
            </CardDescription>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="w-full sm:w-56">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, customer, item..."
                leadingIcon={<Search className="h-3.5 w-3.5" />}
                aria-label="Search orders"
              />
            </div>

            <div className="w-full sm:w-44">
              <Select
                value={orderStatusFilter}
                onChange={(e) =>
                  setOrderStatusFilter(e.target.value as 'all' | OrderStatus)
                }
                aria-label="Filter by order status"
              >
                <option value="all">All Order Statuses</option>
                {ORDER_STATUS_ORDER.map((status) => (
                  <option key={status} value={status}>
                    {ORDER_STATUS_META[status].label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="w-full sm:w-40">
              <Select
                value={paymentStatusFilter}
                onChange={(e) =>
                  setPaymentStatusFilter(
                    e.target.value as 'all' | PaymentStatus
                  )
                }
                aria-label="Filter by payment status"
              >
                <option value="all">All Payments</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="refunded">Refunded</option>
                <option value="failed">Failed</option>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {filteredOrders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={ClipboardList}
                badgeText="Empty Order Queue"
                title="No mock orders match your filters"
                description="Reset your search or status filters to view outlet orders."
                actionLabel="Reset Filters"
                onAction={() => {
                  setSearchQuery('');
                  setOrderStatusFilter('all');
                  setPaymentStatusFilter('all');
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
                      onClick={() => toggleSort('id')}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Order ID
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead className="text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('totalAmount')}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Total
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Order Status</TableHead>
                  <TableHead>Printer</TableHead>
                  <TableHead>
                    <button
                      type="button"
                      onClick={() => toggleSort('orderDate')}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Order Date
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead className="w-12 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.map((order) => {
                  const orderMeta = ORDER_STATUS_META[order.orderStatus];
                  const paymentMeta = PAYMENT_STATUS_META[order.paymentStatus];
                  const allowedNext = getAllowedNextStatuses(order.orderStatus);
                  const itemSummary = order.items
                    .map((i) => `${i.quantity}× ${i.name}`)
                    .join(', ');

                  return (
                    <TableRow
                      key={order.id}
                      className="cursor-pointer"
                      onClick={() => {
                        setSelectedOrderId(order.id);
                        setTransitionNote('');
                      }}
                    >
                      <TableCell className="whitespace-nowrap font-mono text-xs font-semibold text-foreground">
                        {order.id}
                      </TableCell>
                      <TableCell>
                        <div className="min-w-[140px]">
                          <p className="font-medium text-foreground">
                            {order.customerLabel}
                          </p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {order.customerContactMask}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="max-w-[240px] truncate text-xs text-muted-foreground">
                          {itemSummary}
                        </p>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right font-mono font-semibold tabular-nums">
                        ₹{order.totalAmount.toLocaleString('en-IN')}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant={paymentMeta.variant} dot>
                          {paymentMeta.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant={orderMeta.badgeVariant} dot>
                          {orderMeta.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge
                          variant={
                            order.printerStatus === 'printed'
                              ? 'success'
                              : order.printerStatus === 'failed'
                              ? 'destructive'
                              : 'outline'
                          }
                        >
                          {order.printerStatus}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                        {formatDateTime(order.orderDate)}
                      </TableCell>
                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-subtle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            aria-label={`Actions for ${order.id}`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="right" className="w-52">
                            <DropdownMenuLabel>Order Actions</DropdownMenuLabel>
                            <DropdownMenuItem
                              onClick={() => {
                                setSelectedOrderId(order.id);
                                setTransitionNote('');
                              }}
                            >
                              <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                              Details & Timeline
                            </DropdownMenuItem>
                            {allowedNext.map((nextStatus) => (
                              <DropdownMenuItem
                                key={nextStatus}
                                destructive={nextStatus === 'cancelled'}
                                onClick={() =>
                                  handleTransition(order.id, nextStatus)
                                }
                              >
                                <ArrowRight className="h-3.5 w-3.5" />
                                Mark {ORDER_STATUS_META[nextStatus].label}
                              </DropdownMenuItem>
                            ))}
                            {isLiveBackend && hasPermissions(user, ['printer:dispatch']) && (
                              <DropdownMenuItem
                                onClick={() =>
                                  void reprintReceipt.mutateAsync(order.backendUuid)
                                }
                              >
                                <Printer className="h-3.5 w-3.5" />
                                Reprint Kitchen Slip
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

      {/* Order Details + Status Timeline + Transition Dialog */}
      <Dialog
        open={selectedOrder !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedOrderId(null);
        }}
      >
        {selectedOrder && (
          <DialogContent
            className="max-w-2xl"
            onClose={() => setSelectedOrderId(null)}
          >
            <DialogHeader>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="font-mono">
                  {selectedOrder.id}
                </Badge>
                <Badge
                  variant={
                    ORDER_STATUS_META[selectedOrder.orderStatus].badgeVariant
                  }
                  dot
                >
                  {ORDER_STATUS_META[selectedOrder.orderStatus].label}
                </Badge>
                <Badge
                  variant={
                    PAYMENT_STATUS_META[selectedOrder.paymentStatus].variant
                  }
                  dot
                >
                  Payment: {PAYMENT_STATUS_META[selectedOrder.paymentStatus].label}
                </Badge>
              </div>
              <DialogTitle>{selectedOrder.customerLabel}</DialogTitle>
              <DialogDescription>
                {selectedOrder.customerContactMask} • Ordered{' '}
                {formatDateTime(selectedOrder.orderDate)} • Outlet{' '}
                <span className="font-mono">{selectedOrder.outletId}</span>
              </DialogDescription>
            </DialogHeader>

            {/* Line Items */}
            <div className="mt-4 rounded-xl border border-border bg-subtle/40 p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Order Items
              </p>
              <div className="space-y-2 text-sm">
                {selectedOrder.items.map((item) => (
                  <div
                    key={item.sku}
                    className="flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="font-medium text-foreground">
                        {item.quantity} × {item.name}
                      </span>
                      <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                        {item.sku}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-foreground">
                      ₹{(item.quantity * item.unitPrice).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t border-border pt-2 font-semibold">
                  <span>Total Amount (Mock)</span>
                  <span className="font-mono tabular-nums">
                    ₹{selectedOrder.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>

            {/* Status Timeline */}
            <div className="mt-4 space-y-2.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                Status Timeline
              </p>
              <ol className="space-y-2.5 border-l-2 border-border pl-4">
                {selectedOrder.timeline.map((step, idx) => (
                  <li key={`${step.status}-${idx}`} className="relative text-xs">
                    <span className="absolute -left-[21px] top-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                    </span>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {ORDER_STATUS_META[step.status].label}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {formatDateTime(step.timestamp)}
                      </span>
                    </div>
                    <p className="text-muted-foreground">
                      Actor: {step.actor}
                      {step.note ? ` — ${step.note}` : ''}
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            {/* Backend-Ready Transition Controls */}
            <div className="mt-5 space-y-3 rounded-xl border border-border bg-subtle/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <ShieldCheck className="h-3.5 w-3.5 text-muted-foreground" />
                  Allowed Status Transitions (Mock Preview)
                </p>
                <Badge variant="outline" className="text-[10px]">
                  Backend Validation Ready
                </Badge>
              </div>

              {getAllowedNextStatuses(selectedOrder.orderStatus).length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Order is in a terminal state (
                  {ORDER_STATUS_META[selectedOrder.orderStatus].label}). No
                  further transitions are permitted.
                </p>
              ) : (
                <>
                  <FormField
                    label="Transition Note (Optional)"
                    htmlFor="order-transition-note"
                  >
                    <Textarea
                      id="order-transition-note"
                      rows={2}
                      value={transitionNote}
                      onChange={(e) => setTransitionNote(e.target.value)}
                      placeholder="Add kitchen or dispatch note..."
                    />
                  </FormField>

                  <div className="flex flex-wrap gap-2">
                    {getAllowedNextStatuses(selectedOrder.orderStatus).map(
                      (nextStatus) => (
                        <Button
                          key={nextStatus}
                          type="button"
                          size="sm"
                          disabled={!isOnline}
                          variant={
                            nextStatus === 'cancelled' ? 'destructive' : 'default'
                          }
                          onClick={() =>
                            handleTransition(selectedOrder.id, nextStatus)
                          }
                        >
                          Move to {ORDER_STATUS_META[nextStatus].label}
                        </Button>
                      )
                    )}
                  </div>
                </>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedOrderId(null)}
              >
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
