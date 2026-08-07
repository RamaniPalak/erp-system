from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings

# Importing app.models registers every table on Base.metadata. This import
# has a side effect (populating metadata) even though nothing below
# references the names directly - do not remove it.
from app import models  # noqa: F401
from app.routers import products, customers, orders, auth, dashboard, users

app = FastAPI(
    title="ERP System API",
    description="Backend for the E-Commerce ERP System (Task 1: schema + core models)",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["health"])
def root():
    return {"status": "ok", "service": "erp-backend"}


@app.get("/health", tags=["health"])
def health_check():
    """Render/Vercel-style uptime check endpoint."""
    return {"status": "healthy"}


app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(users.router, prefix="/api/users", tags=["users"])
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["dashboard"])
app.include_router(products.router, prefix="/api/products", tags=["products"])
app.include_router(customers.router, prefix="/api/customers", tags=["customers"])
app.include_router(orders.router, prefix="/api/orders", tags=["orders"])

# All routers above are registered. Sensitive write operations on products,
# customers, and orders now require a valid JWT with an appropriate role
# (see require_role() usage inside each router).
