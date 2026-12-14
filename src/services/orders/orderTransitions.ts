import type {
  OrderStatus,
  OrderTransitionValidation,
} from '@/types/orders';

export const ORDER_STATUS_ORDER: OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    badgeVariant: 'warning' | 'info' | 'default' | 'success' | 'destructive' | 'outline';
  }
> = {
  pending: { label: 'Pending', badgeVariant: 'warning' },
  confirmed: { label: 'Confirmed', badgeVariant: 'info' },
  preparing: { label: 'Preparing', badgeVariant: 'info' },
  ready: { label: 'Ready', badgeVariant: 'default' },
  out_for_delivery: { label: 'Out for Delivery', badgeVariant: 'default' },
  delivered: { label: 'Delivered', badgeVariant: 'success' },
  cancelled: { label: 'Cancelled', badgeVariant: 'destructive' },
};

/**
 * Client-side status transition state machine.
 * Prepared for future server-side enforcement (e.g., Edge Functions / RPC guards).
 */
export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['out_for_delivery', 'delivered'],
  out_for_delivery: ['delivered'],
  delivered: [],
  cancelled: [],
};

export function getAllowedNextStatuses(current: OrderStatus): OrderStatus[] {
  return ALLOWED_ORDER_TRANSITIONS[current];
}

export function validateOrderTransition(
  current: OrderStatus,
  next: OrderStatus
): OrderTransitionValidation {
  if (current === next) {
    return {
      allowed: false,
      reason: 'Order is already in this status.',
      requiresBackendValidation: true,
    };
  }

  const permitted = ALLOWED_ORDER_TRANSITIONS[current].includes(next);
  if (!permitted) {
    return {
      allowed: false,
      reason: `Transition from "${ORDER_STATUS_META[current].label}" to "${ORDER_STATUS_META[next].label}" is not permitted.`,
      requiresBackendValidation: true,
    };
  }

  return {
    allowed: true,
    requiresBackendValidation: true,
  };
}
