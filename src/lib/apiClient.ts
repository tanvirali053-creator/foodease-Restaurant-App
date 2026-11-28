import { auth } from './firebase';

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `Request failed with status ${response.status}`);
  }
  return payload as T;
}

export interface ServerOrderValidationResult {
  verifiedBy: string;
  items: {
    foodId: string;
    name: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }[];
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  total: number;
  orderNumber: string;
}

export const apiClient = {
  checkHealth: () => apiRequest<{ status: string; service: string; time: string }>('/api/health'),

  verifySession: () =>
    apiRequest<{
      authenticated: boolean;
      user: { uid: string; email: string; emailVerified: boolean; isManager: boolean };
    }>('/api/auth/verify', { method: 'POST' }),

  validateOrderPricing: (body: {
    items: { foodId: string; name: string; price: number; quantity: number; available: boolean }[];
    deliveryFee: number;
    freeDeliveryThreshold: number;
    promoDiscountPercent?: number;
  }) =>
    apiRequest<ServerOrderValidationResult>('/api/orders/validate', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  checkOrderTransition: (body: {
    currentStatus: string;
    nextStatus: string;
    isCustomer?: boolean;
  }) =>
    apiRequest<{ allowed: boolean; nextStatus: string }>('/api/orders/transition-check', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  validateReservation: (body: {
    date: string;
    timeSlot: string;
    guests: number;
    tableId: string;
    tableCapacity: number;
    tableActive: boolean;
    existingSlotBooked: boolean;
  }) =>
    apiRequest<{ valid: boolean; slotId: string }>('/api/reservations/validate', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};
