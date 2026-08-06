# ERP Frontend — LedgerYard Console

React (Vite) + TypeScript + Tailwind CSS v4 frontend for the E-Commerce ERP
System. Consumes the FastAPI backend in `../` (Tasks 1–3).

## Stack

- Vite + React 19 + TypeScript
- Tailwind CSS v4 (CSS-first config via `@theme`, no `tailwind.config.js`)
- React Router v7 for client-side routing
- Plain `fetch` wrapped in a small typed API client (no extra HTTP library)

## Setup

```bash
cd frontend
npm install
cp .env.example .env
# edit .env if your backend isn't running on http://localhost:8000
npm run dev
```

Make sure the backend is running (see `../README.md`) and its
`CORS_ORIGINS` includes `http://localhost:5173`.

## Project layout

```
src/
├── api/            # typed fetch wrappers, one file per backend resource
│   ├── client.ts    # shared request() + auth token handling
│   ├── auth.ts
│   ├── products.ts
│   ├── customers.ts
│   └── orders.ts
├── context/
│   └── AuthContext.tsx   # JWT storage (localStorage) + current user
├── components/
│   ├── AppLayout.tsx      # sidebar (desktop) / bottom tabs (mobile)
│   ├── ProtectedRoute.tsx
│   ├── Modal.tsx
│   ├── StatusBadge.tsx
│   ├── StockGauge.tsx     # signature element - stock level as a fill gauge
│   ├── SkuTag.tsx
│   └── ui.tsx              # Field/TextInput/Button/EmptyState primitives
├── pages/
│   ├── LoginPage.tsx
│   ├── RegisterPage.tsx    # first-admin bootstrap flow (Task 7)
│   ├── DashboardPage.tsx   # stat cards, orders-by-status, recent orders (Task 7)
│   ├── ProductsPage.tsx
│   ├── CustomersPage.tsx
│   └── OrdersPage.tsx      # includes order-items editing for PENDING orders (Task 7)
└── types/index.ts   # mirrors the backend's Pydantic schemas exactly
```

## Design notes

This is an internal operations console for warehouse/sales staff, not a
marketing site, so the visual direction leans into that: a warm paper
background, an amber accent pulled from warehouse signage, steel blue for
informational actions, and monospace for anything numeric or code-like
(SKUs, prices, quantities) so data reads the way it would on a shipping
label. Fonts: Space Grotesk (headings), Inter (body), IBM Plex Mono (data).

The one signature element is the **stock gauge** on the Products page - it
renders `stock_quantity` relative to `min_reorder_level` as a fill bar
(like a warehouse tote), not just a bare number, so low stock is visible
at a glance without reading digits.

**Mobile-first responsive layout:** navigation is a left sidebar on
desktop (≥768px) and collapses to a bottom tab bar on mobile, since
warehouse/sales staff are assumed to often be on a phone rather than at a
desk. All tables scroll horizontally on narrow viewports rather than
overflowing the page.

## Auth flow

- `POST /api/auth/login` (form-encoded, OAuth2 password flow) returns a JWT
- The token is stored in `localStorage` and attached as `Authorization:
  Bearer <token>` to every subsequent request via `api/client.ts`
- On load, `AuthContext` calls `GET /api/auth/me` to validate the stored
  token and fetch the current user (and role) before rendering protected
  routes - this avoids a login-screen flash on refresh for already
  logged-in users
- UI elements are hidden per-role to match the backend's permission
  matrix (e.g. a SALES user never sees a "Delete product" button) - but
  the backend is still the source of truth and enforces this
  independently, so a hidden button is a UX nicety, not the actual
  security boundary

## Verified before commit

- `npm run build` (tsc + vite build) - clean, no errors or warnings
- Full stack smoke test: started the real FastAPI backend against a
  throwaway SQLite DB and exercised every endpoint the frontend calls
  (register → login → create product → create customer → create order →
  list products) via curl, confirming response shapes match the
  TypeScript types in `src/types/index.ts` exactly

## What's next

- Deploy: `vercel` (or connect this repo to Vercel dashboard), set
  `VITE_API_URL` to the deployed Render backend URL
- Consider a toast/notification system instead of `alert()` for
  delete/status-update errors
- Pagination controls once product/customer/order lists grow past a
  single page
