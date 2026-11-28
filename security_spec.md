# FoodEase Firestore Security Specification

## 1. Data Invariants
1. **Role Integrity**: No customer may create a user profile with `role: "manager"`, modify their own `role` or `disabled` flag, or write to `/admins`.
2. **PII Isolation**: `/users/{userId}` contains `email`, `phone`, and `savedAddresses`. Only the owning user (`request.auth.uid == userId`) or a verified manager (`isAdmin()`) may read or list `/users`.
3. **Order Integrity**: Customers can only create orders with `userId == request.auth.uid`, `status == "Pending"`, positive numeric totals, and server timestamps (`request.time`). Customers can only transition their own `"Pending"` order to `"Cancelled"`, never advancing fulfillment status or tampering with prices.
4. **Reservation & Double-Booking Integrity**: Reservations require an existing table in `/tables`, `guests <= table.capacity`, and atomic slot locking in `/tableSlots`. Only managers may confirm or complete reservations.
5. **Verified Purchase Reviews**: A customer may only create a review if they reference an existing `/foods/{foodId}` and an existing `/orders/{orderId}` owned by `request.auth.uid`.
6. **Manager-Only Catalog & Settings**: `/foods`, `/categories`, `/tables`, `/promotions`, and `/restaurantSettings` are writable strictly by verified managers (`isAdmin()`).

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Self-escalation on signup: `POST /users/{uid}` with `{ "role": "manager", "disabled": false }`.
2. Role mutation on update: `PATCH /users/{uid}` changing `role` from `"customer"` to `"manager"`.
3. Cross-user PII read: Customer A reading `/users/{customerB}`.
4. Unverified email spoof: User with `email: "imveer07860@gmail.com"` and `email_verified: false` writing `/foods/{id}`.
5. Shadow field injection on food create: Manager writing `/foods/{id}` with extra ghost field `secretFlag: true`.
6. Negative price injection: Writing `/foods/{id}` with `price: -5`.
7. Forged order ownership: Customer A creating `/orders/{id}` with `userId: "customerB"`.
8. Order status shortcutting: Customer updating `/orders/{id}` status directly from `"Pending"` to `"Delivered"`.
9. Terminal order mutation: Customer updating a `"Delivered"` order back to `"Cancelled"`.
10. Reservation capacity bypass: Creating `/reservations/{id}` with `guests: 20` on a 4-seat table.
11. Unverified review spoofing: Creating `/reviews/{id}` referencing another user's `orderId`.
12. Client timestamp spoofing: Creating `/orders/{id}` with backdated `createdAt` not equal to `request.time`.
