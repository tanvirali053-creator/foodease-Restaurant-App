

https://github.com/user-attachments/assets/31b30884-45d8-477f-8789-fa706722800e

# FoodEase — Restaurant Ordering, Table Reservation & Manager Suite

FoodEase is a full-stack restaurant platform built with **React + TypeScript + Tailwind CSS**, an **Express.js** REST API (`server.ts`), **Firebase Authentication** (Google Sign-In & Email/Password), and **Cloud Firestore** with hardened security rules.

## Features Implemented

### Customer Experience
- **Home & Discovery**: Personalized greeting, live menu search, promotional offers, curated category tabs (`Burgers`, `Pizza`, `BBQ`, `Pakistani Food`, `Chinese Food`, `Fast Food`, `Desserts`, `Drinks`), and restaurant hours.
- **Menu & Multi-Facet Filtering**: Combined search, category filter, price-range filter, rating filter, and sorting with resilient imagery.
- **Dish Details & Verified Reviews**: Ingredients, prep time, availability status, quantity stepper, favorites toggle, and purchase-verified customer reviews.
- **Persistent Bag & Checkout**: Saved cart in `localStorage`, promo code validation, delivery fee threshold calculation, saved delivery addresses, Cash on Delivery checkout, and server-side price calculation via `/api/orders/validate`.
- **Live Order Tracking**: Real-time Firestore listener (`onSnapshot`) displaying all 7 order stages (`Pending`, `Confirmed`, `Preparing`, `Ready`, `Out for Delivery`, `Delivered`, `Cancelled`), reorder button, and pending cancellation.
- **Double-Booking-Proof Table Reservations**: Date, time-slot, party-size, and dining-zone table selection backed by atomic `/tableSlots` lock documents and `/api/reservations/validate`.
- **Profile & Notifications**: Saved addresses, contact info, notification preferences, and in-app notification center.

### Manager Console (Role-Gated)
- **Overview**: Revenue, orders, active reservations, pending queue, category revenue breakdown chart, and popular dishes.
- **Food & Category Management**: Add/edit/delete dishes, update prices, toggle dish availability instantaneously across all connected users, and manage category visibility.
- **Order Operations**: Search/filter orders and advance status transitions validated by `/api/orders/transition-check` with automated customer notifications.
- **Reservations & Tables**: Confirm, complete, or reject bookings (releasing `/tableSlots` on cancellation) and manage dining room tables.
- **Customers, Promotions, Reviews & Settings**: Enable/disable customer accounts, publish seasonal promo codes, moderate reviews, and update restaurant delivery/reservation configuration.

## Express API Endpoints (`server.ts`)
- `GET /api/health` — Server health status and ISO timestamp.
- `POST /api/auth/verify` — Verifies Firebase ID Bearer tokens via `firebase-admin`.
- `POST /api/orders/validate` — Recomputes itemized subtotals, discounts, delivery fees, and order totals server-side.
- `POST /api/orders/transition-check` — Enforces forward-only order status transitions and customer cancellation rules.
- `POST /api/reservations/validate` — Validates date, party capacity, table status, and double-booking slot conflicts.

## Local Setup & Commands
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and review `PORT=3000`.
3. Run the Express + Vite development server:
   ```bash
   npm run dev
   ```
4. Build and run production bundle:
   ```bash
   npm run build
   npm start
   ```
5. Lint TypeScript and Firestore security rules:
   ```bash
   npm run lint
   npx eslint firestore.rules
   ```


https://github.com/user-attachments/assets/d477ade6-5a7c-4b11-8671-02eda0c5a250

