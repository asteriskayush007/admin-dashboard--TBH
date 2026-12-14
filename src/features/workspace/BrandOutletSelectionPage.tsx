import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Globe2,
  Lock,
  LogOut,
  Tag,
  Utensils,
} from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
import { PwaInstallButton } from '@/components/common/PwaStatusBar';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { useWorkspaceDirectory } from '@/hooks/useWorkspaceDirectory';
import { BRAND_LIST } from '@/lib/brands';
import {
  canAccessBrand,
  hasPermissions,
  ROLE_METADATA,
} from '@/lib/permissions';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/stores/authStore';
import { useBrandContextStore } from '@/stores/brandContextStore';
import { useOutletContextStore } from '@/stores/outletContextStore';
import type { BrandDefinition, BrandId } from '@/types/brand';

const BRAND_MONOGRAMS: Record<BrandId, string> = {
  tbh: 'TBH',
  bawaal: 'BF',
  'crave-it': 'CI',
};

export function BrandOutletSelectionPage() {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const logout = useAuthStore((s) => s.logout);
  const user = session?.user;

  const { outlets } = useWorkspaceDirectory();
  const [chosenOutlets, setChosenOutlets] = useState<Partial<Record<BrandId, string>>>({});

  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const switchBrand = useOutletContextStore((s) => s.switchBrand);
  const selectOutlet = useOutletContextStore((s) => s.selectOutlet);
  const setActiveBrandFilter = useBrandContextStore((s) => s.setActiveBrand);

  const canManageOffers = hasPermissions(user, ['offers:manage']);

  const handleOpenBrandDashboard = (brand: BrandDefinition) => {
    if (!canAccessBrand(user, brand.id)) return;
    const realBrandOutlets = outlets.filter(
      (entry) => entry.outlet.brandId === brand.id && entry.hasAccess && !entry.outlet.isMockData
    );
    const chosenId = chosenOutlets[brand.id];
    const targetOutlet =
      realBrandOutlets.find((o) => o.outlet.id === chosenId) ?? realBrandOutlets[0];

    if (targetOutlet) {
      selectOutlet({
        brandId: brand.id,
        brandName: brand.name,
        outletId: targetOutlet.outlet.id,
        outletName: targetOutlet.outlet.name,
      });
    } else {
      switchBrand(brand.id, brand.name);
    }

    setActiveBrandFilter(brand.id);
    navigate('/');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-background text-foreground">
      {/* Clean Top Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Utensils className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-foreground">
                Admin Dashboard
              </p>
              <p className="text-[11px] text-muted-foreground">
                {user
                  ? `${user.email} • ${ROLE_METADATA[user.role].label}`
                  : 'Multi-Brand Control Plane'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <PwaInstallButton />
            <ThemeToggle />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleLogout}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8 sm:px-6 lg:py-10">
        {/* Heading */}
        <section className="space-y-1.5">
          <h1 className="type-display text-foreground">Select a Brand</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Open a brand-specific management dashboard below, or access Global
            Offers independently across all three brands.
          </p>
        </section>

        {/* Three Primary Brand Cards */}
        <section
          aria-label="Brands"
          className="grid gap-5 md:grid-cols-3"
        >
          {BRAND_LIST.map((brand) => {
            const permitted = canAccessBrand(user, brand.id);
            const isSelected = selectedBrandId === brand.id;

            return (
              <Card
                key={brand.id}
                className={cn(
                  'flex flex-col justify-between transition-shadow hover:shadow-elevated',
                  isSelected && 'ring-2 ring-primary',
                  !permitted && 'opacity-75'
                )}
              >
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-black/10 text-xs font-bold tracking-tight text-white shadow-sm"
                      style={{ backgroundColor: brand.accentHex }}
                      aria-hidden="true"
                    >
                      {BRAND_MONOGRAMS[brand.id]}
                    </div>
                    <BrandBadge brandId={brand.id} />
                  </div>

                  <div className="space-y-1.5">
                    <CardTitle className="text-base">{brand.name}</CardTitle>
                    <CardDescription>{brand.tagline}</CardDescription>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-0">
                  <p className="text-xs text-muted-foreground">
                    {brand.cuisineFocus}
                  </p>

                  {(() => {
                    const realBrandOutlets = outlets.filter(
                      (entry) =>
                        entry.outlet.brandId === brand.id &&
                        entry.hasAccess &&
                        !entry.outlet.isMockData
                    );
                    if (!permitted || realBrandOutlets.length <= 1) return null;
                    return (
                      <div className="space-y-1">
                        <label
                          htmlFor={`outlet-pick-${brand.id}`}
                          className="text-[11px] font-medium text-muted-foreground"
                        >
                          Select Active Outlet
                        </label>
                        <Select
                          id={`outlet-pick-${brand.id}`}
                          value={chosenOutlets[brand.id] ?? realBrandOutlets[0]?.outlet.id ?? ''}
                          onChange={(e) =>
                            setChosenOutlets((prev) => ({
                              ...prev,
                              [brand.id]: e.target.value,
                            }))
                          }
                        >
                          {realBrandOutlets.map((entry) => (
                            <option key={entry.outlet.id} value={entry.outlet.id}>
                              {entry.outlet.name}
                            </option>
                          ))}
                        </Select>
                      </div>
                    );
                  })()}

                  {permitted ? (
                    <Button
                      type="button"
                      size="sm"
                      className="w-full"
                      onClick={() => handleOpenBrandDashboard(brand)}
                    >
                      Open Dashboard
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="w-full"
                      disabled
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Access Restricted
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </section>

        {/* Independent Global Offers Section */}
        <section aria-label="Global Offers">
          <Card className="border-border bg-subtle/40">
            <CardContent className="flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="info" dot>
                    Independent Module
                  </Badge>
                  <Badge variant="outline">
                    TBH • The Bawaal Food • Crave It
                  </Badge>
                </div>

                <div className="flex items-center gap-2">
                  <Globe2 className="h-5 w-5 text-foreground" />
                  <h2 className="type-h2 text-foreground">Global Offers</h2>
                </div>

                <p className="max-w-2xl text-sm text-muted-foreground">
                  Manage cross-brand promotions and loyalty campaigns
                  independently without selecting a brand dashboard. Supports
                  targeting specific brands and future audited outlets.
                </p>
              </div>

              <div className="shrink-0">
                {canManageOffers ? (
                  <Button
                    type="button"
                    size="default"
                    variant="outline"
                    onClick={() => navigate('/offers')}
                  >
                    <Tag className="h-4 w-4" />
                    Open Global Offers
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="default"
                    variant="outline"
                    disabled
                  >
                    <Lock className="h-4 w-4" />
                    Requires Offers Permission
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
