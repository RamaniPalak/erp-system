"""
Password hashing and JWT helpers. Nothing in this file talks to the
database - it's pure crypto/token logic, which makes it easy to unit test
and to swap algorithms later without touching routers or crud.py.
"""
from datetime import datetime, timedelta, timezone

import bcrypt
from jose import jwt, JWTError

from app.config import settings

# Bcrypt truncates anything past 72 bytes silently in some implementations
# but raises in others (as it should) - we enforce the limit ourselves so
# behavior is consistent and passwords longer than 72 bytes fail loudly
# with a clear error instead of being silently truncated.
_MAX_PASSWORD_BYTES = 72


def hash_password(plain_password: str) -> str:
    password_bytes = plain_password.encode("utf-8")
    if len(password_bytes) > _MAX_PASSWORD_BYTES:
        raise ValueError(f"Password must be at most {_MAX_PASSWORD_BYTES} bytes")
    hashed = bcrypt.hashpw(password_bytes, bcrypt.gensalt())
    return hashed.decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))


def create_access_token(subject: str, role: str) -> str:
    """
    `subject` is the user's email (used as the JWT `sub` claim - the
    standard field for "who this token is about"). `role` is embedded so
    routes can authorize without an extra DB lookup per request.
    """
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {"sub": subject, "role": role, "exp": expire}
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


class InvalidTokenError(Exception):
    pass


def decode_access_token(token: str) -> dict:
    """Returns the decoded payload, or raises InvalidTokenError if the
    token is expired, malformed, or signed with a different secret."""
    try:
        return jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
    except JWTError:
        raise InvalidTokenError("Could not validate credentials")
