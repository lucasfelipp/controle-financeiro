from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.recurrence import RecurrenceCreate, RecurrenceOut
from app.services.recurrence_service import RecurrenceService

router = APIRouter(prefix="/recurrences", tags=["Recorrências"])

@router.get("", response_model=list[RecurrenceOut])
def list_recurrences(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return RecurrenceService(db).list_by_user(current_user.id)

@router.post("", response_model=RecurrenceOut, status_code=201)
def create_recurrence(payload: RecurrenceCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return RecurrenceService(db).create(current_user.id, payload.model_dump())

@router.post("/generate/{month_year}")
def generate_month(month_year: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    count = RecurrenceService(db).generate_for_month(current_user.id, month_year)
    return {"message": f"{count} contas geradas com sucesso para {month_year}."}