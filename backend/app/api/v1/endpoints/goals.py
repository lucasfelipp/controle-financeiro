from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.goal import GoalCreate, GoalOut, GoalContribute
from app.services.goal_service import GoalService

router = APIRouter(prefix="/goals", tags=["Metas"])

@router.get("", response_model=list[GoalOut])
def list_goals(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return GoalService(db).list_by_user(current_user.id)

@router.post("", response_model=GoalOut, status_code=201)
def create_goal(payload: GoalCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return GoalService(db).create(current_user.id, payload.model_dump())

@router.post("/{goal_id}/contribute", response_model=GoalOut)
def contribute_goal(goal_id: int, payload: GoalContribute, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return GoalService(db).contribute(current_user.id, goal_id, payload.amount)