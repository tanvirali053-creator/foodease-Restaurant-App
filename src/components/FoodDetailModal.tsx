import { useMemo, useState, type FormEvent } from 'react';
import { Clock, Heart, Minus, Plus, Star, Trash2, X } from 'lucide-react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { FoodItem, Order, Review } from '../types';
import { DishVisual } from './DishVisual';

interface FoodDetailModalProps {
  food: FoodItem | null;
  reviews: Review[];
  orders: Order[];
  isFavorite: boolean;
  onToggleFavorite: (foodId: string) => void;
  onClose: () => void;
  onRequireAuth: () => void;
}

export function FoodDetailModal({
  food,
  reviews,
  orders,
  isFavorite,
  onToggleFavorite,
  onClose,
  onRequireAuth,
}: FoodDetailModalProps) {
  const { firebaseUser, profile } = useAuth();
  const { addItem } = useCart();

  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  const dishReviews = useMemo(
    () => (food ? reviews.filter((r) => r.foodId === food.id) : []),
    [food, reviews],
  );

  // Check whether current customer has a matching order containing this dish
  const qualifyingOrder = useMemo(() => {
    if (!food || !firebaseUser) return null;
    return (
      orders.find(
        (o) =>
          o.userId === firebaseUser.uid &&
          o.status !== 'Cancelled' &&
          o.items.some((item) => item.foodId === food.id),
      ) || null
    );
  }, [food, firebaseUser, orders]);

  if (!food) return null;

  const handleAdd = () => {
    if (!food.available) return;
    addItem(food, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1600);
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onRequireAuth();
      return;
    }
    if (!qualifyingOrder) {
      setReviewNotice('Verified purchase required: order this dish first to leave a review.');
      return;
    }
    if (comment.trim().length < 3) {
      setReviewNotice('Please share a brief tasting note (at least 3 characters).');
      return;
    }

    setSubmittingReview(true);
    setReviewNotice(null);
    try {
      await addDoc(collection(db, 'reviews'), {
        userId: firebaseUser.uid,
        authorName: profile?.name || firebaseUser.displayName || 'Verified Guest',
        foodId: food.id,
        foodName: food.name,
        orderId: qualifyingOrder.id,
        rating,
        comment: comment.trim(),
        verifiedPurchase: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setComment('');
      setRating(5);
      setReviewNotice('Thank you. Your verified review is now live.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'reviews');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    try {
      await deleteDoc(doc(db, 'reviews', reviewId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dish-detail-title"
    >
      <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#174C3C]/15 bg-[#F7F3E9] shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dish details"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#252525] shadow-sm transition-colors hover:bg-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className="relative min-h-[260px] md:min-h-[380px]">
            <DishVisual
              imageUrl={food.imageUrl}
              name={food.name}
              category={food.category}
              className="h-full w-full"
            />
          </div>

          <div className="flex flex-col justify-between bg-white p-6 sm:p-8">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#252525]/65">
                <span className="font-semibold text-[#174C3C]">{food.category}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {food.prepTimeMinutes} min
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-[#D6A85F] text-[#D6A85F]" />
                  {food.ratingAvg.toFixed(1)} ({food.ratingCount})
                </span>
              </div>

              <h2 id="dish-detail-title" className="mt-2 font-display text-2xl font-semibold text-[#252525]">
                {food.name}
              </h2>

              <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#174C3C]">
                ${food.price.toFixed(2)}
              </p>

              <p className="mt-3 text-sm leading-relaxed text-[#252525]/80">{food.description}</p>

              <div className="mt-5 border-t border-[#252525]/10 pt-4">
                <p className="text-xs font-semibold text-[#252525]/60">Key Ingredients</p>
                <p className="mt-1.5 text-sm text-[#252525]/85">
                  {food.ingredients.join(' · ')}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#252525]/10 pt-4 text-xs">
                <span className="text-[#252525]/60">Kitchen Status</span>
                <span className={food.available ? 'font-semibold text-[#174C3C]' : 'font-semibold text-red-700'}>
                  {food.available ? 'Available for Immediate Prep' : 'Currently Sold Out'}
                </span>
              </div>
            </div>

            <div className="mt-6 space-y-3 pt-2">
              <div className="flex items-center gap-3">
                <div className="flex items-center rounded-xl border border-[#252525]/15 bg-[#F7F3E9]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="flex h-11 w-11 items-center justify-center text-[#252525] hover:text-[#174C3C]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center font-mono text-sm font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(25, q + 1))}
                    aria-label="Increase quantity"
                    className="flex h-11 w-11 items-center justify-center text-[#252525] hover:text-[#174C3C]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAdd}
                  disabled={!food.available}
                  className="flex-1 rounded-xl bg-[#174C3C] px-5 py-3 text-sm font-semibold text-[#F7F3E9] transition-colors hover:bg-[#10372B] disabled:cursor-not-allowed disabled:bg-[#252525]/25 disabled:text-[#252525]/60"
                >
                  {!food.available
                    ? 'Sold Out'
                    : addedFeedback
                      ? 'Added to Bag'
                      : `Add to Bag · $${(food.price * quantity).toFixed(2)}`}
                </button>

                <button
                  type="button"
                  onClick={() => (firebaseUser ? onToggleFavorite(food.id) : onRequireAuth())}
                  aria-label={isFavorite ? 'Remove from favorites' : 'Save to favorites'}
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors ${
                    isFavorite
                      ? 'border-[#174C3C] bg-[#174C3C]/10 text-[#174C3C]'
                      : 'border-[#252525]/15 bg-white text-[#252525]/60 hover:text-[#174C3C]'
                  }`}
                >
                  <Heart className={`h-5 w-5 ${isFavorite ? 'fill-[#174C3C]' : ''}`} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Verified Reviews Section */}
        <div className="border-t border-[#252525]/10 bg-[#F7F3E9] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#252525]">
                Verified Guest Reviews
              </h3>
              <p className="text-xs text-[#252525]/65">
                {dishReviews.length === 0
                  ? 'No written reviews yet for this dish.'
                  : `${dishReviews.length} verified diner review${dishReviews.length === 1 ? '' : 's'}`}
              </p>
            </div>
          </div>

          {dishReviews.length > 0 && (
            <div className="mt-4 space-y-3">
              {dishReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="flex items-start justify-between gap-4 rounded-xl border border-[#252525]/10 bg-white p-4"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#252525]">{rev.authorName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-0.5 font-mono text-[#174C3C] tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-[#D6A85F] text-[#D6A85F]" />
                        {rev.rating}.0
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#174C3C]">Verified Purchase</span>
                    </div>
                    <p className="mt-1.5 text-sm text-[#252525]/85">{rev.comment}</p>
                  </div>
                  {firebaseUser?.uid === rev.userId && (
                    <button
                      type="button"
                      onClick={() => handleDeleteReview(rev.id)}
                      aria-label="Delete your review"
                      className="text-[#252525]/45 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmitReview} className="mt-5 rounded-xl border border-[#252525]/10 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#252525]">Leave a Verified Review</p>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`Rate ${star} stars`}
                    className="p-1"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        star <= rating ? 'fill-[#D6A85F] text-[#D6A85F]' : 'text-[#252525]/25'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={
                  !firebaseUser
                    ? 'Sign in and order this dish to leave a verified review...'
                    : qualifyingOrder
                      ? 'Share your thoughts on flavor, temperature, and presentation...'
                      : 'Available after ordering this dish...'
                }
                disabled={!firebaseUser || !qualifyingOrder}
                className="flex-1 rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3.5 py-2.5 text-sm outline-none focus:border-[#174C3C] disabled:cursor-not-allowed disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={submittingReview || !firebaseUser || !qualifyingOrder}
                className="rounded-xl bg-[#174C3C] px-5 py-2.5 text-xs font-semibold text-[#F7F3E9] transition-colors hover:bg-[#10372B] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submittingReview ? 'Posting...' : 'Post Review'}
              </button>
            </div>

            {reviewNotice && (
              <p className="mt-2 text-xs text-[#174C3C]">{reviewNotice}</p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
