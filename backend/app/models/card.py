from decimal import Decimal
from typing import Optional
from sqlalchemy import Boolean, ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base
from app.models.base import TimestampMixin

class Card(Base, TimestampMixin):
    __tablename__ = "cards"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    institution: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    total_limit: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    
    # Dia do mês que a fatura fecha e vence (ex: 5 e 12)
    closing_day: Mapped[int] = mapped_column(Integer, nullable=False)
    due_day: Mapped[int] = mapped_column(Integer, nullable=False)
    
    # Cor para identificação visual no frontend (ex: #820ad1 para Nubank)
    color: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)