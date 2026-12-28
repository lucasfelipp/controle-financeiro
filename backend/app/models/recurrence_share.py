from decimal import Decimal
from sqlalchemy import ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base
from app.models.base import TimestampMixin


class RecurrenceShare(Base, TimestampMixin):
    """Compartilhamento de uma regra de recorrência.

    Quando uma recorrência com shares é gerada, as mesmas quotas são
    copiadas para a Transaction resultante (ver recurrence_service.py).
    """

    __tablename__ = "recurrence_shares"

    id: Mapped[int] = mapped_column(primary_key=True)
    recurrence_id: Mapped[int] = mapped_column(
        ForeignKey("recurrences.id"), nullable=False, index=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"), nullable=False, index=True
    )
    share_type: Mapped[str] = mapped_column(String(20), nullable=False)
    share_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)