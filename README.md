# ERP Backend

FastAPI + SQLAlchemy backend for the E-Commerce ERP System.

**Completed so far:**
- Task 1: Database schema & SQLAlchemy models
- Task 2: REST CRUD endpoints for Products, Customers, and Sales Orders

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
│   ├── schemas/           # Pydantic request/response models per resource
│   │   ├── product.py
│   │   ├── customer.py
│   │   └── sales_order.py
│   └── routers/           # FastAPI endpoint definitions per resource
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
   [Supabase](https://supabase.com) (both have a free tier) and run the
   DDL script you already have to create the 5 tables. *(You don't need to
   run it again if you already did - these models just describe that same
   schema in Python.)*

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
   # then edit .env and paste in your real Neon/Supabase connection string
   ```

4. **Run the dev server:**
   ```bash
   uvicorn app.main:app --reload
   ```
   Visit `http://localhost:8000/docs` for the interactive Swagger UI, and
   `http://localhost:8000/health` for the health check.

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
| PATCH | `/{id}/status` | Change order status (PENDING/APPROVED/CANCELLED/COMPLETED) |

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

## Migrations (Alembic)

The DDL script already created your tables directly, so you don't need to
run a migration now. But going forward, once you change a model, generate
and run a migration instead of hand-editing the database:

```bash
alembic revision --autogenerate -m "describe your change"
alembic upgrade head
```

## Deploying (free tier)

- **Render:** New Web Service → connect this repo → build command
  `pip install -r requirements.txt` → start command
  `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Add `DATABASE_URL`
  and `CORS_ORIGINS` as environment variables in the Render dashboard
  (don't commit your real `.env`).
- Render's free tier spins down after inactivity - the first request after
  idling can take ~30-50s to respond. That's expected, not a bug.

## What's next (Task 3+)

- `app/routers/auth.py` - password hashing + JWT login/register for the
  `users` table, plus role-based route protection (ADMIN/SALES/INVENTORY).
- React (Vite + TypeScript + Tailwind) frontend consuming these endpoints.
- Deployment: push backend to Render, frontend to Vercel.
