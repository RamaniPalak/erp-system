"""
Reusable database query functions.

Routers (added in later tasks) should call these functions rather than
writing raw queries inline - it keeps business logic out of the HTTP layer
and in one place we can unit test.
"""
from sqlalchemy import func
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import NoResultFound
from sqlalchemy.exc import SQLAlchemyError

from app.models import Product, Customer, SalesOrder, OrderItem, User
from app.security import hash_password


# ---------------------------------------------------------------------------
# Simple reads - safe to call anytime, no transaction needed beyond the
# implicit one SQLAlchemy wraps every query in.
# ---------------------------------------------------------------------------

def get_product_by_sku(db: Session, sku: str) -> Product | None:
    return db.query(Product).filter(Product.sku == sku).first()


def list_low_stock_products(db: Session) -> list[Product]:
    """Products at or below their configured reorder threshold."""
    return db.query(Product).filter(Product.stock_quantity <= Product.min_reorder_level).all()


def get_customer_by_email(db: Session, email: str) -> Customer | None:
    return db.query(Customer).filter(Customer.email == email).first()


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.query(User).filter(User.email == email).first()


def any_user_exists(db: Session) -> bool:
    """Used to bootstrap the very first account as SUPER_ADMIN - see
    routers/auth.py. Deliberately checks for ANY user, not just admins:
    the first person to ever register becomes the founding super-admin,
    full stop, rather than letting anyone claim admin later by being the
    first to pick that role."""
    return db.query(User).first() is not None


def list_users(db: Session) -> list[User]:
    return db.query(User).order_by(User.id).all()


def get_user(db: Session, user_id: int) -> User | None:
    return db.query(User).filter(User.id == user_id).first()


def count_super_admins(db: Session) -> int:
    return db.query(User).filter(User.role == "SUPER_ADMIN").count()


def update_user_role(db: Session, user: User, role: str) -> User:
    user.role = role
    db.commit()
    db.refresh(user)
    return user


