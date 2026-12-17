"""criar_recorrencias

Revision ID: 123456789abc
Revises: dbaf0fe2e693
Create Date: 2026-12-09 00:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '123456789abc'
down_revision: Union[str, None] = 'dbaf0fe2e693' # ID do cartão
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Cria a tabela de recorrências (sem complicações)
    op.create_table('recurrences',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('description', sa.String(length=255), nullable=False),
        sa.Column('amount', sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column('type', sa.String(length=20), nullable=False),
        sa.Column('account_id', sa.Integer(), nullable=False),
        sa.Column('category_id', sa.Integer(), nullable=True),
        sa.Column('due_day', sa.Integer(), nullable=False),
        sa.Column('start_date', sa.Date(), nullable=False),
        sa.Column('end_date', sa.Date(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['account_id'], ['accounts.id'], ),
        sa.ForeignKeyConstraint(['category_id'], ['categories.id'], ),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_recurrences_user_id'), 'recurrences', ['user_id'], unique=False)

    # 2. Adiciona a coluna na tabela de transações DE FORMA DIRETA (sem recriar a tabela)
    op.add_column('transactions', sa.Column('recurrence_id', sa.Integer(), nullable=True))
    op.create_index(op.f('ix_transactions_recurrence_id'), 'transactions', ['recurrence_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_transactions_recurrence_id'), table_name='transactions')
    op.drop_column('transactions', 'recurrence_id')
    op.drop_index(op.f('ix_recurrences_user_id'), table_name='recurrences')
    op.drop_table('recurrences')