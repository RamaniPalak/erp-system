from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app import crud
from app.dependencies import require_role
from app.schemas.user import UserOut, UserRoleUpdate, UserCreateByAdmin
from app.models.user import User

router = APIRouter()

# Both tiers can see the user list and reassign SALES/INVENTORY, but only
# SUPER_ADMIN can grant/revoke ADMIN or SUPER_ADMIN - that hierarchy check
# happens inside update_role() below, since it depends on the *target*
# role, not just who's calling.
manage_users = require_role("ADMIN", "SUPER_ADMIN")


@router.get("/", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), _=Depends(manage_users)):
    return crud.list_users(db)


@router.post("/", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreateByAdmin, db: Session = Depends(get_db), current_user: User = Depends(manage_users)
):
    """
    Lets an ADMIN/SUPER_ADMIN create an account directly rather than
    waiting for the person to self-register - the account shows up
    "created by" the acting admin (see created_by_id), so you can see
    which admin brought in which users.

    Same hierarchy rule as PATCH /{id}/role: only a SUPER_ADMIN can create
    an ADMIN or SUPER_ADMIN account. A plain ADMIN creating a user is
    capped at SALES/INVENTORY.
    """
    if payload.role in ("ADMIN", "SUPER_ADMIN") and current_user.role != "SUPER_ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only a super admin can create admin-level accounts.",
        )
    try:
        return crud.create_user(
            db,
            full_name=payload.full_name,
            email=payload.email,
            password=payload.password,
            role=payload.role,
            created_by_id=current_user.id,
        )
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")


@router.patch("/{user_id}/role", response_model=UserOut)
def update_role(
    user_id: int,
    payload: UserRoleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(manage_users),
):
    target = crud.get_user(db, user_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    # Only a SUPER_ADMIN can grant or revoke ADMIN/SUPER_ADMIN. A plain
    # ADMIN can still use this endpoint, but only to move someone between
    # SALES and INVENTORY - trying to touch anything at ADMIN level or
    # above (as the new role, or by editing an existing admin) is blocked.
    elevated_roles = {"ADMIN", "SUPER_ADMIN"}
    touches_elevated_role = payload.role in elevated_roles or target.role in elevated_roles
    if touches_elevated_role and current_user.role != "SUPER_ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only a super admin can grant, revoke, or edit admin-level accounts.",
        )

    # Never allow the last SUPER_ADMIN to be demoted - there has to always
    # be at least one account able to manage the rest.
    if target.role == "SUPER_ADMIN" and payload.role != "SUPER_ADMIN" and crud.count_super_admins(db) <= 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot demote the only super admin account. Promote someone else first.",
        )

    return crud.update_user_role(db, target, payload.role)
