export type ModuleMaturity = 'foundation' | 'planned';

export interface OverviewMetric {
  id: string;
  label: string;
  value: string;
  helper: string;
  brandScope?: 'all' | 'tbh' | 'bawaal' | 'crave-it';
}
