import { useEffect, useMemo, useRef, useState } from 'react';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import {
  DEFAULT_SETTINGS,
  SEED_CATEGORIES,
  SEED_FOODS,
  SEED_PROMOTIONS,
  SEED_TABLES,
  seedRestaurantDatabase,
} from '../data/seedCatalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AppNotification,
  Category,
  DiningTable,
  Favorite,
  FoodItem,
  Order,
  Promotion,
  Reservation,
  RestaurantSettings,
  Review,
  TableSlot,
  UserProfile,
} from '../types';

export function useRestaurantData() {
  const { firebaseUser, isManager, authReady } = useAuth();

  const [fsCategories, setFsCategories] = useState<Category[]>([]);
  const [fsFoods, setFsFoods] = useState<FoodItem[]>([]);
  const [fsTables, setFsTables] = useState<DiningTable[]>([]);
  const [fsPromotions, setFsPromotions] = useState<Promotion[]>([]);
  const [fsSettings, setFsSettings] = useState<RestaurantSettings | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);

  const [orders, setOrders] = useState<Order[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [tableSlots, setTableSlots] = useState<TableSlot[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);

  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogSynced, setCatalogSynced] = useState(false);
  const seededOnceRef = useRef(false);

  // Public catalog listeners
  useEffect(() => {
    const unsubCategories = onSnapshot(
      query(collection(db, 'categories'), orderBy('sortOrder', 'asc')),
      (snap) => {
        setFsCategories(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'categories'),
    );

    const unsubFoods = onSnapshot(
      collection(db, 'foods'),
      (snap) => {
        setFsFoods(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FoodItem, 'id'>) })));
        setCatalogSynced(snap.docs.length > 0);
        setLoadingCatalog(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'foods'),
    );

    const unsubTables = onSnapshot(
      collection(db, 'tables'),
      (snap) => {
        setFsTables(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DiningTable, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'tables'),
    );

    const unsubPromotions = onSnapshot(
      collection(db, 'promotions'),
      (snap) => {
        setFsPromotions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Promotion, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'promotions'),
    );

    const unsubSettings = onSnapshot(
      collection(db, 'restaurantSettings'),
      (snap) => {
        const first = snap.docs[0];
        if (first) {
          setFsSettings({ id: first.id, ...(first.data() as Omit<RestaurantSettings, 'id'>) });
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'restaurantSettings'),
    );

    const unsubReviews = onSnapshot(
      collection(db, 'reviews'),
      (snap) => {
        setReviews(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reviews'),
    );

    return () => {
      unsubCategories();
      unsubFoods();
      unsubTables();
      unsubPromotions();
      unsubSettings();
      unsubReviews();
    };
  }, []);

  // Automatically seed initial catalog into Firestore once when an authorized manager signs in and catalog is empty
  useEffect(() => {
    if (authReady && isManager && !loadingCatalog && !catalogSynced && !seededOnceRef.current) {
      seededOnceRef.current = true;
      seedRestaurantDatabase().catch((err) => {
        console.error('Auto-seed failed:', err);
        seededOnceRef.current = false;
      });
    }
  }, [authReady, isManager, loadingCatalog, catalogSynced]);

  // Authenticated user-scoped listeners
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setOrders([]);
      setReservations([]);
      setTableSlots([]);
      setFavorites([]);
      setNotifications([]);
      setCustomers([]);
      return;
    }

    const uid = firebaseUser.uid;

    const ordersQuery = isManager
      ? collection(db, 'orders')
      : query(collection(db, 'orders'), where('userId', '==', uid));

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
        list.sort((a, b) => {
          const tA = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          const tB = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          return tB - tA;
        });
        setOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders'),
    );

    const reservationsQuery = isManager
      ? collection(db, 'reservations')
      : query(collection(db, 'reservations'), where('userId', '==', uid));

    const unsubReservations = onSnapshot(
      reservationsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Reservation, 'id'>),
        }));
        list.sort((a, b) => (b.date + b.timeSlot).localeCompare(a.date + a.timeSlot));
        setReservations(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reservations'),
    );

    const unsubSlots = onSnapshot(
      collection(db, 'tableSlots'),
      (snap) => {
        setTableSlots(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TableSlot, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'tableSlots'),
    );

    const unsubFavorites = onSnapshot(
      query(collection(db, 'favorites'), where('userId', '==', uid)),
      (snap) => {
        setFavorites(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Favorite, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'favorites'),
    );

    const unsubNotifications = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AppNotification, 'id'>),
        }));
        list.sort((a, b) => {
          const tA = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          const tB = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
          return tB - tA;
        });
        setNotifications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications'),
    );

    let unsubCustomers: (() => void) | null = null;
    if (isManager) {
      unsubCustomers = onSnapshot(
        collection(db, 'users'),
        (snap) => {
          setCustomers(snap.docs.map((d) => d.data() as UserProfile));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
      );
    } else {
      setCustomers([]);
    }

    return () => {
      unsubOrders();
      unsubReservations();
      unsubSlots();
      unsubFavorites();
      unsubNotifications();
      if (unsubCustomers) unsubCustomers();
    };
  }, [authReady, firebaseUser, isManager]);

  const categories = useMemo(
    () => (fsCategories.length > 0 ? fsCategories : SEED_CATEGORIES),
    [fsCategories],
  );

  // Merge dynamic live review averages onto menu dishes
  const foods = useMemo(() => {
    const baseFoods = fsFoods.length > 0 ? fsFoods : SEED_FOODS;
    if (reviews.length === 0) return baseFoods;

    const reviewByFood = new Map<string, Review[]>();
    for (const r of reviews) {
      const arr = reviewByFood.get(r.foodId) || [];
      arr.push(r);
      reviewByFood.set(r.foodId, arr);
    }

    return baseFoods.map((food) => {
      const liveReviews = reviewByFood.get(food.id);
      if (!liveReviews || liveReviews.length === 0) return food;
      const totalRatingSum =
        food.ratingAvg * food.ratingCount + liveReviews.reduce((s, r) => s + r.rating, 0);
      const totalCount = food.ratingCount + liveReviews.length;
      return {
        ...food,
        ratingAvg: Number((totalRatingSum / totalCount).toFixed(1)),
        ratingCount: totalCount,
      };
    });
  }, [fsFoods, reviews]);

  const tables = useMemo(
    () => (fsTables.length > 0 ? fsTables : SEED_TABLES),
    [fsTables],
  );

  const promotions = useMemo(
    () => (fsPromotions.length > 0 ? fsPromotions : SEED_PROMOTIONS),
    [fsPromotions],
  );

  const settings = useMemo(
    () => fsSettings ?? DEFAULT_SETTINGS,
    [fsSettings],
  );

  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.foodId)), [favorites]);
  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  return {
    categories,
    foods,
    tables,
    promotions,
    settings,
    reviews,
    orders,
    reservations,
    tableSlots,
    favorites,
    favoriteIds,
    notifications,
    unreadNotifications,
    customers,
    loadingCatalog,
    catalogSynced,
  };
}
