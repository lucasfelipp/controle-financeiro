from sqlalchemy.orm import Session
from app.models.category import Category

class CategoryService:
    def __init__(self, db: Session):
        self.db = db

    def list_by_user(self, user_id: int, type_filter: str | None = None):
        query = self.db.query(Category).filter(Category.user_id == user_id)
        if type_filter:
            query = query.filter(Category.type == type_filter)
        return query.order_by(Category.name).all()

    def create(self, user_id: int, data: dict):
        category = Category(user_id=user_id, **data)
        self.db.add(category)
        self.db.commit()
        self.db.refresh(category)
        return category