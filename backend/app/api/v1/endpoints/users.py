from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.api.deps import get_current_admin
from app.core.database import get_db
from app.models.user import User
from app.schemas.user import UserAdminUpdate, UserCreate, UserOut
from app.services.user_service import UserService

router = APIRouter(prefix="/users", tags=["Usuários (Admin)"])


@router.get("", response_model=list[UserOut])
def list_users(
    current: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return UserService(db).list_all()


@router.post("", response_model=UserOut, status_code=201)
def create_user(
    payload: UserCreate,
    current: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return UserService(db).create(**payload.model_dump())


@router.put("/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    payload: UserAdminUpdate,
    current: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return UserService(db).update(user_id, payload.model_dump(exclude_unset=True))


@router.delete("/{user_id}", status_code=204)
def deactivate_user(
    user_id: int,
    current: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    UserService(db).deactivate(user_id, current.id)