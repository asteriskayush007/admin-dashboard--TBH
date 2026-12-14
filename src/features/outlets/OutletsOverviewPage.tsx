import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Lock, Search } from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { StatCardSkeleton } from '@/components/ui/skeleton';
import { useWorkspaceDirectory } from '@/hooks/useWorkspaceDirectory';
import { useOutletContextStore } from '@/stores/outletContextStore';
import { toast } from '@/stores/toastStore';
import type { OutletWithAccess } from '@/types/workspace';

export function OutletsOverviewPage() {
  const navigate = useNavigate();
  const { outlets, isLoading } = useWorkspaceDirectory();
  const selectedOutletId = useOutletContextStore((s) => s.selectedOutletId);
  const selectOutlet = useOutletContextStore((s) => s.selectOutlet);
  const [search, setSearch] = useState('');

  const filteredOutlets = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return outlets;
    return outlets.filter(
      ({ outlet, brand }) =>
        outlet.name.toLowerCase().includes(term) ||
        outlet.id.toLowerCase().includes(term) ||
        outlet.zone.toLowerCase().includes(term) ||
        brand.name.toLowerCase().includes(term)
    );
  }, [outlets, search]);

  const handleOpenOutlet = (item: OutletWithAccess) => {
    if (!item.hasAccess) return;
    selectOutlet({
      brandId: item.brand.id,
      brandName: item.brand.name,
      outletId: item.outlet.id,
      outletName: item.outlet.name,
    });
    toast.success('Switched Outlet Workspace', item.outlet.name);
    navigate('/');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Outlets & Kitchens"
        description="Permission-aware outlet directory scoped per brand."
        actions={
          <div className="w-full sm:w-64">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search outlet, ID, or zone..."
              leadingIcon={<Search className="h-3.5 w-3.5" />}
              aria-label="Search outlets"
            />
          </div>
        }
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <StatCardSkeleton key={idx} />
          ))}
        </div>
      ) : filteredOutlets.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No Matching Outlets"
          description="Try clearing the search query to see all mock outlets."
          actionLabel="Clear Search"
          onAction={() => setSearch('')}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredOutlets.map((item) => {
            const { outlet, hasAccess } = item;
            const isActive = selectedOutletId === outlet.id;

            return (
              <Card key={outlet.id}>
                <CardContent className="space-y-3.5 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <BrandBadge brandId={outlet.brandId} />
                    <Badge
                      variant={
                        outlet.status === 'open'
                          ? 'success'
                          : outlet.status === 'paused'
                          ? 'warning'
                          : 'outline'
                      }
                      dot
                    >
                      {outlet.status}
                    </Badge>
                  </div>
                  <div>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {outlet.id}
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold">{outlet.name}</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {outlet.zone}, {outlet.city}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                    <span>Queue: {outlet.activeOrders}</span>
                    <span>Prep SLA: {outlet.avgPrepMinutes}m</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={isActive ? 'default' : 'outline'}
                    className="w-full"
                    disabled={!hasAccess}
                    onClick={() => handleOpenOutlet(item)}
                  >
                    {!hasAccess ? (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        Access Restricted
                      </>
                    ) : isActive ? (
                      'Current Workspace'
                    ) : (
                      <>
                        Enter Workspace
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
