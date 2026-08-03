from sqlalchemy import Column, Integer, ForeignKey, String, Numeric, CheckConstraint, TIMESTAMP, func
from sqlalchemy.orm import relationship

from app.database import Base


class SalesOrder(Base):
    """
    A customer order header. `total_amount` is a denormalized sum of the
    child `order_items.subtotal` values - it must be recalculated (inside
    the same transaction) whenever line items are added, removed, or
    changed, rather than trusted as independently authoritative.
    """
    __tablename__ = "sales_orders"

    id = Column(Integer, primary_key=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="RESTRICT"), nullable=False)
    status = Column(String(20), nullable=False, server_default="PENDING")
    total_amount = Column(Numeric(10, 2), server_default="0.00")
    created_at = Column(TIMESTAMP, server_default=func.now())

    customer = relationship("Customer", back_populates="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")

    __table_args__ = (
        CheckConstraint(
            "status IN ('PENDING', 'APPROVED', 'CANCELLED', 'COMPLETED')",
            name="ck_sales_orders_status",
        ),
    )

    def __repr__(self) -> str:
        return f"<SalesOrder id={self.id} status={self.status} total={self.total_amount}>"
