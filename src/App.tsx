import { useEffect, useState } from 'react';
import {
  Compass,
  Heart,
  Home,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  User,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AuthModal } from './components/AuthModal';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import {
  ExploreView,
  FavoritesView,
  HomeView,
  OrdersView,
  ProfileView,
  ReservationsView,
} from './components/CustomerViews';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FoodDetailModal } from './components/FoodDetailModal';
import { ManagerDashboard } from './components/ManagerDashboard';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider, useCart } from './context/CartContext';
import { useRestaurantData } from './hooks/useRestaurantData';
import { db, handleFirestoreError, OperationType } from './lib/firebase';
import type { FoodItem } from './types';

type ActiveScreen =
  | 'home'
  | 'explore'
  | 'favorites'
  | 'reserve'
  | 'orders'
  | 'profile'
  | 'manager';

function FoodEaseShell() {
  const { firebaseUser, isManager, authReady } = useAuth();
  const { itemCount, syncWithCatalog } = useCart();
  const data = useRestaurantData();

  const [screen, setScreen] = useState<ActiveScreen>('home');
  const [exploreCategory, setExploreCategory] = useState('All');
  const [exploreSearch, setExploreSearch] = useState('');
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Keep cart prices and availability synchronized with live Firestore menu updates
  useEffect(() => {
    if (data.catalogSynced) {
      syncWithCatalog(data.foods);
    }
  }, [data.foods, data.catalogSynced, syncWithCatalog]);

  const handleToggleFavorite = async (foodId: string) => {
    if (!firebaseUser) {
      setAuthModalOpen(true);
      return;
    }
    const favId = `${firebaseUser.uid}_${foodId}`;
    const exists = data.favoriteIds.has(foodId);
    try {
      if (exists) {
        await deleteDoc(doc(db, 'favorites', favId));
      } else {
        await setDoc(doc(db, 'favorites', favId), {
          userId: firebaseUser.uid,
          foodId,
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `favorites/${favId}`);
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F3E9]">
        <p className="font-display text-3xl font-semibold tracking-tight text-[#174C3C]">
          FoodEase
        </p>
        <p className="mt-2 text-xs text-[#252525]/60">Preparing dining room...</p>
      </div>
    );
  }

  if (screen === 'manager') {
    return (
      <ManagerDashboard
        foods={data.foods}
        categories={data.categories}
        tables={data.tables}
        orders={data.orders}
        reservations={data.reservations}
        customers={data.customers}
        promotions={data.promotions}
        reviews={data.reviews}
        settings={data.settings}
        catalogSynced={data.catalogSynced}
        onExitManager={() => setScreen('home')}
      />
    );
  }

  const navLinks: { id: ActiveScreen; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'explore', label: 'Menu' },
    { id: 'reserve', label: 'Reserve' },
    { id: 'orders', label: 'Orders' },
    { id: 'profile', label: firebaseUser ? 'Profile' : 'Sign In' },
  ];

  const handleNavClick = (id: ActiveScreen) => {
    if (id === 'profile' && !firebaseUser) {
      setAuthModalOpen(true);
      return;
    }
    if (id === 'explore') {
      setExploreCategory('All');
      setExploreSearch('');
    }
    setScreen(id);
  };

  return (
    <div className="min-h-screen bg-[#F7F3E9] text-[#252525]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#252525]/10 bg-[#F7F3E9]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setScreen('home')}
            className="font-display text-2xl font-semibold tracking-tight text-[#174C3C] whitespace-nowrap shrink-0"
          >
            FoodEase
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#252525]/75">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  screen === item.id
                    ? 'border-[#174C3C] font-semibold text-[#174C3C]'
                    : 'border-transparent hover:text-[#174C3C]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#174C3C] px-4 py-2 text-xs font-semibold text-[#F7F3E9] transition-colors hover:bg-[#10372B] whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Bag</span>
            <span className="font-mono tabular-nums">({itemCount})</span>
          </button>
        </div>
      </header>

      {/* Workspace Switch Bar for Verified Managers (outside header) */}
      {isManager && (
        <div className="border-b border-[#174C3C]/15 bg-[#174C3C] px-4 py-2 text-xs text-[#F7F3E9]">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
            <span className="font-medium">
              Manager Session Active · {data.orders.filter((o) => o.status === 'Pending').length} pending orders
            </span>
            <button
              type="button"
              onClick={() => setScreen('manager')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D6A85F] px-3 py-1 font-semibold text-[#252525] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Manager Dashboard
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main>
        {screen === 'home' && (
          <HomeView
            foods={data.foods}
            categories={data.categories}
            promotions={data.promotions}
            settings={data.settings}
            favoriteIds={data.favoriteIds}
            onSelectFood={setSelectedFood}
            onToggleFavorite={handleToggleFavorite}
            onNavigateExplore={(cat = 'All', queryText = '') => {
              setExploreCategory(cat);
              setExploreSearch(queryText);
              setScreen('explore');
            }}
            onNavigateReserve={() => setScreen('reserve')}
          />
        )}

        {screen === 'explore' && (
          <ExploreView
            key={`${exploreCategory}-${exploreSearch}`}
            foods={data.foods}
            categories={data.categories}
            favoriteIds={data.favoriteIds}
            initialCategory={exploreCategory}
            initialSearch={exploreSearch}
            onSelectFood={setSelectedFood}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {screen === 'favorites' && (
          <FavoritesView
            foods={data.foods}
            favoriteIds={data.favoriteIds}
            onSelectFood={setSelectedFood}
            onToggleFavorite={handleToggleFavorite}
            onBrowseMenu={() => setScreen('explore')}
            onRequireAuth={() => setAuthModalOpen(true)}
          />
        )}

        {screen === 'reserve' && (
          <ReservationsView
            tables={data.tables}
            tableSlots={data.tableSlots}
            reservations={data.reservations}
            settings={data.settings}
            onRequireAuth={() => setAuthModalOpen(true)}
          />
        )}

        {screen === 'orders' && (
          <OrdersView
            orders={data.orders}
            foods={data.foods}
            onBrowseMenu={() => setScreen('explore')}
            onOpenCart={() => setCartOpen(true)}
            onRequireAuth={() => setAuthModalOpen(true)}
          />
        )}

        {screen === 'profile' && (
          <ProfileView
            notifications={data.notifications}
            ordersCount={data.orders.length}
            reservationsCount={data.reservations.length}
            onOpenManager={() => setScreen('manager')}
            onRequireAuth={() => setAuthModalOpen(true)}
          />
        )}
      </main>

      {/* Clean Footer */}
      <footer className="hidden border-t border-[#252525]/10 bg-white py-8 md:block">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-[#252525]/65 lg:px-8">
          <p className="font-display text-sm font-semibold text-[#174C3C]">
            {data.settings.name}
          </p>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => setScreen('explore')} className="hover:text-[#174C3C]">
              Menu
            </button>
            <button type="button" onClick={() => setScreen('favorites')} className="hover:text-[#174C3C]">
              Favorites
            </button>
            <button type="button" onClick={() => setScreen('reserve')} className="hover:text-[#174C3C]">
              Table Reservations
            </button>
            <button type="button" onClick={() => setScreen('orders')} className="hover:text-[#174C3C]">
              Track Orders
            </button>
          </div>
          <p>{data.settings.openingHours}</p>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (5 Thumb-Zone Destinations) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid h-16 grid-cols-5 border-t border-[#252525]/10 bg-white/95 backdrop-blur-md md:hidden"
      >
        {[
          { id: 'home' as ActiveScreen, label: 'Home', icon: Home },
          { id: 'explore' as ActiveScreen, label: 'Explore', icon: Compass },
          { id: 'favorites' as ActiveScreen, label: 'Favorites', icon: Heart },
          { id: 'orders' as ActiveScreen, label: 'Orders', icon: ReceiptText },
          { id: 'profile' as ActiveScreen, label: 'Profile', icon: User },
        ].map((item) => {
          const Icon = item.icon;
          const active = screen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[10px] font-medium ${
                active ? 'text-[#174C3C]' : 'text-[#252525]/60'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'stroke-[2.25]' : ''}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Drawers */}
      <FoodDetailModal
        food={selectedFood}
        reviews={data.reviews}
        orders={data.orders}
        isFavorite={selectedFood ? data.favoriteIds.has(selectedFood.id) : false}
        onToggleFavorite={handleToggleFavorite}
        onClose={() => setSelectedFood(null)}
        onRequireAuth={() => {
          setSelectedFood(null);
          setAuthModalOpen(true);
        }}
      />

      <CartCheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        settings={data.settings}
        promotions={data.promotions}
        onRequireAuth={() => {
          setCartOpen(false);
          setAuthModalOpen(true);
        }}
        onOrderPlaced={() => {
          setScreen('orders');
        }}
      />

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CartProvider>
          <FoodEaseShell />
        </CartProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
