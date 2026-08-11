from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, ConfigDict

UserRole = Literal["SUPER_ADMIN", "ADMIN", "SALES", "INVENTORY"]


class UserCreate(BaseModel):
    full_name: str = Field(..., max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, description="Plaintext password - never stored as-is")
    role: UserRole = "SALES"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    role: UserRole
    created_by_id: int | None
    created_at: datetime


class UserCreateByAdmin(BaseModel):
    """What an ADMIN/SUPER_ADMIN sends to create a user directly, instead
    of waiting for that person to self-register. Same shape as
    UserCreate, but kept as a separate schema since the role field here is
    validated against the *creator's* authority in the router, not capped
    at SALES/INVENTORY the way public self-registration is."""
    full_name: str = Field(..., max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8)
    role: UserRole = "SALES"


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserRoleUpdate(BaseModel):
    role: UserRole
