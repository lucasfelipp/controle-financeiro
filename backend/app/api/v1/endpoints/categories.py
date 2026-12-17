from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.category import CategoryCreate, CategoryOut
from app.services.category_service import CategoryService

router = APIRouter(prefix="/categories", tags=["Categorias"])

@router.get("", response_model=list[CategoryOut])
def list_categories(type: str | None = None, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return CategoryService(db).list_by_user(current_user.id, type)

@router.post("", response_model=CategoryOut, status_code=201)
def create_category(payload: CategoryCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return CategoryService(db).create(current_user.id, payload.model_dump())