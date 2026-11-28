import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  Category,
  DiningTable,
  FoodItem,
  Promotion,
  RestaurantSettings,
} from '../types';

export const HERO_IMAGE = '/src/assets/images/hero_foodease_dining_1795842150473.jpg';

export const SEED_CATEGORIES: Omit<Category, 'createdAt' | 'updatedAt'>[] = [
  { id: 'burgers', name: 'Burgers', slug: 'burgers', description: 'Dry-aged smashed patties on toasted brioche.', visible: true, sortOrder: 1 },
  { id: 'pizza', name: 'Pizza', slug: 'pizza', description: '72-hour sourdough baked in our oak-fired oven.', visible: true, sortOrder: 2 },
  { id: 'bbq', name: 'BBQ', slug: 'bbq', description: 'Live charcoal skewers marinated in house spices.', visible: true, sortOrder: 3 },
  { id: 'pakistani-food', name: 'Pakistani Food', slug: 'pakistani-food', description: 'Slow-cooked saffron handis and traditional biryanis.', visible: true, sortOrder: 4 },
  { id: 'chinese-food', name: 'Chinese Food', slug: 'chinese-food', description: 'High-flame wok noodles and crispy glazes.', visible: true, sortOrder: 5 },
  { id: 'fast-food', name: 'Fast Food', slug: 'fast-food', description: 'Crisp tenders, spiced fries, and house dips.', visible: true, sortOrder: 6 },
  { id: 'desserts', name: 'Desserts', slug: 'desserts', description: 'Warm molten patisserie and pistachio gelato.', visible: true, sortOrder: 7 },
  { id: 'drinks', name: 'Drinks', slug: 'drinks', description: 'Botanical spritzers, mango lassi, and mint coolers.', visible: true, sortOrder: 8 },
];

