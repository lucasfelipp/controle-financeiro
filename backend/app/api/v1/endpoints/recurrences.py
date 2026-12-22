from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.recurrence import (
    RecurrenceCreate,
    RecurrenceOut,
    RecurrenceUpdate,
)
from app.services.recurrence_service import RecurrenceService

router = APIRouter(prefix="/recurrences", tags=["Recorrências"])


@router.get("", response_model=list[RecurrenceOut])
def list_recurrences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return RecurrenceService(db).list_by_user(current_user.id)


@router.post("", response_model=RecurrenceOut, status_code=201)
def create_recurrence(
    payload: RecurrenceCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return RecurrenceService(db).create(current_user.id, payload.model_dump())


@router.post("/generate/{month_year}")
def generate_month(
    month_year: str,
    months: int = Query(1, ge=1, le=3),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = RecurrenceService(db)
    total, breakdown = service.generate_for_months(
        current_user.id, month_year, months
    )

    if total == 0:
        message = "Nenhuma conta nova gerada (todas já existiam ou não há recorrências ativas)."
    else:
        parts = ", ".join(f"{k}: {v}" for k, v in breakdown.items())
        message = f"{total} conta(s) gerada(s) ({parts})."

    return {"message": message, "total": total, "breakdown": breakdown}


@router.get("/{recurrence_id}/pending-count")
def pending_count(
    recurrence_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return RecurrenceService(db).count_pending_for_recurrence(
        current_user.id, recurrence_id
    )


@router.put("/{recurrence_id}", response_model=RecurrenceOut)
def update_recurrence(
    recurrence_id: int,
    payload: RecurrenceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return RecurrenceService(db).update(
        current_user.id, recurrence_id, payload.model_dump(exclude_unset=True)
    )


@router.delete("/{recurrence_id}")
def delete_recurrence(
    recurrence_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return RecurrenceService(db).delete(current_user.id, recurrence_id)