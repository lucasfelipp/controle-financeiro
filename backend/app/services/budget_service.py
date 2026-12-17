from datetime import date
from decimal import Decimal
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.budget import Budget
from app.models.category import Category
from app.models.transaction import Transaction

class BudgetService:
    def __init__(self, db: Session):
        self.db = db

    def list_by_user(self, user_id: int):
        budgets = self.db.query(Budget).filter(Budget.user_id == user_id).all()
        result = []
        
        today = date.today()
        start = today.replace(day=1)
        if start.month == 12:
            end = start.replace(year=start.year + 1, month=1, day=1)
        else:
            end = start.replace(month=start.month + 1, day=1)

        for b in budgets:
            category = self.db.query(Category).filter(Category.id == b.category_id).first()
            
            spent = self.db.query(func.sum(Transaction.amount)).filter(
                Transaction.user_id == user_id,
                Transaction.category_id == b.category_id,
                Transaction.type == "expense",
                Transaction.competence_date >= start,
                Transaction.competence_date < end,
                Transaction.card_id == None,
                Transaction.status != "cancelled"
            ).scalar() or 0

            spent_dec = Decimal(str(spent))
            remaining = b.amount - spent_dec
            percentage = float((spent_dec / b.amount) * 100) if b.amount > 0 else 0

            result.append({
                "id": b.id,
                "category_id": b.category_id,
                "category_name": category.name if category else "Desconhecida",
                "amount": b.amount,
                "spent_amount": spent_dec,
                "remaining_amount": remaining,
                "percentage": round(percentage, 1)
            })
            
        return result

    def create(self, user_id: int, data: dict):
        self.db.query(Budget).filter(Budget.user_id == user_id, Budget.category_id == data["category_id"]).delete()
        
        budget = Budget(user_id=user_id, **data)
        self.db.add(budget)
        self.db.commit()
        self.db.refresh(budget)
        return budget