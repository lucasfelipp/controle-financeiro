from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.services.report_service import ReportService

router = APIRouter(prefix="/reports", tags=["Relatórios"])

@router.get("/excel")
def download_excel(
    month: int = Query(..., ge=1, le=12),
    year: int = Query(...),
    account_id: Optional[int] = Query(None), # <-- NOVO
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    file_stream = ReportService(db).generate_excel(current_user.id, month, year, account_id)
    filename = f"relatorio_{month}_{year}.xlsx"
    
    return StreamingResponse(
        file_stream,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/pdf")
def download_pdf(
    month: int = Query(..., ge=1, le=12),
    year: int = Query(...),
    account_id: Optional[int] = Query(None), # <-- NOVO
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    file_stream = ReportService(db).generate_pdf(current_user.id, month, year, account_id)
    filename = f"relatorio_{month}_{year}.pdf"
    
    return StreamingResponse(
        file_stream,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )