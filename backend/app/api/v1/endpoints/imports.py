from fastapi import APIRouter, Depends, UploadFile, File, Form
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.import_log import ImportPreview
from app.services.import_service import ImportService

router = APIRouter(prefix="/imports", tags=["Importações"])

@router.post("/preview", response_model=ImportPreview)
async def preview_import(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user)
):
    content = await file.read()
    service = ImportService()
    return service.preview_file(content, file.filename)

@router.post("/confirm")
async def confirm_import(
    file: UploadFile = File(...),
    account_id: int = Form(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    content = await file.read()
    service = ImportService(db)
    result = service.confirm_import(current_user.id, account_id, content, file.filename)
    
    msg = f"{result['imported']} transações importadas."
    if result['duplicated'] > 0:
        msg += f" {result['duplicated']} ignoradas por serem duplicadas."
        
    return {"message": msg}