# ERP Backend

FastAPI + SQLAlchemy backend for the E-Commerce ERP System.

**Completed so far:**
- Task 1: Database schema & SQLAlchemy models
- Task 2: REST CRUD endpoints for Products, Customers, and Sales Orders
- Task 3: JWT authentication + role-based access control
- Task 4: React (Vite + TypeScript + Tailwind) frontend — see `frontend/README.md`
- Task 5: Deployment config (Render + Vercel) & CI — see `DEPLOYMENT.md`
- Task 6: Initial Alembic migration for real database setup
- Task 7: First-admin signup flow, order-items editing, dashboard summary
- Task 8: SUPER_ADMIN/ADMIN role hierarchy + user management (promote/demote)
- Task 9: Admins create users directly + "created by" attribution
- Task 10: Demo data seed script for client showcases

This repo is a monorepo: this directory is the FastAPI backend, and
`frontend/` is the React app that consumes it.

## Project layout

```
erp-backend/
├── app/
│   ├── main.py          # FastAPI app instance, CORS, health checks
│   ├── config.py        # loads DATABASE_URL / CORS_ORIGINS from .env
│   ├── database.py       # engine, SessionLocal, Base, get_db dependency
│   ├── crud.py           # reusable query functions (incl. transactional order creation)
│   ├── models/           # one SQLAlchemy model per table
│   │   ├── user.py
│   │   ├── product.py
│   │   ├── customer.py
│   │   ├── sales_order.py
│   │   └── order_item.py
│   ├── security.py        # password hashing (bcrypt) + JWT create/decode
│   ├── dependencies.py    # get_current_user / require_role FastAPI dependencies
│   ├── schemas/           # Pydantic request/response models per resource
│   │   ├── user.py
│   │   ├── product.py
│   │   ├── customer.py
│   │   └── sales_order.py
│   └── routers/           # FastAPI endpoint definitions per resource
│       ├── auth.py
│       ├── products.py
│       ├── customers.py
│       └── orders.py
├── migrations/            # Alembic migration environment
├── requirements.txt
├── .env.example
└── alembic.ini
```

This mirrors the 5 tables from the DDL script exactly: `users`, `products`,
`customers`, `sales_orders`, `order_items` - same columns, same CHECK
constraints, same foreign keys and ON DELETE behavior.

## Setup

