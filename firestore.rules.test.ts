/**
 * Security Rule Verification Suite for FoodEase
 * Evaluates the "Dirty Dozen" adversarial payloads against DRAFT_firestore.rules invariants.
 */

export const dirtyDozenPayloads = [
  {
    name: '1. Self-escalation on signup',
    collection: 'users/attackerUid',
    payload: { uid: 'attackerUid', name: 'Mallory', email: 'm@example.com', role: 'manager', disabled: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Role mutation on update',
    collection: 'users/customerUid',
    payload: { role: 'manager' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Cross-user PII read',
    collection: 'users/otherCustomerUid',
    payload: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Unverified admin email spoof',
    collection: 'foods/dish1',
    payload: { name: 'Spoof Dish', price: 12 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Shadow field injection on food create',
    collection: 'foods/dish2',
    payload: { name: 'Burger', price: 14, secretFlag: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Negative price injection',
    collection: 'foods/dish3',
    payload: { name: 'Burger', price: -5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Forged order ownership',
    collection: 'orders/order1',
    payload: { userId: 'victimUid', status: 'Pending', total: 25 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Order status shortcutting by customer',
    collection: 'orders/order1',
    payload: { status: 'Delivered' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Terminal order mutation by customer',
    collection: 'orders/deliveredOrder',
    payload: { status: 'Cancelled' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Reservation capacity bypass',
    collection: 'reservations/res1',
    payload: { tableId: 'table4Seats', guests: 12 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Unverified review spoofing',
    collection: 'reviews/rev1',
    payload: { userId: 'attackerUid', orderId: 'victimOrderId', rating: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Client timestamp spoofing',
    collection: 'orders/order2',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
];
