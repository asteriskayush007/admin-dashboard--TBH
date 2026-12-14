import { useNavigate } from 'react-router-dom';
import { ArrowRight, Lock } from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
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
import { StatCardSkeleton } from '@/components/ui/skeleton';
import { useWorkspaceDirectory } from '@/hooks/useWorkspaceDirectory';
import { useOutletContextStore } from '@/stores/outletContextStore';

export function BrandsOverviewPage() {
  const navigate = useNavigate();
  const { brands, isLoading } = useWorkspaceDirectory();
  const selectBrand = useOutletContextStore((s) => s.selectBrand);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Brands Directory"
        description="Independent brand configuration profiles for TBH, The Bawaal Food, and Crave It."
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <StatCardSkeleton key={idx} />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {brands.map(({ brand, totalOutlets, accessibleOutlets, hasAccess }) => (
            <Card key={brand.id} className={!hasAccess ? 'opacity-75' : undefined}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <BrandBadge brandId={brand.id} />
                  <Badge variant="outline">
                    {accessibleOutlets} / {totalOutlets} Permitted
                  </Badge>
                </div>
                <CardTitle className="pt-2">{brand.name}</CardTitle>
                <CardDescription>{brand.tagline}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-muted-foreground">
                <p>
                  <span className="font-semibold text-foreground">Cuisine:</span>{' '}
                  {brand.cuisineFocus}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full"
                  disabled={!hasAccess}
                  onClick={() => {
                    selectBrand(brand.id, brand.name);
                    navigate('/select-workspace');
                  }}
                >
                  {hasAccess ? (
                    <>
                      Select Outlet in {brand.shortName}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      Restricted for Role
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
