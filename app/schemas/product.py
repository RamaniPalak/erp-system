"""
Pydantic schemas for the Product resource.

Naming convention used across every resource in this app:
- `*Create` - what the client sends to create a new record
- `*Update` - what the client sends to partially update a record (all optional)
- `*Out`    - what the API returns (includes server-generated fields like id)
"""
from decimal import Decimal
from datetime import datetime

from pydantic import BaseModel, Field, ConfigDict


class ProductBase(BaseModel):
    sku: str = Field(..., max_length=50)
    name: str = Field(..., max_length=150)
    description: str | None = None
    price: Decimal = Field(..., ge=0)
    stock_quantity: int = Field(..., ge=0)
    min_reorder_level: int = Field(default=5, ge=0)


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    """Every field optional - only the ones the client sends get updated."""
    sku: str | None = Field(default=None, max_length=50)
    name: str | None = Field(default=None, max_length=150)
    description: str | None = None
    price: Decimal | None = Field(default=None, ge=0)
    stock_quantity: int | None = Field(default=None, ge=0)
    min_reorder_level: int | None = Field(default=None, ge=0)


class ProductOut(ProductBase):
    model_config = ConfigDict(from_attributes=True)  # lets us return an ORM object directly

    id: int
    created_at: datetime
