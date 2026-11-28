import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Star,
  Tag,
  Trash2,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { seedRestaurantDatabase } from '../data/seedCatalog';
import { apiClient } from '../lib/apiClient';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  Category,
  DiningTable,
  FoodItem,
  Order,
  OrderStatus,
  Promotion,
  Reservation,
  ReservationStatus,
  RestaurantSettings,
  Review,
  TableZone,
  UserProfile,
} from '../types';

type ManagerTab =
  | 'overview'
  | 'foods'
  | 'categories'
  | 'orders'
  | 'reservations'
  | 'customers'
  | 'promotions'
  | 'reviews'
  | 'settings';

const STUDIO_IMAGES = [
  { label: 'Wagyu Smash Burger', url: '/src/assets/images/food_signature_burger_1795842151257.jpg' },
  { label: 'Artisan Margherita Pizza', url: '/src/assets/images/food_artisan_pizza_1795842151544.jpg' },
  { label: 'Charcoal BBQ Platter', url: '/src/assets/images/food_charcoal_bbq_1795842151452.jpg' },
  { label: 'Saffron Handi Biryani', url: '/src/assets/images/food_pakistani_biryani_1795842152675.jpg' },
  { label: 'Molten Cocoa Dessert', url: '/src/assets/images/food_molten_dessert_1795842153019.jpg' },
  { label: 'Custom SVG Plate Art', url: '' },
];

const NEXT_ORDER_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  Pending: 'Confirmed',
  Confirmed: 'Preparing',
  Preparing: 'Ready',
  Ready: 'Out for Delivery',
  'Out for Delivery': 'Delivered',
};

interface ManagerDashboardProps {
  foods: FoodItem[];
  categories: Category[];
  tables: DiningTable[];
  orders: Order[];
  reservations: Reservation[];
  customers: UserProfile[];
  promotions: Promotion[];
  reviews: Review[];
  settings: RestaurantSettings;
  catalogSynced: boolean;
  onExitManager: () => void;
}

