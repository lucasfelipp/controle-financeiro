from datetime import date
from decimal import Decimal
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.card import Card
from app.models.transaction import Transaction


class CardService:
    def __init__(self, db: Session):
        self.db = db

    def _compute_used(self, user_id: int, card_id: int) -> Decimal:
        """Limite comprometido = soma do que ainda está pendente/atrasado."""
        used = (
            self.db.query(func.sum(Transaction.amount - Transaction.paid_amount))
            .filter(
                Transaction.user_id == user_id,
                Transaction.card_id == card_id,
                Transaction.status.in_(["pending", "overdue"]),
            )
            .scalar()
            or 0
        )
        return Decimal(str(used))

    def _compute_current_invoice(self, user_id: int, card_id: int) -> Decimal:
        """Total faturado no mês corrente (pago ou não)."""
        today = date.today()
        start = today.replace(day=1)
        if start.month == 12:
            end = start.replace(year=start.year + 1, month=1, day=1)
        else:
            end = start.replace(month=start.month + 1, day=1)

        total = (
            self.db.query(func.sum(Transaction.amount))
            .filter(
                Transaction.user_id == user_id,
                Transaction.card_id == card_id,
                Transaction.transaction_date >= start,
                Transaction.transaction_date < end,
            )
            .scalar()
            or 0
        )
        return Decimal(str(total))

    def _serialize(self, user_id: int, card: Card) -> dict:
        used = self._compute_used(user_id, card.id)
        total = Decimal(str(card.total_limit))
        current_invoice = self._compute_current_invoice(user_id, card.id)
        return {
            "id": card.id,
            "name": card.name,
            "institution": card.institution,
            "total_limit": total,
            "used_limit": used,
            "available_limit": total - used,
            "current_invoice_amount": current_invoice,
            "closing_day": card.closing_day,
            "due_day": card.due_day,
            "color": card.color,
            "is_active": card.is_active,
            "created_at": card.created_at,
        }

    def list_by_user(self, user_id: int) -> list[dict]:
        cards = self.db.query(Card).filter(Card.user_id == user_id).all()
        return [self._serialize(user_id, c) for c in cards]

    def create(self, user_id: int, data: dict) -> dict:
        card = Card(user_id=user_id, **data)
        self.db.add(card)
        self.db.commit()
        self.db.refresh(card)
        return self._serialize(user_id, card)

    def get_invoice(self, user_id: int, card_id: int, month_year: str) -> dict:
        start_date = date.fromisoformat(f"{month_year}-01")
        if start_date.month == 12:
            end_date = start_date.replace(year=start_date.year + 1, month=1)
        else:
            end_date = start_date.replace(month=start_date.month + 1)

        txs = (
            self.db.query(Transaction)
            .filter(
                Transaction.user_id == user_id,
                Transaction.card_id == card_id,
                Transaction.transaction_date >= start_date,
                Transaction.transaction_date < end_date,
            )
            .all()
        )

        total = sum((Decimal(str(tx.amount)) for tx in txs), Decimal("0.00"))

        pending = Decimal("0.00")
        for tx in txs:
            if tx.status in ("pending", "overdue"):
                pending += Decimal(str(tx.amount)) - Decimal(str(tx.paid_amount))

        is_paid = all(tx.status in ("paid", "received") for tx in txs) if txs else False
        status = "paid" if is_paid else "open"

        return {
            "card_id": card_id,
            "month_year": month_year,
            "total_amount": total,
            "pending_amount": pending,
            "status": status,
            "transactions": [
                {
                    "id": tx.id,
                    "description": tx.description,
                    "amount": tx.amount,
                    "date": tx.transaction_date.isoformat(),
                }
                for tx in txs
            ],
        }

    def pay_invoice(
        self, user_id: int, card_id: int, account_id: int, month_year: str
    ) -> bool:
        invoice = self.get_invoice(user_id, card_id, month_year)

        pending = Decimal(str(invoice.get("pending_amount", "0.00")))
        if pending <= 0:
            return False

        card = self.db.query(Card).filter(Card.id == card_id).first()

        payment_tx = Transaction(
            user_id=user_id,
            account_id=account_id,
            type="expense",
            description=f"Pagamento Fatura {card.name} - {month_year}",
            amount=pending,
            paid_amount=pending,
            transaction_date=date.today(),
            competence_date=date.today(),
            status="paid",
            is_invoice_payment=True,
        )
        self.db.add(payment_tx)

        for tx_data in invoice["transactions"]:
            tx = (
                self.db.query(Transaction)
                .filter(Transaction.id == tx_data["id"])
                .first()
            )
            if tx and tx.status in ("pending", "overdue"):
                tx.status = "paid"
                tx.paid_amount = tx.amount

        self.db.commit()
        return True