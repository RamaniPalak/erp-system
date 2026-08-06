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


@router.get("/admin-exists")
def check_admin_exists(db: Session = Depends(get_db)):
    """Public, read-only - lets the frontend hide the ADMIN option on the
    signup form once the first admin has already been created."""
    return {"admin_exists": crud.admin_exists(db)}


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    # Anyone can self-register, but only as the very first ADMIN account -
    # once one exists, further self-registration is capped at SALES/
    # INVENTORY. Additional admins have to be created by an existing admin
    # (not yet a separate endpoint - see README "What's next").
    if payload.role == "ADMIN" and crud.admin_exists(db):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="An admin account already exists. Ask an existing admin to grant admin access.",
        )
    try:
        return crud.create_user(
            db,
            full_name=payload.full_name,
            email=payload.email,
            password=payload.password,
            role=payload.role,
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
