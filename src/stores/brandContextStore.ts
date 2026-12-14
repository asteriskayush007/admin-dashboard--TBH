import { create } from 'zustand';
import { BrandFilter } from '@/types/brand';

interface BrandContextState {
  activeBrand: BrandFilter;
  setActiveBrand: (brand: BrandFilter) => void;
}

export const useBrandContextStore = create<BrandContextState>((set) => ({
  activeBrand: 'all',
  setActiveBrand: (activeBrand) => set({ activeBrand }),
}));
