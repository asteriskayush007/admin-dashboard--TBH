import { OutletPreview } from '@/types/brand';
import { OverviewMetric } from '@/types/common';

/**
 * CLEARLY MARKED STATIC MOCK DATA (Phase 1 Foundation Only)
 * Replace via TanStack Query repository adapters when backend APIs are introduced.
 */

export const MOCK_PHASE1_OUTLETS: OutletPreview[] = [
  {
    id: 'out-tbh-lda',
    brandId: 'tbh',
    name: 'TBH Flagship Kitchen — LDA Colony',
    area: 'Sector G, LDA Colony',
    city: 'Lucknow',
    status: 'open',
    activeOrders: 14,
    avgPrepMinutes: 26,
  },
  {
    id: 'out-tbh-hazrat',
    brandId: 'tbh',
    name: 'TBH Express — Hazratganj',
    area: 'Hazratganj',
    city: 'Lucknow',
    status: 'open',
    activeOrders: 9,
    avgPrepMinutes: 24,
  },
  {
    id: 'out-bawaal-lda',
    brandId: 'bawaal',
    name: 'Bawaal Food Central Wok — LDA Colony',
    area: 'Power House Chauraha',
    city: 'Lucknow',
    status: 'open',
    activeOrders: 18,
    avgPrepMinutes: 18,
  },
  {
    id: 'out-bawaal-gomti',
    brandId: 'bawaal',
    name: 'Bawaal Food Cloud Kitchen — Gomti Nagar',
    area: 'Vibhuti Khand',
    city: 'Lucknow',
    status: 'paused',
    activeOrders: 0,
    avgPrepMinutes: 20,
  },
  {
    id: 'out-crave-gomti',
    brandId: 'crave-it',
    name: 'Crave It Hub — Gomti Nagar',
    area: 'Gomti Nagar',
    city: 'Lucknow',
    status: 'open',
    activeOrders: 22,
    avgPrepMinutes: 22,
  },
  {
    id: 'out-crave-aliganj',
    brandId: 'crave-it',
    name: 'Crave It Hub — Aliganj',
    area: 'Aliganj Sector H',
    city: 'Lucknow',
    status: 'maintenance',
    activeOrders: 0,
    avgPrepMinutes: 25,
  },
];

export const MOCK_PHASE1_METRICS: OverviewMetric[] = [
  {
    id: 'm-brands',
    label: 'Managed Brands',
    value: '3',
    helper: 'TBH, The Bawaal Food, Crave It',
    brandScope: 'all',
  },
  {
    id: 'm-outlets',
    label: 'Active Outlets',
    value: '4 / 6',
    helper: 'Static preview across Lucknow zones',
    brandScope: 'all',
  },
  {
    id: 'm-orders',
    label: 'Live Kitchen Queue',
    value: '63',
    helper: 'Mock sample orders across 4 open outlets',
    brandScope: 'all',
  },
  {
    id: 'm-loyalty',
    label: '9th-Order-Free Rule',
    value: '8 + 1',
    helper: 'Ecosystem-wide milestone active',
    brandScope: 'all',
  },
];
