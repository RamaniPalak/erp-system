"""
FastAPI dependencies for authentication/authorization.

Usage in a router:
    @router.delete("/{id}")
    def delete_thing(id: int, current_user: User = Depends(require_role("ADMIN"))):
        ...

`get_current_user` is for "must be logged in, any role".
`require_role(...)` is for "must be logged in AND have one of these roles".
"""
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.security import decode_access_token, InvalidTokenError
from app.models.user import User

# tokenUrl points the /docs "Authorize" button at our login endpoint.
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_access_token(token)
    except InvalidTokenError:
        raise credentials_error

    email = payload.get("sub")
    if email is None:
        raise credentials_error

    user = db.query(User).filter(User.email == email).first()
    if user is None:
        raise credentials_error
    return user


def require_role(*allowed_roles: str):
    """
    Returns a dependency that only lets requests through if the current
    user's role is one of `allowed_roles`. e.g. require_role("ADMIN",
    "INVENTORY") allows either role, blocks SALES with a 403.
    """

    def dependency(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{current_user.role}' is not permitted to perform this action",
            )
        return current_user

    return dependency
