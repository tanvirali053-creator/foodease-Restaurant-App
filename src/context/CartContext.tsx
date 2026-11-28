import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { CartItem, FoodItem } from '../types';

const CART_STORAGE_KEY = 'foodease_cart_v1';

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  addItem: (food: FoodItem, quantity?: number) => boolean;
  updateQuantity: (foodId: string, quantity: number) => void;
  removeItem: (foodId: string) => void;
  clearCart: () => void;
  syncWithCatalog: (foods: FoodItem[]) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CartItem[];
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch {
      // Ignore invalid stored cart
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  const addItem = useCallback((food: FoodItem, quantity = 1) => {
    if (!food.available || quantity < 1) return false;
    setItems((prev) => {
      const existing = prev.find((i) => i.food.id === food.id);
      if (existing) {
        return prev.map((i) =>
          i.food.id === food.id
            ? { ...i, food, quantity: Math.min(25, i.quantity + quantity) }
            : i,
        );
      }
      return [...prev, { food, quantity: Math.min(25, quantity) }];
    });
    return true;
  }, []);

  const updateQuantity = useCallback((foodId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i.food.id !== foodId));
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.food.id === foodId ? { ...i, quantity: Math.min(25, quantity) } : i)),
    );
  }, []);

  const removeItem = useCallback((foodId: string) => {
    setItems((prev) => prev.filter((i) => i.food.id !== foodId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const syncWithCatalog = useCallback((foods: FoodItem[]) => {
    if (foods.length === 0) return;
    const foodMap = new Map(foods.map((f) => [f.id, f]));
    setItems((prev) =>
      prev
        .map((item) => {
          const fresh = foodMap.get(item.food.id);
          return fresh ? { ...item, food: fresh } : item;
        })
        .filter((item) => item.food.available),
    );
  }, []);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const subtotal = useMemo(
    () =>
      Number(
        items.reduce((sum, item) => sum + item.food.price * item.quantity, 0).toFixed(2),
      ),
    [items],
  );

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        subtotal,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        syncWithCatalog,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
