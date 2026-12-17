"""adicionar card_id

Revision ID: dbaf0fe2e693
Revises: 38017cabe2c2
Create Date: 2026-12-08 00:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'dbaf0fe2e693'
down_revision: Union[str, None] = '3801c7aebe2c' # <-- ESTA É A CHAVE PARA NÃO DAR ERRO
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # O batch_alter_table resolve o problema do SQLite
    with op.batch_alter_table('transactions', schema=None) as batch_op:
        batch_op.add_column(sa.Column('card_id', sa.Integer(), nullable=True))
        batch_op.create_foreign_key('fk_transactions_card_id', 'cards', ['card_id'], ['id'])


def downgrade() -> None:
    with op.batch_alter_table('transactions', schema=None) as batch_op:
        batch_op.drop_constraint('fk_transactions_card_id', type_='foreignkey')
        batch_op.drop_column('card_id')