1. **Create your database** on [Neon.tech](https://neon.tech) or
   [Supabase](https://supabase.com) (both have a free tier). You don't
   need to run the DDL script by hand - after step 3 below, run
   `alembic upgrade head` to create all 5 tables from the committed
   migration. (If you already ran the DDL script yourself, that's fine
   too - the schema is identical either way.)

2. **Install dependencies:**
   ```bash
   cd erp-backend
   python3 -m venv venv
   source venv/bin/activate      # Windows: venv\Scripts\activate
   pip install -r requirements.txt
   ```

3. **Configure environment:**
   ```bash
   cp .env.example .env
   # edit .env: paste in your real Neon/Supabase connection string, and
   # generate a real JWT secret with:
   python3 -c "import secrets; print(secrets.token_hex(32))"
   ```

4. **Run the dev server:**
   ```bash
   uvicorn app.main:app --reload
   ```
   Visit `http://localhost:8000/docs` for the interactive Swagger UI, and
   `http://localhost:8000/health` for the health check.

## Authentication & roles (Task 3, hierarchy added Task 8)

Auth uses JWT bearer tokens. Passwords are hashed with bcrypt - the
plaintext password is never stored, and `password_hash` is never returned
by any endpoint.

**Role hierarchy:** `SUPER_ADMIN > ADMIN > SALES / INVENTORY`. Role
elevation is never self-service past the very first account - see below.

**Auth endpoints** (`/api/auth`)
| Method | Path | Description |
|---|---|---|
| GET | `/bootstrap-status` | Public. `{"is_first_user": bool}` - true only before any account exists. |
| POST | `/register` | Create a user account. If no account exists yet, this becomes the founding `SUPER_ADMIN` regardless of the requested role. Otherwise, `role` is capped at `SALES`/`INVENTORY` - requesting `ADMIN` or `SUPER_ADMIN` here returns 403. |
| POST | `/login` | Exchange email+password for a JWT. Body is form-encoded: `username=<email>&password=<password>` (standard OAuth2 password flow, so the `/docs` "Authorize" button works out of the box) |
| GET | `/me` | Return the currently authenticated user |

**User management endpoints** (`/api/users`) - this is how accounts
actually get promoted to ADMIN/SUPER_ADMIN, since the signup form can't:
| Method | Path | Description |
|---|---|---|
| GET | `/` | List every user, including `created_by_id` (who created them - null for self-registered/founding accounts). Requires ADMIN or SUPER_ADMIN. |
| POST | `/` | Create a user account directly (no self-registration needed). Same hierarchy rule as the PATCH below: an `ADMIN` can only create `SALES`/`INVENTORY` accounts; creating `ADMIN`/`SUPER_ADMIN` requires `SUPER_ADMIN` (403 otherwise). The created account's `created_by_id` is set to the acting admin, so you can see who brought in whom. |
| PATCH | `/{id}/role` | Change a user's role. An `ADMIN` may only reassign between `SALES`/`INVENTORY` - touching anything at `ADMIN` level or above (as the new role, or by editing an existing admin) requires `SUPER_ADMIN` and returns 403 otherwise. The last remaining `SUPER_ADMIN` cannot be demoted (409) - there must always be at least one. |

Send the token on subsequent requests as `Authorization: Bearer <token>`.

**Role permissions:**
| Action | SUPER_ADMIN | ADMIN | SALES | INVENTORY |
|---|---|---|---|---|
| Read products/customers/orders | ✅ (no auth required) | ✅ | ✅ | ✅ |
| Create/update/delete products | ✅ | ✅ | ❌ | ✅ |
| Create/update/delete customers | ✅ | ✅ | ✅ | ❌ |
| Create orders / edit order items | ✅ | ✅ | ✅ | ❌ |
| Update order status | ✅ | ✅ | ✅ | ✅ |
| View dashboard | ✅ | ✅ | ✅ | ✅ |
| List users, reassign SALES/INVENTORY | ✅ | ✅ | ❌ | ❌ |
| Grant/revoke ADMIN or SUPER_ADMIN | ✅ | ❌ | ❌ | ❌ |

GET endpoints across products/customers/orders remain open to any caller
(no token required) since browsing the catalog is a read-only operation.
Only state-changing writes are gated by role.

Example login + authenticated request:
```bash
curl -X POST http://localhost:8000/api/auth/login \
  -d "username=admin@erp.com&password=yourpassword"
# -> {"access_token": "...", "token_type": "bearer"}

curl -X POST http://localhost:8000/api/products/ \
  -H "Authorization: Bearer <access_token>" \
  -H "Content-Type: application/json" \
  -d '{"sku":"SKU-001","name":"Widget","price":"9.99","stock_quantity":10}'
```

This whole flow was smoke-tested end-to-end (against a real local
Postgres instance, not just SQLite) before being committed: bootstrap the
founding SUPER_ADMIN, confirm a second signup can't self-grant ADMIN,
promote a SALES user to ADMIN, confirm that new ADMIN still can't grant
SUPER_ADMIN, confirm a plain ADMIN can still reassign SALES↔INVENTORY,
and confirm the last SUPER_ADMIN can't be demoted.

## API endpoints (Task 2)

All routes are prefixed with `/api` and documented interactively at `/docs`.

**Products** (`/api/products`)
| Method | Path | Description |
|---|---|---|
| GET | `/` | List products (paginated: `?skip=&limit=`) |
| GET | `/low-stock` | Products at or below `min_reorder_level` |
| GET | `/{id}` | Get one product |
| POST | `/` | Create a product |
| PATCH | `/{id}` | Partially update a product |
| DELETE | `/{id}` | Delete a product (blocked with 409 if it's on any order) |

**Customers** (`/api/customers`)
| Method | Path | Description |
|---|---|---|
| GET | `/` | List customers (paginated) |
| GET | `/{id}` | Get one customer |
| POST | `/` | Create a customer |
| PATCH | `/{id}` | Partially update a customer |
| DELETE | `/{id}` | Delete a customer (blocked with 409 if they have orders) |

**Sales Orders** (`/api/orders`)
| Method | Path | Description |
|---|---|---|
| GET | `/` | List orders, newest first (paginated) |
| GET | `/{id}` | Get one order with its line items |
| POST | `/` | Create an order - locks each product row, checks stock, decrements it, and computes the total, all in one transaction. Returns 409 if any item is oversold. |
| PUT | `/{id}/items` | Replace an order's line items. Reconciles stock (returns old quantities, re-applies new ones) in one transaction. Only allowed while `status` is `PENDING` - returns 409 otherwise. |
| PATCH | `/{id}/status` | Change order status (PENDING/APPROVED/CANCELLED/COMPLETED) |

**Dashboard** (`/api/dashboard`)
| Method | Path | Description |
|---|---|---|
| GET | `/summary` | Aggregate counts (products/customers/orders/low-stock), orders grouped by status, total revenue from COMPLETED orders, and the 5 most recent orders. Any logged-in role can view it - it's read-only. |

**Auth additions (Task 7):**
| Method | Path | Description |
|---|---|---|
| GET | `/api/auth/admin-exists` | Public. Returns `{"admin_exists": bool}` - lets a signup form know whether to offer the ADMIN role. |

Self-registering as `ADMIN` via `POST /api/auth/register` is only allowed
while no admin account exists yet (checked server-side, not just hidden
in the UI) - this gives you a "first admin" bootstrap flow without an
open door to unlimited self-service admin accounts. Once one admin
exists, further `role: "ADMIN"` registration attempts get a 403.
Creating *additional* admins after that isn't implemented yet - see
What's next.

Example order creation request body:
```json
{
  "customer_id": 1,
  "items": [
    { "product_id": 1, "quantity": 3 },
    { "product_id": 2, "quantity": 1 }
  ]
}
```

This whole flow (create product → create customer → place order → confirm
stock decremented → confirm overselling is rejected) was smoke-tested
end-to-end with FastAPI's TestClient against a throwaway SQLite DB before
this was committed.

## Why these models look the way they do

- **`stock_quantity` and `total_amount` are never trusted blindly.**
  `crud.create_sales_order()` locks the product row (`with_for_update()`)
  and recomputes totals inside one transaction, so two people buying the
  last unit of a product at the same time can't both succeed (Project
  Core Principle #4).
- **Every model matches its CHECK constraint from the DDL** (e.g. `role IN
  ('ADMIN','SALES','INVENTORY')`) using SQLAlchemy's `CheckConstraint`, so
  the same rule is enforced whether a row is inserted via raw SQL or via
  the ORM.
- **`Base.metadata` sees all 5 tables** via `app/models/__init__.py` -
  this is what lets Alembic autogenerate future migrations correctly.

## Demo data

Before showing this to a client, run the seed script to populate
realistic products, customers, orders (across all 4 statuses), and demo
user accounts for each role - an empty app looks unfinished even when
the code is solid.

```bash
python -m scripts.seed_demo_data
```

It's safe to run against a database that already has real data:
products/customers/users are matched by SKU/email and skipped if they
already exist, and orders are only seeded once (pass `--force-orders` to
add another batch). Demo accounts:

| Email | Role | Password |
|---|---|---|
| `admin.demo@ledgeryard.io` | ADMIN | `DemoPass123!` |
| `sales.demo@ledgeryard.io` | SALES | `DemoPass123!` |
| `inventory.demo@ledgeryard.io` | INVENTORY | `DemoPass123!` |

See `scripts/seed_demo_data.py` for exactly what it creates (18 products
with a few deliberately below reorder threshold, 8 customers, 12 orders
spread across PENDING/APPROVED/CANCELLED/COMPLETED).

## Migrations (Alembic)

The repo includes an initial migration
(`migrations/versions/7aef4e987889_*.py`) that creates all 5 tables with
the exact same columns, CHECK constraints, foreign keys, and ON DELETE
behavior as the original DDL script - verified by generating it with
`--autogenerate` against a real Postgres instance and then applying it
end-to-end (register a user, log in, create a product) before committing.

**To set up a fresh database** (Neon, Supabase, or anywhere else), point
`DATABASE_URL` at it and run:
```bash
alembic upgrade head
```
This creates all 5 tables in one step - you do not need to run the
original DDL script separately if you use this.

**Going forward**, once you change a model, generate and run a new
migration instead of hand-editing the database:
```bash
alembic revision --autogenerate -m "describe your change"
alembic upgrade head
```

## Deploying (free tier)

See [`DEPLOYMENT.md`](./DEPLOYMENT.md) for the full step-by-step guide
covering Render (backend) + Vercel (frontend) + connecting CORS between
them. Short version: this repo includes `render.yaml` for one-click
Render Blueprint deployment, and `frontend/vercel.json` for Vercel.

## What's next

- Actually deploy following `DEPLOYMENT.md` (this repo has the config;
  someone with Render/Vercel accounts needs to click through it)
- Optional hardening: refresh tokens, password reset flow, rate limiting on `/login`
- Pagination controls once product/customer/order lists grow past a single page
- Purchase orders / stock-in flow - right now stock only ever decreases
  via sales orders, there's no way to receive new inventory
- Automated test suite (pytest/vitest) - all verification so far has been
  manual smoke testing against a real local Postgres instance per task