export function ManagerDashboard({
  foods,
  categories,
  tables,
  orders,
  reservations,
  customers,
  promotions,
  reviews,
  settings,
  catalogSynced,
  onExitManager,
}: ManagerDashboardProps) {
  const { isManager, signOut } = useAuth();
  const [tab, setTab] = useState<ManagerTab>('overview');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Food Form State
  const [editingFoodId, setEditingFoodId] = useState<string | null>(null);
  const [foodName, setFoodName] = useState('');
  const [foodPrice, setFoodPrice] = useState('16.00');
  const [foodCategory, setFoodCategory] = useState('Burgers');
  const [foodPrep, setFoodPrep] = useState('15');
  const [foodDesc, setFoodDesc] = useState('');
  const [foodIngredients, setFoodIngredients] = useState('');
  const [foodImage, setFoodImage] = useState(STUDIO_IMAGES[0].url);
  const [foodAvailable, setFoodAvailable] = useState(true);
  const [foodPopular, setFoodPopular] = useState(false);
  const [foodFeatured, setFoodFeatured] = useState(false);
  const [foodSearch, setFoodSearch] = useState('');

  // Category Form State
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Order & Customer Filter State
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'All' | OrderStatus>('All');
  const [customerSearch, setCustomerSearch] = useState('');

  // Table Form State
  const [tableNumber, setTableNumber] = useState('');
  const [tableName, setTableName] = useState('');
  const [tableCapacity, setTableCapacity] = useState('4');
  const [tableZone, setTableZone] = useState<TableZone>('Main Hall');

  // Promotion Form State
  const [promoTitle, setPromoTitle] = useState('');
  const [promoSubtitle, setPromoSubtitle] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promoDiscount, setPromoDiscount] = useState('15');
  const [promoStart, setPromoStart] = useState('2026-01-01');
  const [promoEnd, setPromoEnd] = useState('2026-12-31');

  // Settings Form State
  const [setName, setSetName] = useState(settings.name);
  const [setDesc, setSetDesc] = useState(settings.description);
  const [setPhone, setSetPhone] = useState(settings.phone);
  const [setEmail, setSetEmail] = useState(settings.email);
  const [setAddress, setSetAddress] = useState(settings.address);
  const [setHours, setSetHours] = useState(settings.openingHours);
  const [setDeliveryFee, setSetDeliveryFee] = useState(String(settings.deliveryFee));
  const [setFreeThreshold, setSetFreeThreshold] = useState(String(settings.freeDeliveryThreshold));
  const [setMaxParty, setSetMaxParty] = useState(String(settings.maxPartySize));
  const [setAcceptingRes, setSetAcceptingRes] = useState(settings.acceptingReservations);

  const notify = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 3000);
  };

  // Overview KPIs & Revenue Chart Data
  const metrics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'Cancelled');
    const revenue = validOrders.reduce((s, o) => s + o.total, 0);
    const pendingOrders = orders.filter((o) => o.status === 'Pending').length;
    const activeReservations = reservations.filter(
      (r) => r.status === 'Pending' || r.status === 'Confirmed',
    ).length;

    const categoryTotals = new Map<string, number>();
    for (const o of validOrders) {
      for (const item of o.items) {
        const dish = foods.find((f) => f.id === item.foodId);
        const cat = dish?.category || 'Other';
        categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + item.lineTotal);
      }
    }

    const chartData = Array.from(categoryTotals.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

    return {
      revenue,
      totalOrders: orders.length,
      pendingOrders,
      activeReservations,
      totalFoods: foods.length,
      totalCustomers: customers.length,
      chartData,
    };
  }, [orders, reservations, foods, customers]);

  if (!isManager) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F3E9] px-6">
        <div className="max-w-md rounded-2xl border border-[#252525]/15 bg-white p-8 text-center">
          <h1 className="font-display text-2xl font-semibold text-[#252525]">
            Manager Authorization Required
          </h1>
          <p className="mt-2 text-sm text-[#252525]/70">
            This portal is restricted to verified restaurant manager accounts.
          </p>
          <button
            type="button"
            onClick={onExitManager}
            className="mt-6 rounded-xl bg-[#174C3C] px-5 py-2.5 text-sm font-semibold text-[#F7F3E9]"
          >
            Return to Customer Storefront
          </button>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Handlers
  // -------------------------------------------------------------------------
  const startEditFood = (food: FoodItem) => {
    setEditingFoodId(food.id);
    setFoodName(food.name);
    setFoodPrice(String(food.price));
    setFoodCategory(food.category);
    setFoodPrep(String(food.prepTimeMinutes));
    setFoodDesc(food.description);
    setFoodIngredients(food.ingredients.join(', '));
    setFoodImage(food.imageUrl || '');
    setFoodAvailable(food.available);
    setFoodPopular(food.popular);
    setFoodFeatured(food.featured);
  };

  const resetFoodForm = () => {
    setEditingFoodId(null);
    setFoodName('');
    setFoodPrice('16.00');
    setFoodCategory(categories[0]?.name || 'Burgers');
    setFoodPrep('15');
    setFoodDesc('');
    setFoodIngredients('');
    setFoodImage(STUDIO_IMAGES[0].url);
    setFoodAvailable(true);
    setFoodPopular(false);
    setFoodFeatured(false);
  };

  const handleSaveFood = async (e: FormEvent) => {
    e.preventDefault();
    const priceNum = Number(foodPrice);
    const prepNum = Number(foodPrep);
    if (!foodName.trim() || !Number.isFinite(priceNum) || priceNum <= 0) return;

    const payload = {
      name: foodName.trim(),
      description: foodDesc.trim() || 'Prepared fresh to order in the FoodEase kitchen.',
      price: Number(priceNum.toFixed(2)),
      category: foodCategory,
      ingredients: foodIngredients
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 15),
      imageUrl: foodImage.trim(),
      available: foodAvailable,
      popular: foodPopular,
      featured: foodFeatured,
      prepTimeMinutes: Math.max(1, Math.min(240, Math.round(prepNum || 15))),
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingFoodId) {
        await updateDoc(doc(db, 'foods', editingFoodId), payload);
        notify(`Updated "${payload.name}" across all menus.`);
      } else {
        const slugId =
          foodName
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || `dish-${Date.now()}`;
        await setDoc(doc(db, 'foods', `${slugId}-${Date.now().toString().slice(-4)}`), {
          ...payload,
          ratingAvg: 4.8,
          ratingCount: 1,
          createdAt: serverTimestamp(),
        });
        notify(`Added "${payload.name}" to the live menu.`);
      }
      resetFoodForm();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'foods');
    }
  };

  const handleToggleFoodAvailability = async (food: FoodItem) => {
    try {
      await updateDoc(doc(db, 'foods', food.id), {
        available: !food.available,
        updatedAt: serverTimestamp(),
      });
      notify(`${food.name} marked ${!food.available ? 'Available' : 'Sold Out'}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `foods/${food.id}`);
    }
  };

  const handleDeleteFood = async (foodId: string) => {
    try {
      await deleteDoc(doc(db, 'foods', foodId));
      notify('Dish deleted from menu.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `foods/${foodId}`);
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = catName.trim();
    if (!trimmed) return;
    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    try {
      await setDoc(doc(db, 'categories', slug || `cat-${Date.now()}`), {
        name: trimmed,
        slug: slug || `cat-${Date.now()}`,
        description: catDesc.trim(),
        visible: true,
        sortOrder: categories.length + 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCatName('');
      setCatDesc('');
      notify(`Category "${trimmed}" added.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'categories');
    }
  };

  const handleAdvanceOrder = async (order: Order, targetStatus: OrderStatus) => {
    try {
      await apiClient.checkOrderTransition({
        currentStatus: order.status,
        nextStatus: targetStatus,
        isCustomer: false,
      });

      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        status: targetStatus,
        updatedAt: serverTimestamp(),
      });
      const notifRef = doc(collection(db, 'notifications'));
      batch.set(notifRef, {
        userId: order.userId,
        title: `Order ${order.orderNumber} is ${targetStatus}`,
        message: `Your FoodEase order status moved to ${targetStatus}.`,
        type: 'order',
        read: false,
        relatedId: order.id,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      notify(`Order ${order.orderNumber} updated to ${targetStatus}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleUpdateReservation = async (res: Reservation, status: ReservationStatus) => {
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'reservations', res.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      if (status === 'Cancelled' || status === 'Completed') {
        const slotId = `${res.tableId}_${res.date}_${res.timeSlot.replace(/[^a-zA-Z0-9]/g, '')}`;
        batch.delete(doc(db, 'tableSlots', slotId));
      }
      const notifRef = doc(collection(db, 'notifications'));
      batch.set(notifRef, {
        userId: res.userId,
        title: `Reservation ${status}`,
        message: `Your booking for ${res.tableName} on ${res.date} (${res.timeSlot}) is ${status}.`,
        type: 'reservation',
        read: false,
        relatedId: res.id,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      notify(`Reservation updated to ${status}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reservations/${res.id}`);
    }
  };

  const handleAddTable = async (e: FormEvent) => {
    e.preventDefault();
    if (!tableNumber.trim() || !tableName.trim()) return;
    try {
      await addDoc(collection(db, 'tables'), {
        tableNumber: tableNumber.trim(),
        name: tableName.trim(),
        capacity: Math.max(1, Math.min(24, Number(tableCapacity) || 4)),
        zone: tableZone,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTableNumber('');
      setTableName('');
      notify('Dining table added.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'tables');
    }
  };

  const handleAddPromotion = async (e: FormEvent) => {
    e.preventDefault();
    if (!promoTitle.trim() || !promoCode.trim()) return;
    try {
      await addDoc(collection(db, 'promotions'), {
        title: promoTitle.trim(),
        subtitle: promoSubtitle.trim(),
        code: promoCode.trim().toUpperCase(),
        discountPercent: Math.max(1, Math.min(90, Number(promoDiscount) || 10)),
        active: true,
        startDate: promoStart,
        endDate: promoEnd,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPromoTitle('');
      setPromoSubtitle('');
      setPromoCode('');
      notify('Promotion published.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'promotions');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'restaurantSettings', 'main'), {
        name: setName.trim() || 'FoodEase',
        description: setDesc.trim(),
        phone: setPhone.trim(),
        email: setEmail.trim(),
        address: setAddress.trim(),
        openingHours: setHours.trim(),
        deliveryFee: Math.max(0, Number(setDeliveryFee) || 0),
        freeDeliveryThreshold: Math.max(0, Number(setFreeThreshold) || 0),
        acceptingReservations: setAcceptingRes,
        maxPartySize: Math.max(1, Math.min(30, Number(setMaxParty) || 8)),
        updatedAt: serverTimestamp(),
      });
      notify('Restaurant settings saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'restaurantSettings/main');
    }
  };

  const navItems: { id: ManagerTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'foods', label: 'Food Menu', icon: UtensilsCrossed },
    { id: 'categories', label: 'Categories', icon: ChefHat },
    { id: 'orders', label: 'Orders', icon: ClipboardList },
    { id: 'reservations', label: 'Reservations & Tables', icon: Calendar },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'promotions', label: 'Promotions', icon: Tag },
    { id: 'reviews', label: 'Reviews', icon: MessageSquare },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const filteredOrders = orders.filter((o) => {
    if (orderStatusFilter !== 'All' && o.status !== orderStatusFilter) return false;
    const q = orderSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q)
    );
  });

  const filteredFoods = foods.filter((f) =>
    f.name.toLowerCase().includes(foodSearch.trim().toLowerCase()),
  );

  const filteredCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(customerSearch.trim().toLowerCase()) ||
      c.email.toLowerCase().includes(customerSearch.trim().toLowerCase()),
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F3E9] text-[#252525] lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full border-b border-[#252525]/10 bg-[#174C3C] text-[#F7F3E9] lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <div>
            <p className="font-display text-xl font-semibold tracking-tight">FoodEase</p>
            <p className="text-xs text-[#D6A85F]">Manager Console</p>
          </div>
        </div>

        <nav className="flex gap-1 overflow-x-auto p-3 lg:flex-col">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#F7F3E9] text-[#174C3C] font-semibold'
                    : 'text-[#F7F3E9]/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-2">
          <button
            type="button"
            onClick={onExitManager}
            className="flex w-full items-center gap-2.5 rounded-xl border border-white/20 px-3.5 py-2.5 text-xs font-medium text-[#F7F3E9] hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4" />
            Customer Storefront
          </button>
          <button
            type="button"
            onClick={signOut}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-[#F7F3E9]/75 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 lg:p-10">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#252525]/10 pb-4">
            <div>
              <p className="text-xs font-medium text-[#174C3C]">
                Operations / {navItems.find((n) => n.id === tab)?.label}
              </p>
              <h1 className="mt-0.5 font-display text-2xl font-semibold text-[#252525]">
                {navItems.find((n) => n.id === tab)?.label}
              </h1>
            </div>

            {!catalogSynced && (
              <button
                type="button"
                onClick={async () => {
                  await seedRestaurantDatabase();
                  notify('Seeded default menu, categories, tables, and settings to Firestore.');
                }}
                className="rounded-xl bg-[#174C3C] px-4 py-2 text-xs font-semibold text-[#F7F3E9]"
              >
                Sync Default Catalog to Firestore
              </button>
            )}
          </div>

          {statusNotice && (
            <div className="mb-6 rounded-xl border border-[#174C3C]/25 bg-white px-4 py-3 text-xs font-medium text-[#174C3C]">
              {statusNotice}
            </div>
          )}

          {/* A. OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 divide-y divide-[#252525]/10 rounded-2xl border border-[#252525]/10 bg-white sm:grid-cols-3 lg:grid-cols-6 sm:divide-x sm:divide-y-0">
                <div className="p-5">
                  <p className="text-xs text-[#252525]/60">Total Revenue</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#174C3C]">
                    ${metrics.revenue.toFixed(2)}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-[#252525]/60">Total Orders</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                    {metrics.totalOrders}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-[#252525]/60">Pending Orders</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#B27B22]">
                    {metrics.pendingOrders}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-[#252525]/60">Active Bookings</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                    {metrics.activeReservations}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-[#252525]/60">Menu Items</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                    {metrics.totalFoods}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-[#252525]/60">Customers</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                    {metrics.totalCustomers}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="rounded-2xl border border-[#252525]/10 bg-white p-6 lg:col-span-7">
                  <h2 className="font-display text-lg font-semibold">Revenue by Category</h2>
                  {metrics.chartData.length === 0 ? (
                    <p className="mt-8 text-sm text-[#252525]/60">
                      Revenue breakdown will populate once customer orders are placed.
                    </p>
                  ) : (
                    <div className="mt-6 space-y-3">
                      {metrics.chartData.map((bar) => {
                        const max = Math.max(...metrics.chartData.map((b) => b.value), 1);
                        const pct = Math.max(8, Math.round((bar.value / max) * 100));
                        return (
                          <div key={bar.label} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-medium text-[#252525]">{bar.label}</span>
                              <span className="font-mono tabular-nums text-[#174C3C]">
                                ${bar.value.toFixed(2)}
                              </span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F7F3E9]">
                              <div
                                className="h-full rounded-full bg-[#174C3C]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#252525]/10 bg-white p-6 lg:col-span-5">
                  <h2 className="font-display text-lg font-semibold">Popular Dishes</h2>
                  <div className="mt-4 divide-y divide-[#252525]/8">
                    {foods
                      .filter((f) => f.popular)
                      .slice(0, 5)
                      .map((f) => (
                        <div key={f.id} className="flex items-center justify-between py-2.5 text-sm">
                          <div>
                            <p className="font-medium text-[#252525]">{f.name}</p>
                            <p className="text-xs text-[#252525]/60">{f.category}</p>
                          </div>
                          <span className="font-mono text-xs font-semibold tabular-nums text-[#174C3C]">
                            ${f.price.toFixed(2)}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#252525]/10 bg-white p-6">
                <h2 className="font-display text-lg font-semibold">Recent Orders</h2>
                {orders.length === 0 ? (
                  <p className="mt-4 text-sm text-[#252525]/60">No orders recorded yet.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#252525]/10 text-xs text-[#252525]/60">
                        <tr>
                          <th className="py-2.5 pr-4">Order</th>
                          <th className="py-2.5 pr-4">Customer</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#252525]/8">
                        {orders.slice(0, 6).map((o) => (
                          <tr key={o.id} className="h-11">
                            <td className="pr-4 font-mono text-xs font-semibold text-[#174C3C]">
                              {o.orderNumber}
                            </td>
                            <td className="pr-4">{o.customerName}</td>
                            <td className="pr-4 text-xs font-semibold">{o.status}</td>
                            <td className="text-right font-mono tabular-nums">
                              ${o.total.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* B. FOOD MANAGEMENT */}
          {tab === 'foods' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleSaveFood}
                className="space-y-3.5 rounded-2xl border border-[#252525]/10 bg-white p-6 lg:col-span-5"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-semibold">
                    {editingFoodId ? 'Edit Dish' : 'Add New Dish'}
                  </h2>
                  {editingFoodId && (
                    <button
                      type="button"
                      onClick={resetFoodForm}
                      className="text-xs font-medium text-[#174C3C] hover:underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/70">Dish Name</label>
                  <input
                    type="text"
                    required
                    value={foodName}
                    onChange={(e) => setFoodName(e.target.value)}
                    placeholder="Charcoal Lamb Chops"
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#252525]/70">
                      Price ($)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      required
                      value={foodPrice}
                      onChange={(e) => setFoodPrice(e.target.value)}
                      className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 font-mono text-sm outline-none focus:border-[#174C3C]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#252525]/70">
                      Prep (min)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="240"
                      required
                      value={foodPrep}
                      onChange={(e) => setFoodPrep(e.target.value)}
                      className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 font-mono text-sm outline-none focus:border-[#174C3C]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/70">Category</label>
                  <select
                    value={foodCategory}
                    onChange={(e) => setFoodCategory(e.target.value)}
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/70">
                    Dish Visual
                  </label>
                  <select
                    value={foodImage}
                    onChange={(e) => setFoodImage(e.target.value)}
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                  >
                    {STUDIO_IMAGES.map((img) => (
                      <option key={img.label} value={img.url}>
                        {img.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/70">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={foodDesc}
                    onChange={(e) => setFoodDesc(e.target.value)}
                    placeholder="Tasting notes and preparation..."
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/70">
                    Ingredients (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={foodIngredients}
                    onChange={(e) => setFoodIngredients(e.target.value)}
                    placeholder="Saffron, Aged Cheddar, Rosemary"
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                  />
                </div>

                <div className="flex flex-wrap gap-4 pt-1 text-xs font-medium">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={foodAvailable}
                      onChange={(e) => setFoodAvailable(e.target.checked)}
                      className="accent-[#174C3C]"
                    />
                    Available
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={foodPopular}
                      onChange={(e) => setFoodPopular(e.target.checked)}
                      className="accent-[#174C3C]"
                    />
                    Popular
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={foodFeatured}
                      onChange={(e) => setFoodFeatured(e.target.checked)}
                      className="accent-[#174C3C]"
                    />
                    Featured
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#174C3C] py-2.5 text-sm font-semibold text-[#F7F3E9] hover:bg-[#10372B]"
                >
                  {editingFoodId ? 'Save Dish Changes' : 'Publish New Dish'}
                </button>
              </form>

              <div className="rounded-2xl border border-[#252525]/10 bg-white p-6 lg:col-span-7">
                <div className="mb-4 flex items-center gap-3">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#252525]/40" />
                    <input
                      type="text"
                      value={foodSearch}
                      onChange={(e) => setFoodSearch(e.target.value)}
                      placeholder="Filter dishes..."
                      className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#174C3C]"
                    />
                  </div>
                </div>

                <div className="divide-y divide-[#252525]/8">
                  {filteredFoods.map((food) => (
                    <div
                      key={food.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[#252525]">{food.name}</p>
                        <p className="text-xs text-[#252525]/60">
                          {food.category} ·{' '}
                          <span className="font-mono tabular-nums">${food.price.toFixed(2)}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleFoodAvailability(food)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                            food.available
                              ? 'bg-[#174C3C]/10 text-[#174C3C]'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {food.available ? 'Available' : 'Sold Out'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditFood(food)}
                          className="rounded-lg border border-[#252525]/15 px-3 py-1.5 text-xs font-medium hover:bg-[#F7F3E9]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteFood(food.id)}
                          aria-label={`Delete ${food.name}`}
                          className="p-1.5 text-[#252525]/45 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* C. CATEGORY MANAGEMENT */}
          {tab === 'categories' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleAddCategory}
                className="space-y-3 rounded-2xl border border-[#252525]/10 bg-white p-6 lg:col-span-5"
              >
                <h2 className="font-display text-lg font-semibold">Add Menu Category</h2>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Category Name (e.g., Seafood)"
                  className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                />
                <input
                  type="text"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description..."
                  className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#174C3C] px-4 py-2.5 text-xs font-semibold text-[#F7F3E9]"
                >
                  <Plus className="h-4 w-4" />
                  Add Category
                </button>
              </form>

              <div className="rounded-2xl border border-[#252525]/10 bg-white p-6 lg:col-span-7">
                <h2 className="font-display text-lg font-semibold">Active Categories</h2>
                <div className="mt-4 divide-y divide-[#252525]/8">
                  {categories.map((c) => (
                    <div key={c.id} className="flex items-center justify-between py-3">
                      <div>
                        <p className="font-semibold text-[#252525]">{c.name}</p>
                        <p className="text-xs text-[#252525]/60">{c.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await updateDoc(doc(db, 'categories', c.id), {
                              visible: !c.visible,
                              updatedAt: serverTimestamp(),
                            });
                            notify(`${c.name} visibility updated.`);
                          }}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                            c.visible
                              ? 'bg-[#174C3C]/10 text-[#174C3C]'
                              : 'bg-[#252525]/10 text-[#252525]/60'
                          }`}
                        >
                          {c.visible ? 'Visible' : 'Hidden'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteDoc(doc(db, 'categories', c.id));
                            notify('Category deleted.');
                          }}
                          className="p-1.5 text-[#252525]/45 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* D. ORDER MANAGEMENT */}
          {tab === 'orders' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#252525]/10 bg-white p-4">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#252525]/40" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search order # or customer name..."
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#174C3C]"
                  />
                </div>

                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value as 'All' | OrderStatus)}
                  className="rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                >
                  <option value="All">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Preparing">Preparing</option>
                  <option value="Ready">Ready</option>
                  <option value="Out for Delivery">Out for Delivery</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="rounded-2xl border border-[#252525]/10 bg-white p-10 text-center text-sm text-[#252525]/60">
                  No orders match the selected filter.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredOrders.map((o) => {
                    const nextStep = NEXT_ORDER_STATUS[o.status];
                    return (
                      <div
                        key={o.id}
                        className="rounded-2xl border border-[#252525]/10 bg-white p-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#252525]/8 pb-3">
                          <div>
                            <p className="font-mono text-xs font-semibold text-[#174C3C]">
                              {o.orderNumber} · {o.status}
                            </p>
                            <p className="mt-0.5 font-semibold text-[#252525]">
                              {o.customerName} ·{' '}
                              <span className="font-mono text-xs font-normal text-[#252525]/70">
                                {o.customerPhone}
                              </span>
                            </p>
                            <p className="text-xs text-[#252525]/65">{o.deliveryAddress}</p>
                          </div>
                          <p className="font-mono text-lg font-semibold tabular-nums text-[#174C3C]">
                            ${o.total.toFixed(2)}
                          </p>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="text-xs text-[#252525]/75">
                            {o.items.map((i) => `${i.quantity}× ${i.name}`).join(' · ')}
                          </div>

                          <div className="flex items-center gap-2">
                            {nextStep && (
                              <button
                                type="button"
                                onClick={() => handleAdvanceOrder(o, nextStep)}
                                className="rounded-lg bg-[#174C3C] px-3.5 py-1.5 text-xs font-semibold text-[#F7F3E9] hover:bg-[#10372B]"
                              >
                                Move to {nextStep}
                              </button>
                            )}
                            {['Pending', 'Confirmed', 'Preparing'].includes(o.status) && (
                              <button
                                type="button"
                                onClick={() => handleAdvanceOrder(o, 'Cancelled')}
                                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* E. RESERVATIONS & TABLES */}
          {tab === 'reservations' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 rounded-2xl border border-[#252525]/10 bg-white p-6 lg:col-span-7">
                <h2 className="font-display text-lg font-semibold">Incoming Table Bookings</h2>
                {reservations.length === 0 ? (
                  <p className="text-sm text-[#252525]/60">No reservations found.</p>
                ) : (
                  <div className="space-y-3">
                    {reservations.map((res) => (
                      <div
                        key={res.id}
                        className="rounded-xl border border-[#252525]/10 bg-[#F7F3E9]/50 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-[#252525]">
                              {res.customerName} · {res.tableName}
                            </p>
                            <p className="font-mono text-xs text-[#252525]/70 tabular-nums">
                              {res.date} · {res.timeSlot} · {res.guests} guests · {res.customerPhone}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[#174C3C]">{res.status}</span>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {res.status === 'Pending' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateReservation(res, 'Confirmed')}
                              className="rounded-lg bg-[#174C3C] px-3 py-1.5 text-xs font-semibold text-[#F7F3E9]"
                            >
                              Confirm
                            </button>
                          )}
                          {res.status === 'Confirmed' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateReservation(res, 'Completed')}
                              className="rounded-lg bg-[#174C3C] px-3 py-1.5 text-xs font-semibold text-[#F7F3E9]"
                            >
                              Mark Completed
                            </button>
                          )}
                          {(res.status === 'Pending' || res.status === 'Confirmed') && (
                            <button
                              type="button"
                              onClick={() => handleUpdateReservation(res, 'Cancelled')}
                              className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700"
                            >
                              Reject / Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-6 lg:col-span-5">
                <form
                  onSubmit={handleAddTable}
                  className="space-y-3 rounded-2xl border border-[#252525]/10 bg-white p-6"
                >
                  <h2 className="font-display text-lg font-semibold">Add Dining Table</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      placeholder="T-07"
                      className="rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                    />
                    <input
                      type="number"
                      min="1"
                      max="24"
                      required
                      value={tableCapacity}
                      onChange={(e) => setTableCapacity(e.target.value)}
                      placeholder="Seats"
                      className="rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 font-mono text-sm outline-none focus:border-[#174C3C]"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    value={tableName}
                    onChange={(e) => setTableName(e.target.value)}
                    placeholder="Terrace Corner"
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                  />
                  <select
                    value={tableZone}
                    onChange={(e) => setTableZone(e.target.value as TableZone)}
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none focus:border-[#174C3C]"
                  >
                    <option value="Main Hall">Main Hall</option>
                    <option value="Garden Patio">Garden Patio</option>
                    <option value="Chef's Counter">Chef&apos;s Counter</option>
                    <option value="Private Alcove">Private Alcove</option>
                  </select>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#174C3C] py-2.5 text-xs font-semibold text-[#F7F3E9]"
                  >
                    Add Table
                  </button>
                </form>

                <div className="rounded-2xl border border-[#252525]/10 bg-white p-6">
                  <h2 className="font-display text-lg font-semibold">Dining Floor Tables</h2>
                  <div className="mt-3 divide-y divide-[#252525]/8">
                    {tables.map((t) => (
                      <div key={t.id} className="flex items-center justify-between py-2.5 text-sm">
                        <div>
                          <p className="font-semibold">
                            {t.tableNumber} · {t.name}
                          </p>
                          <p className="text-xs text-[#252525]/60">
                            {t.zone} · {t.capacity} seats
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await updateDoc(doc(db, 'tables', t.id), {
                              active: !t.active,
                              updatedAt: serverTimestamp(),
                            });
                            notify(`${t.tableNumber} ${!t.active ? 'activated' : 'paused'}.`);
                          }}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                            t.active ? 'bg-[#174C3C]/10 text-[#174C3C]' : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {t.active ? 'Active' : 'Inactive'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* F. CUSTOMERS */}
          {tab === 'customers' && (
            <div className="rounded-2xl border border-[#252525]/10 bg-white p-6">
              <div className="mb-4 flex items-center justify-between gap-4">
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search customers by name or email..."
                  className="w-full max-w-sm rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3.5 py-2 text-sm outline-none focus:border-[#174C3C]"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#252525]/10 text-xs text-[#252525]/60">
                    <tr>
                      <th className="py-2.5 pr-4">Name</th>
                      <th className="py-2.5 pr-4">Email</th>
                      <th className="py-2.5 pr-4">Role</th>
                      <th className="py-2.5 pr-4">Orders</th>
                      <th className="py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#252525]/8">
                    {filteredCustomers.map((c) => {
                      const count = orders.filter((o) => o.userId === c.uid).length;
                      return (
                        <tr key={c.uid} className="h-12">
                          <td className="pr-4 font-medium">{c.name}</td>
                          <td className="pr-4 text-xs text-[#252525]/70">{c.email}</td>
                          <td className="pr-4 text-xs capitalize">{c.role}</td>
                          <td className="pr-4 font-mono text-xs tabular-nums">{count}</td>
                          <td className="text-right">
                            {c.role !== 'manager' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await updateDoc(doc(db, 'users', c.uid), {
                                    disabled: !c.disabled,
                                    updatedAt: serverTimestamp(),
                                  });
                                  notify(`Account ${!c.disabled ? 'disabled' : 'enabled'}.`);
                                }}
                                className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                                  c.disabled
                                    ? 'bg-red-50 text-red-700'
                                    : 'bg-[#174C3C]/10 text-[#174C3C]'
                                }`}
                              >
                                {c.disabled ? 'Disabled' : 'Active'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* G. PROMOTIONS */}
          {tab === 'promotions' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleAddPromotion}
                className="space-y-3 rounded-2xl border border-[#252525]/10 bg-white p-6 lg:col-span-5"
              >
                <h2 className="font-display text-lg font-semibold">Create Offer</h2>
                <input
                  type="text"
                  required
                  value={promoTitle}
                  onChange={(e) => setPromoTitle(e.target.value)}
                  placeholder="Offer Title"
                  className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none"
                />
                <input
                  type="text"
                  value={promoSubtitle}
                  onChange={(e) => setPromoSubtitle(e.target.value)}
                  placeholder="Subtitle description"
                  className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder="CODE20"
                    className="rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 font-mono text-sm uppercase outline-none"
                  />
                  <input
                    type="number"
                    min="1"
                    max="90"
                    required
                    value={promoDiscount}
                    onChange={(e) => setPromoDiscount(e.target.value)}
                    placeholder="% off"
                    className="rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 font-mono text-sm outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="date"
                    value={promoStart}
                    onChange={(e) => setPromoStart(e.target.value)}
                    className="rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-xs outline-none"
                  />
                  <input
                    type="date"
                    value={promoEnd}
                    onChange={(e) => setPromoEnd(e.target.value)}
                    className="rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-xs outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#174C3C] py-2.5 text-xs font-semibold text-[#F7F3E9]"
                >
                  Publish Promotion
                </button>
              </form>

              <div className="rounded-2xl border border-[#252525]/10 bg-white p-6 lg:col-span-7">
                <h2 className="font-display text-lg font-semibold">Active & Scheduled Offers</h2>
                <div className="mt-4 space-y-3">
                  {promotions.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#252525]/10 p-4"
                    >
                      <div>
                        <p className="font-semibold text-[#252525]">
                          {p.title}{' '}
                          <span className="ml-2 font-mono text-xs text-[#174C3C]">
                            ({p.code} · {p.discountPercent}% off)
                          </span>
                        </p>
                        <p className="text-xs text-[#252525]/60">
                          {p.startDate} to {p.endDate}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await updateDoc(doc(db, 'promotions', p.id), {
                              active: !p.active,
                              updatedAt: serverTimestamp(),
                            });
                            notify('Promotion updated.');
                          }}
                          className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                            p.active ? 'bg-[#174C3C]/10 text-[#174C3C]' : 'bg-[#252525]/10'
                          }`}
                        >
                          {p.active ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteDoc(doc(db, 'promotions', p.id));
                            notify('Promotion deleted.');
                          }}
                          className="p-1.5 text-[#252525]/45 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* H. REVIEWS MODERATION */}
          {tab === 'reviews' && (
            <div className="rounded-2xl border border-[#252525]/10 bg-white p-6">
              <h2 className="font-display text-lg font-semibold">Customer Reviews Moderation</h2>
              {reviews.length === 0 ? (
                <p className="mt-4 text-sm text-[#252525]/60">No customer reviews submitted yet.</p>
              ) : (
                <div className="mt-4 divide-y divide-[#252525]/8">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="flex items-start justify-between gap-4 py-3.5">
                      <div>
                        <p className="text-sm font-semibold">
                          {rev.foodName} ·{' '}
                          <span className="inline-flex items-center gap-1 font-mono text-xs text-[#174C3C]">
                            <Star className="h-3.5 w-3.5 fill-[#D6A85F] text-[#D6A85F]" />
                            {rev.rating}.0
                          </span>
                        </p>
                        <p className="text-xs text-[#252525]/60">By {rev.authorName}</p>
                        <p className="mt-1 text-sm text-[#252525]/85">{rev.comment}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteDoc(doc(db, 'reviews', rev.id));
                          notify('Review removed.');
                        }}
                        className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* I. RESTAURANT SETTINGS */}
          {tab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="max-w-2xl space-y-4 rounded-2xl border border-[#252525]/10 bg-white p-6"
            >
              <h2 className="font-display text-lg font-semibold">Restaurant Configuration</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/70">
                    Restaurant Name
                  </label>
                  <input
                    type="text"
                    required
                    value={setName}
                    onChange={(e) => setSetName(e.target.value)}
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/70">Phone</label>
                  <input
                    type="text"
                    value={setPhone}
                    onChange={(e) => setSetPhone(e.target.value)}
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/70">Email</label>
                  <input
                    type="email"
                    value={setEmail}
                    onChange={(e) => setSetEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/70">
                    Opening Hours
                  </label>
                  <input
                    type="text"
                    value={setHours}
                    onChange={(e) => setSetHours(e.target.value)}
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#252525]/70">Address</label>
                <input
                  type="text"
                  value={setAddress}
                  onChange={(e) => setSetAddress(e.target.value)}
                  className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#252525]/70">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={setDesc}
                  onChange={(e) => setSetDesc(e.target.value)}
                  className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 text-sm outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/70">
                    Delivery Fee ($)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={setDeliveryFee}
                    onChange={(e) => setSetDeliveryFee(e.target.value)}
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 font-mono text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/70">
                    Free Over ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={setFreeThreshold}
                    onChange={(e) => setSetFreeThreshold(e.target.value)}
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 font-mono text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#252525]/70">
                    Max Party Size
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    value={setMaxParty}
                    onChange={(e) => setSetMaxParty(e.target.value)}
                    className="w-full rounded-xl border border-[#252525]/15 bg-[#F7F3E9]/60 px-3 py-2 font-mono text-sm outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={setAcceptingRes}
                  onChange={(e) => setSetAcceptingRes(e.target.checked)}
                  className="accent-[#174C3C]"
                />
                Accepting new table reservations online
              </label>

              <button
                type="submit"
                className="rounded-xl bg-[#174C3C] px-6 py-2.5 text-sm font-semibold text-[#F7F3E9]"
              >
                Save Restaurant Settings
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
