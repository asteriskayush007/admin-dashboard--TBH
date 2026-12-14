import { BRAND_LIST } from '@/lib/brands';
import { cn } from '@/lib/cn';
import { useBrandFilter } from '@/hooks/useBrandFilter';
import { BrandFilter } from '@/types/brand';

export function BrandSelector() {
  const { activeBrand, setActiveBrand } = useBrandFilter();

  const options: { id: BrandFilter; label: string; dotClass?: string }[] = [
    { id: 'all', label: 'All Brands' },
    ...BRAND_LIST.map((b) => ({
      id: b.id,
      label: b.shortName,
      dotClass: b.dotClass,
    })),
  ];

  return (
    <div
      className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-border bg-subtle p-1"
      role="tablist"
      aria-label="Filter dashboard by brand"
    >
      {options.map((opt) => {
        const isActive = activeBrand === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => setActiveBrand(opt.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-all',
              isActive
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {opt.dotClass && (
              <span className={cn('h-2 w-2 rounded-full', opt.dotClass)} />
            )}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
