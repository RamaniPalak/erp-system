# ERP Backend (Task 1: Database Schema & Models)

FastAPI + SQLAlchemy backend for the E-Commerce ERP System.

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
│   └── routers/           # empty for now - Task 2+ will add products.py, orders.py, etc.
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

## What's next (Task 2+)

- `app/routers/products.py`, `customers.py`, `orders.py`, `auth.py` - CRUD
  endpoints on top of these models, registered in `main.py`.
- Password hashing + JWT auth for the `users` table.
- Pydantic schemas (request/response models) per resource.
