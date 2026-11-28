import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { apiClient } from '../lib/apiClient';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Promotion, RestaurantSettings } from '../types';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: RestaurantSettings;
  promotions: Promotion[];
  onRequireAuth: () => void;
  onOrderPlaced: (orderNumber: string) => void;
}

export function CartCheckoutDrawer({
  open,
  onClose,
  settings,
  promotions,
  onRequireAuth,
  onOrderPlaced,
}: CartCheckoutDrawerProps) {
  const { firebaseUser, profile } = useAuth();
  const { items, subtotal, updateQuantity, removeItem, clearCart } = useCart();

  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<Promotion | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrderNumber, setConfirmedOrderNumber] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setCustomerName((prev) => prev || profile.name || '');
      setCustomerPhone((prev) => prev || profile.phone || '');
      if (profile.savedAddresses && profile.savedAddresses.length > 0) {
        setDeliveryAddress((prev) => prev || profile.savedAddresses![0]);
      }
    }
  }, [profile]);

  if (!open) return null;

  const discountAmount = appliedPromo
    ? Number(((subtotal * appliedPromo.discountPercent) / 100).toFixed(2))
    : 0;
  const discountedSubtotal = Number(Math.max(0, subtotal - discountAmount).toFixed(2));
  const deliveryFee =
    items.length === 0
      ? 0
      : settings.freeDeliveryThreshold > 0 && discountedSubtotal >= settings.freeDeliveryThreshold
        ? 0
        : settings.deliveryFee;
  const finalTotal = Number((discountedSubtotal + deliveryFee).toFixed(2));

  const handleApplyPromo = () => {
    setPromoError(null);
    const code = promoInput.trim().toUpperCase();
    const match = promotions.find((p) => p.active && p.code.toUpperCase() === code);
    if (!match) {
      setPromoError('Promotion code is inactive or not recognized.');
      return;
    }
    setAppliedPromo(match);
  };

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onRequireAuth();
      return;
    }
    if (profile?.disabled) {
      setErrorMsg('Your account is currently restricted. Contact restaurant support.');
      return;
    }
    if (items.length === 0) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      // Server-side validation & pricing calculation (never trust client-computed totals)
      const verified = await apiClient.validateOrderPricing({
        items: items.map((i) => ({
          foodId: i.food.id,
          name: i.food.name,
          price: i.food.price,
          quantity: i.quantity,
          available: i.food.available,
        })),
        deliveryFee: settings.deliveryFee,
        freeDeliveryThreshold: settings.freeDeliveryThreshold,
        promoDiscountPercent: appliedPromo?.discountPercent ?? 0,
      });

      const batch = writeBatch(db);
      const orderRef = doc(collection(db, 'orders'));
      const notifRef = doc(collection(db, 'notifications'));

      batch.set(orderRef, {
        orderNumber: verified.orderNumber,
        userId: firebaseUser.uid,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        deliveryAddress: deliveryAddress.trim(),
        deliveryInstructions: deliveryInstructions.trim(),
        items: verified.items,
        subtotal: verified.subtotal,
        deliveryFee: verified.deliveryFee,
        total: verified.total,
        paymentMethod: 'Cash on Delivery',
        status: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(notifRef, {
        userId: firebaseUser.uid,
        title: `Order ${verified.orderNumber} Received`,
        message: `Your Cash on Delivery order ($${verified.total.toFixed(2)}) has been sent to our kitchen.`,
        type: 'order',
        read: false,
        relatedId: orderRef.id,
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.CREATE, 'orders');
      }

      clearCart();
      setAppliedPromo(null);
      setPromoInput('');
      setConfirmedOrderNumber(verified.orderNumber);
      setStep('confirmed');
      onOrderPlaced(verified.orderNumber);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place order right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setStep('cart');
    setConfirmedOrderNumber(null);
    setErrorMsg(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag and Checkout"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-[#F7F3E9] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#252525]/10 bg-white px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#252525]">
              {step === 'cart'
                ? 'Your Dining Bag'
                : step === 'checkout'
                  ? 'Delivery Checkout'
                  : 'Order Confirmed'}
            </h2>
            <p className="text-xs text-[#252525]/60">
              {step === 'confirmed'
                ? 'Kitchen ticket transmitted'
                : 'Cash on Delivery · Verified server pricing'}
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close bag drawer"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#252525]/60 hover:bg-[#174C3C]/10 hover:text-[#174C3C]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {step === 'confirmed' && confirmedOrderNumber ? (
            <div className="rounded-2xl border border-[#174C3C]/15 bg-white p-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#174C3C]/10 text-[#174C3C]">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <p className="mt-4 font-mono text-xs font-semibold text-[#174C3C]">
                {confirmedOrderNumber}
              </p>
              <h3 className="mt-1 font-display text-2xl font-semibold text-[#252525]">
                Thank you for your order
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#252525]/70">
                Our kitchen has received your ticket. Follow live preparation and courier status
                under the Orders tab.
              </p>
              <button
                type="button"
                onClick={resetAndClose}
                className="mt-6 w-full rounded-xl bg-[#174C3C] py-3 text-sm font-semibold text-[#F7F3E9] hover:bg-[#10372B]"
              >
                Track Live Order
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#174C3C] shadow-xs">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-display text-xl font-semibold text-[#252525]">
                Your bag is empty
              </h3>
              <p className="mt-2 max-w-xs text-sm text-[#252525]/65">
                Explore wood-fired pizzas, charcoal platters, and signature handis to begin your order.
              </p>
              <button
                type="button"
                onClick={resetAndClose}
                className="mt-6 rounded-xl bg-[#174C3C] px-6 py-2.5 text-sm font-semibold text-[#F7F3E9]"
              >
                Browse Menu
              </button>
            </div>
          ) : step === 'cart' ? (
            <div className="space-y-4">
              {items.map(({ food, quantity }) => (
                <div
                  key={food.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#252525]/10 bg-white p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-[#252525]">{food.name}</p>
                    <p className="mt-0.5 text-xs text-[#252525]/60">
                      {food.category} · <span className="font-mono tabular-nums">${food.price.toFixed(2)}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center rounded-lg border border-[#252525]/15 bg-[#F7F3E9]">
                      <button
                        type="button"
                        onClick={() => updateQuantity(food.id, quantity - 1)}
                        aria-label={`Decrease ${food.name}`}
                        className="flex h-8 w-8 items-center justify-center text-[#252525]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center font-mono text-xs font-semibold tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(food.id, quantity + 1)}
                        aria-label={`Increase ${food.name}`}
                        className="flex h-8 w-8 items-center justify-center text-[#252525]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(food.id)}
                      aria-label={`Remove ${food.name}`}
                      className="p-1.5 text-[#252525]/45 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}

              {/* Promo Code */}
              <div className="rounded-xl border border-[#252525]/10 bg-white p-4">
                <label className="text-xs font-semibold text-[#252525]">Promotional Code</label>
                <div className="mt-2 flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#252525]/40" />
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="FOREST15"
                      className="w-full rounded-lg border border-[#252525]/15 bg-[#F7F3E9]/60 py-2 pl-8 pr-3 font-mono text-xs uppercase outline-none focus:border-[#174C3C]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="rounded-lg border border-[#174C3C] px-4 py-2 text-xs font-semibold text-[#174C3C] hover:bg-[#174C3C]/5"
                  >
                    Apply
                  </button>
                </div>
                {promoError && <p className="mt-1.5 text-xs text-red-700">{promoError}</p>}
                {appliedPromo && (
                  <p className="mt-1.5 text-xs text-[#174C3C]">
                    Applied {appliedPromo.code} ({appliedPromo.discountPercent}% off)
                  </p>
                )}
              </div>
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handlePlaceOrder} className="space-y-4">
              {profile?.savedAddresses && profile.savedAddresses.length > 0 && (
                <div className="rounded-xl border border-[#252525]/10 bg-white p-4">
                  <p className="text-xs font-semibold text-[#252525]">Saved Addresses</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {profile.savedAddresses.map((addr) => (
                      <button
                        key={addr}
                        type="button"
                        onClick={() => setDeliveryAddress(addr)}
                        className={`rounded-lg border px-3 py-1.5 text-left text-xs transition-colors ${
                          deliveryAddress === addr
                            ? 'border-[#174C3C] bg-[#174C3C] text-[#F7F3E9]'
                            : 'border-[#252525]/15 bg-[#F7F3E9] text-[#252525]'
                        }`}
                      >
                        {addr}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3 rounded-xl border border-[#252525]/10 bg-white p-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/80">
                    Recipient Name
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full name"
                    className="w-full rounded-lg border border-[#252525]/15 bg-[#F7F3E9]/50 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/80">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    minLength={5}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+1 555 234 5678"
                    className="w-full rounded-lg border border-[#252525]/15 bg-[#F7F3E9]/50 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/80">
                    Delivery Address
                  </label>
                  <textarea
                    required
                    minLength={5}
                    rows={2}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Street address, apartment/suite, landmark"
                    className="w-full rounded-lg border border-[#252525]/15 bg-[#F7F3E9]/50 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/80">
                    Delivery Instructions (Optional)
                  </label>
                  <input
                    type="text"
                    value={deliveryInstructions}
                    onChange={(e) => setDeliveryInstructions(e.target.value)}
                    placeholder="Gate code, ring bell, leave at reception..."
                    className="w-full rounded-lg border border-[#252525]/15 bg-[#F7F3E9]/50 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#252525]/10 bg-white p-4">
                <p className="text-xs font-semibold text-[#252525]">Payment Method</p>
                <div className="mt-2 flex items-center justify-between rounded-lg border border-[#174C3C] bg-[#174C3C]/5 px-3.5 py-2.5 text-sm font-medium text-[#174C3C]">
                  <span>Cash on Delivery</span>
                  <span className="text-xs">Selected</span>
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {errorMsg}
                </div>
              )}
            </form>
          )}
        </div>

        {items.length > 0 && step !== 'confirmed' && (
          <div className="border-t border-[#252525]/10 bg-white p-6">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#252525]/70">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">${subtotal.toFixed(2)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#174C3C]">
                  <span>Promo ({appliedPromo?.code})</span>
                  <span className="font-mono tabular-nums">-${discountAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#252525]/70">
                <span>
                  Delivery Fee
                  {settings.freeDeliveryThreshold > 0 &&
                    ` (Free over $${settings.freeDeliveryThreshold})`}
                </span>
                <span className="font-mono tabular-nums">
                  {deliveryFee === 0 ? 'Free' : `$${deliveryFee.toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#252525]/10 pt-2 text-base font-semibold text-[#252525]">
                <span>Total</span>
                <span className="font-mono tabular-nums text-[#174C3C]">
                  ${finalTotal.toFixed(2)}
                </span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => (firebaseUser ? setStep('checkout') : onRequireAuth())}
                className="mt-4 w-full rounded-xl bg-[#174C3C] py-3.5 text-sm font-semibold text-[#F7F3E9] transition-colors hover:bg-[#10372B]"
              >
                {firebaseUser ? 'Proceed to Checkout' : 'Sign In to Checkout'}
              </button>
            ) : (
              <div className="mt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="rounded-xl border border-[#252525]/15 px-4 py-3 text-sm font-medium text-[#252525] hover:bg-[#F7F3E9]"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="flex-1 rounded-xl bg-[#174C3C] py-3 text-sm font-semibold text-[#F7F3E9] transition-colors hover:bg-[#10372B] disabled:opacity-60"
                >
                  {submitting ? 'Confirming Order...' : `Place Order · $${finalTotal.toFixed(2)}`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
