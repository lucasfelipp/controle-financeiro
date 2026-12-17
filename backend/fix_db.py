from app.core.database import engine
from sqlalchemy import text

with engine.begin() as conn:
    try:
        # Puxa a versão atual do banco
        result = conn.execute(text("SELECT version_num FROM alembic_version")).fetchone()
        print(f"Versao atual no banco: {result[0]}")
        
        # Atualiza a versão do banco para a nossa última migração bem-sucedida (Orçamentos e Metas)
        conn.execute(text("UPDATE alembic_version SET version_num = 'ebd9a14b6c'"))
        print("Banco corrigido com sucesso para a versao 'ebd9a14b6c'!")
        
    except Exception as e:
        print(f"Erro ao corrigir o banco: {e}")