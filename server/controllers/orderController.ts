import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';

interface RequestedOrderItem {
  foodId: string;
  name: string;
  price: number;
  quantity: number;
  available: boolean;
}

interface ValidateOrderBody {
  items?: RequestedOrderItem[];
  deliveryFee?: number;
  freeDeliveryThreshold?: number;
  promoDiscountPercent?: number;
}

const VALID_TRANSITIONS: Record<string, string[]> = {
  Pending: ['Confirmed', 'Cancelled'],
  Confirmed: ['Preparing', 'Cancelled'],
  Preparing: ['Ready', 'Cancelled'],
  Ready: ['Out for Delivery', 'Delivered'],
  'Out for Delivery': ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

// Recompute totals server-side so client-supplied subtotals or totals are never trusted blindly.
export function validateOrderPricing(req: AuthenticatedRequest, res: Response) {
  const body = (req.body || {}) as ValidateOrderBody;
  const items = Array.isArray(body.items) ? body.items : [];

  if (items.length === 0) {
    res.status(400).json({ error: 'Your order must contain at least one menu item.' });
    return;
  }

  let subtotal = 0;
  const normalizedItems = [];

  for (const item of items) {
    if (!item || typeof item.foodId !== 'string' || !item.foodId.trim()) {
      res.status(400).json({ error: 'Invalid menu item identifier.' });
      return;
    }
    if (!item.available) {
      res.status(400).json({ error: `${item.name || 'Selected dish'} is currently sold out.` });
      return;
    }
    const qty = Number(item.quantity);
    const unitPrice = Number(item.price);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      res.status(400).json({ error: `Invalid quantity for ${item.name || item.foodId}.` });
      return;
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      res.status(400).json({ error: `Invalid unit price for ${item.name || item.foodId}.` });
      return;
    }

    const lineTotal = Number((unitPrice * qty).toFixed(2));
    subtotal += lineTotal;
    normalizedItems.push({
      foodId: item.foodId.trim(),
      name: String(item.name || 'Dish').slice(0, 100),
      unitPrice: Number(unitPrice.toFixed(2)),
      quantity: qty,
      lineTotal,
    });
  }

  subtotal = Number(subtotal.toFixed(2));

  const discountPct = Number(body.promoDiscountPercent || 0);
  const discountAmount =
    discountPct > 0 && discountPct <= 90
      ? Number(((subtotal * discountPct) / 100).toFixed(2))
      : 0;

  const discountedSubtotal = Number(Math.max(0.01, subtotal - discountAmount).toFixed(2));
  const baseDeliveryFee = Math.max(0, Number(body.deliveryFee ?? 3.5));
  const freeThreshold = Math.max(0, Number(body.freeDeliveryThreshold ?? 35));
  const computedDeliveryFee =
    freeThreshold > 0 && discountedSubtotal >= freeThreshold ? 0 : Number(baseDeliveryFee.toFixed(2));
  const total = Number((discountedSubtotal + computedDeliveryFee).toFixed(2));

  res.status(200).json({
    verifiedBy: req.authUser?.uid ?? 'server',
    items: normalizedItems,
    subtotal: discountedSubtotal,
    discountAmount,
    deliveryFee: computedDeliveryFee,
    total,
    orderNumber: `FE-${Date.now().toString().slice(-6)}`,
  });
}

export function validateOrderTransition(req: AuthenticatedRequest, res: Response) {
  const { currentStatus, nextStatus, isCustomer } = (req.body || {}) as {
    currentStatus?: string;
    nextStatus?: string;
    isCustomer?: boolean;
  };

  if (!currentStatus || !nextStatus) {
    res.status(400).json({ error: 'currentStatus and nextStatus are required.' });
    return;
  }

  if (isCustomer) {
    if (currentStatus === 'Pending' && nextStatus === 'Cancelled') {
      res.status(200).json({ allowed: true, nextStatus });
      return;
    }
    res.status(400).json({ error: 'Customers can only cancel an order while it is Pending.' });
    return;
  }

  const allowed = VALID_TRANSITIONS[currentStatus] ?? [];
  if (!allowed.includes(nextStatus)) {
    res.status(400).json({
      error: `Cannot transition order from ${currentStatus} to ${nextStatus}.`,
    });
    return;
  }

  res.status(200).json({ allowed: true, nextStatus });
}
