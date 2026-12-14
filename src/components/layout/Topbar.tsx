import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bell,
  Building2,
  Check,
  ChevronDown,
  Clock,
  Lock,
  LogOut,
  Menu,
  Palette,
  ShieldAlert,
  ShieldCheck,
  Store,
  Tag,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { BrandBadge } from '@/components/common/BrandBadge';
import { PwaInstallButton } from '@/components/common/PwaStatusBar';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { useWorkspaceDirectory } from '@/hooks/useWorkspaceDirectory';
import { hasPermissions, ROLE_METADATA } from '@/lib/permissions';
import { MOCK_CATALOG_ITEMS } from '@/services/inventory/mockCatalogAvailability';
import { useAuthStore } from '@/stores/authStore';
import { useMockOrdersStore } from '@/stores/mockOrdersStore';
import { useOutletAvailabilityStore } from '@/stores/outletAvailabilityStore';
import { useOutletContextStore } from '@/stores/outletContextStore';
import { useUiStore } from '@/stores/uiStore';
import { toast } from '@/stores/toastStore';

export function Topbar() {
  const navigate = useNavigate();
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const session = useAuthStore((s) => s.session);
  const logout = useAuthStore((s) => s.logout);
  const expireSession = useAuthStore((s) => s.expireSession);

  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedOutletId = useOutletContextStore((s) => s.selectedOutletId);
  const selectedOutletName = useOutletContextStore((s) => s.selectedOutletName);
  const switchBrand = useOutletContextStore((s) => s.switchBrand);
  const switchOutlet = useOutletContextStore((s) => s.switchOutlet);

  const { brands, outlets } = useWorkspaceDirectory();
  const orders = useMockOrdersStore((s) => s.orders);
  const recordsByOutletItem = useOutletAvailabilityStore(
    (s) => s.recordsByOutletItem
  );

  const [notificationsCleared, setNotificationsCleared] = useState(false);

  const user = session?.user;
  const initials =
    user?.fullName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'OP';

  const currentBrandOutlets = useMemo(() => {
    if (!selectedBrandId) return outlets.filter((o) => o.hasAccess);
    return outlets.filter((o) => o.outlet.brandId === selectedBrandId);
  }, [outlets, selectedBrandId]);

  const mockNotifications = useMemo(() => {
    const items: Array<{ id: string; title: string; detail: string; path: string }> = [];

    const scopeId = selectedOutletId ?? selectedBrandId;
    if (scopeId) {
      const pendingOrders = orders.filter((o) =>
        selectedOutletId
          ? o.outletId === selectedOutletId && o.orderStatus === 'pending'
          : o.brandId === selectedBrandId && o.orderStatus === 'pending'
      );
      if (pendingOrders.length > 0) {
        items.push({
          id: 'notif-pending',
          title: `${pendingOrders.length} Pending Mock Order(s)`,
          detail: `Awaiting confirmation in ${selectedOutletName ?? selectedBrandId}`,
          path: '/orders',
        });
      }

      const soldOutCount = Object.values(recordsByOutletItem).filter(
        (rec) => rec.outletId === scopeId && !rec.isAvailable
      ).length;
      if (soldOutCount > 0) {
        items.push({
          id: 'notif-soldout',
          title: `${soldOutCount} Item(s) Marked Sold Out`,
          detail: `Isolated to ${selectedOutletName ?? scopeId} (${MOCK_CATALOG_ITEMS.length} catalog SKUs)`,
          path: '/sold-out',
        });
      }
    }

    items.push({
      id: 'notif-mock',
      title: 'Mock Workspace Mode Active',
      detail: 'No real order or payment processing is connected.',
      path: '/select-workspace',
    });

    return items;
  }, [orders, recordsByOutletItem, selectedOutletId, selectedBrandId, selectedOutletName]);

  const unreadCount = notificationsCleared ? 0 : mockNotifications.length;

  const handleLogout = async () => {
    await logout();
    toast.info('Signed Out', 'Mock preview session cleared.');
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-2.5 border-b border-border bg-card/90 px-4 py-2.5 backdrop-blur sm:px-6">
      {/* Left: Mobile Trigger + Brand Switcher + Outlet Switcher */}
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="shrink-0 md:hidden"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </Button>

        {/* Brand Switcher */}
        <DropdownMenu>
          <DropdownMenuTrigger
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-subtle/60 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Switch active brand"
          >
            <Store className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            {selectedBrandId ? (
              <BrandBadge brandId={selectedBrandId} />
            ) : (
              <span>Select Brand</span>
            )}
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </DropdownMenuTrigger>

          <DropdownMenuContent align="left" className="w-60">
            <DropdownMenuLabel>Brand Switcher</DropdownMenuLabel>
            {brands.map((summary) => {
              const isCurrent = selectedBrandId === summary.brand.id;
              return (
                <DropdownMenuItem
                  key={summary.brand.id}
                  disabled={!summary.hasAccess}
                  onClick={() => {
                    switchBrand(summary.brand.id, summary.brand.name);
                    setNotificationsCleared(false);
                    toast.success('Brand Workspace Switched', summary.brand.name);
                  }}
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${summary.brand.dotClass}`}
                  />
                  <span className="flex-1 truncate">{summary.brand.name}</span>
                  {!summary.hasAccess ? (
                    <Lock className="h-3 w-3 text-muted-foreground" />
                  ) : isCurrent ? (
                    <Check className="h-3.5 w-3.5 text-primary" />
                  ) : null}
                </DropdownMenuItem>
              );
            })}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate('/select-workspace')}>
              <ArrowLeftRight className="h-3.5 w-3.5 text-muted-foreground" />
              All Brands & Outlets
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Outlet Switcher */}
        <DropdownMenu>
          <DropdownMenuTrigger
            className="inline-flex h-9 max-w-[230px] items-center gap-2 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground shadow-sm transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-[290px]"
            aria-label="Switch active outlet"
          >
            <Building2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">
              {selectedOutletName ?? 'Brand Workspace'}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          </DropdownMenuTrigger>

          <DropdownMenuContent align="left" className="w-72">
            <DropdownMenuLabel>Outlet Switcher</DropdownMenuLabel>
            {currentBrandOutlets.map((item) => {
              const isCurrent = selectedOutletId === item.outlet.id;
              return (
                <DropdownMenuItem
                  key={item.outlet.id}
                  disabled={!item.hasAccess}
                  onClick={() => {
                    switchOutlet({
                      brandId: item.brand.id,
                      brandName: item.brand.name,
                      outletId: item.outlet.id,
                      outletName: item.outlet.name,
                    });
                    setNotificationsCleared(false);
                    toast.success('Switched Outlet', item.outlet.name);
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{item.outlet.name}</p>
                    <p className="font-mono text-[10px] text-muted-foreground">
                      {item.outlet.id}
                    </p>
                  </div>
                  {!item.hasAccess ? (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  ) : isCurrent ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                  ) : null}
                </DropdownMenuItem>
              );
            })}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate('/select-workspace')}>
              <ArrowLeftRight className="h-3.5 w-3.5 text-muted-foreground" />
              Open Workspace Picker
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Right: Independent Global Offers + Notifications + Theme + Admin Profile */}
      <div className="flex shrink-0 items-center gap-2">
        {hasPermissions(user, ['offers:manage']) && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="hidden xl:inline-flex"
            onClick={() => navigate('/offers')}
          >
            <Tag className="h-3.5 w-3.5" />
            Global Offers
          </Button>
        )}

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Open notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                {unreadCount}
              </span>
            )}
          </DropdownMenuTrigger>

          <DropdownMenuContent align="right" className="w-72">
            <div className="flex items-center justify-between px-2.5 py-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Outlet Notifications
              </span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => setNotificationsCleared(true)}
                  className="text-[11px] font-medium text-foreground underline-offset-2 hover:underline"
                >
                  Mark read
                </button>
              )}
            </div>
            <DropdownMenuSeparator />
            {mockNotifications.map((notif) => (
              <DropdownMenuItem
                key={notif.id}
                onClick={() => navigate(notif.path)}
                className="flex-col items-start gap-0.5 py-2"
              >
                <span className="text-xs font-semibold text-foreground">
                  {notif.title}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {notif.detail}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <PwaInstallButton />
        <ThemeToggle />

        {/* Admin Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground shadow-sm transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Open admin profile menu"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-primary text-[10px] font-semibold text-primary-foreground">
              {initials}
            </span>
            <span className="hidden sm:inline">
              {user ? ROLE_METADATA[user.role].label : 'Admin'}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </DropdownMenuTrigger>

          <DropdownMenuContent align="right" className="w-60">
            <DropdownMenuLabel>
              {user ? user.email : 'Mock Operator'}
            </DropdownMenuLabel>
            <DropdownMenuItem onClick={() => navigate('/select-workspace')}>
              <ArrowLeftRight className="h-3.5 w-3.5 text-muted-foreground" />
              Switch Brand / Outlet
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate('/design-system')}>
              <Palette className="h-3.5 w-3.5 text-muted-foreground" />
              Design System & Tokens
            </DropdownMenuItem>
            {user?.permissions.includes('auth:manage') && (
              <DropdownMenuItem onClick={() => navigate('/auth')}>
                <ShieldCheck className="h-3.5 w-3.5 text-muted-foreground" />
                Access Control & RBAC
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => expireSession()}>
              <Clock className="h-3.5 w-3.5 text-amber-500" />
              Simulate Session Expired
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate('/unauthorized')}>
              <ShieldAlert className="h-3.5 w-3.5 text-muted-foreground" />
              Preview Unauthorized Screen
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
