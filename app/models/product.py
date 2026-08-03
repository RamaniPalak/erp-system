from sqlalchemy import Column, Integer, String, Text, Numeric, CheckConstraint, TIMESTAMP, func
from sqlalchemy.orm import relationship

from app.database import Base


class Product(Base):
    """
    A sellable inventory item. `stock_quantity` is the single source of
    truth for on-hand stock - it must only ever be changed inside an
    explicit transaction (see order-creation logic in a later task) to
    avoid two concurrent orders both reading the same stock and
    overselling.
    """
    __tablename__ = "products"

    id = Column(Integer, primary_key=True)
    sku = Column(String(50), unique=True, nullable=False, index=True)
    name = Column(String(150), nullable=False)
    description = Column(Text, nullable=True)
    price = Column(Numeric(10, 2), nullable=False)
    stock_quantity = Column(Integer, nullable=False)
    min_reorder_level = Column(Integer, server_default="5")
    created_at = Column(TIMESTAMP, server_default=func.now())

    order_items = relationship("OrderItem", back_populates="product")

    __table_args__ = (
        CheckConstraint("price >= 0", name="ck_products_price_non_negative"),
        CheckConstraint("stock_quantity >= 0", name="ck_products_stock_non_negative"),
    )

    def __repr__(self) -> str:
        return f"<Product id={self.id} sku={self.sku!r} stock={self.stock_quantity}>"
