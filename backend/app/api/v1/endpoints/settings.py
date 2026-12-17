import os
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from app.api.deps import get_current_user
from app.models.user import User
from app.core.config import settings

router = APIRouter(prefix="/settings", tags=["Configurações"])

@router.get("/backup")
def download_backup(current_user: User = Depends(get_current_user)):
    """Gera e retorna o arquivo do banco de dados para download."""
    # Verifica se o arquivo do banco existe
    if not os.path.exists("finance.db"):
        raise HTTPException(status_code=404, detail="Arquivo de banco de dados não encontrado.")
    
    # Gera um nome de arquivo com a data atual para não sobrescrever no PC do usuário
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"backup_financas_{timestamp}.db"
    
    # Retorna o arquivo para download
    return FileResponse(
        path="finance.db", 
        filename=filename,
        media_type="application/x-sqlite3"
    )