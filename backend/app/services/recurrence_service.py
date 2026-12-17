import calendar
from datetime import date
from decimal import Decimal
from sqlalchemy.orm import Session
from app.models.recurrence import Recurrence
from app.models.transaction import Transaction

class RecurrenceService:
    def __init__(self, db: Session):
        self.db = db

    def list_by_user(self, user_id: int):
        return self.db.query(Recurrence).filter(Recurrence.user_id == user_id).all()

    def create(self, user_id: int, data: dict):
        rec = Recurrence(user_id=user_id, **data)
        self.db.add(rec)
        self.db.commit()
        self.db.refresh(rec)
        return rec

    def generate_for_month(self, user_id: int, target_month: str):
        # target_month vem no formato "YYYY-MM"
        year, month = map(int, target_month.split("-"))
        
        # Descobre qual é o último dia do mês (ex: Fev = 28/29)
        _, last_day = calendar.monthrange(year, month)
        
        active_recs = self.db.query(Recurrence).filter(
            Recurrence.user_id == user_id, 
            Recurrence.is_active == True
        ).all()

        created_count = 0

        for rec in active_recs:
            # Define a data exata de vencimento neste mês
            safe_day = min(rec.due_day, last_day)
            due_date = date(year, month, safe_day)
            
            # Verifica se já existe uma transação para esta recorrência neste mês
            existing = self.db.query(Transaction).filter(
                Transaction.recurrence_id == rec.id,
                Transaction.competence_date >= date(year, month, 1),
                Transaction.competence_date <= date(year, month, last_day)
            ).first()

            if not existing:
                # Cria a transação pendente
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
                    status="pending"
                )
                self.db.add(tx)
                created_count += 1

        self.db.commit()
        return created_count