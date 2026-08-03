"""
Sets up the SQLAlchemy engine + session machinery.

Every future module (products, orders, customers, etc.) imports `Base` from
here to define its models, and `get_db` to get a request-scoped session in
its FastAPI routes. Nothing else in the app should create its own engine.
"""
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

from app.config import settings

# pool_pre_ping avoids "SSL connection has been closed unexpectedly" errors
# that free-tier Neon/Supabase instances throw after idling.
engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """
    FastAPI dependency. Yields one DB session per request and always closes
    it afterwards, even if the request raised an exception.

    Usage in a router:
        @router.get("/products")
        def list_products(db: Session = Depends(get_db)):
            ...
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
