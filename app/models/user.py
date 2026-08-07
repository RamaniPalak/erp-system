from sqlalchemy import Column, Integer, String, CheckConstraint, TIMESTAMP, func

from app.database import Base


class User(Base):
    """
    Internal staff account (Admin / Sales / Inventory). Not to be confused
    with `Customer`, which represents a buyer placing orders.
    """
    __tablename__ = "users"

    id = Column(Integer, primary_key=True)
    full_name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, server_default="SALES")
    created_at = Column(TIMESTAMP, server_default=func.now())

    __table_args__ = (
        CheckConstraint("role IN ('SUPER_ADMIN', 'ADMIN', 'SALES', 'INVENTORY')", name="ck_users_role"),
    )

    def __repr__(self) -> str:
        return f"<User id={self.id} email={self.email!r} role={self.role}>"
