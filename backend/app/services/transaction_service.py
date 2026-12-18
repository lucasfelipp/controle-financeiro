from datetime import date
from decimal import Decimal
from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.attachment import Attachment
from app.models.category import Category
from app.models.transaction import Transaction
from app.models.transaction_share import TransactionShare


class TransactionService:
    def __init__(self, db: Session):
        self.db = db

    def _mark_overdue(self, user_id: int):
        today = date.today()
        self.db.query(Transaction).filter(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.status == "pending",
            Transaction.due_date.isnot(None),
            Transaction.due_date < today,
            Transaction.card_id == None,  # compra no cartão não vira "atrasada"
        ).update({Transaction.status: "overdue"}, synchronize_session=False)
        self.db.commit()

    def list_by_user(self, user_id: int):
        self._mark_overdue(user_id)
        txs = (
            self.db.query(Transaction)
            .filter(Transaction.user_id == user_id)
            .order_by(Transaction.transaction_date.desc(), Transaction.id.desc())
            .all()
        )

        tx_ids = [t.id for t in txs]
        share_counts: dict[int, int] = {}
        att_counts: dict[int, int] = {}
        if tx_ids:
            rows = (
                self.db.query(
                    TransactionShare.transaction_id,
                    func.count(TransactionShare.id),
                )
                .filter(TransactionShare.transaction_id.in_(tx_ids))
                .group_by(TransactionShare.transaction_id)
                .all()
            )
            share_counts = {tid: cnt for tid, cnt in rows}

            rows = (
                self.db.query(
                    Attachment.transaction_id,
                    func.count(Attachment.id),
                )
                .filter(Attachment.transaction_id.in_(tx_ids))
                .group_by(Attachment.transaction_id)
                .all()
            )
            att_counts = {tid: cnt for tid, cnt in rows}

        for t in txs:
            t.shares_count = share_counts.get(t.id, 0)  # type: ignore
            t.attachments_count = att_counts.get(t.id, 0)  # type: ignore

        return txs

    def suggest(self, user_id: int, query: str) -> list[dict]:
        q = query.strip()
        if len(q) < 2:
            return []

        txs = (
            self.db.query(Transaction)
            .filter(
                Transaction.user_id == user_id,
                Transaction.description.ilike(f"%{q}%"),
                Transaction.status != "cancelled",
            )
            .order_by(Transaction.transaction_date.desc(), Transaction.id.desc())
            .limit(30)
            .all()
        )

        seen = set()
        results = []
        for tx in txs:
            key = tx.description.lower()
            if key in seen:
                continue
            seen.add(key)

            category_name = None
            if tx.category_id:
                cat = (
                    self.db.query(Category)
                    .filter(Category.id == tx.category_id)
                    .first()
                )
                if cat:
                    category_name = cat.name

            results.append({
                "description": tx.description,
                "category_id": tx.category_id,
                "category_name": category_name,
                "account_id": tx.account_id,
                "type": tx.type,
                "amount": tx.amount,
            })

            if len(results) >= 5:
                break

        return results

    def create(self, user_id: int, data: dict):
        if data.get("due_date") is None:
            data["due_date"] = data["transaction_date"]

        tx = Transaction(
            user_id=user_id,
            account_id=data["account_id"],
            category_id=data.get("category_id"),
            card_id=data.get("card_id"),
            recurrence_id=data.get("recurrence_id"),
            type=data["type"],
            description=data["description"],
            amount=data["amount"],
            paid_amount=Decimal("0.00"),
            transaction_date=data["transaction_date"],
            competence_date=data["competence_date"],
            due_date=data["due_date"],
            notes=data.get("notes"),
            status="pending",
        )
        self.db.add(tx)
        self.db.commit()
        self.db.refresh(tx)
        return tx

    def update(self, user_id: int, tx_id: int, data: dict):
        tx = (
            self.db.query(Transaction)
            .filter(Transaction.id == tx_id, Transaction.user_id == user_id)
            .first()
        )
        if not tx:
            raise HTTPException(status_code=404, detail="Movimentação não encontrada")

        if tx.status in ("paid", "received") and data.get("amount") != tx.amount:
            raise HTTPException(
                status_code=400,
                detail="Não é possível alterar o valor de uma movimentação já paga/recebida.",
            )

        for key, value in data.items():
            if value is not None and hasattr(tx, key):
                setattr(tx, key, value)

        self.db.commit()
        self.db.refresh(tx)
        return tx

    def delete(self, user_id: int, tx_id: int):
        tx = (
            self.db.query(Transaction)
            .filter(Transaction.id == tx_id, Transaction.user_id == user_id)
            .first()
        )
        if not tx:
            raise HTTPException(status_code=404, detail="Movimentação não encontrada")
        if tx.status in ("paid", "received"):
            raise HTTPException(
                status_code=400,
                detail="Não é possível excluir uma movimentação já paga/recebida.",
            )

        from app.services.attachment_service import get_upload_dir

        attachments = (
            self.db.query(Attachment)
            .filter(Attachment.transaction_id == tx_id)
            .all()
        )
        upload_dir = get_upload_dir()
        for att in attachments:
            try:
                fp = upload_dir / att.stored_filename
                if fp.exists():
                    fp.unlink()
            except Exception:
                pass
            self.db.delete(att)

        self.db.delete(tx)
        self.db.commit()

    def register_payment(
        self, user_id: int, tx_id: int, payment_date: date, amount: Decimal | None
    ):
        tx = (
            self.db.query(Transaction)
            .filter(Transaction.id == tx_id, Transaction.user_id == user_id)
            .first()
        )
        if not tx:
            raise HTTPException(status_code=404, detail="Movimentação não encontrada")
        if tx.status in ("paid", "received"):
            raise HTTPException(status_code=400, detail="Já está pago/recebido")

        restante = tx.amount - tx.paid_amount
        valor_pago = restante if amount is None else amount

        if valor_pago <= 0 or valor_pago > restante:
            raise HTTPException(status_code=400, detail="Valor de pagamento inválido")

        tx.paid_amount += valor_pago
        tx.payment_date = payment_date

        if tx.paid_amount >= tx.amount:
            tx.status = "received" if tx.type == "income" else "paid"

        self.db.commit()
        self.db.refresh(tx)
        return tx