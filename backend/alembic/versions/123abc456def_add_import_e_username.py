"""add_import_e_username

Revision ID: 123abc456def
Revises: ebd9a14b6c
Create Date: 2026-12-11

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '123abc456def'
down_revision: Union[str, None] = 'ebd9a14b6c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Cria a tabela de Importação
    op.create_table('import_logs',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('filename', sa.String(length=255), nullable=False),
        sa.Column('records_imported', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_import_logs_user_id'), 'import_logs', ['user_id'], unique=False)

    # 2. Adiciona o username na tabela de usuários (com batch mode para o SQLite)
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.add_column(sa.Column('username', sa.String(length=50), nullable=True))
        batch_op.alter_column('email', existing_type=sa.String(length=180), nullable=True)
        batch_op.create_index(batch_op.f('ix_users_username'), ['username'], unique=True)


def downgrade() -> None:
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_users_username'))
        batch_op.alter_column('email', existing_type=sa.String(length=180), nullable=False)
        batch_op.drop_column('username')

    op.drop_index(op.f('ix_import_logs_user_id'), table_name='import_logs')
    op.drop_table('import_logs')