import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { ADMIN_NAV_GROUPS } from '@/routes/routeConfig';
import { useOutletContextStore } from '@/stores/outletContextStore';

export function Breadcrumbs() {
  const location = useLocation();
  const selectedBrandName = useOutletContextStore((s) => s.selectedBrandName);
  const selectedOutletName = useOutletContextStore((s) => s.selectedOutletName);

  const flatNavItems = ADMIN_NAV_GROUPS.flatMap((group) => group.items);
  const currentItem = flatNavItems.find((item) => item.path === location.pathname);
  const isGlobalOffers = location.pathname === '/offers';

  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
    >
      <Link
        to="/select-workspace"
        className="font-medium transition-colors hover:text-foreground"
      >
        Brands
      </Link>

      <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />

      {isGlobalOffers ? (
        <span className="font-semibold text-foreground">
          Global Offers (Cross-Brand)
        </span>
      ) : (
        <>
          {selectedBrandName && (
            <>
              <Link
                to="/"
                className="font-medium transition-colors hover:text-foreground"
              >
                {selectedOutletName
                  ? `${selectedBrandName} (${selectedOutletName})`
                  : selectedBrandName}
              </Link>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </>
          )}
          <span className="font-semibold text-foreground">
            {currentItem?.label ?? 'Workspace'}
          </span>
        </>
      )}
    </nav>
  );
}
