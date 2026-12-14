import { useMemo } from 'react';
import { useBrandContextStore } from '@/stores/brandContextStore';
import { BrandId } from '@/types/brand';

export function useBrandFilter() {
  const activeBrand = useBrandContextStore((state) => state.activeBrand);
  const setActiveBrand = useBrandContextStore((state) => state.setActiveBrand);

  const filterByBrand = useMemo(() => {
    return <T extends { brandId: BrandId }>(items: T[]): T[] => {
      if (activeBrand === 'all') return items;
      return items.filter((item) => item.brandId === activeBrand);
    };
  }, [activeBrand]);

  return {
    activeBrand,
    setActiveBrand,
    filterByBrand,
  };
}
