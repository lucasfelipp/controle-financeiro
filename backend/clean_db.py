from app.core.database import engine
from sqlalchemy import text

with engine.begin() as conn:
    print("Limpando tabela 'recurrences'...")
    conn.execute(text("DROP TABLE IF EXISTS recurrences"))
    
    print("Limpando índice 'ix_transactions_recurrence_id'...")
    conn.execute(text("DROP INDEX IF EXISTS ix_transactions_recurrence_id"))
    
    print("Limpando coluna 'recurrence_id'...")
    try:
        conn.execute(text("ALTER TABLE transactions DROP COLUMN recurrence_id"))
    except Exception:
        pass # Se a coluna não existir, ignora
        
    print("Banco de dados 100% limpo! Pode rodar a migração.")