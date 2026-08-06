from decimal import Decimal

from pydantic import BaseModel

from app.schemas.sales_order import SalesOrderOut


class DashboardSummary(BaseModel):
    total_products: int
    total_customers: int
    total_orders: int
    low_stock_count: int
    orders_by_status: dict[str, int]
    completed_revenue: Decimal
    recent_orders: list[SalesOrderOut]
