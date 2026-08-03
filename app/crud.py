"""
Reusable database query functions.

Routers (added in later tasks) should call these functions rather than
writing raw queries inline - it keeps business logic out of the HTTP layer
and in one place we can unit test.
"""
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.models import Product, Customer, SalesOrder, OrderItem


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
