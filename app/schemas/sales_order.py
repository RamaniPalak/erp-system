from decimal import Decimal
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, ConfigDict

OrderStatus = Literal["PENDING", "APPROVED", "CANCELLED", "COMPLETED"]


class OrderItemCreate(BaseModel):
    """What the client sends per line item when placing an order."""
    product_id: int
    quantity: int = Field(..., gt=0)


class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    quantity: int
    unit_price: Decimal
    subtotal: Decimal


class SalesOrderCreate(BaseModel):
    customer_id: int
    items: list[OrderItemCreate] = Field(..., min_length=1)


class SalesOrderItemsUpdate(BaseModel):
    items: list[OrderItemCreate] = Field(..., min_length=1)


class SalesOrderStatusUpdate(BaseModel):
    status: OrderStatus


class SalesOrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    customer_id: int
    status: OrderStatus
    total_amount: Decimal
    created_at: datetime
    items: list[OrderItemOut] = []
