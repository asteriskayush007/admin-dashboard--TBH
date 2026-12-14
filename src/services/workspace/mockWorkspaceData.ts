import type { WorkspaceOutlet } from '@/types/workspace';

/**
 * CLEARLY MARKED MOCK WORKSPACE OUTLET DATA
 * ---------------------------------------------------------------------------
 * Synthetic placeholder IDs and zone names for frontend UI selection testing.
 * Do NOT treat these records as production outlet directories.
 * Replace with backend/Supabase repository queries in a later integration phase.
 */
export const MOCK_WORKSPACE_OUTLETS: WorkspaceOutlet[] = [
  {
    id: 'MOCK-OUTLET-TBH-01',
    code: 'TBH-Z01',
    brandId: 'tbh',
    name: 'TBH Sample Kitchen — Zone 01',
    zone: 'Zone 01 (North Sector)',
    city: 'City A',
    status: 'open',
    activeOrders: 14,
    avgPrepMinutes: 24,
    isMockData: true,
  },
  {
    id: 'MOCK-OUTLET-TBH-02',
    code: 'TBH-Z02',
    brandId: 'tbh',
    name: 'TBH Sample Express — Zone 02',
    zone: 'Zone 02 (Central Hub)',
    city: 'City A',
    status: 'open',
    activeOrders: 9,
    avgPrepMinutes: 22,
    isMockData: true,
  },
  {
    id: 'MOCK-OUTLET-BWL-01',
    code: 'BWL-Z01',
    brandId: 'bawaal',
    name: 'Bawaal Sample Kitchen — Zone 01',
    zone: 'Zone 01 (West Market)',
    city: 'City A',
    status: 'open',
    activeOrders: 18,
    avgPrepMinutes: 19,
    isMockData: true,
  },
  {
    id: 'MOCK-OUTLET-BWL-02',
    code: 'BWL-Z02',
    brandId: 'bawaal',
    name: 'Bawaal Sample Cloud — Zone 03',
    zone: 'Zone 03 (East Wing)',
    city: 'City A',
    status: 'paused',
    activeOrders: 0,
    avgPrepMinutes: 20,
    isMockData: true,
  },
  {
    id: 'MOCK-OUTLET-CRV-01',
    code: 'CRV-Z01',
    brandId: 'crave-it',
    name: 'Crave It Sample Hub — Zone 02',
    zone: 'Zone 02 (Tech Park)',
    city: 'City A',
    status: 'open',
    activeOrders: 21,
    avgPrepMinutes: 21,
    isMockData: true,
  },
  {
    id: 'MOCK-OUTLET-CRV-02',
    code: 'CRV-Z02',
    brandId: 'crave-it',
    name: 'Crave It Sample Station — Zone 04',
    zone: 'Zone 04 (South Block)',
    city: 'City A',
    status: 'maintenance',
    activeOrders: 0,
    avgPrepMinutes: 25,
    isMockData: true,
  },
];
