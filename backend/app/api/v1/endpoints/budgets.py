from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.budget import BudgetCreate, BudgetOut
from app.services.budget_service import BudgetService

router = APIRouter(prefix="/budgets", tags=["Orçamentos"])

@router.get("", response_model=list[BudgetOut])
def list_budgets(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return BudgetService(db).list_by_user(current_user.id)

@router.post("", status_code=201)
def create_budget(payload: BudgetCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    BudgetService(db).create(current_user.id, payload.model_dump())
    return {"message": "Orçamento salvo com sucesso"}