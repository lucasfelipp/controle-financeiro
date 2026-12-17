"""add_transaction_shares

Revision ID: 789abc012def
Revises: 456def789abc
Create Date: 2026-12-15 00:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '789abc012def'
down_revision: Union[str, None] = '456def789abc'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'transaction_shares',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('transaction_id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('share_type', sa.String(length=20), nullable=False),
        sa.Column('share_amount', sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['transaction_id'], ['transactions.id'], ),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        op.f('ix_transaction_shares_transaction_id'),
        'transaction_shares', ['transaction_id'], unique=False
    )
    op.create_index(
        op.f('ix_transaction_shares_user_id'),
        'transaction_shares', ['user_id'], unique=False
    )


def downgrade() -> None:
    op.drop_index(op.f('ix_transaction_shares_user_id'), table_name='transaction_shares')
    op.drop_index(op.f('ix_transaction_shares_transaction_id'), table_name='transaction_shares')
    op.drop_table('transaction_shares')