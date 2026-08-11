from sqlalchemy import Column, Integer, String, ForeignKey, CheckConstraint, TIMESTAMP, func
from sqlalchemy.orm import relationship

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
    # Null for the founding SUPER_ADMIN and anyone who self-registered
    # through the public signup form. Set when an admin creates the
    # account directly via POST /api/users/ - this is what lets the Users
    # page show "created by" and group accounts under the admin who added
    # them. ON DELETE SET NULL rather than RESTRICT/CASCADE: deleting the
    # creating admin later shouldn't be blocked by, or wipe out, the
    # accounts they created.
    created_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(TIMESTAMP, server_default=func.now())

    created_by = relationship("User", remote_side=[id], backref="created_users")

    __table_args__ = (
        CheckConstraint("role IN ('SUPER_ADMIN', 'ADMIN', 'SALES', 'INVENTORY')", name="ck_users_role"),
    )

    def __repr__(self) -> str:
        return f"<User id={self.id} email={self.email!r} role={self.role}>"
