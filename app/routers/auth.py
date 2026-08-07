from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app import crud
from app.security import verify_password, create_access_token
from app.dependencies import get_current_user
from app.schemas.user import UserCreate, UserOut, Token
from app.models.user import User

router = APIRouter()


@router.get("/bootstrap-status")
def bootstrap_status(db: Session = Depends(get_db)):
    """Public, read-only - lets the signup form know whether this is the
    very first account being created (in which case it becomes the
    founding SUPER_ADMIN automatically) or a normal signup (capped at
    SALES/INVENTORY)."""
    return {"is_first_user": not crud.any_user_exists(db)}


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    """
    Role elevation is never self-service past the very first account:
      - If no user exists yet at all, this registration becomes the
        founding SUPER_ADMIN, regardless of what role was requested -
        there has to be exactly one way to create the first account, and
        it can't depend on the client's honesty.
      - Otherwise, self-registration is capped at SALES/INVENTORY.
        Granting ADMIN or SUPER_ADMIN afterward requires an existing
        admin/super-admin to do it via PATCH /api/users/{id}/role.
    """
    if not crud.any_user_exists(db):
        role = "SUPER_ADMIN"
    elif payload.role in ("ADMIN", "SUPER_ADMIN"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Self-registration can't grant admin access. Ask an existing admin to promote your account after you sign up.",
        )
    else:
        role = payload.role

    try:
        return crud.create_user(
            db,
            full_name=payload.full_name,
            email=payload.email,
            password=payload.password,
            role=role,
        )
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")


@router.post("/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """
    Uses the standard OAuth2 password-flow form (fields: `username`,
    `password`) even though our field is called `email` - this is what
    makes the /docs "Authorize" button work out of the box. The frontend
    should send `username=<email>&password=<password>` as form data.
    """
    user = crud.get_user_by_email(db, form_data.username)
    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = create_access_token(subject=user.email, role=user.role)
    return Token(access_token=token)


@router.get("/me", response_model=UserOut)
def read_current_user(current_user: User = Depends(get_current_user)):
    return current_user