export const SEED_FOODS: Omit<FoodItem, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'wagyu-smash-brioche',
    name: 'Double Wagyu Smash Burger',
    description: 'Two seared wagyu beef patties layered with aged cheddar, caramelized shallots, butter lettuce, and charred-herb aioli on toasted brioche.',
    price: 16.5,
    category: 'Burgers',
    ingredients: ['Wagyu Beef', 'Brioche Bun', 'Aged Cheddar', 'Caramelized Shallots', 'Herb Aioli'],
    imageUrl: '/src/assets/images/food_signature_burger_1795842151257.jpg',
    available: true,
    popular: true,
    featured: true,
    ratingAvg: 4.9,
    ratingCount: 48,
    prepTimeMinutes: 16,
  },
  {
    id: 'woodfired-margherita',
    name: 'Oak-Fired Buffalo Margherita',
    description: 'Blistered sourdough crust topped with crushed San Marzano tomatoes, fior di latte mozzarella, cold-pressed olive oil, and sweet basil.',
    price: 18.0,
    category: 'Pizza',
    ingredients: ['Sourdough Crust', 'San Marzano Tomato', 'Buffalo Mozzarella', 'Fresh Basil', 'Sea Salt'],
    imageUrl: '/src/assets/images/food_artisan_pizza_1795842151544.jpg',
    available: true,
    popular: true,
    featured: true,
    ratingAvg: 4.8,
    ratingCount: 39,
    prepTimeMinutes: 14,
  },
  {
    id: 'charcoal-tikka-seekh-platter',
    name: 'Charcoal Tikka & Seekh Platter',
    description: 'Smoky bone-in chicken tikka and hand-minced lamb seekh kababs served over blistered garlic naan with pickled red onion and mint chutney.',
    price: 22.5,
    category: 'BBQ',
    ingredients: ['Chicken Tikka', 'Lamb Seekh', 'Garlic Naan', 'Mint Chutney', 'Pickled Onions'],
    imageUrl: '/src/assets/images/food_charcoal_bbq_1795842151452.jpg',
    available: true,
    popular: true,
    featured: true,
    ratingAvg: 4.9,
    ratingCount: 62,
    prepTimeMinutes: 22,
  },
  {
    id: 'saffron-handi-biryani',
    name: 'Saffron Clay-Pot Chicken Biryani',
    description: 'Long-grain aged basmati steamed in a sealed terracotta handi with saffron threads, caramelized shallots, toasted almonds, and cool cucumber raita.',
    price: 19.5,
    category: 'Pakistani Food',
    ingredients: ['Basmati Rice', 'Saffron', 'Free-Range Chicken', 'Toasted Almonds', 'Cucumber Raita'],
    imageUrl: '/src/assets/images/food_pakistani_biryani_1795842152675.jpg',
    available: true,
    popular: true,
    featured: true,
    ratingAvg: 4.9,
    ratingCount: 71,
    prepTimeMinutes: 24,
  },
  {
    id: 'molten-cocoa-pistachio',
    name: 'Valrhona Molten Cake & Pistachio',
    description: 'Warm 70% dark chocolate fondant with a liquid ganache center paired with house-churned roasted Iranian pistachio quenelle.',
    price: 11.5,
    category: 'Desserts',
    ingredients: ['70% Dark Chocolate', 'Roasted Pistachio', 'Cultured Butter', 'Vanilla Bean'],
    imageUrl: '/src/assets/images/food_molten_dessert_1795842153019.jpg',
    available: true,
    popular: true,
    featured: false,
    ratingAvg: 4.9,
    ratingCount: 34,
    prepTimeMinutes: 12,
  },
  {
    id: 'truffle-mushroom-burger',
    name: 'Wild Mushroom & Gruyère Burger',
    description: 'Chargrilled prime patty with roasted cremini mushrooms, melted Gruyère, black truffle mayo, and arugula on sesame brioche.',
    price: 17.5,
    category: 'Burgers',
    ingredients: ['Prime Beef', 'Cremini Mushrooms', 'Gruyère Cheese', 'Truffle Mayo', 'Arugula'],
    imageUrl: '/src/assets/images/food_signature_burger_1795842151257.jpg',
    available: true,
    popular: false,
    featured: false,
    ratingAvg: 4.7,
    ratingCount: 22,
    prepTimeMinutes: 16,
  },
  {
    id: 'smoked-pepperoni-hot-honey',
    name: 'Smoked Pepperoni & Hot Honey Pie',
    description: 'Crisp charred sourdough crust layered with cupped smoked pepperoni, aged provolone, Calabrian chili flakes, and wildflower hot honey.',
    price: 20.0,
    category: 'Pizza',
    ingredients: ['Sourdough', 'Smoked Pepperoni', 'Provolone', 'Hot Honey', 'Calabrian Chili'],
    imageUrl: '/src/assets/images/food_artisan_pizza_1795842151544.jpg',
    available: true,
    popular: true,
    featured: false,
    ratingAvg: 4.8,
    ratingCount: 29,
    prepTimeMinutes: 15,
  },
  {
    id: 'malai-boti-skewers',
    name: 'Creamy Malai Boti Skewers',
    description: 'Velvety yogurt-and-cardamom marinated chicken morsels roasted over white oak embers and finished with clarified butter.',
    price: 18.5,
    category: 'BBQ',
    ingredients: ['Chicken Thigh', 'Green Cardamom', 'Heavy Cream', 'White Pepper', 'Cilantro'],
    imageUrl: '/src/assets/images/food_charcoal_bbq_1795842151452.jpg',
    available: true,
    popular: false,
    featured: false,
    ratingAvg: 4.7,
    ratingCount: 18,
    prepTimeMinutes: 20,
  },
  {
    id: 'lahori-mutton-karahi',
    name: 'Lahori Charcoal Mutton Karahi',
    description: 'Slow-braised bone-in mutton wok-tossed with vine tomatoes, cracked black pepper, julienned ginger, and green chilies.',
    price: 24.0,
    category: 'Pakistani Food',
    ingredients: ['Bone-in Mutton', 'Vine Tomatoes', 'Ginger', 'Black Peppercorn', 'Green Chili'],
    imageUrl: '/src/assets/images/food_pakistani_biryani_1795842152675.jpg',
    available: true,
    popular: true,
    featured: true,
    ratingAvg: 4.9,
    ratingCount: 44,
    prepTimeMinutes: 26,
  },
  {
    id: 'szechuan-chili-chicken-wok',
    name: 'Szechuan Crisp Chicken & Fried Rice',
    description: 'Wok-seared chicken glazed in roasted chili oil, bell peppers, and scallion stems alongside smoky egg-fried jasmine rice.',
    price: 16.0,
    category: 'Chinese Food',
    ingredients: ['Chicken Breast', 'Szechuan Peppercorn', 'Jasmine Rice', 'Scallions', 'Soy Glaze'],
    available: true,
    popular: true,
    featured: false,
    ratingAvg: 4.6,
    ratingCount: 31,
    prepTimeMinutes: 16,
  },
  {
    id: 'hakka-sesame-chowmein',
    name: 'Hakka Sesame Garlic Chowmein',
    description: 'Hand-pulled wheat noodles tossed over high flame with bok choy, shiitake mushrooms, toasted sesame, and dark soy reduction.',
    price: 14.5,
    category: 'Chinese Food',
    ingredients: ['Wheat Noodles', 'Shiitake', 'Bok Choy', 'Toasted Sesame', 'Roasted Garlic'],
    available: true,
    popular: false,
    featured: false,
    ratingAvg: 4.5,
    ratingCount: 19,
    prepTimeMinutes: 14,
  },
  {
    id: 'buttermilk-nashville-tenders',
    name: 'Crisp Buttermilk Chicken Tenders',
    description: 'Double-dredged heritage chicken tenders dusted in smoked paprika with rosemary sea-salt fries and house honey-mustard.',
    price: 13.5,
    category: 'Fast Food',
    ingredients: ['Heritage Chicken', 'Buttermilk', 'Smoked Paprika', 'Rosemary Fries', 'Honey Mustard'],
    available: true,
    popular: true,
    featured: false,
    ratingAvg: 4.7,
    ratingCount: 37,
    prepTimeMinutes: 13,
  },
  {
    id: 'loaded-zaatar-fries',
    name: 'Zaatar Parmesan Bistro Fries',
    description: 'Hand-cut crispy kennebec fries tossed in Levantine zaatar, aged parmesan snow, and roasted garlic dipping emulsion.',
    price: 8.5,
    category: 'Fast Food',
    ingredients: ['Kennebec Potatoes', 'Zaatar', 'Aged Parmesan', 'Garlic Emulsion'],
    available: true,
    popular: false,
    featured: false,
    ratingAvg: 4.6,
    ratingCount: 25,
    prepTimeMinutes: 10,
  },
  {
    id: 'cardamom-gulab-tiramisu',
    name: 'Cardamom Saffron Tres Leches',
    description: 'Chilled sponge soaked in saffron-cardamom three-milk infusion topped with lightly whipped mascarpone cream and rose petals.',
    price: 10.0,
    category: 'Desserts',
    ingredients: ['Saffron Milk', 'Green Cardamom', 'Mascarpone', 'Organic Rose Petals'],
    imageUrl: '/src/assets/images/food_molten_dessert_1795842153019.jpg',
    available: true,
    popular: false,
    featured: false,
    ratingAvg: 4.8,
    ratingCount: 21,
    prepTimeMinutes: 8,
  },
  {
    id: 'alphonso-mango-lassi',
    name: 'Alphonso Mango & Cardamom Lassi',
    description: 'Velvety cultured yogurt blended with sun-ripened Alphonso mango puree, crushed cardamom pods, and pistachio crumble.',
    price: 6.5,
    category: 'Drinks',
    ingredients: ['Alphonso Mango', 'Cultured Yogurt', 'Cardamom', 'Pistachio'],
    available: true,
    popular: true,
    featured: false,
    ratingAvg: 4.9,
    ratingCount: 41,
    prepTimeMinutes: 5,
  },
  {
    id: 'sparkling-mint-yuzu',
    name: 'Mint & Yuzu Botanical Cooler',
    description: 'Muddled garden mint, cold-pressed yuzu citrus, cane syrup, and sparkling mineral water over crushed ice.',
    price: 6.0,
    category: 'Drinks',
    ingredients: ['Garden Mint', 'Yuzu Citrus', 'Sparkling Water', 'Raw Cane'],
    available: true,
    popular: false,
    featured: false,
    ratingAvg: 4.7,
    ratingCount: 24,
    prepTimeMinutes: 4,
  },
];