def create_user(
    db: Session, full_name: str, email: str, password: str, role: str, created_by_id: int | None = None
) -> User:
    """Hashes the password before it ever touches the database - crud.py
    is the one place that's allowed to write to the users table, so this
    is the one place that needs to remember to hash.

    created_by_id is None for self-registration (including the founding
    SUPER_ADMIN) and set to the acting admin's id when created via
    POST /api/users/."""
    user = User(
        full_name=full_name,
        email=email,
        password_hash=hash_password(password),
        role=role,
        created_by_id=created_by_id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def list_products(db: Session, skip: int = 0, limit: int = 100) -> list[Product]:
    return db.query(Product).order_by(Product.id).offset(skip).limit(limit).all()


def get_product(db: Session, product_id: int) -> Product | None:
    return db.query(Product).filter(Product.id == product_id).first()


def create_product(db: Session, data: dict) -> Product:
    product = Product(**data)
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


def update_product(db: Session, product: Product, data: dict) -> Product:
    for field, value in data.items():
        setattr(product, field, value)
    db.commit()
    db.refresh(product)
    return product


def delete_product(db: Session, product: Product) -> None:
    db.delete(product)
    db.commit()


def list_customers(db: Session, skip: int = 0, limit: int = 100) -> list[Customer]:
    return db.query(Customer).order_by(Customer.id).offset(skip).limit(limit).all()


def get_customer(db: Session, customer_id: int) -> Customer | None:
    return db.query(Customer).filter(Customer.id == customer_id).first()


def create_customer(db: Session, data: dict) -> Customer:
    customer = Customer(**data)
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer


def update_customer(db: Session, customer: Customer, data: dict) -> Customer:
    for field, value in data.items():
        setattr(customer, field, value)
    db.commit()
    db.refresh(customer)
    return customer


def delete_customer(db: Session, customer: Customer) -> None:
    db.delete(customer)
    db.commit()


def list_orders(db: Session, skip: int = 0, limit: int = 100) -> list[SalesOrder]:
    return db.query(SalesOrder).order_by(SalesOrder.id.desc()).offset(skip).limit(limit).all()


def get_order(db: Session, order_id: int) -> SalesOrder | None:
    return db.query(SalesOrder).filter(SalesOrder.id == order_id).first()


def update_order_status(db: Session, order: SalesOrder, status: str) -> SalesOrder:
    """
    Plain status transition (e.g. PENDING -> APPROVED, or -> CANCELLED).
    This does NOT touch stock_quantity - stock was already decremented at
    order-creation time in create_sales_order(). Cancelling a completed
    order and restocking it is a separate, deliberate operation left for a
    later task rather than folded silently into a status PATCH.
    """
    order.status = status
    db.commit()
    db.refresh(order)
    return order


def update_order_items(db: Session, order: SalesOrder, line_items: list[dict]) -> SalesOrder:
    """
    Replaces an order's line items entirely and reconciles stock: adds
    back everything the order previously held, then re-applies the new
    quantities - all inside one transaction with row locks, the same
    pattern as create_sales_order(). Only allowed while an order is
    PENDING (enforced by the router) so we never have to unwind stock on
    an order that's already been approved/completed elsewhere.
    """
    try:
        # Lock every product touched by either the old or new item set so
        # concurrent edits/orders can't interleave with this reconciliation.
        old_product_ids = {item.product_id for item in order.items}
        new_product_ids = {item["product_id"] for item in line_items}
        all_ids = old_product_ids | new_product_ids
        locked_products = {
            p.id: p
            for p in db.query(Product).filter(Product.id.in_(all_ids)).with_for_update().all()
        }

        # Give back the stock the order currently holds.
        for item in order.items:
            locked_products[item.product_id].stock_quantity += item.quantity

        # Remove the old line items outright - cascade is configured on
        # the relationship, but we're replacing them, not just clearing
        # the order, so delete explicitly.
        for item in list(order.items):
            db.delete(item)
        db.flush()

        # Re-apply the new items against the now-restored stock.
        total = 0
        for item in line_items:
            product = locked_products.get(item["product_id"])
            if product is None:
                raise NoResultFound(f"Product {item['product_id']} not found")
            if product.stock_quantity < item["quantity"]:
                raise InsufficientStockError(
                    f"Only {product.stock_quantity} left of {product.sku}, "
                    f"requested {item['quantity']}"
                )
            subtotal = product.price * item["quantity"]
            db.add(
                OrderItem(
                    order_id=order.id,
                    product_id=product.id,
                    quantity=item["quantity"],
                    unit_price=product.price,
                    subtotal=subtotal,
                )
            )
            product.stock_quantity -= item["quantity"]
            total += subtotal

        order.total_amount = total
        db.commit()
        db.refresh(order)
        return order

    except (InsufficientStockError, SQLAlchemyError):
        db.rollback()
        raise


def get_dashboard_summary(db: Session) -> dict:
    """
    One aggregate read for the dashboard page: counts and a revenue total,
    computed with SQL aggregates rather than pulling every row into Python.
    """
    total_products = db.query(func.count(Product.id)).scalar()
    total_customers = db.query(func.count(Customer.id)).scalar()
    total_orders = db.query(func.count(SalesOrder.id)).scalar()
    low_stock_count = (
        db.query(func.count(Product.id))
        .filter(Product.stock_quantity <= Product.min_reorder_level)
        .scalar()
    )

    status_rows = db.query(SalesOrder.status, func.count(SalesOrder.id)).group_by(SalesOrder.status).all()
    orders_by_status = {status: 0 for status in ("PENDING", "APPROVED", "CANCELLED", "COMPLETED")}
    orders_by_status.update({status: count for status, count in status_rows})

    completed_revenue = (
        db.query(func.coalesce(func.sum(SalesOrder.total_amount), 0))
        .filter(SalesOrder.status == "COMPLETED")
        .scalar()
    )

    recent_orders = db.query(SalesOrder).order_by(SalesOrder.id.desc()).limit(5).all()

    return {
        "total_products": total_products,
        "total_customers": total_customers,
        "total_orders": total_orders,
        "low_stock_count": low_stock_count,
        "orders_by_status": orders_by_status,
        "completed_revenue": completed_revenue,
        "recent_orders": recent_orders,
    }


# ---------------------------------------------------------------------------
# Writes that touch stock - these MUST run inside one explicit transaction
# per Project Core Principle #4, so a half-applied order can never leave
# stock counts wrong. SQLAlchemy's Session is already transactional; the
# key is that we do NOT commit until every step below has succeeded, and
# we roll back completely if anything raises.
# ---------------------------------------------------------------------------

class InsufficientStockError(Exception):
    """Raised when an order requests more units than are currently in stock."""


def create_sales_order(db: Session, customer_id: int, line_items: list[dict]) -> SalesOrder:
    """
    Creates a sales order with its line items and decrements product stock,
    all as one atomic unit of work.

    line_items: list of {"product_id": int, "quantity": int}

    Raises InsufficientStockError (and rolls back) if any product doesn't
    have enough stock. On any other database error, also rolls back and
    re-raises so the caller (the FastAPI route) can turn it into a 4xx/5xx.
    """
    try:
        order = SalesOrder(customer_id=customer_id, status="PENDING")
        db.add(order)
        db.flush()  # assigns order.id without committing yet

        total = 0
        for item in line_items:
            # with_for_update() locks the product row until commit/rollback,
            # so two simultaneous orders can't both read the same stale
            # stock_quantity and oversell the last few units.
            product = (
                db.query(Product)
                .filter(Product.id == item["product_id"])
                .with_for_update()
                .one()
            )

            if product.stock_quantity < item["quantity"]:
                raise InsufficientStockError(
                    f"Only {product.stock_quantity} left of {product.sku}, "
                    f"requested {item['quantity']}"
                )

            subtotal = product.price * item["quantity"]
            db.add(
                OrderItem(
                    order_id=order.id,
                    product_id=product.id,
                    quantity=item["quantity"],
                    unit_price=product.price,
                    subtotal=subtotal,
                )
            )
            product.stock_quantity -= item["quantity"]
            total += subtotal

        order.total_amount = total
        db.commit()
        db.refresh(order)
        return order

    except (InsufficientStockError, SQLAlchemyError):
        db.rollback()
        raise
