import { BrandDefinition, BrandFilter, BrandId } from '@/types/brand';

export const BRAND_REGISTRY: Record<BrandId, BrandDefinition> = {
  tbh: {
    id: 'tbh',
    name: 'TBH – The Biryani Heritage',
    shortName: 'TBH',
    tagline: 'Royal Awadhi & Dum Pukht Delicacies',
    cuisineFocus: 'Dum Biryani, Galauti Kebabs, Nawabi Curries',
    accentHex: '#DB2777', // Pink-inspired brand identity
    badgeBgClass:
      'bg-pink-50 border border-pink-200 dark:bg-pink-950/50 dark:border-pink-800/70',
    badgeTextClass: 'text-pink-700 dark:text-pink-300',
    dotClass: 'bg-pink-500',
  },
  bawaal: {
    id: 'bawaal',
    name: 'The Bawaal Food',
    shortName: 'The Bawaal Food',
    tagline: 'Khane Mein Bawaal, Taste Mein Kamaal!',
    cuisineFocus: 'Tawa Kathi Rolls, Himalayan Momos, Desi Chinese',
    accentHex: '#EA580C', // Yellow/Orange-inspired brand identity
    badgeBgClass:
      'bg-amber-50 border border-amber-200 dark:bg-amber-950/50 dark:border-amber-800/70',
    badgeTextClass: 'text-amber-800 dark:text-amber-300',
    dotClass: 'bg-amber-500',
  },
  'crave-it': {
    id: 'crave-it',
    name: 'Crave It',
    shortName: 'Crave It',
    tagline: 'Bhookh lagi hai? Crave It ho jayega.',
    cuisineFocus: 'Multi-Kitchen Biryani, Pizza, Chaat, Thalis, Desserts',
    accentHex: '#E11D48', // Red/Pink-inspired brand identity
    badgeBgClass:
      'bg-rose-50 border border-rose-200 dark:bg-rose-950/50 dark:border-rose-800/70',
    badgeTextClass: 'text-rose-700 dark:text-rose-300',
    dotClass: 'bg-rose-500',
  },
};

export const BRAND_LIST: BrandDefinition[] = [
  BRAND_REGISTRY.tbh,
  BRAND_REGISTRY.bawaal,
  BRAND_REGISTRY['crave-it'],
];

export function getBrandLabel(filter: BrandFilter): string {
  if (filter === 'all') return 'All Brands';
  return BRAND_REGISTRY[filter].shortName;
}
