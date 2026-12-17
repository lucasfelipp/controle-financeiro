from decimal import Decimal
from sqlalchemy import ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base
from app.models.base import TimestampMixin


class TransactionShare(Base, TimestampMixin):
    """Registra a responsabilidade financeira de cada participante em uma
    despesa compartilhada. O valor integral continua em Transaction.amount;
    aqui guardamos apenas 'quem deve quanto'."""

    __tablename__ = "transaction_shares"

    id: Mapped[int] = mapped_column(primary_key=True)
    transaction_id: Mapped[int] = mapped_column(
        ForeignKey("transactions.id"), nullable=False, index=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"), nullable=False, index=True
    )
    # Como a divisão foi definida no frontend (para exibição)
    share_type: Mapped[str] = mapped_column(String(20), nullable=False)  # equal | percentage | fixed
    # Valor monetário da responsabilidade deste usuário nessa despesa
    share_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)