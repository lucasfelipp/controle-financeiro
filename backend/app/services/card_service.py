from decimal import Decimal
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.card import Card
from app.models.transaction import Transaction
from datetime import date

class CardService:
    def __init__(self, db: Session):
        self.db = db

    def list_by_user(self, user_id: int):
        return self.db.query(Card).filter(Card.user_id == user_id).all()

    def create(self, user_id: int, data: dict):
        card = Card(user_id=user_id, **data)
        self.db.add(card)
        self.db.commit()
        self.db.refresh(card)
        return card

    def get_invoice(self, user_id: int, card_id: int, month_year: str):
        # month_year vem como "2026-12"
        start_date = date.fromisoformat(f"{month_year}-01")
        if start_date.month == 12:
            end_date = start_date.replace(year=start_date.year + 1, month=1)
        else:
            end_date = start_date.replace(month=start_date.month + 1)

        txs = self.db.query(Transaction).filter(
            Transaction.user_id == user_id,
            Transaction.card_id == card_id,
            Transaction.transaction_date >= start_date,
            Transaction.transaction_date < end_date
        ).all()

        total = sum((Decimal(str(tx.amount)) for tx in txs), Decimal("0.00"))
        
        # Se todas as transações estiverem pagas (e houver alguma), a fatura está paga
        is_paid = all(tx.status in ("paid", "received") for tx in txs) if txs else False
        status = "paid" if is_paid else "open"

        return {
            "card_id": card_id,
            "month_year": month_year,
            "total_amount": total,
            "status": status,
            "transactions": [
                {
                    "id": tx.id,
                    "description": tx.description,
                    "amount": tx.amount,
                    "date": tx.transaction_date.isoformat()
                } for tx in txs
            ]
        }

    def pay_invoice(self, user_id: int, card_id: int, account_id: int, month_year: str):
        # 1. Pega o resumo da fatura
        invoice = self.get_invoice(user_id, card_id, month_year)
        
        if invoice["status"] == "paid" or invoice["total_amount"] <= 0:
            return False
            
        card = self.db.query(Card).filter(Card.id == card_id).first()

        # 2. Cria a despesa na conta bancária para debitar o dinheiro
        payment_tx = Transaction(
            user_id=user_id,
            account_id=account_id,
            type="expense",
            description=f"Pagamento Fatura {card.name} - {month_year}",
            amount=invoice["total_amount"],
            paid_amount=invoice["total_amount"],
            transaction_date=date.today(),
            competence_date=date.today(),
            status="paid"
        )
        self.db.add(payment_tx)

        # 3. Marca as compras do cartão como pagas
        for tx_data in invoice["transactions"]:
            tx = self.db.query(Transaction).filter(Transaction.id == tx_data["id"]).first()
            if tx:
                tx.status = "paid"
                tx.paid_amount = tx.amount

        self.db.commit()
        return True