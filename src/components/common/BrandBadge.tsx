import { BRAND_REGISTRY } from '@/lib/brands';
import { cn } from '@/lib/cn';
import { BrandId } from '@/types/brand';

interface BrandBadgeProps {
  brandId: BrandId;
  className?: string;
}

export function BrandBadge({ brandId, className }: BrandBadgeProps) {
  const brand = BRAND_REGISTRY[brandId];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        brand.badgeBgClass,
        brand.badgeTextClass,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', brand.dotClass)} />
      {brand.shortName}
    </span>
  );
}