export const SEED_TABLES: Omit<DiningTable, 'createdAt' | 'updatedAt'>[] = [
  { id: 'table-1', tableNumber: 'T-01', name: 'Window Duet', capacity: 2, zone: 'Main Hall', active: true },
  { id: 'table-2', tableNumber: 'T-02', name: 'Olive Grove Four', capacity: 4, zone: 'Garden Patio', active: true },
  { id: 'table-3', tableNumber: 'T-03', name: 'Hearthside Table', capacity: 4, zone: 'Main Hall', active: true },
  { id: 'table-4', tableNumber: 'T-04', name: 'Chef Pass Counter', capacity: 3, zone: "Chef's Counter", active: true },
  { id: 'table-5', tableNumber: 'T-05', name: 'Lantern Courtyard', capacity: 6, zone: 'Garden Patio', active: true },
  { id: 'table-6', tableNumber: 'T-06', name: 'The Emerald Alcove', capacity: 8, zone: 'Private Alcove', active: true },
];

export const SEED_PROMOTIONS: Omit<Promotion, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'promo-welcome20',
    title: 'Evening Tasting Privilege',
    subtitle: 'Enjoy 15% off orders above $35 with complimentary artisanal garlic bread.',
    code: 'FOREST15',
    discountPercent: 15,
    active: true,
    startDate: '2026-01-01',
    endDate: '2026-12-31',
  },
  {
    id: 'promo-weekend10',
    title: 'Weekend Charcoal Feast',
    subtitle: 'Save 10% across all BBQ platters and saffron handis.',
    code: 'CHARCOAL10',
    discountPercent: 10,
    active: true,
    startDate: '2026-01-01',
    endDate: '2026-12-31',
  },
];

