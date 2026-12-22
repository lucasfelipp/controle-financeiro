import calendar
from datetime import date
from decimal import Decimal
from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.models.recurrence import Recurrence
from app.models.transaction import Transaction


class RecurrenceService:
    def __init__(self, db: Session):
        self.db = db

    def list_by_user(self, user_id: int):
        return (
            self.db.query(Recurrence)
            .filter(Recurrence.user_id == user_id)
            .order_by(Recurrence.description)
            .all()
        )

    def create(self, user_id: int, data: dict):
        rec = Recurrence(user_id=user_id, **data)
        self.db.add(rec)
        self.db.commit()
        self.db.refresh(rec)
        return rec

    def update(self, user_id: int, recurrence_id: int, data: dict):
        rec = (
            self.db.query(Recurrence)
            .filter(Recurrence.id == recurrence_id, Recurrence.user_id == user_id)
            .first()
        )
        if not rec:
            raise HTTPException(404, "Recorrência não encontrada.")

        propagate = bool(data.pop("propagate_to_pending", False))

        allowed = {
            "description", "amount", "type", "account_id",
            "category_id", "due_day", "end_date", "is_active",
        }
        for key, value in data.items():
            if key in allowed:
                setattr(rec, key, value)

        if propagate:
            self._propagate_to_pending(rec)

        self.db.commit()
        self.db.refresh(rec)
        return rec

    def _propagate_to_pending(self, rec: Recurrence) -> int:
        """Atualiza lançamentos pendentes/atrasados existentes com os dados do molde.

        - Sempre propaga: descrição, categoria, conta.
        - Propaga valor e tipo SÓ se paid_amount == 0 (parcialmente pagos não mexem no valor).
        - Datas (due_date/transaction_date/competence_date) NÃO são alteradas.
        - Não toca em paid/received/cancelled.
        """
        pending = (
            self.db.query(Transaction)
            .filter(
                Transaction.recurrence_id == rec.id,
                Transaction.status.in_(["pending", "overdue"]),
            )
            .all()
        )
        count = 0
        for tx in pending:
            tx.description = rec.description
            tx.category_id = rec.category_id
            tx.account_id = rec.account_id
            if tx.paid_amount == Decimal("0.00"):
                tx.amount = rec.amount
                tx.type = rec.type
            count += 1
        return count

    def delete(self, user_id: int, recurrence_id: int) -> dict:
        rec = (
            self.db.query(Recurrence)
            .filter(Recurrence.id == recurrence_id, Recurrence.user_id == user_id)
            .first()
        )
        if not rec:
            raise HTTPException(404, "Recorrência não encontrada.")

        has_transactions = (
            self.db.query(Transaction)
            .filter(Transaction.recurrence_id == recurrence_id)
            .first()
        )

        if has_transactions:
            rec.is_active = False
            self.db.commit()
            return {
                "deleted": False,
                "deactivated": True,
                "message": (
                    "Recorrência desativada (existem lançamentos já gerados "
                    "que foram preservados no histórico)."
                ),
            }

        self.db.delete(rec)
        self.db.commit()
        return {
            "deleted": True,
            "deactivated": False,
            "message": "Recorrência excluída.",
        }

    def _generate_single_month(self, user_id: int, year: int, month: int) -> int:
        """Gera as ocorrências de UM mês específico. Retorna quantas criou."""
        _, last_day = calendar.monthrange(year, month)
        month_start = date(year, month, 1)
        month_end = date(year, month, last_day)

        active_recs = (
            self.db.query(Recurrence)
            .filter(
                Recurrence.user_id == user_id,
                Recurrence.is_active == True,  # noqa: E712
            )
            .all()
        )

        created_count = 0

        for rec in active_recs:
            # Respeita start_date e end_date
            if rec.start_date > month_end:
                continue
            if rec.end_date and rec.end_date < month_start:
                continue

            safe_day = min(rec.due_day, last_day)
            due_date = date(year, month, safe_day)

            existing = (
                self.db.query(Transaction)
                .filter(
                    Transaction.recurrence_id == rec.id,
                    Transaction.competence_date >= month_start,
                    Transaction.competence_date <= month_end,
                )
                .first()
            )

            if not existing:
                tx = Transaction(
                    user_id=user_id,
                    account_id=rec.account_id,
                    category_id=rec.category_id,
                    recurrence_id=rec.id,
                    type=rec.type,
                    description=rec.description,
                    amount=rec.amount,
                    paid_amount=Decimal("0.00"),
                    transaction_date=due_date,
                    competence_date=due_date,
                    due_date=due_date,
                    status="pending",
                )
                self.db.add(tx)
                created_count += 1

        self.db.commit()
        return created_count

    def generate_for_months(self, user_id: int, start_month: str, months: int = 1):
        """Gera as ocorrências para `months` meses seguidos (1 a 3).

        Retorna (total, breakdown) onde breakdown é {YYYY-MM: qtd_criada}.
        """
        months = max(1, min(3, months))
        year, month = map(int, start_month.split("-"))

        total = 0
        breakdown: dict[str, int] = {}
        for i in range(months):
            m = month + i
            y = year + (m - 1) // 12
            m = (m - 1) % 12 + 1
            key = f"{y}-{m:02d}"
            created = self._generate_single_month(user_id, y, m)
            breakdown[key] = created
            total += created

        return total, breakdown

    def count_pending_for_recurrence(self, user_id: int, recurrence_id: int) -> dict:
        """Retorna quantos lançamentos pendentes/atrasados existem e os meses afetados."""
        rec = (
            self.db.query(Recurrence)
            .filter(Recurrence.id == recurrence_id, Recurrence.user_id == user_id)
            .first()
        )
        if not rec:
            raise HTTPException(404, "Recorrência não encontrada.")

        pending = (
            self.db.query(Transaction)
            .filter(
                Transaction.recurrence_id == recurrence_id,
                Transaction.status.in_(["pending", "overdue"]),
            )
            .order_by(Transaction.competence_date)
            .all()
        )

        months = []
        seen = set()
        for tx in pending:
            key = tx.competence_date.strftime("%Y-%m")
            if key not in seen:
                months.append(key)
                seen.add(key)

        return {"count": len(pending), "months": months}