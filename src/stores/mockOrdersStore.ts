import { create } from 'zustand';
import { MOCK_OUTLET_ORDERS } from '@/services/orders/mockOrdersData';
import { validateOrderTransition } from '@/services/orders/orderTransitions';
import type { MockOutletOrder, OrderStatus } from '@/types/orders';

interface MockOrdersState {
  orders: MockOutletOrder[];
  transitionOrderStatus: (params: {
    orderId: string;
    nextStatus: OrderStatus;
    actor: string;
    note?: string;
  }) => { ok: boolean; message: string };
}

/**
 * Local UI preview store for outlet-scoped mock orders.
 * No real order or payment processing occurs; replace with TanStack Query
 * server mutations when backend integration is added.
 */
export const useMockOrdersStore = create<MockOrdersState>((set, get) => ({
  orders: MOCK_OUTLET_ORDERS,

  transitionOrderStatus: ({ orderId, nextStatus, actor, note }) => {
    const existing = get().orders.find((o) => o.id === orderId);
    if (!existing) {
      return { ok: false, message: 'Mock order record not found.' };
    }

    const validation = validateOrderTransition(existing.orderStatus, nextStatus);
    if (!validation.allowed) {
      return {
        ok: false,
        message: validation.reason ?? 'Transition not allowed.',
      };
    }

    const nowIso = new Date().toISOString();
    set({
      orders: get().orders.map((order) =>
        order.id === orderId
          ? {
              ...order,
              orderStatus: nextStatus,
              timeline: [
                ...order.timeline,
                {
                  status: nextStatus,
                  timestamp: nowIso,
                  actor,
                  note: note?.trim() || 'Mock UI status transition (awaiting backend validation).',
                },
              ],
            }
          : order
      ),
    });

    return {
      ok: true,
      message: `Mock status updated to ${nextStatus.replace(/_/g, ' ')}.`,
    };
  },
}));
