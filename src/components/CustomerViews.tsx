import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Bell,
  Calendar,
  Check,
  Clock,
  Heart,
  MapPin,
  Minus,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react';
import {
  collection,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { HERO_IMAGE } from '../data/seedCatalog';
import { apiClient } from '../lib/apiClient';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AppNotification,
  Category,
  DiningTable,
  FoodItem,
  Order,
  OrderStatus,
  Promotion,
  Reservation,
  RestaurantSettings,
  TableSlot,
} from '../types';
import { FoodCard } from './FoodCard';

// ---------------------------------------------------------------------------
// 1. Home View
// ---------------------------------------------------------------------------
interface HomeViewProps {
  foods: FoodItem[];
  categories: Category[];
  promotions: Promotion[];
  settings: RestaurantSettings;
  favoriteIds: Set<string>;
  onSelectFood: (food: FoodItem) => void;
  onToggleFavorite: (foodId: string) => void;
  onNavigateExplore: (category?: string, initialSearch?: string) => void;
  onNavigateReserve: () => void;
}

export function HomeView({
  foods,
  categories,
  promotions,
  settings,
  favoriteIds,
  onSelectFood,
  onToggleFavorite,
  onNavigateExplore,
  onNavigateReserve,
}: HomeViewProps) {
  const { profile } = useAuth();
  const [heroSearch, setHeroSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.visible),
    [categories],
  );

  const activePromo = useMemo(
    () => promotions.find((p) => p.active) || null,
    [promotions],
  );

  const featuredDishes = useMemo(() => {
    const pool =
      selectedCategory === 'All'
        ? foods.filter((f) => f.featured || f.popular)
        : foods.filter((f) => f.category === selectedCategory);
    return pool.slice(0, 6);
  }, [foods, selectedCategory]);

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    onNavigateExplore('All', heroSearch.trim());
  };

  return (
    <div className="space-y-16 pb-20 md:pb-16">
      {/* Split-Screen Editorial Hero */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-stretch overflow-hidden rounded-3xl border border-[#174C3C]/12 bg-white lg:grid-cols-12">
          <div className="flex flex-col justify-between p-7 sm:p-10 lg:col-span-6 lg:p-12">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#174C3C]">
                {profile
                  ? `Welcome back, ${profile.name.split(' ')[0]}`
                  : 'Wood-Fired Kitchen & Dining Room'}
              </p>
              <h1
                className="mt-3 font-display text-3xl font-semibold leading-[1.12] tracking-tight text-[#252525] sm:text-5xl"
                style={{ textWrap: 'balance' }}
              >
                Artisanal plates, charcoal craft, and effortless table booking.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#252525]/75">
                {settings.description}
              </p>

              <form onSubmit={handleHeroSearch} className="mt-7 flex gap-2.5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#252525]/45" />
                  <input
                    type="text"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder="Search biryani, smash burger, wood-fired pizza..."
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/70 py-3 pl-10 pr-4 text-sm text-[#252525] outline-none transition-colors focus:border-[#174C3C] focus:bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#174C3C] px-5 py-3 text-sm font-semibold text-[#F7F3E9] transition-colors hover:bg-[#10372B] whitespace-nowrap shrink-0"
                >
                  Search
                </button>
              </form>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3 pt-4">
              <button
                type="button"
                onClick={() => onNavigateExplore('All')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#174C3C] px-5 py-3 text-sm font-semibold text-[#F7F3E9] transition-colors hover:bg-[#10372B] whitespace-nowrap shrink-0"
              >
                Explore Full Menu
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onNavigateReserve}
                className="inline-flex items-center gap-2 rounded-xl border border-[#174C3C]/25 bg-[#F7F3E9] px-5 py-3 text-sm font-semibold text-[#174C3C] transition-colors hover:bg-[#174C3C]/10 whitespace-nowrap shrink-0"
              >
                <Calendar className="h-4 w-4" />
                Reserve a Table
              </button>
            </div>
          </div>

          <div className="relative min-h-[280px] lg:col-span-6 lg:min-h-[480px]">
            <img
              src={HERO_IMAGE}
              alt="FoodEase table spread with wood-fired pizza, charcoal skewers, and brioche burger"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            {activePromo && (
              <div className="absolute bottom-4 left-4 right-4 rounded-2xl border border-white/20 bg-[#174C3C]/92 p-4 text-[#F7F3E9] backdrop-blur-md sm:left-6 sm:right-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#D6A85F]">{activePromo.title}</p>
                    <p className="mt-0.5 text-sm text-[#F7F3E9]/90">{activePromo.subtitle}</p>
                  </div>
                  <span className="rounded-lg border border-[#D6A85F]/50 bg-[#10372B] px-3 py-1 font-mono text-xs font-semibold text-[#D6A85F]">
                    {activePromo.code}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 4-Column Highlights Strip Below Hero */}
        <div className="mt-6 grid grid-cols-2 divide-y divide-[#252525]/10 rounded-2xl border border-[#252525]/10 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <p className="text-xs font-medium text-[#252525]/55">Kitchen Standard</p>
            <p className="mt-1 font-display text-lg font-semibold text-[#252525]">
              Made to Order
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#252525]/55">Dispatch Window</p>
            <p className="mt-1 font-display text-lg font-semibold tabular-nums text-[#252525]">
              25 – 35 Minutes
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#252525]/55">Free Delivery Over</p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#174C3C]">
              ${settings.freeDeliveryThreshold.toFixed(0)}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#252525]/55">Guest Rating</p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#252525]">
              4.8 / 5.0
            </p>
          </div>
        </div>
      </section>

      {/* Curated Categories & Signature Dishes */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold text-[#174C3C]">Curated Selection</p>
            <h2 className="mt-1 font-display text-3xl font-semibold text-[#252525]">
              Chef’s Featured & Popular Plates
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateExplore(selectedCategory)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#174C3C] hover:underline whitespace-nowrap shrink-0"
          >
            View all dishes
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Interactive Category Tabs */}
        <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === 'All'
                ? 'bg-[#174C3C] text-[#F7F3E9]'
                : 'border border-[#252525]/12 bg-white text-[#252525]/80 hover:border-[#174C3C]/40'
            }`}
          >
            All Signatures
          </button>
          {visibleCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.name)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat.name
                  ? 'bg-[#174C3C] text-[#F7F3E9]'
                  : 'border border-[#252525]/12 bg-white text-[#252525]/80 hover:border-[#174C3C]/40'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featuredDishes.map((food) => (
            <FoodCard
              key={food.id}
              food={food}
              isFavorite={favoriteIds.has(food.id)}
              onSelect={onSelectFood}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      </section>

      {/* Dining Room Details Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 rounded-3xl border border-[#174C3C]/15 bg-[#174C3C] p-8 text-[#F7F3E9] md:grid-cols-3 md:p-10">
          <div className="md:col-span-2">
            <p className="text-xs font-semibold text-[#D6A85F]">Visit Our Dining Room</p>
            <h2 className="mt-2 font-display text-3xl font-semibold">
              {settings.name} Hospitality & Hours
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#F7F3E9]/85">
              {settings.description} Reserve tables in our Main Hall, Garden Patio, Chef’s Counter,
              or Private Alcove with real-time slot verification.
            </p>
            <div className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#D6A85F]" />
                <span>{settings.address}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#D6A85F]" />
                <span>{settings.openingHours}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#D6A85F]" />
                <span className="font-mono tabular-nums">{settings.phone}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-center rounded-2xl border border-white/15 bg-[#10372B] p-6">
            <p className="text-xs font-medium text-[#D6A85F]">Table Concierge</p>
            <p className="mt-1 font-display text-xl font-semibold">
              {settings.acceptingReservations
                ? 'Accepting Evening Reservations'
                : 'Reservations Temporarily Paused'}
            </p>
            <p className="mt-2 text-xs text-[#F7F3E9]/75">
              Parties up to {settings.maxPartySize} guests booked instantaneously.
            </p>
            <button
              type="button"
              onClick={onNavigateReserve}
              className="mt-5 rounded-xl bg-[#D6A85F] px-5 py-3 text-sm font-semibold text-[#252525] transition-opacity hover:opacity-90"
            >
              Book a Table
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Explore Menu & Filtering View
// ---------------------------------------------------------------------------
interface ExploreViewProps {
  foods: FoodItem[];
  categories: Category[];
  favoriteIds: Set<string>;
  initialCategory: string;
  initialSearch: string;
  onSelectFood: (food: FoodItem) => void;
  onToggleFavorite: (foodId: string) => void;
}

export function ExploreView({
  foods,
  categories,
  favoriteIds,
  initialCategory,
  initialSearch,
  onSelectFood,
  onToggleFavorite,
}: ExploreViewProps) {
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [category, setCategory] = useState(initialCategory || 'All');
  const [priceRange, setPriceRange] = useState<'all' | 'under12' | '12to20' | 'over20'>('all');
  const [minRating, setMinRating] = useState<'all' | '4.5' | '4.8'>('all');
  const [sortBy, setSortBy] = useState<'popular' | 'price-asc' | 'price-desc' | 'rating'>('popular');

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.visible),
    [categories],
  );

  const filteredFoods = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = foods.filter((f) => {
      if (category !== 'All' && f.category !== category) return false;
      if (
        q &&
        !f.name.toLowerCase().includes(q) &&
        !f.description.toLowerCase().includes(q) &&
        !f.ingredients.some((ing) => ing.toLowerCase().includes(q))
      ) {
        return false;
      }
      if (priceRange === 'under12' && f.price >= 12) return false;
      if (priceRange === '12to20' && (f.price < 12 || f.price > 20)) return false;
      if (priceRange === 'over20' && f.price <= 20) return false;
      if (minRating === '4.5' && f.ratingAvg < 4.5) return false;
      if (minRating === '4.8' && f.ratingAvg < 4.8) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'rating') return b.ratingAvg - a.ratingAvg;
      return Number(b.popular) - Number(a.popular) || b.ratingCount - a.ratingCount;
    });
  }, [foods, searchTerm, category, priceRange, minRating, sortBy]);

  const resetFilters = () => {
    setSearchTerm('');
    setCategory('All');
    setPriceRange('all');
    setMinRating('all');
    setSortBy('popular');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 pb-24 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#252525]/10 pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold text-[#174C3C]">Complete Kitchen Catalog</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-[#252525]">
            Explore the FoodEase Menu
          </h1>
        </div>
        <p className="font-mono text-xs text-[#252525]/65 tabular-nums">
          Showing {filteredFoods.length} of {foods.length} dishes
        </p>
      </div>

      {/* Combined Search & Multi-Facet Filter Bar */}
      <div className="mt-6 space-y-4 rounded-2xl border border-[#252525]/10 bg-white p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#252525]/45" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search dish name or ingredient..."
              className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#174C3C]"
            />
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by price range"
              value={priceRange}
              onChange={(e) => setPriceRange(e.target.value as typeof priceRange)}
              className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2.5 text-sm outline-none focus:border-[#174C3C]"
            >
              <option value="all">All Prices</option>
              <option value="under12">Under $12</option>
              <option value="12to20">$12 – $20</option>
              <option value="over20">Above $20</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by customer rating"
              value={minRating}
              onChange={(e) => setMinRating(e.target.value as typeof minRating)}
              className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2.5 text-sm outline-none focus:border-[#174C3C]"
            >
              <option value="all">Any Rating</option>
              <option value="4.5">Rated 4.5+</option>
              <option value="4.8">Rated 4.8+</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <div className="relative">
              <SlidersHorizontal className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#252525]/45" />
              <select
                aria-label="Sort dishes"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#174C3C]"
              >
                <option value="popular">Sort: Most Popular</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pt-1">
          <button
            type="button"
            onClick={() => setCategory('All')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              category === 'All'
                ? 'bg-[#174C3C] text-[#F7F3E9]'
                : 'bg-[#F7F3E9] text-[#252525]/80 hover:bg-[#174C3C]/10'
            }`}
          >
            All Categories
          </button>
          {visibleCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.name)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                category === cat.name
                  ? 'bg-[#174C3C] text-[#F7F3E9]'
                  : 'bg-[#F7F3E9] text-[#252525]/80 hover:bg-[#174C3C]/10'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {filteredFoods.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-[#252525]/10 bg-white p-12 text-center">
          <Utensils className="mx-auto h-10 w-10 text-[#174C3C]/45" />
          <h2 className="mt-4 font-display text-xl font-semibold text-[#252525]">
            No dishes match those filters
          </h2>
          <p className="mt-2 text-sm text-[#252525]/65">
            Try clearing your search phrase or widening the price and rating range.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 rounded-xl bg-[#174C3C] px-5 py-2.5 text-sm font-semibold text-[#F7F3E9]"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredFoods.map((food) => (
            <FoodCard
              key={food.id}
              food={food}
              isFavorite={favoriteIds.has(food.id)}
              onSelect={onSelectFood}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Favorites View
// ---------------------------------------------------------------------------
interface FavoritesViewProps {
  foods: FoodItem[];
  favoriteIds: Set<string>;
  onSelectFood: (food: FoodItem) => void;
  onToggleFavorite: (foodId: string) => void;
  onBrowseMenu: () => void;
  onRequireAuth: () => void;
}

export function FavoritesView({
  foods,
  favoriteIds,
  onSelectFood,
  onToggleFavorite,
  onBrowseMenu,
  onRequireAuth,
}: FavoritesViewProps) {
  const { firebaseUser } = useAuth();
  const favFoods = useMemo(
    () => foods.filter((f) => favoriteIds.has(f.id)),
    [foods, favoriteIds],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 pb-24 sm:px-6 lg:px-8">
      <div className="border-b border-[#252525]/10 pb-6">
        <p className="text-xs font-semibold text-[#174C3C]">Personal Collection</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-[#252525]">
          Saved Favorites
        </h1>
      </div>

      {!firebaseUser ? (
        <div className="mt-10 rounded-2xl border border-[#252525]/10 bg-white p-12 text-center">
          <Heart className="mx-auto h-10 w-10 text-[#174C3C]/50" />
          <h2 className="mt-4 font-display text-xl font-semibold text-[#252525]">
            Sign in to save favorite dishes
          </h2>
          <p className="mt-2 text-sm text-[#252525]/65">
            Your favorites sync securely to your FoodEase account across every session.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-5 rounded-xl bg-[#174C3C] px-6 py-2.5 text-sm font-semibold text-[#F7F3E9]"
          >
            Sign In
          </button>
        </div>
      ) : favFoods.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-[#252525]/10 bg-white p-12 text-center">
          <Heart className="mx-auto h-10 w-10 text-[#174C3C]/45" />
          <h2 className="mt-4 font-display text-xl font-semibold text-[#252525]">
            No favorite dishes saved yet
          </h2>
          <p className="mt-2 text-sm text-[#252525]/65">
            Tap the heart icon on any menu item to bookmark it here for quick reordering.
          </p>
          <button
            type="button"
            onClick={onBrowseMenu}
            className="mt-5 rounded-xl bg-[#174C3C] px-6 py-2.5 text-sm font-semibold text-[#F7F3E9]"
          >
            Explore Menu
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {favFoods.map((food) => (
            <FoodCard
              key={food.id}
              food={food}
              isFavorite
              onSelect={onSelectFood}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Table Reservation View
// ---------------------------------------------------------------------------
const TIME_SLOTS = ['12:00 PM', '1:30 PM', '6:00 PM', '7:30 PM', '9:00 PM'];

interface ReservationsViewProps {
  tables: DiningTable[];
  tableSlots: TableSlot[];
  reservations: Reservation[];
  settings: RestaurantSettings;
  onRequireAuth: () => void;
}

export function ReservationsView({
  tables,
  tableSlots,
  reservations,
  settings,
  onRequireAuth,
}: ReservationsViewProps) {
  const { firebaseUser, profile } = useAuth();
  const todayStr = new Date().toISOString().split('T')[0];

  const [date, setDate] = useState(todayStr);
  const [timeSlot, setTimeSlot] = useState('7:30 PM');
  const [guests, setGuests] = useState(2);
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [customerName, setCustomerName] = useState(profile?.name || '');
  const [customerPhone, setCustomerPhone] = useState(profile?.phone || '');
  const [specialRequests, setSpecialRequests] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const bookedTableIds = useMemo(() => {
    const set = new Set<string>();
    for (const slot of tableSlots) {
      if (slot.date === date && slot.timeSlot === timeSlot) {
        set.add(slot.tableId);
      }
    }
    return set;
  }, [tableSlots, date, timeSlot]);

  const activeTables = useMemo(
    () => tables.filter((t) => t.active),
    [tables],
  );

  const handleBookTable = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onRequireAuth();
      return;
    }
    if (!settings.acceptingReservations) {
      setFeedback({ type: 'err', text: 'Online reservations are currently paused by the restaurant.' });
      return;
    }
    const chosenTable = activeTables.find((t) => t.id === selectedTableId);
    if (!chosenTable) {
      setFeedback({ type: 'err', text: 'Please select an available table from the floor plan.' });
      return;
    }

    const isBooked = bookedTableIds.has(chosenTable.id);
    setSubmitting(true);
    setFeedback(null);

    try {
      const check = await apiClient.validateReservation({
        date,
        timeSlot,
        guests,
        tableId: chosenTable.id,
        tableCapacity: chosenTable.capacity,
        tableActive: chosenTable.active,
        existingSlotBooked: isBooked,
      });

      const batch = writeBatch(db);
      const resRef = doc(collection(db, 'reservations'));
      const slotRef = doc(db, 'tableSlots', check.slotId);
      const notifRef = doc(collection(db, 'notifications'));

      batch.set(resRef, {
        userId: firebaseUser.uid,
        customerName: (customerName || profile?.name || firebaseUser.displayName || 'Guest').trim(),
        customerPhone: (customerPhone || profile?.phone || '+1 555 0100').trim(),
        tableId: chosenTable.id,
        tableName: `${chosenTable.tableNumber} · ${chosenTable.name}`,
        date,
        timeSlot,
        guests,
        specialRequests: specialRequests.trim(),
        status: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(slotRef, {
        tableId: chosenTable.id,
        date,
        timeSlot,
        reservationId: resRef.id,
        userId: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });

      batch.set(notifRef, {
        userId: firebaseUser.uid,
        title: 'Reservation Request Sent',
        message: `${chosenTable.name} for ${guests} guests on ${date} at ${timeSlot} is awaiting confirmation.`,
        type: 'reservation',
        read: false,
        relatedId: resRef.id,
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.CREATE, 'reservations');
      }

      setSelectedTableId('');
      setSpecialRequests('');
      setFeedback({
        type: 'ok',
        text: `Reservation submitted for ${chosenTable.name} on ${date} at ${timeSlot}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not complete reservation.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelReservation = async (res: Reservation) => {
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'reservations', res.id), {
        status: 'Cancelled',
        updatedAt: serverTimestamp(),
      });
      const slotId = `${res.tableId}_${res.date}_${res.timeSlot.replace(/[^a-zA-Z0-9]/g, '')}`;
      batch.delete(doc(db, 'tableSlots', slotId));
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reservations/${res.id}`);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 pb-24 sm:px-6 lg:px-8">
      <div className="border-b border-[#252525]/10 pb-6">
        <p className="text-xs font-semibold text-[#174C3C]">Dining Room Concierge</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-[#252525]">
          Table Reservations
        </h1>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Booking Form + Live Table Selector */}
        <form onSubmit={handleBookTable} className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-[#252525]/10 bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#252525]">
              1. Select Date, Time & Party Size
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#252525]/70">Date</label>
                <input
                  type="date"
                  min={todayStr}
                  required
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setSelectedTableId('');
                  }}
                  className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2.5 text-sm outline-none focus:border-[#174C3C]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#252525]/70">Time Slot</label>
                <select
                  value={timeSlot}
                  onChange={(e) => {
                    setTimeSlot(e.target.value);
                    setSelectedTableId('');
                  }}
                  className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2.5 text-sm outline-none focus:border-[#174C3C]"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#252525]/70">Guests</label>
                <div className="flex items-center justify-between rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-2 py-1">
                  <button
                    type="button"
                    onClick={() => setGuests((g) => Math.max(1, g - 1))}
                    aria-label="Fewer guests"
                    className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="font-mono text-sm font-semibold tabular-nums">
                    {guests}
                  </span>
                  <button
                    type="button"
                    onClick={() => setGuests((g) => Math.min(settings.maxPartySize, g + 1))}
                    aria-label="More guests"
                    className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#252525]/10 bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#252525]">
              2. Choose an Available Table
            </h2>
            <p className="mt-1 text-xs text-[#252525]/65">
              Live availability for {date} at {timeSlot}. Tables already booked or below {guests} seats
              are disabled automatically.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {activeTables.map((table) => {
                const isBooked = bookedTableIds.has(table.id);
                const tooSmall = table.capacity < guests;
                const disabled = isBooked || tooSmall;
                const selected = selectedTableId === table.id;

                return (
                  <button
                    key={table.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setSelectedTableId(table.id)}
                    className={`flex items-center justify-between rounded-xl border p-4 text-left transition-colors ${
                      selected
                        ? 'border-[#174C3C] bg-[#174C3C] text-[#F7F3E9]'
                        : disabled
                          ? 'cursor-not-allowed border-[#252525]/10 bg-[#F7F3E9]/60 text-[#252525]/45'
                          : 'border-[#252525]/15 bg-white hover:border-[#174C3C]'
                    }`}
                  >
                    <div>
                      <p className="font-mono text-xs font-semibold opacity-80">
                        {table.tableNumber} · {table.zone}
                      </p>
                      <p className="mt-0.5 font-display text-base font-semibold">{table.name}</p>
                      <p className="mt-1 text-xs opacity-75">
                        {isBooked
                          ? 'Booked for this slot'
                          : tooSmall
                            ? `Seats ${table.capacity} (too small)`
                            : `Seats up to ${table.capacity}`}
                      </p>
                    </div>
                    <Users className="h-5 w-5 shrink-0 opacity-75" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[#252525]/10 bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#252525]">
              3. Guest Details
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#252525]/70">Full Name</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Guest name"
                  className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3.5 py-2.5 text-sm outline-none focus:border-[#174C3C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#252525]/70">Phone</label>
                <input
                  type="tel"
                  required
                  minLength={5}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+1 555 234 5678"
                  className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3.5 py-2.5 text-sm outline-none focus:border-[#174C3C]"
                />
              </div>
            </div>
            <div className="mt-4">
              <label className="mb-1 block text-xs font-medium text-[#252525]/70">
                Special Requests (Occasion, Seating, Allergies)
              </label>
              <input
                type="text"
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder="Birthday dessert note, quiet corner..."
                className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3.5 py-2.5 text-sm outline-none focus:border-[#174C3C]"
              />
            </div>

            {feedback && (
              <div
                className={`mt-4 rounded-xl border px-4 py-3 text-xs ${
                  feedback.type === 'ok'
                    ? 'border-[#174C3C]/30 bg-[#174C3C]/10 text-[#174C3C]'
                    : 'border-red-300 bg-red-50 text-red-800'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !settings.acceptingReservations}
              className="mt-5 w-full rounded-xl bg-[#174C3C] py-3.5 text-sm font-semibold text-[#F7F3E9] transition-colors hover:bg-[#10372B] disabled:opacity-55"
            >
              {firebaseUser
                ? submitting
                  ? 'Checking Availability...'
                  : 'Confirm Table Reservation'
                : 'Sign In to Reserve Table'}
            </button>
          </div>
        </form>

        {/* My Reservations History */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[#252525]/10 bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#252525]">
              Your Reservations
            </h2>
            <p className="mt-1 text-xs text-[#252525]/65">
              Live status updates from the host desk.
            </p>

            {!firebaseUser ? (
              <div className="mt-6 rounded-xl bg-[#F7F3E9] p-5 text-center">
                <p className="text-sm text-[#252525]/75">
                  Sign in to view your upcoming and past table reservations.
                </p>
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="mt-3 rounded-lg bg-[#174C3C] px-4 py-2 text-xs font-semibold text-[#F7F3E9]"
                >
                  Sign In
                </button>
              </div>
            ) : reservations.length === 0 ? (
              <div className="mt-6 rounded-xl bg-[#F7F3E9] p-6 text-center text-sm text-[#252525]/65">
                You have no table reservations yet.
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                {reservations.map((res) => (
                  <div
                    key={res.id}
                    className="rounded-xl border border-[#252525]/10 bg-[#F7F3E9]/50 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#252525]">{res.tableName}</p>
                        <p className="mt-0.5 font-mono text-xs text-[#252525]/70 tabular-nums">
                          {res.date} · {res.timeSlot} · {res.guests} guests
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          res.status === 'Confirmed' || res.status === 'Completed'
                            ? 'text-[#174C3C]'
                            : res.status === 'Cancelled'
                              ? 'text-red-700'
                              : 'text-[#B27B22]'
                        }`}
                      >
                        {res.status}
                      </span>
                    </div>
                    {res.specialRequests && (
                      <p className="mt-2 text-xs text-[#252525]/70">Note: {res.specialRequests}</p>
                    )}
                    {(res.status === 'Pending' || res.status === 'Confirmed') && (
                      <button
                        type="button"
                        onClick={() => handleCancelReservation(res)}
                        className="mt-3 text-xs font-semibold text-red-700 hover:underline"
                      >
                        Cancel Reservation
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Orders & Live Tracking View
// ---------------------------------------------------------------------------
const ORDER_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready',
  'Out for Delivery',
  'Delivered',
];

interface OrdersViewProps {
  orders: Order[];
  foods: FoodItem[];
  onBrowseMenu: () => void;
  onOpenCart: () => void;
  onRequireAuth: () => void;
}

export function OrdersView({
  orders,
  foods,
  onBrowseMenu,
  onOpenCart,
  onRequireAuth,
}: OrdersViewProps) {
  const { firebaseUser } = useAuth();
  const { addItem, clearCart } = useCart();
  const [tab, setTab] = useState<'current' | 'past'>('current');

  const currentOrders = useMemo(
    () => orders.filter((o) => o.status !== 'Delivered' && o.status !== 'Cancelled'),
    [orders],
  );
  const pastOrders = useMemo(
    () => orders.filter((o) => o.status === 'Delivered' || o.status === 'Cancelled'),
    [orders],
  );

  const displayed = tab === 'current' ? currentOrders : pastOrders;

  const handleReorder = (order: Order) => {
    clearCart();
    for (const line of order.items) {
      const liveDish = foods.find((f) => f.id === line.foodId);
      if (liveDish && liveDish.available) {
        addItem(liveDish, line.quantity);
      }
    }
    onOpenCart();
  };

  const handleCancelOrder = async (order: Order) => {
    try {
      await apiClient.checkOrderTransition({
        currentStatus: order.status,
        nextStatus: 'Cancelled',
        isCustomer: true,
      });
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'Cancelled',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Unable to cancel order:', err);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-24 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#252525]/10 pb-6">
        <div>
          <p className="text-xs font-semibold text-[#174C3C]">Real-Time Kitchen Sync</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-[#252525]">
            Your Orders & Live Tracking
          </h1>
        </div>

        <div className="flex rounded-xl border border-[#252525]/12 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('current')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              tab === 'current' ? 'bg-[#174C3C] text-[#F7F3E9]' : 'text-[#252525]/70'
            }`}
          >
            Active ({currentOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('past')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              tab === 'past' ? 'bg-[#174C3C] text-[#F7F3E9]' : 'text-[#252525]/70'
            }`}
          >
            History ({pastOrders.length})
          </button>
        </div>
      </div>

      {!firebaseUser ? (
        <div className="mt-10 rounded-2xl border border-[#252525]/10 bg-white p-12 text-center">
          <Clock className="mx-auto h-10 w-10 text-[#174C3C]/50" />
          <h2 className="mt-4 font-display text-xl font-semibold text-[#252525]">
            Sign in to track your orders
          </h2>
          <p className="mt-2 text-sm text-[#252525]/65">
            Orders update live as our kitchen prepares and dispatches your meal.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-5 rounded-xl bg-[#174C3C] px-6 py-2.5 text-sm font-semibold text-[#F7F3E9]"
          >
            Sign In
          </button>
        </div>
      ) : displayed.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-[#252525]/10 bg-white p-12 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-[#174C3C]/45" />
          <h2 className="mt-4 font-display text-xl font-semibold text-[#252525]">
            {tab === 'current' ? 'No active orders right now' : 'No completed orders yet'}
          </h2>
          <p className="mt-2 text-sm text-[#252525]/65">
            Place an order from our menu and follow every kitchen stage live here.
          </p>
          <button
            type="button"
            onClick={onBrowseMenu}
            className="mt-5 rounded-xl bg-[#174C3C] px-6 py-2.5 text-sm font-semibold text-[#F7F3E9]"
          >
            Browse Menu
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {displayed.map((order) => {
            const activeIndex = ORDER_STEPS.indexOf(order.status);
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-[#252525]/10 bg-white p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#252525]/10 pb-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#252525]/60">
                      <span className="font-mono font-semibold text-[#174C3C]">
                        {order.orderNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{order.paymentMethod}</span>
                    </div>
                    <p className="mt-1 text-sm text-[#252525]/80">{order.deliveryAddress}</p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-lg font-semibold tabular-nums text-[#174C3C]">
                      ${order.total.toFixed(2)}
                    </p>
                    <p
                      className={`text-xs font-semibold ${
                        order.status === 'Cancelled' ? 'text-red-700' : 'text-[#174C3C]'
                      }`}
                    >
                      {order.status}
                    </p>
                  </div>
                </div>

                {/* Visual Order Progress Stepper */}
                {order.status !== 'Cancelled' && (
                  <div className="my-6">
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {ORDER_STEPS.map((stepName, idx) => {
                        const completed = activeIndex >= idx;
                        return (
                          <div key={stepName} className="flex flex-col items-center text-center">
                            <div
                              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                                completed
                                  ? 'bg-[#174C3C] text-[#F7F3E9]'
                                  : 'border border-[#252525]/15 bg-[#F7F3E9] text-[#252525]/45'
                              }`}
                            >
                              {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                            </div>
                            <span
                              className={`mt-1.5 text-[11px] leading-tight ${
                                completed ? 'font-semibold text-[#174C3C]' : 'text-[#252525]/50'
                              }`}
                            >
                              {stepName}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 border-t border-[#252525]/8 pt-4 text-sm">
                  {order.items.map((item) => (
                    <div key={item.foodId} className="flex justify-between text-[#252525]/80">
                      <span>
                        <span className="font-mono text-xs font-semibold tabular-nums">
                          {item.quantity}×
                        </span>{' '}
                        {item.name}
                      </span>
                      <span className="font-mono text-xs tabular-nums">
                        ${item.lineTotal.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-3 border-t border-[#252525]/8 pt-4">
                  {order.status === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => handleCancelOrder(order)}
                      className="rounded-lg border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Cancel Order
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleReorder(order)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#174C3C] px-4 py-2 text-xs font-semibold text-[#F7F3E9] hover:bg-[#10372B]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reorder Items
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. Profile & Notifications View
// ---------------------------------------------------------------------------
interface ProfileViewProps {
  notifications: AppNotification[];
  ordersCount: number;
  reservationsCount: number;
  onOpenManager: () => void;
  onRequireAuth: () => void;
}

export function ProfileView({
  notifications,
  ordersCount,
  reservationsCount,
  onOpenManager,
  onRequireAuth,
}: ProfileViewProps) {
  const { firebaseUser, profile, isManager, signOut, updateUserProfile } = useAuth();
  const [name, setName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [newAddress, setNewAddress] = useState('');
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 pb-24 sm:px-6">
        <div className="rounded-2xl border border-[#252525]/10 bg-white p-10 text-center">
          <h1 className="font-display text-2xl font-semibold text-[#252525]">
            Guest Profile & Notifications
          </h1>
          <p className="mt-2 text-sm text-[#252525]/70">
            Sign in with Google or email to manage your saved delivery addresses, view order alerts,
            and access your dining history.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-6 rounded-xl bg-[#174C3C] px-6 py-3 text-sm font-semibold text-[#F7F3E9]"
          >
            Sign In to FoodEase
          </button>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    await updateUserProfile({
      name: name.trim() || profile?.name || 'Guest',
      phone: phone.trim(),
    });
    setSavedFeedback('Profile updated.');
    setTimeout(() => setSavedFeedback(null), 2000);
  };

  const handleAddAddress = async () => {
    const trimmed = newAddress.trim();
    if (!trimmed) return;
    const current = profile?.savedAddresses || [];
    if (current.length >= 5) return;
    await updateUserProfile({
      savedAddresses: [...current, trimmed],
    });
    setNewAddress('');
  };

  const handleRemoveAddress = async (addr: string) => {
    const current = profile?.savedAddresses || [];
    await updateUserProfile({
      savedAddresses: current.filter((a) => a !== addr),
    });
  };

  const markRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-24 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#252525]/10 pb-6">
        <div className="flex items-center gap-4">
          {profile?.photoUrl ? (
            <img
              src={profile.photoUrl}
              alt={profile.name}
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-full border border-[#174C3C]/20 object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#174C3C] font-display text-xl font-semibold text-[#F7F3E9]">
              {(profile?.name || firebaseUser.email || 'G')[0].toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#252525]">
              {profile?.name || firebaseUser.displayName}
            </h1>
            <p className="text-xs text-[#252525]/65">
              {firebaseUser.email} · {isManager ? 'Authorized Manager' : 'Guest Member'} ·{' '}
              <span className="font-mono tabular-nums">{ordersCount} orders</span> ·{' '}
              <span className="font-mono tabular-nums">{reservationsCount} bookings</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isManager && (
            <button
              type="button"
              onClick={onOpenManager}
              className="inline-flex items-center gap-2 rounded-xl bg-[#174C3C] px-4 py-2.5 text-xs font-semibold text-[#F7F3E9] hover:bg-[#10372B]"
            >
              <ShieldCheck className="h-4 w-4 text-[#D6A85F]" />
              Open Manager Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={signOut}
            className="rounded-xl border border-[#252525]/15 bg-white px-4 py-2.5 text-xs font-semibold text-[#252525] hover:bg-red-50 hover:text-red-700"
          >
            Sign Out
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Profile Details + Addresses */}
        <div className="space-y-6 lg:col-span-6">
          <form onSubmit={handleSaveProfile} className="rounded-2xl border border-[#252525]/10 bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#252525]">
              Personal Details
            </h2>
            <div className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#252525]/70">Full Name</label>
                <input
                  type="text"
                  value={name || profile?.name || ''}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3.5 py-2.5 text-sm outline-none focus:border-[#174C3C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#252525]/70">Phone</label>
                <input
                  type="tel"
                  value={phone || profile?.phone || ''}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 555 234 5678"
                  className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3.5 py-2.5 text-sm outline-none focus:border-[#174C3C]"
                />
              </div>
              <label className="flex items-center justify-between pt-1 text-sm text-[#252525]/80">
                <span>Receive order & booking alerts</span>
                <input
                  type="checkbox"
                  checked={profile?.notificationsEnabled ?? true}
                  onChange={(e) => updateUserProfile({ notificationsEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#174C3C]"
                />
              </label>
            </div>
            {savedFeedback && (
              <p className="mt-3 text-xs font-medium text-[#174C3C]">{savedFeedback}</p>
            )}
            <button
              type="submit"
              className="mt-4 rounded-xl bg-[#174C3C] px-5 py-2.5 text-xs font-semibold text-[#F7F3E9]"
            >
              Save Changes
            </button>
          </form>

          <div className="rounded-2xl border border-[#252525]/10 bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#252525]">
              Saved Delivery Addresses
            </h2>
            <div className="mt-4 space-y-2">
              {(profile?.savedAddresses || []).length === 0 ? (
                <p className="text-xs text-[#252525]/60">No saved addresses yet.</p>
              ) : (
                (profile?.savedAddresses || []).map((addr) => (
                  <div
                    key={addr}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#252525]/10 bg-[#F7F3E9]/60 px-3.5 py-2.5 text-sm"
                  >
                    <span>{addr}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAddress(addr)}
                      aria-label="Remove address"
                      className="text-[#252525]/45 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
            <div className="mt-4 flex gap-2">
              <input
                type="text"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="Add new street address..."
                className="flex-1 rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3.5 py-2 text-sm outline-none focus:border-[#174C3C]"
              />
              <button
                type="button"
                onClick={handleAddAddress}
                className="rounded-xl border border-[#174C3C] px-4 py-2 text-xs font-semibold text-[#174C3C] hover:bg-[#174C3C]/5"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        {/* Notifications History */}
        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-[#252525]/10 bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#252525]">
                In-App Notifications
              </h2>
              <Bell className="h-4 w-4 text-[#174C3C]" />
            </div>

            {notifications.length === 0 ? (
              <p className="mt-6 rounded-xl bg-[#F7F3E9] p-6 text-center text-sm text-[#252525]/65">
                Order confirmations, kitchen updates, and table approvals will appear here.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      n.read
                        ? 'border-[#252525]/10 bg-white'
                        : 'border-[#174C3C]/25 bg-[#F7F3E9]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#252525]">{n.title}</p>
                        <p className="mt-1 text-xs leading-relaxed text-[#252525]/75">{n.message}</p>
                      </div>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => markRead(n.id)}
                          className="text-xs font-semibold text-[#174C3C] hover:underline whitespace-nowrap shrink-0"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
