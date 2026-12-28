import calendar
from datetime import date
from decimal import Decimal
from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.recurrence import Recurrence
from app.models.recurrence_share import RecurrenceShare
from app.models.transaction import Transaction
from app.models.transaction_share import TransactionShare
from app.models.user import User


class RecurrenceService:
    def __init__(self, db: Session):
        self.db = db

    def list_by_user(self, user_id: int):
        recs = (
            self.db.query(Recurrence)
            .filter(Recurrence.user_id == user_id)
            .order_by(Recurrence.description)
            .all()
        )

        rec_ids = [r.id for r in recs]
        counts: dict[int, int] = {}
        if rec_ids:
            rows = (
                self.db.query(
                    RecurrenceShare.recurrence_id,
                    func.count(RecurrenceShare.id),
                )
                .filter(RecurrenceShare.recurrence_id.in_(rec_ids))
                .group_by(RecurrenceShare.recurrence_id)
                .all()
            )
            counts = {rid: cnt for rid, cnt in rows}

        for r in recs:
            r.shares_count = counts.get(r.id, 0)  # type: ignore

        return recs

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

        # Hard delete — também remove shares (FK)
        self.db.query(RecurrenceShare).filter(
            RecurrenceShare.recurrence_id == recurrence_id
        ).delete()
        self.db.delete(rec)
        self.db.commit()
        return {
            "deleted": True,
            "deactivated": False,
            "message": "Recorrência excluída.",
        }

    # ---------- Compartilhamento ----------
    def _require_owner_expense(self, user_id: int, recurrence_id: int) -> Recurrence:
        rec = (
            self.db.query(Recurrence)
            .filter(Recurrence.id == recurrence_id, Recurrence.user_id == user_id)
            .first()
        )
        if not rec:
            raise HTTPException(404, "Recorrência não encontrada.")
        if rec.type != "expense":
            raise HTTPException(400, "Apenas despesas podem ser compartilhadas.")
        return rec

    def set_shares(
        self, user_id: int, recurrence_id: int, share_type: str, shares: list[dict]
    ):
        rec = self._require_owner_expense(user_id, recurrence_id)

        if len(shares) < 2:
            raise HTTPException(
                400, "O compartilhamento precisa de pelo menos 2 participantes."
            )

        total = sum(Decimal(str(s["share_amount"])) for s in shares)
        if abs(total - rec.amount) > Decimal("0.01"):
            raise HTTPException(
                400,
                f"A soma das quotas ({total}) deve ser igual ao valor da recorrência ({rec.amount}).",
            )

        user_ids = [s["user_id"] for s in shares]
        if len(set(user_ids)) != len(user_ids):
            raise HTTPException(400, "Não pode haver usuários duplicados.")

        valid = (
            self.db.query(User)
            .filter(User.id.in_(user_ids), User.is_active == True)  # noqa: E712
            .count()
        )
        if valid != len(user_ids):
            raise HTTPException(400, "Participantes inválidos ou inativos.")

        # Substitui shares antigos
        self.db.query(RecurrenceShare).filter(
            RecurrenceShare.recurrence_id == recurrence_id
        ).delete()

        created = []
        for s in shares:
            sh = RecurrenceShare(
                recurrence_id=recurrence_id,
                user_id=s["user_id"],
                share_type=share_type,
                share_amount=Decimal(str(s["share_amount"])),
            )
            self.db.add(sh)
            created.append(sh)

        self.db.commit()
        for sh in created:
            self.db.refresh(sh)
        return created

    def get_shares(self, user_id: int, recurrence_id: int):
        rec = (
            self.db.query(Recurrence)
            .filter(Recurrence.id == recurrence_id, Recurrence.user_id == user_id)
            .first()
        )
        if not rec:
            raise HTTPException(404, "Recorrência não encontrada.")

        return (
            self.db.query(RecurrenceShare)
            .filter(RecurrenceShare.recurrence_id == recurrence_id)
            .all()
        )

    def remove_shares(self, user_id: int, recurrence_id: int):
        rec = (
            self.db.query(Recurrence)
            .filter(Recurrence.id == recurrence_id, Recurrence.user_id == user_id)
            .first()
        )
        if not rec:
            raise HTTPException(404, "Recorrência não encontrada.")

        self.db.query(RecurrenceShare).filter(
            RecurrenceShare.recurrence_id == recurrence_id
        ).delete()
        self.db.commit()

    # ---------- Geração ----------
    def _generate_single_month(self, user_id: int, year: int, month: int) -> int:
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
                self.db.flush()  # garante tx.id disponível

                # ✅ Propaga os shares da recorrência para a transação gerada
                rec_shares = (
                    self.db.query(RecurrenceShare)
                    .filter(RecurrenceShare.recurrence_id == rec.id)
                    .all()
                )
                for rs in rec_shares:
                    self.db.add(
                        TransactionShare(
                            transaction_id=tx.id,
                            user_id=rs.user_id,
                            share_type=rs.share_type,
                            share_amount=rs.share_amount,
                        )
                    )

                created_count += 1

        self.db.commit()
        return created_count

    def generate_for_months(self, user_id: int, start_month: str, months: int = 1):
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