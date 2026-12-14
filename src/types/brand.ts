export type BrandId = 'tbh' | 'bawaal' | 'crave-it';

export type BrandFilter = 'all' | BrandId;

export type ThemeMode = 'light' | 'dark';

export interface BrandDefinition {
  id: BrandId;
  name: string;
  shortName: string;
  tagline: string;
  cuisineFocus: string;
  accentHex: string;
  badgeBgClass: string;
  badgeTextClass: string;
  dotClass: string;
}

export interface OutletPreview {
  id: string;
  brandId: BrandId;
  name: string;
  area: string;
  city: string;
  status: 'open' | 'paused' | 'maintenance';
  activeOrders: number;
  avgPrepMinutes: number;
}
