"""
Importing every model here means `from app.models import Base` (via
app.database) is aware of all tables in one place. Alembic's env.py and any
`Base.metadata.create_all()` call rely on these imports having happened.
"""
from app.models.user import User
from app.models.product import Product
from app.models.customer import Customer
from app.models.sales_order import SalesOrder
from app.models.order_item import OrderItem

__all__ = ["User", "Product", "Customer", "SalesOrder", "OrderItem"]
