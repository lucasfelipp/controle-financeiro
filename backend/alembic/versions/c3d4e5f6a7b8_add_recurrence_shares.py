"""add_recurrence_shares

Revision ID: c3d4e5f6a7b8
Revises: b2c3d4e5f6a7
Create Date: 2026-12-28

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = 'c3d4e5f6a7b8'
down_revision: Union[str, None] = 'b2c3d4e5f6a7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'recurrence_shares',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('recurrence_id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('share_type', sa.String(length=20), nullable=False),
        sa.Column('share_amount', sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['recurrence_id'], ['recurrences.id']),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        op.f('ix_recurrence_shares_recurrence_id'),
        'recurrence_shares',
        ['recurrence_id'],
        unique=False,
    )
    op.create_index(
        op.f('ix_recurrence_shares_user_id'),
        'recurrence_shares',
        ['user_id'],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f('ix_recurrence_shares_user_id'), table_name='recurrence_shares')
    op.drop_index(op.f('ix_recurrence_shares_recurrence_id'), table_name='recurrence_shares')
    op.drop_table('recurrence_shares')