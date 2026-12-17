from decimal import Decimal
from sqlalchemy import ForeignKey, Numeric, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base
from app.models.base import TimestampMixin

class Budget(Base, TimestampMixin):
    __tablename__ = "budgets"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), nullable=False)
    
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    
    # Garante que o usuário só tenha um orçamento por categoria
    __table_args__ = (UniqueConstraint('user_id', 'category_id', name='uq_user_category_budget'),)