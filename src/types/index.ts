export type UserRole = 'customer' | 'manager';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type ReservationStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';

export type TableZone = 'Main Hall' | 'Garden Patio' | "Chef's Counter" | 'Private Alcove';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  photoUrl?: string;
  role: UserRole;
  savedAddresses?: string[];
  notificationsEnabled?: boolean;
  disabled: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  visible: boolean;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FoodItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  ingredients: string[];
  imageUrl?: string;
  available: boolean;
  popular: boolean;
  featured: boolean;
  ratingAvg: number;
  ratingCount: number;
  prepTimeMinutes: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  food: FoodItem;
  quantity: number;
}

export interface DiningTable {
  id: string;
  tableNumber: string;
  name: string;
  capacity: number;
  zone: TableZone;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderLineItem {
  foodId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryInstructions?: string;
  items: OrderLineItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: 'Cash on Delivery';
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Reservation {
  id: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  tableId: string;
  tableName: string;
  date: string;
  timeSlot: string;
  guests: number;
  specialRequests?: string;
  status: ReservationStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TableSlot {
  id: string;
  tableId: string;
  date: string;
  timeSlot: string;
  reservationId: string;
  userId: string;
  createdAt?: unknown;
}

export interface Favorite {
  id: string;
  userId: string;
  foodId: string;
  createdAt?: unknown;
}

export interface Review {
  id: string;
  userId: string;
  authorName: string;
  foodId: string;
  foodName: string;
  orderId: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'order' | 'reservation' | 'announcement';
  read: boolean;
  relatedId?: string;
  createdAt?: unknown;
}

export interface Promotion {
  id: string;
  title: string;
  subtitle?: string;
  code: string;
  discountPercent: number;
  active: boolean;
  startDate: string;
  endDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RestaurantSettings {
  id: string;
  name: string;
  description: string;
  phone: string;
  email: string;
  address: string;
  openingHours: string;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  acceptingReservations: boolean;
  maxPartySize: number;
  updatedAt?: unknown;
}