export const DEFAULT_SETTINGS: RestaurantSettings = {
  id: 'main',
  name: 'FoodEase',
  description: 'Contemporary wood-fired kitchen, charcoal grill, and craft dining room in the heart of the city.',
  phone: '+1 (415) 890-4420',
  email: 'reservations@foodease.dining',
  address: '418 Evergreen Terrace, Culinary District',
  openingHours: 'Daily · 11:30 AM – 11:00 PM',
  deliveryFee: 3.5,
  freeDeliveryThreshold: 35,
  acceptingReservations: true,
  maxPartySize: 8,
};

export async function seedRestaurantDatabase(): Promise<void> {
  const batch = writeBatch(db);
  const now = serverTimestamp();

  for (const cat of SEED_CATEGORIES) {
    batch.set(doc(db, 'categories', cat.id), {
      ...cat,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const food of SEED_FOODS) {
    batch.set(doc(db, 'foods', food.id), {
      ...food,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const table of SEED_TABLES) {
    batch.set(doc(db, 'tables', table.id), {
      ...table,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const promo of SEED_PROMOTIONS) {
    batch.set(doc(db, 'promotions', promo.id), {
      ...promo,
      createdAt: now,
      updatedAt: now,
    });
  }

  batch.set(doc(db, 'restaurantSettings', 'main'), {
    name: DEFAULT_SETTINGS.name,
    description: DEFAULT_SETTINGS.description,
    phone: DEFAULT_SETTINGS.phone,
    email: DEFAULT_SETTINGS.email,
    address: DEFAULT_SETTINGS.address,
    openingHours: DEFAULT_SETTINGS.openingHours,
    deliveryFee: DEFAULT_SETTINGS.deliveryFee,
    freeDeliveryThreshold: DEFAULT_SETTINGS.freeDeliveryThreshold,
    acceptingReservations: DEFAULT_SETTINGS.acceptingReservations,
    maxPartySize: DEFAULT_SETTINGS.maxPartySize,
    updatedAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedRestaurantDatabase');
  }
}
