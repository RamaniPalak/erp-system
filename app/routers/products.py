from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app import crud
from app.dependencies import require_role
from app.schemas.product import ProductCreate, ProductUpdate, ProductOut

router = APIRouter()

# Managing inventory (create/update/delete) is restricted to INVENTORY and
# ADMIN roles. Reading the catalog (GET routes below) stays open to any
# authenticated-or-not caller, since SALES staff and the storefront both
# need to browse products.
manage_inventory = require_role("ADMIN", "SUPER_ADMIN", "INVENTORY")


@router.get("/", response_model=list[ProductOut])
def list_products(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.list_products(db, skip=skip, limit=limit)


@router.get("/low-stock", response_model=list[ProductOut])
def low_stock_products(db: Session = Depends(get_db)):
    """Products at or below their configured reorder threshold."""
    return crud.list_low_stock_products(db)


@router.get("/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db)):
    product = crud.get_product(db, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return product


@router.post("/", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductCreate, db: Session = Depends(get_db), _=Depends(manage_inventory)):
    try:
        return crud.create_product(db, payload.model_dump())
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="SKU already exists")


@router.patch("/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int, payload: ProductUpdate, db: Session = Depends(get_db), _=Depends(manage_inventory)
):
    product = crud.get_product(db, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    try:
        return crud.update_product(db, product, payload.model_dump(exclude_unset=True))
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="SKU already exists")


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: int, db: Session = Depends(get_db), _=Depends(manage_inventory)):
    product = crud.get_product(db, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    try:
        crud.delete_product(db, product)
    except IntegrityError:
        # Product is referenced by order_items (ON DELETE RESTRICT) - can't hard-delete it.
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete a product that appears in existing orders",
        )
