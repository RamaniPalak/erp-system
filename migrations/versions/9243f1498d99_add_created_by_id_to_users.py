"""add created_by_id to users

Revision ID: 9243f1498d99
Revises: 8cd31c0ea63e
Create Date: 2026-08-11 06:59:11.895614

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '9243f1498d99'
down_revision: Union[str, Sequence[str], None] = '8cd31c0ea63e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('users', sa.Column('created_by_id', sa.Integer(), nullable=True))
    op.create_foreign_key(
        "fk_users_created_by_id_users", "users", "users", ["created_by_id"], ["id"], ondelete="SET NULL"
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint("fk_users_created_by_id_users", "users", type_="foreignkey")
    op.drop_column('users', 'created_by_id')
