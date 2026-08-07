from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm.exc import NoResultFound
from sqlalchemy.orm import Session

from app.database import get_db
from app import crud
from app.crud import InsufficientStockError
from app.dependencies import require_role
from app.schemas.sales_order import (
    SalesOrderCreate,
    SalesOrderStatusUpdate,
    SalesOrderItemsUpdate,
    SalesOrderOut,
)

router = APIRouter()

place_orders = require_role("ADMIN", "SUPER_ADMIN", "SALES")
update_order_status_role = require_role("ADMIN", "SUPER_ADMIN", "SALES", "INVENTORY")


@router.get("/", response_model=list[SalesOrderOut])
def list_orders(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.list_orders(db, skip=skip, limit=limit)


@router.get("/{order_id}", response_model=SalesOrderOut)
def get_order(order_id: int, db: Session = Depends(get_db)):
    order = crud.get_order(db, order_id)
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return order


@router.post("/", response_model=SalesOrderOut, status_code=status.HTTP_201_CREATED)
def create_order(payload: SalesOrderCreate, db: Session = Depends(get_db), _=Depends(place_orders)):
    """
    Creates an order and its line items, decrementing stock for every
    product in one atomic transaction (see crud.create_sales_order).
    If anything fails partway, nothing is left half-applied.
    """
    line_items = [item.model_dump() for item in payload.items]
    try:
        return crud.create_sales_order(db, customer_id=payload.customer_id, line_items=line_items)
    except InsufficientStockError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))
    except NoResultFound:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or more products not found")
    except IntegrityError:
        # Most commonly: customer_id doesn't exist (FK violation).
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")


@router.put("/{order_id}/items", response_model=SalesOrderOut)
def update_order_items(
    order_id: int, payload: SalesOrderItemsUpdate, db: Session = Depends(get_db), _=Depends(place_orders)
):
    """
    Replaces an order's line items. Only allowed while the order is still
    PENDING - once it's APPROVED or further along, other parts of the
    business (fulfillment, invoicing) may already be relying on the
    original items, so editing is deliberately not offered past that point.
    """
    order = crud.get_order(db, order_id)
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    if order.status != "PENDING":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot edit items on an order with status {order.status} (only PENDING orders can be edited)",
        )

    line_items = [item.model_dump() for item in payload.items]
    try:
        return crud.update_order_items(db, order, line_items)
    except InsufficientStockError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))
    except NoResultFound:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or more products not found")


@router.patch("/{order_id}/status", response_model=SalesOrderOut)
def update_order_status(
    order_id: int,
    payload: SalesOrderStatusUpdate,
    db: Session = Depends(get_db),
    _=Depends(update_order_status_role),
):
    order = crud.get_order(db, order_id)
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return crud.update_order_status(db, order, payload.status)
