import type { BrandId } from '@/types/brand';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type PaymentStatus = 'paid' | 'pending' | 'refunded' | 'failed';

export interface OrderLineItem {
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderTimelineEntry {
  status: OrderStatus;
  timestamp: string;
  actor: string;
  note?: string;
}

export interface MockOutletOrder {
  id: string;
  outletId: string;
  brandId: BrandId;
  customerLabel: string;
  customerContactMask: string;
  items: OrderLineItem[];
  totalAmount: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  orderDate: string;
  timeline: OrderTimelineEntry[];
  isMockData: true;
}

export interface OrderTransitionValidation {
  allowed: boolean;
  reason?: string;
  /** Flag denoting client preview validation awaiting authoritative backend checks. */
  requiresBackendValidation: true;
}
