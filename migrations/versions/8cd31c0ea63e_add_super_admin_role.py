"""add SUPER_ADMIN role

Revision ID: 8cd31c0ea63e
Revises: 7aef4e987889
Create Date: 2026-08-07 07:15:23.131392

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '8cd31c0ea63e'
down_revision: Union[str, Sequence[str], None] = '7aef4e987889'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.drop_constraint("ck_users_role", "users", type_="check")
    op.create_check_constraint(
        "ck_users_role",
        "users",
        "role IN ('SUPER_ADMIN', 'ADMIN', 'SALES', 'INVENTORY')",
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint("ck_users_role", "users", type_="check")
    op.create_check_constraint(
        "ck_users_role",
        "users",
        "role IN ('ADMIN', 'SALES', 'INVENTORY')",
    )
